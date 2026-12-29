import { NextResponse } from 'next/server';

export interface AnimationItem {
  id: string;
  name: string;
  file: string | null;
  filename?: string;
  isR2?: boolean;
}

export interface AnimationsListDeps {
  readLocalFiles: () => Promise<string[]>;
  listR2Files: () => Promise<string[]>;
  deleteR2File: (url: string) => Promise<void>;
}

export interface AnimationProxyDeps {
  readLocalFile: (filename: string) => Promise<string | null>;
  fetchRemote: (
    url: string,
  ) => Promise<{ ok: boolean; statusText: string; json: () => Promise<unknown> }>;
}

export interface AnimationUploadDeps {
  uploadFile: (file: File, type: string, origin: string) => Promise<string>;
}

export function formatAnimationName(filename: string): string {
  return filename
    .replace('.json', '')
    .replace(/^\d+[-_]/, '')
    .split(/[-_]/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export async function handleAnimationsListGet(
  deps: Pick<AnimationsListDeps, 'readLocalFiles' | 'listR2Files'>,
) {
  try {
    let localAnimations: AnimationItem[] = [];
    try {
      const files = await deps.readLocalFiles();
      localAnimations = files
        .filter((file) => file.endsWith('.json'))
        .map((file) => ({
          id: file,
          name: formatAnimationName(file),
          file,
        }));
    } catch (e) {
      console.warn('Falha ao ler pasta local de animações:', e);
    }

    let r2Animations: AnimationItem[] = [];
    try {
      const files = await deps.listR2Files();
      r2Animations = files.map((url) => {
        const filename = url.split('/').pop() || '';
        return {
          id: url,
          name: formatAnimationName(filename),
          file: url,
          filename,
          isR2: true,
        };
      });
    } catch (e) {
      console.error('Erro ao listar animações do R2:', e);
    }

    const finalMap = new Map<string, AnimationItem>();

    localAnimations.forEach((anim) => {
      const key = anim.name.toLowerCase().trim();
      const existing = finalMap.get(key);
      if (!existing || (anim.file?.length ?? 0) < (existing.file?.length ?? 0)) {
        finalMap.set(key, anim);
      }
    });

    r2Animations.forEach((anim) => {
      const key = anim.name.toLowerCase().trim();
      if (!finalMap.has(key)) {
        finalMap.set(key, anim);
      }
    });

    const animationsList = Array.from(finalMap.values()).sort((a, b) =>
      a.name.localeCompare(b.name),
    );

    return NextResponse.json(
      [{ id: 'none', name: 'Sem Animação', file: null }, ...animationsList],
      {
        headers: {
          'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
          Pragma: 'no-cache',
          Expires: '0',
        },
      },
    );
  } catch (error) {
    console.error('Erro ao listar animações:', error);
    return NextResponse.json({ error: 'Erro ao listar animações' }, { status: 500 });
  }
}

export async function handleAnimationsDelete(
  request: Request,
  deps: Pick<AnimationsListDeps, 'deleteR2File'>,
) {
  try {
    const { searchParams } = new URL(request.url);
    const url = searchParams.get('url');

    if (!url || !url.startsWith('http')) {
      return NextResponse.json({ error: 'URL inválida para exclusão' }, { status: 400 });
    }

    if (!url.includes('/cms/animations/')) {
      return NextResponse.json(
        { error: 'Permissão negada para excluir este arquivo' },
        { status: 403 },
      );
    }

    await deps.deleteR2File(url);

    return NextResponse.json({ success: true, message: 'Animação removida com sucesso' });
  } catch (error) {
    console.error('Erro ao excluir animação:', error);
    return NextResponse.json({ error: 'Erro ao excluir animação' }, { status: 500 });
  }
}

export async function handleAnimationProxyGet(request: Request, deps: AnimationProxyDeps) {
  const { searchParams } = new URL(request.url);
  const url = searchParams.get('url');

  if (!url) {
    return NextResponse.json({ error: 'URL é obrigatória' }, { status: 400 });
  }

  try {
    const filename = url.split('/').pop();

    if (filename) {
      const localFile = await deps.readLocalFile(filename);
      if (localFile !== null) {
        return NextResponse.json(JSON.parse(localFile), {
          headers: { 'X-Proxy-Source': 'local' },
        });
      }
    }

    const response = await deps.fetchRemote(url);
    if (!response.ok) {
      throw new Error(`Erro ao buscar animação: ${response.statusText}`);
    }

    const data = await response.json();
    return NextResponse.json(data, {
      headers: {
        'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
      },
    });
  } catch (error: unknown) {
    console.error('[AnimationProxy] Erro:', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'Erro ao processar animação remota' }, { status: 500 });
  }
}

export async function handleAnimationUploadPost(request: Request, deps: AnimationUploadDeps) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;

    if (!file) {
      return NextResponse.json({ error: 'Nenhum arquivo enviado' }, { status: 400 });
    }

    if (!file.name.endsWith('.json')) {
      return NextResponse.json({ error: 'Apenas arquivos JSON são permitidos' }, { status: 400 });
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    try {
      const jsonData = JSON.parse(buffer.toString()) as { v?: unknown; layers?: unknown };
      if (!jsonData.v || !jsonData.layers || !Array.isArray(jsonData.layers)) {
        return NextResponse.json(
          { error: 'O conteúdo do arquivo não é uma animação Lottie válida (formato incorreto).' },
          { status: 400 },
        );
      }
    } catch {
      return NextResponse.json({ error: 'Arquivo corrompido ou JSON inválido.' }, { status: 400 });
    }

    const publicUrl = await deps.uploadFile(file, 'animations', 'cms');

    return NextResponse.json({
      success: true,
      filename: publicUrl,
      message: 'Animação enviada com sucesso para a nuvem!',
    });
  } catch (error) {
    console.error('Erro ao fazer upload:', error);
    return NextResponse.json({ error: 'Erro ao processar arquivo' }, { status: 500 });
  }
}
