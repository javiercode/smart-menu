import type { SupabaseClient } from '@supabase/supabase-js';
import { auth } from '../firebase/config';

export const IMAGE_BUCKET = 'smart-menu';

/** Only a public key may reach the browser bundle: secret and service_role keys are rejected. */
const isPublicKey = (key: string): boolean => {
  if (key.startsWith('sb_publishable_')) return true;
  try {
    const payload: unknown = JSON.parse(atob(key.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return (payload as { role?: unknown }).role === 'anon';
  } catch {
    return false;
  }
};

export const isValidSupabaseConfig = (url?: string, key?: string): boolean =>
  !!url && !!key && /^https:\/\//.test(url) && !url.includes('YOUR_PROJECT_REF') && isPublicKey(key);

let clientPromise: Promise<SupabaseClient> | null = null;

/** Loads the SDK on demand, so customers browsing a menu never download it. */
export const getSupabaseClient = async (): Promise<SupabaseClient | null> => {
  const url: string | undefined = import.meta.env.VITE_SUPABASE_URL;
  const key: string | undefined = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key || !isValidSupabaseConfig(url, key)) {
    console.error(
      'Supabase Storage no está configurado: VITE_SUPABASE_URL debe ser https://<ref>.supabase.co ' +
      'y VITE_SUPABASE_PUBLISHABLE_KEY una clave pública (sb_publishable_...).'
    );
    return null;
  }

  clientPromise ??= import('@supabase/supabase-js')
    .then(({ createClient }) =>
      createClient(url, key, {
        // Firebase stays as the identity provider; RLS reads the uid from this token
        accessToken: async () => (await auth?.currentUser?.getIdToken()) ?? null,
      })
    )
    .catch((error: unknown) => {
      clientPromise = null; // Allow a retry after a failed download
      throw error;
    });
  return clientPromise;
};
