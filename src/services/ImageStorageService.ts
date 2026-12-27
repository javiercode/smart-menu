import type { SupabaseClient } from '@supabase/supabase-js';
import { getSupabaseClient, IMAGE_BUCKET } from '../core/supabase/config';

export interface IImageStorageService {
  /** Validates and compresses a file picked by the user. Returns a data URL for preview. */
  prepareImage(file: File): Promise<string>;
  /**
   * Uploads inline images and returns the URL to store. Any other value is returned as is.
   * If the upload fails, images from prepareImage throw; legacy Base64 keeps its current value.
   */
  persistImage(value: string | undefined, ownerId: string): Promise<string | undefined>;
}

export type ImageErrorCode = 'too-large' | 'invalid-image' | 'not-configured' | 'upload-failed';

export class ImageStorageError extends Error {
  readonly code: ImageErrorCode;

  constructor(code: ImageErrorCode, message: string) {
    super(message);
    this.name = 'ImageStorageError';
    this.code = code;
  }
}

export const MAX_SOURCE_BYTES = 10_000_000;
const MAX_DIMENSION = 1200;
const QUALITY = 0.8;
// Images already this light are kept, so repeated saves do not degrade them
const LIGHT_IMAGE_BYTES = 400_000;

/** SVG is excluded: it is already light and must not be served from a public bucket. */
export const isInlineImage = (value?: string): value is string =>
  !!value && /^data:image\/(?!svg)/i.test(value);

export const readAsDataUrl = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new ImageStorageError('invalid-image', 'No se pudo leer el archivo.'));
    reader.readAsDataURL(blob);
  });

const loadImage = (dataUrl: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new ImageStorageError('invalid-image', 'El archivo no es una imagen válida o está dañado.'));
    img.src = dataUrl;
  });

const toBlob = (canvas: HTMLCanvasElement, type: string): Promise<Blob> =>
  new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) =>
        blob ? resolve(blob) : reject(new ImageStorageError('invalid-image', 'No se pudo procesar la imagen.')),
      type,
      QUALITY
    );
  });

export const compressImage = async (dataUrl: string): Promise<Blob> => {
  const img = await loadImage(dataUrl);
  const original = await (await fetch(dataUrl)).blob();
  const scale = Math.min(1, MAX_DIMENSION / Math.max(img.width, img.height));
  const isWebFormat = /^image\/(webp|jpeg|png)$/.test(original.type);
  if (scale === 1 && isWebFormat && original.size <= LIGHT_IMAGE_BYTES) return original;

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(img.width * scale);
  canvas.height = Math.round(img.height * scale);
  const context = canvas.getContext('2d');
  if (!context) throw new ImageStorageError('invalid-image', 'El navegador no puede procesar imágenes.');
  context.drawImage(img, 0, 0, canvas.width, canvas.height);

  const blob = await toBlob(canvas, 'image/webp');
  // Browsers without WebP encoding return PNG, which is heavier than JPEG for photos
  return blob.type !== 'image/webp' && original.type === 'image/jpeg' ? toBlob(canvas, 'image/jpeg') : blob;
};

/** Content-based name: saving the same image again reuses the file instead of duplicating it. */
export const buildImagePath = async (ownerId: string, blob: Blob): Promise<string> => {
  const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
  const hash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${ownerId}/${hash}.${blob.type.split('/')[1]}`;
};

export const uploadImage = async (client: SupabaseClient, path: string, blob: Blob): Promise<void> => {
  const { error } = await client.storage.from(IMAGE_BUCKET).upload(path, blob, {
    contentType: blob.type,
    cacheControl: '31536000',
    upsert: false,
  });
  // 409: this exact image is already stored
  if (error && error.statusCode !== '409') throw new ImageStorageError('upload-failed', error.message);
};

export const getPublicUrl = (client: SupabaseClient, path: string): string => {
  const { publicUrl } = client.storage.from(IMAGE_BUCKET).getPublicUrl(path).data;
  if (!publicUrl) throw new ImageStorageError('upload-failed', 'No se pudo obtener la URL de la imagen.');
  return publicUrl;
};

export class SupabaseImageStorageService implements IImageStorageService {
  private readonly uploaded = new Map<string, string>();
  private readonly prepared = new Set<string>();
  private readonly getClient: () => Promise<SupabaseClient | null>;

  constructor(getClient: () => Promise<SupabaseClient | null> = getSupabaseClient) {
    this.getClient = getClient;
  }

  async prepareImage(file: File): Promise<string> {
    if (file.size > MAX_SOURCE_BYTES) {
      throw new ImageStorageError('too-large', 'La imagen es demasiado grande. Elija una de menos de 10 MB.');
    }
    const dataUrl = await readAsDataUrl(file);
    if (/^data:image\/svg/i.test(dataUrl)) return dataUrl;
    const image = await readAsDataUrl(await compressImage(dataUrl));
    this.prepared.add(image);
    return image;
  }

  async persistImage(value: string | undefined, ownerId: string): Promise<string | undefined> {
    if (!isInlineImage(value)) return value;

    const cacheKey = `${ownerId}|${value}`;
    const known = this.uploaded.get(cacheKey);
    if (known) return known;

    try {
      const client = await this.getClient();
      if (!client) throw new ImageStorageError('not-configured', 'Supabase Storage no está configurado.');
      const blob = await compressImage(value);
      const path = await buildImagePath(ownerId, blob);
      await uploadImage(client, path, blob);
      const url = getPublicUrl(client, path);
      this.uploaded.set(cacheKey, url);
      return url;
    } catch (error) {
      console.error('No se pudo subir la imagen a Supabase Storage:', error);
      if (this.prepared.has(value)) {
        const code = error instanceof ImageStorageError ? error.code : 'upload-failed';
        const reason = error instanceof Error ? error.message : String(error);
        throw new ImageStorageError(code, `No se pudo subir la imagen y no se guardaron los cambios. ${reason}`);
      }
      // A legacy image must not block saving the rest of the menu
      return value;
    }
  }
}

export const ImageStorageService: IImageStorageService = new SupabaseImageStorageService();
