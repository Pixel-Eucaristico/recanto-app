import type { BackendProvider } from './backend.types';

const DEFAULT_PROVIDER: BackendProvider = 'firebase';

export function getBackendProvider(
  env: Record<string, string | undefined> = process.env,
  isServer: boolean = typeof window === 'undefined',
): BackendProvider {
  const value = isServer ? env.BACKEND_PROVIDER : env.NEXT_PUBLIC_BACKEND_PROVIDER;

  if (value === 'directus' || value === 'firebase') {
    return value;
  }

  return DEFAULT_PROVIDER;
}
