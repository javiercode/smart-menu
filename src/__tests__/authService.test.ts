import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { UserProfile } from '../core/types';

const fb = vi.hoisted(() => ({
  store: new Map<string, Record<string, unknown>>(),
  auth: { currentUser: null as { uid: string; email: string } | null },
  failOn: '',
  emit: undefined as undefined | ((user: unknown) => Promise<void>),
}));

vi.mock('../core/firebase/config', () => ({ isFirebaseConfigured: true, auth: fb.auth, db: {} }));
vi.mock('firebase/auth', () => ({
  signInWithEmailAndPassword: vi.fn(),
  createUserWithEmailAndPassword: async (_auth: unknown, email: string) => ({ user: (fb.auth.currentUser = { uid: 'u1', email }) }),
  signOut: vi.fn(),
  onAuthStateChanged: (_auth: unknown, callback: (user: unknown) => Promise<void>) => { fb.emit = callback; return () => {}; },
}));
vi.mock('firebase/firestore', () => ({
  doc: (_db: unknown, ...path: string[]) => path.join('/'),
  getDoc: async (path: string) => {
    if (fb.failOn === path) throw new Error('offline');
    return { exists: () => fb.store.has(path), data: () => fb.store.get(path) };
  },
  setDoc: async (path: string, data: object, options?: { merge: boolean }) => {
    if (fb.failOn === path) throw new Error('permission-denied');
    fb.store.set(path, { ...(options?.merge ? fb.store.get(path) : {}), ...data });
  },
}));
vi.mock('../services/MenuService', () => ({
  MenuService: {
    getRestaurant: async (id: string) => fb.store.get(`restaurants/${id}`) ?? null,
    getRestaurantBySlug: async (slug: string) => [...fb.store.values()].find((d) => d.slug === slug) ?? null,
  },
}));

import { AuthService } from '../services/AuthService';

const CODE = 'authorization_codes/OK';

beforeEach(() => {
  fb.store.clear();
  fb.store.set(CODE, { used: false, expirationDate: '2999-01-01' });
  fb.store.set('authorization_codes/USED', { used: true });
  fb.store.set('authorization_codes/OLD', { used: false, expirationDate: '2020-01-01' });
  fb.store.set('restaurants/rest_x', { id: 'rest_x', slug: 'mi-local' });
  fb.auth.currentUser = { uid: 'u1', email: 'a@b.c' };
  fb.failOn = '';
});

describe('completeRegistration', () => {
  it('creates the restaurant with a unique slug, links the profile and uses the code', async () => {
    const profile = await AuthService.completeRegistration('Mi Local', 'OK');
    expect(profile).toEqual({ uid: 'u1', email: 'a@b.c', restaurantId: 'rest_u1', role: 'admin' });
    expect(fb.store.get('restaurants/rest_u1')).toMatchObject({ name: 'Mi Local', slug: 'mi-local-1', email: 'a@b.c' });
    expect(fb.store.get('users/u1')).toEqual(profile);
    expect(fb.store.get(CODE)).toEqual({ used: true, expirationDate: '2999-01-01' });
  });

  it('links an existing restaurant without overwriting it', async () => {
    const existing = { id: 'rest_u1', slug: 'viejo', name: 'Viejo', logoUrl: 'x' };
    fb.store.set('restaurants/rest_u1', existing);
    await AuthService.completeRegistration('Otro', 'OK');
    expect(fb.store.get('restaurants/rest_u1')).toEqual(existing);
    expect(fb.store.get('users/u1')).toMatchObject({ restaurantId: 'rest_u1' });
  });

  it.each([
    ['', 'Mi Local', 'Se requiere'],
    ['NOPE', 'Mi Local', 'inválido'],
    ['USED', 'Mi Local', 'ya ha sido utilizado'],
    ['OLD', 'Mi Local', 'expirado'],
    ['OK', '!!!', 'letras o números'],
  ])('rejects code "%s" with name "%s" and writes nothing', async (code, name, message) => {
    await expect(AuthService.completeRegistration(name, code)).rejects.toThrow(message);
    expect(fb.store.has('restaurants/rest_u1')).toBe(false);
    expect(fb.store.has('users/u1')).toBe(false);
  });

  it('requires a session', async () => {
    fb.auth.currentUser = null;
    await expect(AuthService.completeRegistration('Mi Local', 'OK')).rejects.toThrow('sesión ha expirado');
  });
});

describe('signUp', () => {
  it('creates account, restaurant and profile', async () => {
    const profile = await AuthService.signUp('n@b.c', 'secret', 'Nuevo', 'OK');
    expect(profile.restaurantId).toBe('rest_u1');
    expect(fb.store.get('restaurants/rest_u1')).toMatchObject({ name: 'Nuevo', slug: 'nuevo', email: 'n@b.c' });
    expect(fb.store.get(CODE)).toMatchObject({ used: true });
  });

  it('can be finished with the same code when it was interrupted', async () => {
    fb.failOn = 'users/u1';
    await expect(AuthService.signUp('n@b.c', 'secret', 'Nuevo', 'OK')).rejects.toThrow('permission-denied');
    fb.failOn = '';
    await AuthService.completeRegistration('Nuevo', 'OK');
    expect(fb.store.get('users/u1')).toMatchObject({ restaurantId: 'rest_u1' });
  });
});

describe('onAuthStateChanged', () => {
  const listen = async () => {
    const callback = vi.fn<(user: UserProfile | null, error?: string) => void>();
    AuthService.onAuthStateChanged(callback);
    await fb.emit!(fb.auth.currentUser);
    return callback;
  };

  it('reports an account without profile as unlinked', async () => {
    expect(await listen()).toHaveBeenCalledWith({ uid: 'u1', email: 'a@b.c', role: 'admin' });
  });

  it('reports a read failure as an error, not as an unlinked account', async () => {
    fb.failOn = 'users/u1';
    expect(await listen()).toHaveBeenCalledWith(null, expect.stringContaining('No se pudo cargar tu perfil'));
  });
});
