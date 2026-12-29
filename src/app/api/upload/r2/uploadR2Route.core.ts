import { NextRequest, NextResponse } from 'next/server';

export interface UploadR2Deps {
  uploadFile: (
    file: File,
    type: string,
    origin: string,
    customFileName?: string,
  ) => Promise<string>;
  deleteFile: (url: string) => Promise<void>;
  env?: Record<string, string | undefined>;
}

export async function handleUploadR2Get(env: Record<string, string | undefined> = process.env) {
  try {
    const isConfigured =
      env.R2_ACCOUNT_ID && env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY && env.R2_BUCKET_NAME;

    if (!isConfigured) {
      return NextResponse.json(
        {
          status: 'error',
          message: 'Cloudflare R2 não está configurado no servidor (.env ausente)',
        },
        { status: 503 },
      );
    }

    return NextResponse.json({ status: 'ok' });
  } catch (error: unknown) {
    return NextResponse.json(
      { status: 'error', message: error instanceof Error ? error.message : 'Erro desconhecido' },
      { status: 500 },
    );
  }
}

export async function handleUploadR2Post(
  request: NextRequest,
  deps: Pick<UploadR2Deps, 'uploadFile'>,
) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const origin = (formData.get('origin') as string) || 'cms';
    const type = (formData.get('folder') as string) || 'uploads';
    const customFileName = (formData.get('fileName') as string) || undefined;

    if (!file) {
      return NextResponse.json({ error: 'Nenhum arquivo enviado' }, { status: 400 });
    }

    const allowedTypes = ['image/', 'application/pdf', 'application/json'];
    const isAllowed = allowedTypes.some((t) => file.type.startsWith(t));

    if (!isAllowed && !file.name.endsWith('.json')) {
      return NextResponse.json({ error: 'Tipo de arquivo não permitido' }, { status: 400 });
    }

    const publicUrl = await deps.uploadFile(file, type, origin, customFileName);

    return NextResponse.json({ url: publicUrl });
  } catch (error: unknown) {
    console.error('Erro no upload para R2:', error);
    return NextResponse.json(
      { error: (error instanceof Error ? error.message : null) || 'Erro interno no upload' },
      { status: 500 },
    );
  }
}

export async function handleUploadR2Delete(
  request: NextRequest,
  deps: Pick<UploadR2Deps, 'deleteFile'>,
) {
  try {
    const { searchParams } = new URL(request.url);
    const url = searchParams.get('url');

    if (!url) {
      return NextResponse.json({ error: 'URL não fornecida' }, { status: 400 });
    }

    await deps.deleteFile(url);
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    console.error('Erro ao excluir do R2:', error);
    return NextResponse.json(
      { error: (error instanceof Error ? error.message : null) || 'Erro ao excluir arquivo' },
      { status: 500 },
    );
  }
}
