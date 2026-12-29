import type { Backend } from './backend.types';
import { getBackendProvider } from './backend.config';
import { createDirectusBackend } from '@/infrastructure/directus/DirectusBackend';
import { createFirebaseBackend } from '@/infrastructure/firebase/FirebaseBackend';
import { createBackendWithDeps, type BackendFactoryDeps } from './backendFactory.core';

export type { BackendFactoryDeps };

const defaultDeps: BackendFactoryDeps = {
  getProvider: () => getBackendProvider(),
  createDirectus: createDirectusBackend,
  createFirebase: createFirebaseBackend,
};

export function createBackend(deps: BackendFactoryDeps = defaultDeps): Backend {
  return createBackendWithDeps(deps);
}
