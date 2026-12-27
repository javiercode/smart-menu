/** Names of VITE_* variables holding a Supabase secret key: Vite would publish them in the bundle. */
export const findSecretEnvKeys = (env: Record<string, string>): string[] =>
  Object.keys(env).filter((name) => env[name].trim().startsWith('sb_secret_'));
