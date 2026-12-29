import { isWhitelistedAdmin, parseAdminWhitelist } from '@/config/admin-whitelist';
import {
  AVAILABLE_FEATURES,
  DEFAULT_ROLE_PERMISSIONS,
  FEATURE_CATEGORIES,
  FEATURES_INFO,
  getFeatureInfo,
  getFeaturesByCategory,
} from '@/config/permissions';
import { DEFAULT_ROLE_PERMISSIONS as ROLE_PERMS } from '@/config/rolePermissions';

describe('config/admin-whitelist', () => {
  it('parses comma-separated entries trimming whitespace and ignoring empties', () => {
    expect(parseAdminWhitelist(undefined)).toEqual([]);
    expect(parseAdminWhitelist('')).toEqual([]);
    expect(parseAdminWhitelist(' a@b.com , , uid-123 , ')).toEqual(['a@b.com', 'uid-123']);
  });

  it('authorizes by email or uid when whitelist is non-empty and denies otherwise', () => {
    const whitelist = ['admin@recanto.org.br', 'uid-admin-1'];
    expect(isWhitelistedAdmin('admin@recanto.org.br', null, whitelist)).toBe(true);
    expect(isWhitelistedAdmin('other@recanto.org.br', 'uid-admin-1', whitelist)).toBe(true);
    expect(isWhitelistedAdmin('other@recanto.org.br', 'uid-other', whitelist)).toBe(false);
    expect(isWhitelistedAdmin('admin@recanto.org.br', 'uid-admin-1', [])).toBe(false);
    expect(isWhitelistedAdmin(null, null, whitelist)).toBe(false);
  });
});

describe('config/permissions & rolePermissions & featuresInfo', () => {
  it('exposes consistent default permissions across all defined roles', () => {
    expect(DEFAULT_ROLE_PERMISSIONS).toBe(ROLE_PERMS);
    expect(DEFAULT_ROLE_PERMISSIONS.admin).toEqual(['*']);
    expect(DEFAULT_ROLE_PERMISSIONS.missionario).toContain('review:formation');
    expect(DEFAULT_ROLE_PERMISSIONS.recantiano).toContain('complete:formation');
    expect(DEFAULT_ROLE_PERMISSIONS.visitante).toEqual([
      'read:public_content',
      'read:public_calendar',
    ]);
  });

  it('looks up feature metadata and groups features by category', () => {
    expect(AVAILABLE_FEATURES.length).toBe(FEATURES_INFO.length);
    expect(getFeatureInfo('*')).toMatchObject({ id: '*', category: 'admin' });
    expect(getFeatureInfo('unknown:feature')).toBeUndefined();

    const grouped = getFeaturesByCategory();
    for (const key of Object.keys(FEATURE_CATEGORIES)) {
      if (key === 'special') continue;
      expect(Array.isArray(grouped[key])).toBe(true);
    }
    expect(Object.values(grouped).flat()).toHaveLength(FEATURES_INFO.length);
  });
});

describe('config/env', () => {
  it('loads env cleanly when SKIP_ENV_VALIDATION=true and validates schema when false', async () => {
    const prevEnv = { ...process.env };
    try {
      await jest.isolateModulesAsync(async () => {
        process.env.SKIP_ENV_VALIDATION = 'true';
        process.env.NEXT_PUBLIC_BACKEND_PROVIDER = 'firebase';
        const mod = await import('@/config/env');
        expect(mod.env).toBeDefined();
        expect(mod.env.NEXT_PUBLIC_BACKEND_PROVIDER).toBe('firebase');
      });

      await jest.isolateModulesAsync(async () => {
        process.env.SKIP_ENV_VALIDATION = 'false';
        process.env.FIREBASE_PROJECT_ID = 'proj-1';
        process.env.FIREBASE_CLIENT_EMAIL = 'sa@proj-1.iam.gserviceaccount.com';
        process.env.FIREBASE_PRIVATE_KEY = 'x'.repeat(120);
        process.env.R2_ACCOUNT_ID = 'acc';
        process.env.R2_ACCESS_KEY_ID = 'key';
        process.env.R2_SECRET_ACCESS_KEY = 'sec';
        process.env.R2_BUCKET_NAME = 'bucket';
        process.env.GOOGLE_OAUTH_CALLBACK_URL = 'http://localhost:3000/api/google/callback';
        process.env.NEXT_PUBLIC_BACKEND_PROVIDER = 'firebase';
        process.env.NEXT_PUBLIC_FIREBASE_API_KEY = 'api-key';
        process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN = 'proj-1.firebaseapp.com';
        process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID = 'proj-1';
        process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET = 'proj-1.appspot.com';
        process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID = '123456';
        process.env.NEXT_PUBLIC_FIREBASE_APP_ID = '1:123456:web:abcdef1234';
        process.env.NEXT_PUBLIC_R2_PUBLIC_URL = 'https://cdn.example.com';
        process.env.NEXT_PUBLIC_APP_URL = 'http://localhost:3000';
        const mod = await import('@/config/env');
        expect(mod.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID).toBe('proj-1');
        expect(mod.env.NEXT_PUBLIC_MEDIA_MAX_MB).toBe(10);
      });

      await jest.isolateModulesAsync(async () => {
        process.env.SKIP_ENV_VALIDATION = 'false';
        process.env.GOOGLE_OAUTH_CALLBACK_URL = 'https://localhost:3000/wrong';
        process.env.NEXT_PUBLIC_APP_URL = 'https://localhost:3000';
        const origErr = console.error;
        console.error = () => {};
        try {
          await expect(import('@/config/env')).rejects.toThrow('Variáveis de ambiente inválidas');
        } finally {
          console.error = origErr;
        }
      });
    } finally {
      process.env = prevEnv;
    }
  });
});
