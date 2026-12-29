import type { Backend, BackendProvider } from './backend.types';

export interface BackendFactoryDeps {
  getProvider: () => BackendProvider;
  createDirectus: () => Backend;
  createFirebase: () => Backend;
}

export function createBackendWithDeps(deps: BackendFactoryDeps): Backend {
  const provider = deps.getProvider();

  if (provider === 'directus') {
    return deps.createDirectus();
  }

  return deps.createFirebase();
}
