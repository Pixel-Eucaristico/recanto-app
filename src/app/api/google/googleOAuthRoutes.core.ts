import { NextResponse } from 'next/server';
import { decodeState, encodeState } from '@/integrations/google/oauthState';
import {
  cleanEnvVar,
  resolveGoogleCallbackUri,
} from '@/integrations/google-calendar/GoogleCalendarService.core';

export interface GmailOAuthStore {
  get: () => Promise<{ access_token?: string; refresh_token?: string; expires_at: string } | null>;
  set: (data: {
    access_token: string;
    refresh_token?: string;
    expires_at: string;
    updated_at: string;
  }) => Promise<void>;
  delete: () => Promise<void>;
}

export async function handleGmailAuthGet(
  reqUrl: string,
  deps: {
    verifySession: () => Promise<{ uid: string } | null>;
    clientId?: string;
    callbackUri: string;
  },
) {
  const session = await deps.verifySession();
  const fallbackReturn = '/app/dashboard/admin';
  if (!session) {
    return NextResponse.redirect(
      new URL(
        `/app/login?error=session_expired&redirect=${encodeURIComponent(fallbackReturn)}`,
        reqUrl,
      ),
    );
  }

  if (!deps.clientId) {
    return NextResponse.json({ error: 'Google Client ID não configurado' }, { status: 500 });
  }

  const returnTo = new URL(reqUrl).searchParams.get('return_to') ?? fallbackReturn;
  const state = encodeState({ integration: 'gmail', uid: session.uid, returnTo });
  const scopes = [
    'https://www.googleapis.com/auth/gmail.send',
    'https://www.googleapis.com/auth/userinfo.email',
  ];

  const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  authUrl.searchParams.set('client_id', deps.clientId);
  authUrl.searchParams.set('redirect_uri', deps.callbackUri);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('scope', scopes.join(' '));
  authUrl.searchParams.set('access_type', 'offline');
  authUrl.searchParams.set('prompt', 'consent');
  authUrl.searchParams.set('state', state);

  return NextResponse.redirect(authUrl.toString());
}

export async function handleGmailCallbackGet(
  reqUrl: string,
  deps: {
    appUrl: string;
    clientId?: string;
    clientSecret?: string;
    fetchFn?: typeof fetch;
    saveTokens: GmailOAuthStore['set'];
    nowMs?: () => number;
  },
) {
  const parsed = new URL(reqUrl);
  const code = parsed.searchParams.get('code');
  const error = parsed.searchParams.get('error');
  const appUrl = cleanEnvVar(deps.appUrl);

  if (error) {
    return NextResponse.redirect(`${appUrl}/app/dashboard/admin?error=gmail_auth_failed`);
  }
  if (!code) {
    return NextResponse.json({ error: 'No authorization code provided' }, { status: 400 });
  }

  try {
    const clientId = cleanEnvVar(deps.clientId);
    const clientSecret = cleanEnvVar(deps.clientSecret);
    const redirectUri = `${appUrl}/api/gmail/callback`;

    if (!clientId || !clientSecret) {
      throw new Error('Google OAuth credentials not configured');
    }

    const fetchFn = deps.fetchFn ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
    const tokenResponse = await fetchFn('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    if (!tokenResponse.ok) {
      throw new Error('Failed to exchange code for tokens');
    }

    const tokens = (await tokenResponse.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in: number;
    };
    const now = (deps.nowMs ?? Date.now)();

    await deps.saveTokens({
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      expires_at: new Date(now + tokens.expires_in * 1000).toISOString(),
      updated_at: new Date(now).toISOString(),
    });

    return NextResponse.redirect(`${appUrl}/app/dashboard/admin?gmail_connected=true`);
  } catch (err) {
    console.error('Error during Gmail OAuth callback:', err);
    const errorMessage = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.redirect(
      `${appUrl}/app/dashboard/admin?error=gmail_auth_failed&details=${encodeURIComponent(errorMessage)}`,
    );
  }
}

export async function handleGmailStatusGet(deps: {
  store: Pick<GmailOAuthStore, 'get' | 'set'>;
  clientId?: string;
  clientSecret?: string;
  fetchFn?: typeof fetch;
  nowMs?: () => number;
}) {
  try {
    const config = await deps.store.get();
    if (!config) {
      return NextResponse.json({ connected: false, message: 'Gmail not connected' });
    }

    const now = (deps.nowMs ?? Date.now)();
    const expiresAt = new Date(config.expires_at);
    const isExpired = expiresAt.getTime() < now;

    if (isExpired && config.refresh_token) {
      try {
        const fetchFn = deps.fetchFn ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
        const refreshResponse = await fetchFn('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            client_id: deps.clientId!,
            client_secret: deps.clientSecret!,
            refresh_token: config.refresh_token,
            grant_type: 'refresh_token',
          }),
        });

        if (refreshResponse.ok) {
          const tokens = (await refreshResponse.json()) as {
            access_token: string;
            expires_in: number;
          };
          const nextExpires = new Date(now + tokens.expires_in * 1000).toISOString();
          await deps.store.set({
            access_token: tokens.access_token,
            refresh_token: config.refresh_token,
            expires_at: nextExpires,
            updated_at: new Date(now).toISOString(),
          });
          return NextResponse.json({ connected: true, expires_at: nextExpires });
        }
      } catch (refreshError) {
        console.error('Failed to refresh token:', refreshError);
      }
    }

    return NextResponse.json({
      connected: !isExpired,
      expires_at: config.expires_at,
      needs_refresh: isExpired,
    });
  } catch (error) {
    console.error('Error checking Gmail status:', error);
    return NextResponse.json({ error: 'Failed to check Gmail status' }, { status: 500 });
  }
}

export async function handleGmailStatusDelete(deps: Pick<GmailOAuthStore, 'delete'>) {
  try {
    await deps.delete();
    return NextResponse.json({ connected: false, message: 'Gmail disconnected successfully' });
  } catch (error) {
    console.error('Error disconnecting Gmail:', error);
    return NextResponse.json({ error: 'Failed to disconnect Gmail' }, { status: 500 });
  }
}

export async function handleGoogleCallbackGet(
  reqUrl: string,
  deps: {
    getYouTubeTokensFromCode: (code: string) => Promise<unknown>;
    saveYouTubeTokens: (uid: string, tokens: unknown) => Promise<void>;
    getCalendarTokensFromCode: (code: string) => Promise<unknown>;
    saveCalendarConfig: (uid: string, config: Record<string, unknown>) => Promise<void>;
    saveGmailTokens: GmailOAuthStore['set'];
    clientId?: string;
    clientSecret?: string;
    callbackUrl?: string;
    fetchFn?: typeof fetch;
    nowMs?: () => number;
  },
) {
  const parsed = new URL(reqUrl);
  const { searchParams, origin } = parsed;
  const code = searchParams.get('code');
  const stateRaw = searchParams.get('state');
  const oauthError = searchParams.get('error');

  const state = stateRaw ? decodeState(stateRaw) : null;
  const fallback = new URL('/app/dashboard', origin);
  const returnUrl = state?.returnTo ? new URL(state.returnTo, origin) : fallback;

  if (oauthError) {
    returnUrl.searchParams.set('oauth_error', oauthError);
    return NextResponse.redirect(returnUrl);
  }
  if (!state || !code) {
    returnUrl.searchParams.set('oauth_error', 'invalid_state');
    return NextResponse.redirect(returnUrl);
  }

  try {
    switch (state.integration) {
      case 'youtube': {
        const tokens = await deps.getYouTubeTokensFromCode(code);
        await deps.saveYouTubeTokens(state.uid, tokens);
        returnUrl.searchParams.set('youtube_connected', '1');
        return NextResponse.redirect(returnUrl);
      }

      case 'calendar': {
        const tokens = await deps.getCalendarTokensFromCode(code);
        await deps.saveCalendarConfig(state.uid, {
          userId: state.uid,
          tokens,
          syncEnabled: false,
        });
        returnUrl.searchParams.set('calendar_connected', '1');
        return NextResponse.redirect(returnUrl);
      }

      case 'gmail': {
        if (!deps.clientId || !deps.clientSecret) {
          throw new Error('Google OAuth credentials missing');
        }
        const callbackUrl = deps.callbackUrl ?? resolveGoogleCallbackUri({});
        const fetchFn = deps.fetchFn ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
        const tokenRes = await fetchFn('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            code,
            client_id: deps.clientId,
            client_secret: deps.clientSecret,
            redirect_uri: callbackUrl,
            grant_type: 'authorization_code',
          }),
        });
        if (!tokenRes.ok) throw new Error('Failed to exchange Gmail code for tokens');
        const tokens = (await tokenRes.json()) as {
          access_token: string;
          refresh_token?: string;
          expires_in: number;
        };
        const now = (deps.nowMs ?? Date.now)();
        await deps.saveGmailTokens({
          access_token: tokens.access_token,
          refresh_token: tokens.refresh_token,
          expires_at: new Date(now + tokens.expires_in * 1000).toISOString(),
          updated_at: new Date(now).toISOString(),
        });
        returnUrl.searchParams.set('gmail_connected', '1');
        return NextResponse.redirect(returnUrl);
      }

      default:
        returnUrl.searchParams.set('oauth_error', 'unsupported_integration');
        return NextResponse.redirect(returnUrl);
    }
  } catch (err) {
    console.error('[Google Callback] error:', err);
    returnUrl.searchParams.set('oauth_error', 'auth_failed');
    return NextResponse.redirect(returnUrl);
  }
}
