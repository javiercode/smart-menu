import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { AdminPage } from '../pages/AdminPage';
import type { Restaurant, UserProfile } from '../core/types';

type AuthCallback = (user: UserProfile | null, error?: string) => Promise<void>;

const mocks = vi.hoisted(() => ({
  emit: undefined as unknown,
  signIn: vi.fn(),
  signUp: vi.fn(),
  signOut: vi.fn(),
  completeRegistration: vi.fn(),
  getRestaurant: vi.fn(),
  getMenuByDay: vi.fn(),
}));

vi.mock('../core/firebase/config', () => ({ isFirebaseConfigured: true, auth: null, db: null }));
vi.mock('../services/MenuService', () => ({ MenuService: mocks }));
vi.mock('../services/AuthService', () => ({
  AuthService: { ...mocks, onAuthStateChanged: (callback: unknown) => { mocks.emit = callback; return () => {}; } },
}));

const UNLINKED: UserProfile = { uid: 'u1', email: 'nuevo@b.c', role: 'admin' };
const LINKED: UserProfile = { ...UNLINKED, restaurantId: 'rest_u1' };
const RESTAURANT: Restaurant = { id: 'rest_u1', slug: 'mi-local', name: 'Mi Local', email: 'nuevo@b.c' };

vi.setConfig({ testTimeout: 20_000 });

let root: Root;
const start = async (user: UserProfile | null, error?: string) => {
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root.render(<MemoryRouter><AdminPage /></MemoryRouter>));
  await emit(user, error);
};
const emit = (user: UserProfile | null, error?: string) => act(async () => (mocks.emit as AuthCallback)(user, error));
const text = () => document.body.textContent ?? '';
const modalOpen = () => text().includes('Completa tu registro');
const panelOpen = () => text().includes('Ver Menú Público');
const button = (label: string) => Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.includes(label))!;
const fill = async (input: HTMLInputElement, value: string) =>
  act(async () => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
const submit = () => act(async () => {
  document.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
});
const submitModal = async () => {
  await fill(document.querySelector('input[name="restaurantName"]')!, ' Mi Local ');
  await fill(document.querySelector('input[name="inviteCode"]')!, ' OK ');
  await submit();
};

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('alert', vi.fn());
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.resetAllMocks();
  mocks.getRestaurant.mockResolvedValue(RESTAURANT);
  mocks.getMenuByDay.mockResolvedValue(null);
});

afterEach(async () => {
  await act(async () => root.unmount());
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Account without restaurant', () => {
  it('asks to complete the registration and then opens the panel', async () => {
    mocks.completeRegistration.mockResolvedValue(LINKED);
    await start(UNLINKED);
    expect(modalOpen()).toBe(true);
    expect(text()).toContain('nuevo@b.c');
    expect(panelOpen()).toBe(false);

    await submitModal();
    expect(mocks.completeRegistration).toHaveBeenCalledWith('Mi Local', 'OK');
    expect(panelOpen()).toBe(true);
    expect(text()).toContain('Mi Local');
  });

  it('also asks when the linked restaurant no longer exists', async () => {
    mocks.getRestaurant.mockResolvedValue(null);
    await start(LINKED);
    expect(modalOpen()).toBe(true);
  });

  it('shows the reason and keeps the data when it fails', async () => {
    mocks.completeRegistration.mockRejectedValue(new Error('Código de invitación inválido.'));
    await start(UNLINKED);
    await submitModal();
    expect(modalOpen()).toBe(true);
    expect(text()).toContain('Código de invitación inválido.');
    expect(document.querySelector<HTMLInputElement>('input[name="inviteCode"]')!.value).toBe(' OK ');
  });

  it('can log out from the modal', async () => {
    await start(UNLINKED);
    await act(async () => button('Cerrar sesión').click());
    expect(mocks.signOut).toHaveBeenCalledOnce();
    expect(text()).toContain('SmartMenu Admin');
  });
});

describe('Account with restaurant', () => {
  it('opens the panel directly', async () => {
    await start(LINKED);
    expect(modalOpen()).toBe(false);
    expect(panelOpen()).toBe(true);
  });

  it.each(['profile', 'restaurant'])('shows an error, not the modal, when the %s cannot be read', async (failed) => {
    mocks.getRestaurant.mockRejectedValue(new Error('offline'));
    if (failed === 'profile') await start(null, 'No se pudo cargar tu perfil.');
    else await start(LINKED);
    expect(modalOpen()).toBe(false);
    expect(panelOpen()).toBe(false);
    expect(text()).toContain('No se pudo cargar tu');
  });
});

describe('Sign-up form', () => {
  const openForm = async () => {
    await start(null);
    await act(async () => button('Registra tu restaurante').click());
  };

  it('does not flash the modal while signing up, and opens the panel with the restaurant', async () => {
    let finish: (profile: UserProfile) => void = () => {};
    mocks.signUp.mockReturnValue(new Promise((resolve) => { finish = resolve; }));
    await openForm();
    await submit();
    await emit(UNLINKED); // Firebase opens the session before the restaurant exists
    expect(modalOpen()).toBe(false);
    await act(async () => finish(LINKED));
    expect(panelOpen()).toBe(true);
    expect(text()).toContain('Mi Local');
    await emit(UNLINKED); // late read of the missing profile
    expect(modalOpen()).toBe(false);
  });

  it('offers the modal when the account was created but the restaurant was not', async () => {
    mocks.signUp.mockImplementation(async () => {
      await (mocks.emit as AuthCallback)(UNLINKED);
      throw new Error('permission-denied');
    });
    await openForm();
    await submit();
    expect(modalOpen()).toBe(true);
  });
});
