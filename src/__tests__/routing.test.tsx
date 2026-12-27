import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, useLocation } from 'react-router-dom';
import notFoundHtml from '../../public/404.html?raw';
import indexHtml from '../../index.html?raw';
import { AppRoutes } from '../App';
import { getBasename, getMenuPath, getPublicMenuUrl } from '../core/routing/routes';
import { BENEFITS, STEPS } from '../features/landing/landingContent';

const mocks = vi.hoisted(() => ({ getRestaurantBySlug: vi.fn(), getMenuByDay: vi.fn() }));

vi.mock('../core/firebase/config', () => ({ isFirebaseConfigured: true, auth: null, db: null }));
vi.mock('../services/MenuService', () => ({ MenuService: mocks }));
vi.mock('../pages/AdminPage', () => ({ AdminPage: () => <p>panel</p> }));

vi.setConfig({ testTimeout: 20_000 });

let root: Root;
const LocationProbe = () => <output>{useLocation().pathname}</output>;
const currentPath = () => document.querySelector('output')?.textContent;
const open = async (url: string) => {
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root.render(<MemoryRouter initialEntries={[url]}><AppRoutes /><LocationProbe /></MemoryRouter>));
};
const linkTargets = (text: string) =>
  Array.from(document.querySelectorAll('a')).filter((a) => a.textContent?.includes(text)).map((a) => a.getAttribute('href'));

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  mocks.getRestaurantBySlug.mockReset().mockResolvedValue({ id: 'rest_1', slug: 'demo', name: 'Demo', email: 'a@b.c' });
  mocks.getMenuByDay.mockReset().mockResolvedValue(null);
});

afterEach(async () => {
  await act(async () => root?.unmount());
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('route helpers', () => {
  it('builds menu paths and public URLs under the deploy base', () => {
    vi.stubEnv('BASE_URL', '/smart-menu/');
    expect(getBasename()).toBe('/smart-menu');
    expect(getMenuPath('café 1')).toBe('/menu/caf%C3%A9%201');
    expect(getPublicMenuUrl('demo')).toBe(`${window.location.origin}/smart-menu/menu/demo`);
  });

  it('uses an empty basename when served from the root', () => {
    vi.stubEnv('BASE_URL', '/');
    expect(getBasename()).toBe('');
  });
});

describe('AppRoutes', () => {
  it('shows the landing at / without loading any restaurant', async () => {
    await open('/');
    expect(document.querySelector('h1')?.textContent).toContain('menú digital con QR');
    for (const { title } of [...STEPS, ...BENEFITS]) expect(document.body.textContent).toContain(title);
    expect(mocks.getRestaurantBySlug).not.toHaveBeenCalled();
  });

  it('links the hero and footer to the demo menu and the admin panel', async () => {
    await open('/');
    expect(linkTargets('Ver menú demo')).toEqual(['/menu/restaurante-test', '/menu/restaurante-test']);
    expect(linkTargets('Acceder al panel')).toEqual(['/admin']);
    expect(linkTargets('Panel de Control')).toEqual(['/admin']);
  });

  it.each([
    ['/menu/restaurante-test', 'restaurante-test'],
    ['/menu/otro-local', 'otro-local'],
    ['/?r=qr-impreso', 'qr-impreso'],
  ])('%s loads the menu of %s', async (url, slug) => {
    await open(url);
    expect(currentPath()).toBe(`/menu/${slug}`);
    expect(mocks.getRestaurantBySlug).toHaveBeenCalledWith(slug);
    expect(linkTargets('Ver menú demo')).toEqual([]);
  });

  it('opens the admin panel and sends unknown paths to the landing', async () => {
    await open('/admin');
    expect(document.body.textContent).toContain('panel');
    await act(async () => root.unmount());
    await open('/no-existe/x');
    expect(currentPath()).toBe('/');
  });
});

describe('GitHub Pages redirect (404.html + index.html)', () => {
  const inlineScript = (html: string) => /<script(?: type="text\/javascript")?>([\s\S]*?)<\/script>/.exec(html)![1];
  const run = (html: string, window: object) => new Function('window', inlineScript(html))(window);

  it.each(['/smart-menu/menu/demo', '/smart-menu/admin', '/smart-menu/menu/demo?a=1&b=2'])('restores %s after a reload', (url) => {
    let redirected = '';
    let restored = '';
    const { origin, pathname, search } = new URL(url, 'https://x.github.io');
    run(notFoundHtml, { location: { origin, pathname, search, hash: '', replace: (to: string) => { redirected = to; } } });
    const next = new URL(redirected);
    expect(next.pathname).toBe('/smart-menu/');
    run(indexHtml, {
      location: { pathname: next.pathname, search: next.search, hash: '' },
      history: { replaceState: (_s: unknown, _t: unknown, to: string) => { restored = to; } },
    });
    expect(restored).toBe(url);
  });
});
