import { NextResponse } from 'next/server';
import type {
  YouTubeTokens,
  YouTubeVideoSummary,
} from '@/integrations/google-youtube/GoogleYouTubeService.core';

export interface YouTubeRoutesDeps {
  verifySession: () => Promise<{ uid: string } | null>;
  getAuthUrl: (uid: string, returnTo: string) => string;
  deleteTokens: (uid: string) => Promise<void>;
  getTokens: (uid: string) => Promise<YouTubeTokens | null>;
  getVideoMetadata: (
    uid: string,
    id: string,
  ) => Promise<{
    id: string;
    title: string;
    durationSeconds: number;
    privacyStatus: string;
  } | null>;
  createResumableSession: (
    uid: string,
    input: { title: string; description?: string; fileSize: number; mimeType: string },
  ) => Promise<string>;
  listMyVideos: (uid: string, opts?: { maxResults?: number }) => Promise<YouTubeVideoSummary[]>;
}

export async function handleYouTubeAuthGet(
  reqUrl: string,
  deps: Pick<YouTubeRoutesDeps, 'verifySession' | 'getAuthUrl'>,
) {
  const session = await deps.verifySession();
  const fallbackReturn = '/app/dashboard/admin/formation';
  if (!session) {
    return NextResponse.redirect(
      new URL(
        `/app/login?error=session_expired&redirect=${encodeURIComponent(fallbackReturn)}`,
        reqUrl,
      ),
    );
  }
  const returnTo = new URL(reqUrl).searchParams.get('return_to') ?? fallbackReturn;
  const authUrl = deps.getAuthUrl(session.uid, returnTo);
  return NextResponse.redirect(authUrl);
}

export async function handleYouTubeDisconnectPost(
  deps: Pick<YouTubeRoutesDeps, 'verifySession' | 'deleteTokens'>,
) {
  const session = await deps.verifySession();
  if (!session) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

  await deps.deleteTokens(session.uid);
  return NextResponse.json({ ok: true });
}

export async function handleYouTubeMetadataGet(
  reqUrl: string,
  deps: Pick<YouTubeRoutesDeps, 'verifySession' | 'getVideoMetadata'>,
) {
  const session = await deps.verifySession();
  if (!session) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

  const id = new URL(reqUrl).searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'id obrigatório' }, { status: 400 });

  try {
    const meta = await deps.getVideoMetadata(session.uid, id);
    if (!meta) return NextResponse.json({ error: 'Vídeo não encontrado' }, { status: 404 });
    return NextResponse.json(meta);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erro desconhecido';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function handleYouTubeStatusGet(
  deps: Pick<YouTubeRoutesDeps, 'verifySession' | 'getTokens'>,
) {
  const session = await deps.verifySession();
  if (!session) return NextResponse.json({ connected: false }, { status: 401 });

  const tokens = await deps.getTokens(session.uid);
  return NextResponse.json({
    connected: !!tokens?.refresh_token,
    expires_at: tokens?.expiry_date ?? null,
  });
}

export async function handleYouTubeUploadSessionPost(
  request: Request,
  deps: Pick<YouTubeRoutesDeps, 'verifySession' | 'createResumableSession'>,
) {
  const session = await deps.verifySession();
  if (!session) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

  try {
    const body = (await request.json()) as {
      title: string;
      description?: string;
      fileSize: number;
      mimeType: string;
    };

    if (!body.title?.trim()) {
      return NextResponse.json({ error: 'Título obrigatório' }, { status: 400 });
    }
    if (!body.mimeType?.startsWith('video/')) {
      return NextResponse.json({ error: 'mimeType deve ser video/*' }, { status: 400 });
    }

    const uploadUrl = await deps.createResumableSession(session.uid, {
      title: body.title.trim(),
      description: (body.description ?? '').trim(),
      fileSize: body.fileSize,
      mimeType: body.mimeType,
    });

    return NextResponse.json({ uploadUrl });
  } catch (err) {
    console.error('[YouTube UploadSession] error:', err);
    const msg = err instanceof Error ? err.message : 'Erro desconhecido';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function handleYouTubeVideosGet(
  reqUrl: string,
  deps: Pick<YouTubeRoutesDeps, 'verifySession' | 'listMyVideos'>,
) {
  const session = await deps.verifySession();
  if (!session) return NextResponse.json({ error: 'Não autorizado' }, { status: 401 });

  const max = Number(new URL(reqUrl).searchParams.get('max') ?? 50);

  try {
    const videos = await deps.listMyVideos(session.uid, { maxResults: max });
    return NextResponse.json({ videos });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Erro desconhecido';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
