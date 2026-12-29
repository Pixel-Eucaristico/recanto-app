import { NextResponse } from 'next/server';
import type { AdminEmailConfig } from '@/types/form-submissions';

export interface AdminRoutesDeps {
  getEmailConfig: () => Promise<AdminEmailConfig | null>;
  updateEmailConfig: (config: Partial<AdminEmailConfig>, updatedBy: string) => Promise<void>;
  getSettingsDoc: () => Promise<{
    exists: boolean;
    data?: () => Record<string, unknown> | undefined;
  }>;
  saveSettingsDoc: (data: Record<string, unknown>) => Promise<void>;
}

export async function handleEmailConfigGet(deps: Pick<AdminRoutesDeps, 'getEmailConfig'>) {
  try {
    const config = await deps.getEmailConfig();

    if (!config) {
      return NextResponse.json({
        email: '',
        name: '',
        notify_on_contact: true,
        notify_on_story: true,
      });
    }

    return NextResponse.json(config);
  } catch (error) {
    console.error('Error getting email config:', error);
    return NextResponse.json({ error: 'Failed to get email config' }, { status: 500 });
  }
}

export async function handleEmailConfigPut(
  request: Request,
  deps: Pick<AdminRoutesDeps, 'updateEmailConfig'>,
) {
  try {
    const updatedBy = 'admin';
    const config = await request.json();

    await deps.updateEmailConfig(config, updatedBy);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error updating email config:', error);
    return NextResponse.json({ error: 'Failed to update email config' }, { status: 500 });
  }
}

export async function handleSettingsPost(
  request: Request,
  deps: Pick<AdminRoutesDeps, 'saveSettingsDoc'>,
) {
  try {
    const config = await request.json();

    await deps.saveSettingsDoc({
      ...config,
      updated_at: new Date().toISOString(),
    });

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    console.error('Error saving global settings via API:', error);
    return NextResponse.json(
      {
        error: 'Failed to save settings',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 },
    );
  }
}

export async function handleSettingsGet(deps: Pick<AdminRoutesDeps, 'getSettingsDoc'>) {
  try {
    const docRef = await deps.getSettingsDoc();

    if (docRef.exists) {
      return NextResponse.json(docRef.data?.());
    }

    return NextResponse.json({
      id: 'global',
      dashboard_theme_light: 'recanto-light',
      dashboard_theme_dark: 'recanto-dark',
      updated_at: new Date().toISOString(),
    });
  } catch (error: unknown) {
    console.error('Error fetching global settings via API:', error);
    return NextResponse.json(
      {
        error: 'Failed to fetch settings',
        details: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 },
    );
  }
}

export function handleDebugEnvGet(env: Record<string, string | undefined> = process.env) {
  const privateKey = env.FIREBASE_PRIVATE_KEY || '';
  const clientEmail = env.FIREBASE_CLIENT_EMAIL || '';
  const serviceAccountKey = env.FIREBASE_SERVICE_ACCOUNT_KEY || '';

  return NextResponse.json({
    status: 'Diagnostics',
    timestamp: new Date().toISOString(),
    env: {
      FIREBASE_PROJECT_ID: env.FIREBASE_PROJECT_ID || 'MISSING',
      FIREBASE_CLIENT_EMAIL: clientEmail ? `${clientEmail.substring(0, 5)}...` : 'MISSING',
      FIREBASE_PRIVATE_KEY: {
        present: !!privateKey,
        length: privateKey.length,
        hasNewline: privateKey.includes('\n'),
        hasEscapedNewline: privateKey.includes('\\n'),
        startsWithDash: privateKey.startsWith('-----BEGIN'),
        validFormat:
          privateKey.includes('-----BEGIN PRIVATE KEY-----') &&
          privateKey.includes('-----END PRIVATE KEY-----'),
      },
      FIREBASE_SERVICE_ACCOUNT_KEY: {
        present: !!serviceAccountKey,
        length: serviceAccountKey.length,
        isJson: serviceAccountKey.startsWith('{'),
      },
      NODE_ENV: env.NODE_ENV,
    },
  });
}
