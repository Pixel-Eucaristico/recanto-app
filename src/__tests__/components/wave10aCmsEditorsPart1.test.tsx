import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  AppRouterContext,
  type AppRouterInstance,
} from 'next/dist/shared/lib/app-router-context.shared-runtime';
import { AnimationPicker } from '@/components/cms-editor/AnimationPicker';
import ModsLibrary from '@/components/cms-editor/ModsLibrary';
import ImageUpload from '@/components/cms-editor/ImageUpload';
import { HtmlEditor } from '@/components/cms-editor/HtmlEditor';
import { WysiwygEditor } from '@/components/cms-editor/WysiwygEditor';
import DynamicModForm from '@/components/cms-editor/DynamicModForm';
import CreateHomeButton from '@/components/cms-editor/CreateHomeButton';
import type { ModPropConfig } from '@/types/cms-types';

function makeRouter(): AppRouterInstance {
  return {
    back: () => {},
    forward: () => {},
    refresh: () => {},
    push: () => {},
    replace: () => {},
    prefetch: () => {},
  };
}

describe('Wave 10A — CMS Editors Part 1', () => {
  it('AnimationPicker busca animações, filtra, pagina, valida upload, seleciona e exclui R2', async () => {
    const list = [
      { id: 'none', name: 'Sem Animação', file: null },
      { id: 'a1', name: 'Luz R2', file: 'https://cdn/luz.json', isR2: true },
      ...Array.from({ length: 13 }, (_, i) => ({
        id: `b${i}`,
        name: `Local ${i + 1}`,
        file: `local-${i + 1}.json`,
      })),
    ];
    const alerts: string[] = [];
    const changes: string[] = [];
    let deletedUrl = '';

    const fakeFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === '/api/animations' && (!init || !init.method)) {
        return { ok: true, json: async () => list } as Response;
      }
      if (url === '/api/upload/r2' && init?.method === 'POST') {
        return { ok: true, json: async () => ({ url: 'https://cdn/nova.json' }) } as Response;
      }
      if (url.startsWith('/api/animations?url=') && init?.method === 'DELETE') {
        deletedUrl = decodeURIComponent(url.split('url=')[1]);
        return { ok: true, json: async () => ({ ok: true }) } as Response;
      }
      return { ok: true, json: async () => ({ v: '5.0', layers: [] }) } as Response;
    }) as typeof fetch;

    const { unmount } = render(
      <AnimationPicker
        value="a1"
        onChange={(v) => changes.push(v)}
        fetchFn={fakeFetch}
        alertFn={(m) => alerts.push(m)}
        confirmFn={() => true}
      />,
    );

    await waitFor(() => expect(screen.getByText('Luz R2')).toBeInTheDocument());

    // Open modal & paginate
    fireEvent.click(screen.getByRole('button', { name: /Luz R2/i }));
    await waitFor(() => expect(screen.getByText('Biblioteca Recanto')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: '2' }));
    expect(screen.getByText(/Página 2 de 2/)).toBeInTheDocument();

    // Filter by search
    fireEvent.change(screen.getByPlaceholderText('Pesquisar animação...'), {
      target: { value: 'Luz' },
    });
    expect(screen.getByText(/1 animações/)).toBeInTheDocument();

    // Reject non-JSON upload
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(fileInput, {
      target: { files: [new File(['png'], 'foto.png', { type: 'image/png' })] },
    });
    expect(alerts[0]).toContain('.json');

    // Valid JSON upload -> selects URL & closes modal after 300ms
    fireEvent.change(fileInput, {
      target: { files: [new File(['{}'], 'nova.json', { type: 'application/json' })] },
    });
    await waitFor(() => expect(changes).toContain('https://cdn/nova.json'), { timeout: 2000 });

    // Reopen, switch selection to 'none' so Luz R2 shows delete button, then delete
    fireEvent.change(screen.getByPlaceholderText('Pesquisar animação...'), {
      target: { value: '' },
    });
    fireEvent.click(screen.getByText('Sem Animação'));
    expect(changes).toContain('none');

    fireEvent.click(screen.getByRole('button', { name: /Sem Animação/i }));
    const deleteBtns = screen.getAllByTitle('Excluir animação');
    fireEvent.click(deleteBtns[0]);
    await waitFor(() => expect(deletedUrl).toBe('https://cdn/luz.json'));

    unmount();
  }, 15000);

  it('ModsLibrary filtra por categoria/busca, abre preview e dispara onAddMod', () => {
    const added: string[] = [];
    const { unmount } = render(<ModsLibrary onAddMod={(id) => added.push(id)} disableDrag />);

    expect(screen.getByText('Biblioteca de Blocos')).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText('Digite para buscar...'), {
      target: { value: 'Hero' },
    });

    const previewBtns = screen.getAllByTitle('Visualizar');
    fireEvent.click(previewBtns[0]);
    expect(screen.getByText('Visualização (Preview)')).toBeInTheDocument();
    const addBtns = screen.getAllByRole('button', { name: 'Adicionar' });
    fireEvent.click(addBtns[addBtns.length - 1]);
    expect(added.length).toBeGreaterThan(0);

    fireEvent.click(screen.getByText('Limpar busca'));
    fireEvent.change(screen.getByPlaceholderText('Digite para buscar...'), {
      target: { value: 'zzzzz-nao-existe' },
    });
    expect(screen.getByText(/Nenhum bloco encontrado para/i)).toBeInTheDocument();
    unmount();
  }, 15000);

  it('ImageUpload verifica API, faz upload R2 com limpeza da antiga e exclui imagem', async () => {
    const prevR2 = process.env.NEXT_PUBLIC_R2_PUBLIC_URL;
    process.env.NEXT_PUBLIC_R2_PUBLIC_URL = 'https://r2.recanto.org';
    const changes: string[] = [];
    const deletedUrls: string[] = [];

    const fakeFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url === '/api/upload/r2' && (!init || !init.method)) {
        return { ok: true, json: async () => ({ status: 'ok' }) } as Response;
      }
      if (url === '/api/upload/r2' && init?.method === 'POST') {
        return {
          ok: true,
          json: async () => ({ url: 'https://r2.recanto.org/images/nova.png' }),
        } as Response;
      }
      if (url.startsWith('/api/upload/r2?url=') && init?.method === 'DELETE') {
        deletedUrls.push(decodeURIComponent(url.split('url=')[1]));
        return { ok: true, json: async () => ({ ok: true }) } as Response;
      }
      return { ok: false, json: async () => ({}) } as Response;
    }) as typeof fetch;

    const { rerender, unmount } = render(
      <ImageUpload
        value="https://r2.recanto.org/images/antiga.png"
        onChange={(u) => changes.push(u)}
        label="Banner"
        mode="dated"
        fetchFn={fakeFetch}
        confirmFn={() => true}
      />,
    );

    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(fileInput, {
      target: { files: [new File(['img'], 'banner.png', { type: 'image/png' })] },
    });
    await waitFor(() => expect(changes).toContain('https://r2.recanto.org/images/nova.png'));
    expect(deletedUrls).toContain('https://r2.recanto.org/images/antiga.png');

    fireEvent.click(screen.getByTitle('Excluir da Nuvem'));
    await waitFor(() => expect(changes).toContain(''));

    // API error banner
    rerender(
      <ImageUpload
        value=""
        onChange={(u) => changes.push(u)}
        fetchFn={
          (async () => {
            throw new Error('offline');
          }) as typeof fetch
        }
      />,
    );
    await waitFor(() => expect(screen.getByText('Servidor instável.')).toBeInTheDocument());

    if (prevR2 === undefined) delete process.env.NEXT_PUBLIC_R2_PUBLIC_URL;
    else process.env.NEXT_PUBLIC_R2_PUBLIC_URL = prevR2;
    unmount();
  }, 15000);

  it('HtmlEditor e WysiwygEditor inserem tags, links e alternam modo HTML', () => {
    const htmlChanges: string[] = [];
    const { unmount: uHtml } = render(
      <HtmlEditor value="Texto inicial" onChange={(v) => htmlChanges.push(v)} />,
    );
    fireEvent.click(screen.getByTitle('Parágrafo <p>'));
    fireEvent.click(screen.getByTitle('Negrito <strong>'));
    fireEvent.click(screen.getByTitle('Itálico <em>'));
    fireEvent.click(screen.getByTitle('Quebra de linha <br/>'));
    fireEvent.click(screen.getByTitle('Lista com -'));
    expect(htmlChanges.length).toBeGreaterThanOrEqual(4);

    fireEvent.click(screen.getByRole('button', { name: /Ver HTML/i }));
    expect(screen.getByText('Código HTML:')).toBeInTheDocument();
    uHtml();

    const wysiwygChanges: string[] = [];
    const commands: string[] = [];
    const { unmount: uWys } = render(
      <WysiwygEditor
        value="<p>Olá</p>"
        onChange={(v) => wysiwygChanges.push(v)}
        promptFn={() => 'https://recanto.org'}
        execCommandFn={(cmd) => {
          commands.push(cmd);
          return true;
        }}
      />,
    );
    fireEvent.click(screen.getByTitle('Negrito'));
    fireEvent.click(screen.getByTitle('Itálico'));
    fireEvent.click(screen.getByTitle('Quebra de linha'));
    fireEvent.click(screen.getByTitle('Lista'));
    fireEvent.click(screen.getByTitle('Inserir link'));
    expect(commands).toEqual(['bold', 'italic', 'insertHTML', 'insertHTML', 'createLink']);

    fireEvent.click(screen.getByTitle('Ver código HTML'));
    const codeTa = document.querySelector('textarea') as HTMLTextAreaElement;
    fireEvent.change(codeTa, { target: { value: '<p>Editado</p>' } });
    fireEvent.click(screen.getByTitle('Voltar para editor visual'));
    expect(wysiwygChanges).toContain('<p>Editado</p>');
    uWys();
  });

  it('DynamicModForm renderiza campos select/text/number/boolean/url/editors e dispara onChange', () => {
    const configs: ModPropConfig[] = [
      {
        name: 'variant',
        label: 'Variante',
        type: 'select',
        options: ['a', { value: 'b', label: 'B' }],
        default: 'a',
      },
      { name: 'title', label: 'Título', type: 'string', default: 'Olá' },
      { name: 'bio', label: 'Bio', type: 'string', multiline: true, default: '' },
      { name: 'count', label: 'Quantidade', type: 'number', default: 2 },
      { name: 'active', label: 'Ativo', type: 'boolean', default: true },
      { name: 'site', label: 'Site', type: 'url', default: '' },
      { name: 'font', label: 'Fonte', type: 'font-family', default: '' },
      { name: 'bg', label: 'Fundo', type: 'bg-color', default: '' },
      {
        name: 'custom',
        label: 'Custom',
        type: 'unknown-type' as ModPropConfig['type'],
        default: 'x',
      },
    ];
    const updates: Record<string, unknown>[] = [];
    const { unmount } = render(
      <DynamicModForm
        modId="Hero"
        propConfigs={configs}
        values={{ variant: 'a', title: 'Olá', count: 2, active: true }}
        onChange={(v) => updates.push(v)}
      />,
    );

    fireEvent.change(screen.getByDisplayValue('Olá'), { target: { value: 'Novo Título' } });
    fireEvent.change(screen.getByDisplayValue('2'), { target: { value: '5' } });
    fireEvent.click(screen.getByRole('checkbox'));
    expect(updates.some((u) => u.title === 'Novo Título')).toBe(true);
    expect(updates.some((u) => u.count === 5)).toBe(true);
    expect(updates.some((u) => u.active === false)).toBe(true);
    unmount();
  });

  it('CreateHomeButton cria home padrão e trata falha de criação', async () => {
    const pushed: string[] = [];
    const alerts: string[] = [];
    const rOk = render(
      <AppRouterContext.Provider value={makeRouter()}>
        <CreateHomeButton
          deps={{
            createPageFn: async (d) => ({ ...d, id: 'home-123' }),
            onNavigate: (u) => pushed.push(u),
            alertFn: (m) => alerts.push(m),
          }}
        />
      </AppRouterContext.Provider>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Personalizar/i }));
    await waitFor(() => expect(pushed).toEqual(['/app/dashboard/cms/home-123/edit']));
    rOk.unmount();

    const rErr = render(
      <AppRouterContext.Provider value={makeRouter()}>
        <CreateHomeButton
          deps={{
            createPageFn: async () => {
              throw new Error('Falha');
            },
            alertFn: (m) => alerts.push(m),
          }}
        />
      </AppRouterContext.Provider>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Personalizar/i }));
    await waitFor(() => expect(alerts).toContain('Erro ao criar página inicial'));
    rErr.unmount();
  });
});
