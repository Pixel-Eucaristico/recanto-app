import { NextResponse } from 'next/server';

export interface EnvHealthDeps {
  loadEnv: () => Promise<Record<string, unknown>>;
  isAdmin: () => Promise<boolean>;
}

export async function handleEnvHealthGet(deps: EnvHealthDeps) {
  let env: Record<string, unknown> | null = null;
  let validationError: string | null = null;

  try {
    env = await deps.loadEnv();
  } catch (err) {
    validationError = err instanceof Error ? err.message : String(err);
    console.error('[env/health]', validationError);
  }

  const admin = await deps.isAdmin();

  if (validationError || !env) {
    return NextResponse.json({ valid: false, error: validationError }, { status: 500 });
  }

  if (!admin) {
    return NextResponse.json({ valid: true });
  }

  const serverVars = {
    FIREBASE_PROJECT_ID: env.FIREBASE_PROJECT_ID ? '(definido)' : '(vazio)',
    FIREBASE_CLIENT_EMAIL: env.FIREBASE_CLIENT_EMAIL ? '(definido)' : '(vazio)',
    FIREBASE_PRIVATE_KEY: env.FIREBASE_PRIVATE_KEY ? '(definido)' : '(vazio)',
    R2_ACCOUNT_ID: env.R2_ACCOUNT_ID ? '(definido)' : '(vazio)',
    R2_ACCESS_KEY_ID: env.R2_ACCESS_KEY_ID ? '(definido)' : '(vazio)',
    R2_SECRET_ACCESS_KEY: env.R2_SECRET_ACCESS_KEY ? '(definido)' : '(vazio)',
    R2_BUCKET_NAME: env.R2_BUCKET_NAME ? '(definido)' : '(vazio)',
    GOOGLE_CLIENT_ID: env.GOOGLE_CLIENT_ID ? '(definido)' : '(não definido)',
    GOOGLE_CLIENT_SECRET: env.GOOGLE_CLIENT_SECRET ? '(definido)' : '(não definido)',
    GOOGLE_REDIRECT_URI: env.GOOGLE_REDIRECT_URI ? '(definido)' : '(não definido)',
  };
  const clientVars = {
    NEXT_PUBLIC_FIREBASE_API_KEY: env.NEXT_PUBLIC_FIREBASE_API_KEY ? '(definido)' : '(vazio)',
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN: env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN
      ? '(definido)'
      : '(vazio)',
    NEXT_PUBLIC_FIREBASE_PROJECT_ID: env.NEXT_PUBLIC_FIREBASE_PROJECT_ID ? '(definido)' : '(vazio)',
    NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET: env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET
      ? '(definido)'
      : '(vazio)',
    NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID: env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID
      ? '(definido)'
      : '(vazio)',
    NEXT_PUBLIC_FIREBASE_APP_ID: env.NEXT_PUBLIC_FIREBASE_APP_ID ? '(definido)' : '(vazio)',
    NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID: env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID
      ? '(definido)'
      : '(não definido)',
    NEXT_PUBLIC_FIREBASE_DATABASE_URL: env.NEXT_PUBLIC_FIREBASE_DATABASE_URL
      ? '(definido)'
      : '(não definido)',
    NEXT_PUBLIC_R2_PUBLIC_URL: env.NEXT_PUBLIC_R2_PUBLIC_URL ? '(definido)' : '(vazio)',
    NEXT_PUBLIC_APP_URL: env.NEXT_PUBLIC_APP_URL ? '(definido)' : '(não definido)',
    NEXT_PUBLIC_MEDIA_MAX_MB: String(env.NEXT_PUBLIC_MEDIA_MAX_MB),
    NEXT_PUBLIC_ACL_DEBUG: String(env.NEXT_PUBLIC_ACL_DEBUG ?? 'false'),
  };

  return NextResponse.json({ valid: true, server: serverVars, client: clientVars });
}
