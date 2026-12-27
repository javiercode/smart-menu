import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { BrandManager } from '../components/BrandManager';
import { MenuItem } from '../features/menu/components/MenuItem';
import { AdminPage } from '../pages/AdminPage';
import type { DailyMenu, MenuItem as Dish, Restaurant } from '../core/types';

const mocks = vi.hoisted(() => ({
  prepareImage: vi.fn(),
  saveCurrentMenu: vi.fn(),
  viewModel: {} as Record<string, unknown>,
}));

vi.mock('../services/ImageStorageService', () => ({
  ImageStorageService: { prepareImage: mocks.prepareImage, persistImage: vi.fn() },
}));
vi.mock('../core/firebase/config', () => ({ isFirebaseConfigured: true, auth: null, db: null }));
vi.mock('../features/admin/hooks/useAdminViewModel', () => ({ useAdminViewModel: () => mocks.viewModel }));

const LEGACY = 'data:image/png;base64,AAAA';
const PREPARED = 'data:image/webp;base64,BBBB';
const URL_IMAGE = 'https://cdn.test/a.webp';
const restaurant: Restaurant = { id: 'rest_1', slug: 'demo', name: 'Demo', email: 'a@b.c', logoUrl: LEGACY };
const dish: Dish = { id: 'd1', name: 'Ceviche', description: 'Rico', price: 18, category: 'main', available: true, imageUrl: LEGACY };

// Rendering full MUI pages can exceed the default 5 s on slow CI machines
vi.setConfig({ testTimeout: 20_000 });

let root: Root;

const render = async (element: ReactElement) => {
  const container = document.body.appendChild(document.createElement('div'));
  root = createRoot(container);
  await act(async () => root.render(element));
};
const images = () => Array.from(document.querySelectorAll('img')).map((img) => img.getAttribute('src'));
const click = async (text: string) => {
  const button = Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.includes(text));
  if (!button) throw new Error(`Button not found: ${text}`);
  await act(async () => button.click());
};
const selectFile = async () => {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
  const file = new File(['x'], 'foto.jpg', { type: 'image/jpeg' });
  Object.defineProperty(input, 'files', { value: [file], configurable: true });
  await act(async () => {
    input.dispatchEvent(new Event('change', { bubbles: true }));
  });
  return file;
};

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('alert', vi.fn());
  mocks.prepareImage.mockReset().mockResolvedValue(PREPARED);
  mocks.saveCurrentMenu.mockReset().mockResolvedValue(undefined);
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
});

describe('MenuItem', () => {
  it.each([LEGACY, URL_IMAGE])('shows the dish image from %s', async (imageUrl) => {
    await render(<MenuItem item={{ ...dish, imageUrl }} categoryLabel="Principal" />);
    expect(images()).toEqual([imageUrl]);
    expect(document.body.textContent).toContain('Ceviche');
  });

  it('shows no image when the dish has none', async () => {
    await render(<MenuItem item={{ ...dish, imageUrl: undefined }} categoryLabel="Principal" />);
    expect(images()).toEqual([]);
  });
});

describe('BrandManager', () => {
  it('previews the selected logo and saves it', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    await render(<BrandManager restaurant={restaurant} saveRestaurantSettings={save} />);
    expect(images()).toContain(LEGACY);

    const file = await selectFile();
    expect(mocks.prepareImage).toHaveBeenCalledWith(file);
    expect(images()).toContain(PREPARED);

    await click('Guardar');
    expect(save).toHaveBeenCalledOnce();
    expect(save.mock.calls[0][5]).toBe(PREPARED);
  });

  it('keeps the current logo and explains why a file was rejected', async () => {
    mocks.prepareImage.mockRejectedValue(new Error('Imagen dañada'));
    await render(<BrandManager restaurant={restaurant} saveRestaurantSettings={vi.fn()} />);
    await selectFile();
    expect(alert).toHaveBeenCalledWith('Imagen dañada');
    expect(images()).toContain(LEGACY);
  });
});

describe('BrandManager upload errors', () => {
  it('shows the reason when the logo cannot be uploaded', async () => {
    const save = vi.fn().mockRejectedValue(new Error('Supabase Storage no está configurado.'));
    await render(<BrandManager restaurant={restaurant} saveRestaurantSettings={save} />);
    await click('Guardar');
    expect(alert).toHaveBeenCalledWith(expect.stringContaining('Supabase Storage no está configurado.'));
  });
});

describe('AdminPage dish form', () => {
  const menu: DailyMenu = { id: 'lunes', day: 'lunes', restaurantId: 'rest_1', items: [dish] };

  const openEditDialog = async () => {
    mocks.viewModel = {
      user: { uid: '1', email: 'a@b.c', restaurantId: 'rest_1', role: 'admin' },
      restaurant,
      loadingSession: false,
      loadingAction: false,
      loadingMenu: false,
      error: null,
      selectedDay: 'lunes',
      selectedMenu: menu,
      setSelectedDay: vi.fn(),
      login: vi.fn(),
      register: vi.fn(),
      logout: vi.fn(),
      saveCurrentMenu: mocks.saveCurrentMenu,
      saveRestaurantSettings: vi.fn(),
      clearError: vi.fn(),
    };
    await render(<MemoryRouter><AdminPage /></MemoryRouter>);
    const edit = document.querySelector('[data-testid="EditIcon"]')!.closest('button')!;
    await act(async () => edit.click());
  };

  it('saves the dish with the prepared image', async () => {
    await openEditDialog();
    const file = await selectFile();
    expect(mocks.prepareImage).toHaveBeenCalledWith(file);
    await click('Aplicar Cambios');
    expect(mocks.saveCurrentMenu).toHaveBeenCalledWith([expect.objectContaining({ id: 'd1', imageUrl: PREPARED })]);
  });

  it('shows the reason when the image cannot be uploaded', async () => {
    mocks.saveCurrentMenu.mockRejectedValue(new Error('Supabase Storage no está configurado.'));
    await openEditDialog();
    await selectFile();
    await click('Aplicar Cambios');
    expect(alert).toHaveBeenCalledWith(expect.stringContaining('Supabase Storage no está configurado.'));
  });

  it('keeps the previous image when the file is rejected', async () => {
    mocks.prepareImage.mockRejectedValue(new Error('Imagen dañada'));
    await openEditDialog();
    await selectFile();
    expect(alert).toHaveBeenCalledWith('Imagen dañada');
    await click('Aplicar Cambios');
    expect(mocks.saveCurrentMenu).toHaveBeenCalledWith([expect.objectContaining({ imageUrl: LEGACY })]);
  });
});
