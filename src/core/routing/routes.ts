export const DEMO_RESTAURANT_SLUG = 'restaurante-test';

export const ROUTES = {
  home: '/',
  menu: '/menu/:slug',
  admin: '/admin',
} as const;

/** Vite base path without the trailing slash, as React Router expects it. */
export const getBasename = (): string => import.meta.env.BASE_URL.replace(/\/$/, '');

export const getMenuPath = (slug: string): string => `/menu/${encodeURIComponent(slug)}`;

/** Absolute URL that restaurants share or print as a QR code. */
export const getPublicMenuUrl = (slug: string): string =>
  `${window.location.origin}${getBasename()}${getMenuPath(slug)}`;
