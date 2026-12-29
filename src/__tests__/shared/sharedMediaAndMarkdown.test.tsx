import React from 'react';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import type { MediaAsset } from '@/domain/media/types';
import {
  buildMediaMarkdown,
  detectColorMode,
  EDITOR_LABELS,
  isYouTube,
} from '@/shared/components/MarkdownField/utils/markdownFieldUtils';
import {
  detectActiveCommands,
  detectMaxHeadingLevel,
} from '@/shared/components/MarkdownField/utils/detectActiveCommands';
import {
  alignCenterCommand,
  alignLeftCommand,
  alignRightCommand,
} from '@/shared/components/MarkdownField/utils/customCommands';
import { useMarkdownField } from '@/shared/components/MarkdownField/hooks/useMarkdownField';
import { MediaGalleryPicker } from '@/shared/components/MarkdownField/components/MediaGalleryPicker';
import { MediaInsertModal } from '@/shared/components/MarkdownField/components/MediaInsertModal';
import { MediaUpload } from '@/shared/components/MediaUpload';
import { MediaPickerModal } from '@/shared/components/MediaPickerModal';
import { useMediaPickerModal } from '@/shared/components/MediaPickerModal/hooks/useMediaPickerModal';
import { ImagePicker } from '@/shared/components/ImagePicker';
import { RichContent } from '@/shared/components/RichContent';
import { InlineMarkdown } from '@/shared/components/InlineMarkdown';
import { MarkdownField } from '@/shared/components/MarkdownField';
import { FillBlankField } from '@/shared/components/FillBlankField';

if (typeof window !== 'undefined' && !window.matchMedia) {
  window.matchMedia = ((query: string) => ({
    matches: query.includes('dark'),
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}

const sampleAuth: AuthContextProps = {
  user: {
    id: 'u-media',
    name: 'João',
    email: 'joao@example.com',
    role: 'admin',
    created_at: '2025-01-01T00:00:00Z',
  },
  authProviders: ['password'],
  login: async () => {},
  register: async () => {},
  loginWithProvider: async () => {},
  linkGoogleAccount: async () => {},
  createLocalPassword: async () => {},
  loginAs: async () => {},
  logout: async () => {},
  can: () => true,
  loading: false,
  dynamicPermissions: {},
  permissionsLoaded: true,
};

const sampleAssets: MediaAsset[] = [
  {
    id: 'm1',
    hash: 'h1',
    url: 'https://cdn.example.com/foto.png',
    kind: 'image',
    mime: 'image/png',
    size: 120,
    name: 'foto.png',
    uploaded_by: 'u1',
    created_at: '2025-01-01T00:00:00Z',
  },
  {
    id: 'm2',
    hash: 'h2',
    url: 'https://cdn.example.com/aula.mp4',
    kind: 'video',
    mime: 'video/mp4',
    size: 500,
    name: 'aula.mp4',
    uploaded_by: 'u1',
    created_at: '2025-01-01T00:00:00Z',
  },
  {
    id: 'm3',
    hash: 'h3',
    url: 'https://cdn.example.com/audio.mp3',
    kind: 'audio',
    mime: 'audio/mpeg',
    size: 300,
    name: 'audio.mp3',
    uploaded_by: 'u1',
    created_at: '2025-01-01T00:00:00Z',
  },
];

const fakeMediaApi = {
  listRecent: async () => sampleAssets,
  search: async (q: string) => sampleAssets.filter((a) => (a.name ?? '').includes(q)),
};

describe('MarkdownField utils, hooks and Media modals', () => {
  it('markdownFieldUtils e customCommands cobrem formatos e temas', () => {
    document.documentElement.setAttribute('data-theme', 'dark');
    expect(detectColorMode()).toBe('dark');
    document.documentElement.setAttribute('data-theme', 'light');
    expect(detectColorMode()).toBe('light');
    document.documentElement.removeAttribute('data-theme');
    expect(['light', 'dark']).toContain(detectColorMode());

    expect(isYouTube('https://youtu.be/abc123')).toBe(true);
    expect(isYouTube('https://example.com/a.mp4')).toBe(false);
    expect(buildMediaMarkdown('image', '')).toBe('');
    expect(buildMediaMarkdown('image', 'https://a.com/x.png', 'Capa')).toContain('![Capa]');
    expect(buildMediaMarkdown('image-left', 'https://a.com/x.png')).toContain('float:left');
    expect(buildMediaMarkdown('image-right', 'https://a.com/x.png')).toContain('float:right');
    expect(buildMediaMarkdown('youtube', 'https://youtu.be/abc123', 'Video')).toContain(
      'https://youtu.be/abc123',
    );
    expect(buildMediaMarkdown('video', 'https://a.com/v.mp4', 'Vid')).toContain('<video controls');
    expect(buildMediaMarkdown('audio', 'https://a.com/a.mp3', 'Aud')).toContain('<audio controls');
    expect(EDITOR_LABELS.bold).toBe('Negrito');

    const replaced: string[] = [];
    const fakeApi = { replaceSelection: (t: string) => replaced.push(t) };
    alignLeftCommand.execute?.({ selectedText: 'Esq' } as never, fakeApi as never);
    alignCenterCommand.execute?.({ selectedText: '' } as never, fakeApi as never);
    alignRightCommand.execute?.({ selectedText: 'Dir' } as never, fakeApi as never);
    expect(replaced[0]).toContain('text-align: left');
    expect(replaced[1]).toContain('Texto alinhado');
    expect(replaced[2]).toContain('text-align: right');
  });

  it('detectMaxHeadingLevel e detectActiveCommands identificam blocos e inline', () => {
    expect(detectMaxHeadingLevel('')).toBe(0);
    expect(detectMaxHeadingLevel('## Um\n###### Seis')).toBe(6);
    expect(Array.from(detectActiveCommands('', 0))).toEqual([]);

    const hDoc = '### **Título**\n> Cita\n- [x] Tarefa\n- Item\n1. Ordem';
    expect(detectActiveCommands(hDoc, 8)).toEqual(new Set(['title', 'title3', 'bold']));
    expect(detectActiveCommands('> Citação', 3).has('quote')).toBe(true);
    expect(detectActiveCommands('- [ ] Fazer', 7).has('checked-list')).toBe(true);
    expect(detectActiveCommands('- Bullet', 4).has('unordered-list')).toBe(true);
    expect(detectActiveCommands('1. Item', 4).has('ordered-list')).toBe(true);

    const fenced = '```\ncodigo aqui\n```';
    expect(detectActiveCommands(fenced, 7).has('codeBlock')).toBe(true);
    expect(detectActiveCommands('~~riscado~~ *ita* `code`', 4).has('strikethrough')).toBe(true);
    expect(detectActiveCommands('*italico*', 4).has('italic')).toBe(true);
    expect(detectActiveCommands('`inline`', 4).has('code')).toBe(true);
    expect(
      detectActiveCommands('<div style="text-align: center">Oi</div>', 33).has('align-center'),
    ).toBe(true);
    expect(
      detectActiveCommands('<div style="text-align: left">Oi</div> texto', 41).has('align-left'),
    ).toBe(false);
  });

  it('useMarkdownField gerencia galeria, pesquisa, seleção e modal', async () => {
    const { result } = renderHook(() =>
      useMarkdownField('texto', () => {}, 'folder-1', fakeMediaApi),
    );

    act(() => result.current.setUploadOpen(true));
    await waitFor(() => expect(result.current.gallery).toHaveLength(3));

    await act(async () => {
      await result.current.runSearch('aula');
    });
    expect(result.current.gallery).toHaveLength(1);

    act(() => result.current.handleGallerySelect(sampleAssets[1]));
    expect(result.current.pendingUrl).toBe('https://cdn.example.com/aula.mp4');
    expect(result.current.mediaKind).toBe('video');

    act(() => result.current.handleUploaded(sampleAssets[2]));
    expect(result.current.pendingUrl).toBe('https://cdn.example.com/audio.mp3');

    act(() => result.current.closeModal());
    expect(result.current.uploadOpen).toBe(false);
    expect(result.current.pendingUrl).toBe('');
  });

  it('MediaUpload, MediaGalleryPicker e MediaInsertModal interagem sem mocks', async () => {
    const uploaded: Array<{ asset: MediaAsset; reused: boolean }> = [];
    const inserted: MediaAsset[] = [];

    render(
      <AuthContext.Provider value={sampleAuth}>
        <MediaUpload
          accept="image"
          uploadAsset={async () => ({ asset: sampleAssets[0], reused: true })}
          onUploaded={(asset, reused) => uploaded.push({ asset, reused })}
        />
        <MediaGalleryPicker
          gallery={sampleAssets}
          loading={false}
          search=""
          pendingUrl={sampleAssets[0].url}
          onSearch={() => {}}
          onSelect={(a) => inserted.push(a)}
        />
        <MediaInsertModal
          mediaKind="youtube"
          pendingUrl="https://youtu.be/xyz"
          altText="Meu Video"
          gallery={sampleAssets}
          galleryLoading={false}
          gallerySearch=""
          uploadFolder="f"
          onKindChange={() => {}}
          onUrlChange={() => {}}
          onAltChange={() => {}}
          onGallerySearch={() => {}}
          onGallerySelect={() => {}}
          onUploaded={() => {}}
          onInsert={() => inserted.push(sampleAssets[1])}
          onClose={() => {}}
          uploadAsset={async () => ({ asset: sampleAssets[0], reused: false })}
        />
      </AuthContext.Provider>,
    );

    const fileInputs = document.querySelectorAll('input[type="file"]');
    const file = new File(['hello'], 'img.png', { type: 'image/png' });
    fireEvent.change(fileInputs[0], { target: { files: [file] } });

    await waitFor(() => expect(screen.getByText(/reutilizado/i)).toBeInTheDocument());
    expect(uploaded[0]?.reused).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Inserir' }));
    expect(inserted).toHaveLength(1);
  });

  it('MediaPickerModal, useMediaPickerModal e ImagePicker cobrem abas, preview e ações', async () => {
    const { result } = renderHook(() => useMediaPickerModal('', '', 'image', fakeMediaApi));
    await waitFor(() => expect(result.current.gallery).toHaveLength(1));
    await act(async () => {
      await result.current.runSearch('foto');
    });
    expect(result.current.gallery).toHaveLength(1);
    act(() => result.current.pick(sampleAssets[0]));
    expect(result.current.url).toBe('https://cdn.example.com/foto.png');

    const confirmed: Array<{ url: string; alt: string }> = [];
    let closed = false;
    render(
      <AuthContext.Provider value={sampleAuth}>
        <MediaPickerModal
          mode="insert"
          accept="all"
          mediaApi={fakeMediaApi}
          uploadAsset={async () => ({ asset: sampleAssets[0], reused: false })}
          onConfirm={(p) => confirmed.push(p)}
          onClose={() => {
            closed = true;
          }}
        />
        <ImagePicker label="Capa" value="https://cdn.example.com/capa.jpg" onChange={() => {}} />
      </AuthContext.Provider>,
    );

    await waitFor(() => expect(screen.getByTitle('foto.png')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('tab', { name: /URL/i }));
    fireEvent.change(screen.getByPlaceholderText('https://...'), {
      target: { value: 'https://cdn.example.com/nova.png' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Inserir' }));
    expect(confirmed).toEqual([{ url: 'https://cdn.example.com/nova.png', alt: '' }]);

    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(closed).toBe(true);
  });

  it('RichContent e InlineMarkdown renderizam texto, links, YouTube e mídia', () => {
    render(
      <div>
        <RichContent
          markdown={
            '# Título\n\nVeja [YouTube](https://www.youtube.com/watch?v=dQw4w9WgXcQ) e [Site](https://example.com) e [Nota](#fn1).\n\n![Img](https://cdn.example.com/img.png)\n\n<video src="https://cdn.example.com/v.mp4" title="V"></video><audio src="https://cdn.example.com/a.mp3" title="A"></audio>'
          }
        />
        <InlineMarkdown markdown="**Negrito** _Itálico_ e [Link](https://example.com)" />
      </div>,
    );

    expect(screen.getByTitle('YouTube')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Site' })).toHaveAttribute('target', '_blank');
    expect(screen.getByRole('link', { name: 'Nota' })).toHaveAttribute('href', '#fn1');
    expect(screen.getByAltText('Img')).toHaveAttribute('src', 'https://cdn.example.com/img.png');
    expect(screen.getByText('Negrito')).toBeInTheDocument();
    expect(screen.getByText('Itálico')).toBeInTheDocument();
  });

  it('MarkdownField e FillBlankField montam MDEditor e toolbar', async () => {
    const mdChanges: string[] = [];
    const fbChanges: string[] = [];
    render(
      <div>
        <MarkdownField
          value={'### Seção\n\nTexto com **negrito**'}
          onChange={(v) => mdChanges.push(v)}
          placeholder="Escreva markdown..."
          mediaApi={fakeMediaApi}
        />
        <FillBlankField
          value="Amar a {{Deus}} sobre todas as coisas."
          onChange={(v) => fbChanges.push(v)}
          placeholder="Escreva lacuna..."
        />
      </div>,
    );

    await waitFor(() => {
      expect(screen.getByPlaceholderText('Escreva markdown...')).toBeInTheDocument();
      expect(screen.getByPlaceholderText('Escreva lacuna...')).toBeInTheDocument();
    });

    fireEvent.change(screen.getByPlaceholderText('Escreva markdown...'), {
      target: { value: 'Atualizado' },
    });
    expect(mdChanges).toContain('Atualizado');

    fireEvent.change(screen.getByPlaceholderText('Escreva lacuna...'), {
      target: { value: 'Nova {{frase}}' },
    });
    expect(fbChanges).toContain('Nova {{frase}}');
  });
});
