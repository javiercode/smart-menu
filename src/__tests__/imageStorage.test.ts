import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  ImageStorageError,
  MAX_SOURCE_BYTES,
  SupabaseImageStorageService,
  buildImagePath,
  compressImage,
  getPublicUrl,
  isInlineImage,
  readAsDataUrl,
  uploadImage,
} from '../services/ImageStorageService';
import { findSecretEnvKeys } from '../core/supabase/secretEnv';
import { FirebaseMenuService } from '../services/MenuService';
import type { IImageStorageService } from '../services/ImageStorageService';
import type { DailyMenu, Restaurant } from '../core/types';

const mocks = vi.hoisted(() => ({
  setDoc: vi.fn(),
  createClient: vi.fn(),
  getIdToken: vi.fn(),
}));

vi.mock('../core/firebase/config', () => ({
  db: {},
  auth: { currentUser: { getIdToken: mocks.getIdToken } },
}));
vi.mock('firebase/firestore', () => ({
  doc: (_db: unknown, collection: string, id: string) => `${collection}/${id}`,
  setDoc: mocks.setDoc,
  getDoc: vi.fn(),
  getDocs: vi.fn(),
  query: vi.fn(),
  collection: vi.fn(),
  where: vi.fn(),
  limit: vi.fn(),
}));
vi.mock('@supabase/supabase-js', () => ({ createClient: mocks.createClient }));

const OWNER = 'rest_uid1';
const LEGACY = `data:image/jpeg;base64,${btoa('legacy')}`;

// Happy-DOM cannot decode or draw images, so the browser primitives are simulated
let imageSize = { width: 100, height: 100 };
let imageIsCorrupt = false;
let supportsWebp = true;
let canvasSizes: Array<[number, number]> = [];

class FakeImage {
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  width = imageSize.width;
  height = imageSize.height;
  set src(_value: string) {
    queueMicrotask(() => (imageIsCorrupt ? this.onerror?.() : this.onload?.()));
  }
}

const createFakeClient = () => {
  const upload = vi.fn().mockResolvedValue({ data: {}, error: null });
  const publicUrl = vi.fn((path: string) => ({ data: { publicUrl: `https://cdn.test/${path}` } }));
  const from = vi.fn(() => ({ upload, getPublicUrl: publicUrl }));
  return { client: { storage: { from } } as unknown as SupabaseClient, upload, publicUrl, from };
};

beforeEach(() => {
  vi.clearAllMocks();
  imageSize = { width: 100, height: 100 };
  imageIsCorrupt = false;
  supportsWebp = true;
  canvasSizes = [];
  vi.stubGlobal('Image', FakeImage);
  vi.stubGlobal('fetch', async (dataUrl: string) => {
    const [, type, body] = /^data:([^;]+);base64,(.*)$/.exec(dataUrl)!;
    return { blob: async () => new Blob([atob(body)], { type }) };
  });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: vi.fn() } as never);
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (
    this: HTMLCanvasElement,
    callback: BlobCallback,
    type?: string
  ) {
    canvasSizes.push([this.width, this.height]);
    const output = type === 'image/webp' && !supportsWebp ? 'image/png' : type;
    callback(new Blob(['compressed'], { type: output }));
  });
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('Supabase config', () => {
  const loadConfig = async () => {
    vi.resetModules();
    return import('../core/supabase/config');
  };
  const jwt = (role: string) => `h.${btoa(JSON.stringify({ role }))}.s`;

  it('isValidSupabaseConfig accepts only https URLs with a public key', async () => {
    const { isValidSupabaseConfig } = await loadConfig();
    const url = 'https://ref.supabase.co';
    expect(isValidSupabaseConfig(url, 'sb_publishable_x')).toBe(true);
    expect(isValidSupabaseConfig(url, jwt('anon'))).toBe(true);
    expect(isValidSupabaseConfig(url, jwt('service_role'))).toBe(false);
    expect(isValidSupabaseConfig(url, 'sb_secret_x')).toBe(false);
    expect(isValidSupabaseConfig('sb_secret_x', 'sb_publishable_x')).toBe(false);
    expect(isValidSupabaseConfig('https://YOUR_PROJECT_REF.supabase.co', 'sb_publishable_x')).toBe(false);
    expect(isValidSupabaseConfig(undefined, undefined)).toBe(false);
  });

  it('getSupabaseClient returns null when it is not configured', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', '');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', '');
    const { getSupabaseClient } = await loadConfig();
    expect(await getSupabaseClient()).toBeNull();
    expect(mocks.createClient).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalledWith(expect.stringContaining('VITE_SUPABASE_URL'));
  });

  it('getSupabaseClient creates one client that sends the Firebase token', async () => {
    vi.stubEnv('VITE_SUPABASE_URL', 'https://ref.supabase.co');
    vi.stubEnv('VITE_SUPABASE_PUBLISHABLE_KEY', 'sb_publishable_x');
    mocks.createClient.mockReturnValue({ id: 'client' });
    mocks.getIdToken.mockResolvedValue('firebase-token');
    const { getSupabaseClient } = await loadConfig();

    expect(await getSupabaseClient()).toBe(await getSupabaseClient());
    expect(mocks.createClient).toHaveBeenCalledOnce();
    expect(await mocks.createClient.mock.calls[0][2].accessToken()).toBe('firebase-token');
  });
});

describe('findSecretEnvKeys', () => {
  it('reports only variables holding a secret key', () => {
    expect(
      findSecretEnvKeys({ VITE_SUPABASE_URL: 'sb_secret_x', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x' })
    ).toEqual(['VITE_SUPABASE_URL']);
    expect(findSecretEnvKeys({ VITE_SUPABASE_URL: 'https://ref.supabase.co' })).toEqual([]);
  });
});

describe('Image helpers', () => {
  it('isInlineImage detects only raster data URLs', () => {
    expect(isInlineImage(LEGACY)).toBe(true);
    expect(isInlineImage('data:image/svg+xml;base64,AA')).toBe(false);
    expect(isInlineImage('https://cdn.test/a.webp')).toBe(false);
    expect(isInlineImage('')).toBe(false);
    expect(isInlineImage(undefined)).toBe(false);
  });

  it('readAsDataUrl converts a blob to Base64', async () => {
    expect(await readAsDataUrl(new Blob(['hi'], { type: 'image/png' }))).toBe(`data:image/png;base64,${btoa('hi')}`);
  });

  it('compressImage resizes to 1200 px keeping the aspect ratio', async () => {
    imageSize = { width: 2400, height: 1200 };
    const blob = await compressImage(LEGACY);
    expect(blob.type).toBe('image/webp');
    expect(canvasSizes).toEqual([[1200, 600]]);
  });

  it('compressImage keeps images that are already light', async () => {
    const blob = await compressImage(LEGACY);
    expect(await blob.text()).toBe('legacy');
    expect(canvasSizes).toEqual([]);
  });

  it('compressImage uses JPEG for photos when WebP is unsupported, and PNG for the rest', async () => {
    supportsWebp = false;
    imageSize = { width: 2000, height: 2000 };
    expect((await compressImage(LEGACY)).type).toBe('image/jpeg');
    expect((await compressImage(`data:image/png;base64,${btoa('x')}`)).type).toBe('image/png');
  });

  it('compressImage rejects corrupt files', async () => {
    imageIsCorrupt = true;
    await expect(compressImage(LEGACY)).rejects.toMatchObject({ code: 'invalid-image' });
  });

  it('buildImagePath is stable per content and isolated per restaurant', async () => {
    const blob = new Blob(['a'], { type: 'image/webp' });
    const path = await buildImagePath(OWNER, blob);
    expect(path).toMatch(/^rest_uid1\/[0-9a-f]{64}\.webp$/);
    expect(await buildImagePath(OWNER, blob)).toBe(path);
    expect(await buildImagePath('rest_uid2', blob)).not.toBe(path);
    expect(await buildImagePath(OWNER, new Blob(['b'], { type: 'image/webp' }))).not.toBe(path);
  });

  it('uploadImage uploads with a one-year cache and never overwrites', async () => {
    const { client, upload, from } = createFakeClient();
    const blob = new Blob(['a'], { type: 'image/webp' });
    await uploadImage(client, 'p', blob);
    expect(from).toHaveBeenCalledWith('smart-menu');
    expect(upload).toHaveBeenCalledWith('p', blob, {
      contentType: 'image/webp',
      cacheControl: '31536000',
      upsert: false,
    });
  });

  it('uploadImage treats an existing file as success and reports other errors', async () => {
    const { client, upload } = createFakeClient();
    upload.mockResolvedValueOnce({ data: null, error: { statusCode: '409', message: 'exists' } });
    await expect(uploadImage(client, 'p', new Blob())).resolves.toBeUndefined();
    upload.mockResolvedValueOnce({ data: null, error: { statusCode: '403', message: 'RLS' } });
    await expect(uploadImage(client, 'p', new Blob())).rejects.toMatchObject({ code: 'upload-failed', message: 'RLS' });
  });

  it('getPublicUrl returns the URL and rejects an empty one', () => {
    const { client, publicUrl } = createFakeClient();
    expect(getPublicUrl(client, 'p')).toBe('https://cdn.test/p');
    publicUrl.mockReturnValueOnce({ data: { publicUrl: '' } });
    expect(() => getPublicUrl(client, 'p')).toThrow(ImageStorageError);
  });
});

describe('SupabaseImageStorageService', () => {
  it('prepareImage compresses the selected file', async () => {
    imageSize = { width: 3000, height: 3000 };
    const result = await new SupabaseImageStorageService().prepareImage(new File(['x'], 'a.jpg', { type: 'image/jpeg' }));
    expect(result).toBe(`data:image/webp;base64,${btoa('compressed')}`);
  });

  it('prepareImage keeps SVG logos untouched', async () => {
    const result = await new SupabaseImageStorageService().prepareImage(new File(['<svg/>'], 'a.svg', { type: 'image/svg+xml' }));
    expect(result).toBe(`data:image/svg+xml;base64,${btoa('<svg/>')}`);
  });

  it('prepareImage rejects files over 10 MB and corrupt files', async () => {
    const service = new SupabaseImageStorageService();
    const huge = new File([new Uint8Array(MAX_SOURCE_BYTES + 1)], 'a.jpg', { type: 'image/jpeg' });
    await expect(service.prepareImage(huge)).rejects.toMatchObject({ code: 'too-large' });
    imageIsCorrupt = true;
    await expect(service.prepareImage(new File(['x'], 'a.jpg', { type: 'image/jpeg' }))).rejects.toMatchObject({ code: 'invalid-image' });
  });

  it('persistImage uploads legacy Base64 once per session', async () => {
    const { client, upload } = createFakeClient();
    const service = new SupabaseImageStorageService(async () => client);
    const url = await service.persistImage(LEGACY, OWNER);
    expect(url).toMatch(/^https:\/\/cdn\.test\/rest_uid1\/.+\.jpeg$/);
    expect(await service.persistImage(LEGACY, OWNER)).toBe(url);
    expect(upload).toHaveBeenCalledOnce();
  });

  it('persistImage leaves URLs and empty values untouched', async () => {
    const getClient = vi.fn();
    const service = new SupabaseImageStorageService(getClient);
    expect(await service.persistImage('https://x.test/a.jpg', OWNER)).toBe('https://x.test/a.jpg');
    expect(await service.persistImage(undefined, OWNER)).toBeUndefined();
    expect(getClient).not.toHaveBeenCalled();
  });

  const photo = new File(['x'], 'a.jpg', { type: 'image/jpeg' });

  it('persistImage uploads a newly selected image', async () => {
    const { client } = createFakeClient();
    const service = new SupabaseImageStorageService(async () => client);
    expect(await service.persistImage(await service.prepareImage(photo), OWNER)).toMatch(/^https:/);
  });

  it('persistImage rejects a new image when Supabase is not configured', async () => {
    const service = new SupabaseImageStorageService(async () => null);
    const image = await service.prepareImage(photo);
    await expect(service.persistImage(image, OWNER)).rejects.toMatchObject({ code: 'not-configured' });
  });

  it('persistImage rejects a new image on network or RLS errors, then allows a retry', async () => {
    const { client, upload } = createFakeClient();
    const service = new SupabaseImageStorageService(async () => client);
    const image = await service.prepareImage(photo);
    upload.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await expect(service.persistImage(image, OWNER)).rejects.toMatchObject({ code: 'upload-failed' });
    upload.mockResolvedValueOnce({ data: null, error: { statusCode: '403', message: 'RLS' } });
    await expect(service.persistImage(image, OWNER)).rejects.toThrow('RLS');
    expect(await service.persistImage(image, OWNER)).toMatch(/^https:/);
  });

  it('persistImage keeps legacy Base64 when it cannot be uploaded', async () => {
    expect(await new SupabaseImageStorageService(async () => null).persistImage(LEGACY, OWNER)).toBe(LEGACY);
  });

  it('persistImage keeps a corrupt legacy value so the menu can still be saved', async () => {
    imageIsCorrupt = true;
    const { client, upload } = createFakeClient();
    expect(await new SupabaseImageStorageService(async () => client).persistImage(LEGACY, OWNER)).toBe(LEGACY);
    expect(upload).not.toHaveBeenCalled();
  });
});

describe('FirebaseMenuService image persistence', () => {
  const images: IImageStorageService = {
    prepareImage: vi.fn(),
    persistImage: async (value, ownerId) => (value?.startsWith('data:') ? `https://cdn.test/${ownerId}` : value),
  };
  const service = new FirebaseMenuService(images);
  const dish = { name: 'Plato', description: '', price: 1, category: 'main' as const, available: true };

  it('saveMenu stores URLs without mutating the input', async () => {
    const menu: DailyMenu = {
      id: 'lunes',
      day: 'lunes',
      restaurantId: OWNER,
      items: [{ ...dish, id: 'a', imageUrl: LEGACY }, { ...dish, id: 'b' }],
    };
    await service.saveMenu(OWNER, menu);
    const [ref, saved] = mocks.setDoc.mock.calls[0];
    expect(ref).toBe('menus/rest_uid1_lunes');
    expect(saved.items[0].imageUrl).toBe('https://cdn.test/rest_uid1');
    expect(saved.items[1]).toEqual({ ...dish, id: 'b' });
    expect(menu.items[0].imageUrl).toBe(LEGACY);
  });

  it('saveMenu writes nothing to Firestore when an upload fails', async () => {
    const failing = new FirebaseMenuService({
      prepareImage: vi.fn(),
      persistImage: vi.fn().mockRejectedValue(new ImageStorageError('upload-failed', 'RLS')),
    });
    const menu: DailyMenu = { id: 'lunes', day: 'lunes', restaurantId: OWNER, items: [{ ...dish, id: 'a', imageUrl: LEGACY }] };
    await expect(failing.saveMenu(OWNER, menu)).rejects.toThrow('RLS');
    expect(mocks.setDoc).not.toHaveBeenCalled();
  });

  it('saveRestaurant stores the logo URL and works without a logo', async () => {
    const restaurant: Restaurant = { id: OWNER, slug: 's', name: 'n', email: 'e' };
    await service.saveRestaurant({ ...restaurant, logoUrl: LEGACY });
    await service.saveRestaurant(restaurant);
    expect(mocks.setDoc.mock.calls[0][1].logoUrl).toBe('https://cdn.test/rest_uid1');
    expect(mocks.setDoc.mock.calls[1][1]).toEqual(restaurant);
  });
});
