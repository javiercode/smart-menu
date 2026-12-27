import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { MENU_TEMPLATES, createMenuTheme, getMenuTemplate } from '../features/menu/templates/menuTemplates';
import { MenuHeader } from '../features/menu/components/MenuHeader';
import { MenuList } from '../features/menu/components/MenuList';
import { BrandManager } from '../components/BrandManager';
import { MenuPreview } from '../components/BrandManager/MenuPreview';
import { TemplateSelector } from '../components/BrandManager/TemplateSelector';
import { MenuPage } from '../pages/MenuPage';
import { useAdminViewModel } from '../features/admin/hooks/useAdminViewModel';
import type { MenuItem, Restaurant, UserProfile } from '../core/types';

const mocks = vi.hoisted(() => ({
  getRestaurant: vi.fn(),
  getRestaurantBySlug: vi.fn(),
  getMenuByDay: vi.fn(),
  saveRestaurant: vi.fn(),
  onAuthStateChanged: vi.fn(),
}));

vi.mock('../core/firebase/config', () => ({ isFirebaseConfigured: true, auth: null, db: null }));
vi.mock('../services/MenuService', () => ({ MenuService: mocks }));
vi.mock('../services/AuthService', () => ({
  AuthService: { onAuthStateChanged: mocks.onAuthStateChanged },
  generateSlug: (value: string) => value,
}));

const restaurant: Restaurant = { id: 'rest_1', slug: 'demo', name: 'Demo', email: 'a@b.c', primaryColor: '#9e0a0a' };
const dish = (id: string, category: MenuItem['category']): MenuItem => ({
  id, category, name: `Plato ${id}`, description: '', price: 10, available: true,
});
const DISHES = [dish('a', 'drink'), dish('b', 'starter'), dish('c', 'starter')];
const LABELS = { starter: 'Entradas', drink: 'Bebidas' };

// Rendering full MUI pages can exceed the default 5 s on slow CI machines
vi.setConfig({ testTimeout: 20_000 });

let root: Root;
const render = async (element: ReactElement) => {
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root.render(element));
};
const radio = (name: string) =>
  Array.from(document.querySelectorAll<HTMLElement>('[role="radio"]')).find((r) => r.textContent?.includes(name))!;
const sectionTitles = () => Array.from(document.querySelectorAll('.menu-section-title')).map((t) => t.textContent);

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('alert', vi.fn());
  vi.clearAllMocks();
  mocks.getMenuByDay.mockResolvedValue({ id: 'lunes', day: 'lunes', restaurantId: 'rest_1', items: DISHES });
});

afterEach(async () => {
  await act(async () => root?.unmount());
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
});

describe('menuTemplates', () => {
  it('getMenuTemplate falls back to the classic design', () => {
    expect(getMenuTemplate('cafe').id).toBe('cafe');
    expect(getMenuTemplate(undefined).id).toBe('clasica');
    expect(getMenuTemplate('unknown').id).toBe('clasica');
  });

  it('createMenuTheme combines the template with the brand colors', () => {
    const theme = createMenuTheme({ primaryColor: '#9e0a0a', template: 'nocturna' });
    expect(theme.palette.mode).toBe('dark');
    expect(theme.palette.primary.main).toBe('#9e0a0a');
    expect(createMenuTheme({ template: 'trattoria' }).typography.h3.fontFamily).toContain('Playfair');
  });

  it('createMenuTheme keeps the original look without a restaurant', () => {
    const { palette } = createMenuTheme(null);
    expect([palette.mode, palette.primary.main, palette.background.default]).toEqual(['light', '#1976d2', '#f4f6f8']);
  });
});

describe('MenuHeader', () => {
  it('shows the name, and the logo only when there is one', async () => {
    await render(<><MenuHeader name="Uno" logoUrl="https://cdn.test/l.webp" /><MenuHeader name="Dos" /></>);
    expect(Array.from(document.querySelectorAll('h1')).map((h) => h.textContent)).toEqual(['Uno', 'Dos']);
    expect(document.querySelectorAll('img')).toHaveLength(1);
  });
});

describe('MenuList', () => {
  it('groups dishes by category in menu order and skips empty ones', async () => {
    await render(<MenuList items={DISHES} categoryTranslations={LABELS} grouped />);
    expect(sectionTitles()).toEqual(['Entradas', 'Bebidas']);
    expect(document.querySelectorAll('.menu-item-card')).toHaveLength(3);
  });

  it('keeps a single grid by default', async () => {
    await render(<MenuList items={DISHES} categoryTranslations={LABELS} />);
    expect(sectionTitles()).toEqual([]);
    expect(document.querySelectorAll('.menu-item-card')).toHaveLength(3);
  });
});

describe('TemplateSelector', () => {
  it('lists every template, marks the current one and reports the choice', async () => {
    const onChange = vi.fn();
    await render(<TemplateSelector value="cafe" onChange={onChange} />);
    expect(document.querySelectorAll('[role="radio"]')).toHaveLength(MENU_TEMPLATES.length);
    expect(radio('Café').getAttribute('aria-checked')).toBe('true');
    expect(radio('Nocturna').getAttribute('aria-checked')).toBe('false');
    await act(async () => radio('Nocturna').click());
    expect(onChange).toHaveBeenCalledWith('nocturna');
  });
});

describe('MenuPreview', () => {
  it.each(MENU_TEMPLATES)('renders the $id template', async ({ id, grouped }) => {
    await render(<MenuPreview name="" logoUrl="" primaryColor="" secondaryColor="" template={id} />);
    expect(document.querySelector(`.menu-template--${id}`)).not.toBeNull();
    expect(document.body.textContent).toContain('Tu Restaurante');
    expect(sectionTitles().length > 0).toBe(grouped);
  });
});

describe('BrandManager template', () => {
  it('updates the preview and saves the selected template', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    await render(<BrandManager restaurant={restaurant} saveRestaurantSettings={save} />);
    expect(document.querySelector('.menu-template--clasica')).not.toBeNull();
    await act(async () => radio('Trattoria').click());
    expect(document.querySelector('.menu-template--trattoria')).not.toBeNull();
    const button = Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.includes('Guardar'))!;
    await act(async () => button.click());
    expect(save.mock.calls[0][6]).toBe('trattoria');
  });
});

describe('useAdminViewModel.saveRestaurantSettings', () => {
  it('stores the template and keeps the current one when it is omitted', async () => {
    const user: UserProfile = { uid: '1', email: 'a@b.c', restaurantId: 'rest_1', role: 'admin' };
    mocks.getRestaurant.mockResolvedValue({ ...restaurant, template: 'cafe' });
    mocks.onAuthStateChanged.mockImplementation((callback: (u: UserProfile) => void) => {
      callback(user);
      return () => {};
    });
    let save: ReturnType<typeof useAdminViewModel>['saveRestaurantSettings'];
    const Probe = () => {
      save = useAdminViewModel().saveRestaurantSettings;
      return null;
    };
    await render(<Probe />);
    await act(async () => save('Demo', '#000000', '#ffffff', true, 'demo', ''));
    expect(mocks.saveRestaurant.mock.calls[0][0].template).toBe('cafe');
    await act(async () => save('Demo', '#000000', '#ffffff', true, 'demo', '', 'nocturna'));
    expect(mocks.saveRestaurant.mock.calls[1][0].template).toBe('nocturna');
  });
});

describe('MenuPage template', () => {
  it.each([
    ['nocturna', 'nocturna', 2],
    [undefined, 'clasica', 0],
  ] as const)('template %s renders as %s', async (template, expected, sections) => {
    mocks.getRestaurantBySlug.mockResolvedValue({ ...restaurant, template });
    await render(
      <MemoryRouter initialEntries={['/menu/demo']}>
        <Routes><Route path="/menu/:slug" element={<MenuPage />} /></Routes>
      </MemoryRouter>
    );
    expect(document.querySelector(`.menu-template--${expected}`)).not.toBeNull();
    expect(sectionTitles()).toHaveLength(sections);
  });
});
