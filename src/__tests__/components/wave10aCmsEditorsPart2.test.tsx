import React from 'react';
import { DndContext } from '@dnd-kit/core';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import { PillarsEditor } from '@/components/cms-editor/PillarsEditor';
import { InfographicCardsEditor } from '@/components/cms-editor/InfographicCardsEditor';
import TestimonialsEditor from '@/components/cms-editor/TestimonialsEditor';
import { TextImageAnimationEditor } from '@/components/cms-editor/TextImageAnimationEditor';
import { PageMenuConfig } from '@/components/cms-editor/PageMenuConfig';
import EvangelizationActionsEditor from '@/components/cms-editor/EvangelizationActionsEditor';
import { EvangelizationActionsVisualEditor } from '@/components/cms-editor/EvangelizationActionsVisualEditor';
import { ProjectsShowcaseEditor } from '@/components/cms-editor/ProjectsShowcaseEditor';
import { ActionsGridEditor } from '@/components/cms-editor/ActionsGridEditor';
import { SectionsEditor } from '@/components/cms-editor/SectionsEditor';
import ProjectsEditor from '@/components/cms-editor/ProjectsEditor';
import { FormationStagesEditor } from '@/components/cms-editor/FormationStagesEditor';
import { ButtonsEditor } from '@/components/cms-editor/ButtonsEditor';
import { HeroWithAnimationEditor } from '@/components/cms-editor/HeroWithAnimationEditor';
import { OurLadyHeaderEditor } from '@/components/cms-editor/OurLadyHeaderEditor';
import { LazyModComponents } from '@/components/mods/lazy';
import { HeroStructure } from '@/components/mods/HeroStructure/HeroStructure';
import { DevRoleSelector } from '@/components/dev/DevRoleSelector';
import type { CMSPage } from '@/types/cms-types';

function makeAuth(overrides: Partial<AuthContextProps> = {}): AuthContextProps {
  return {
    user: {
      id: 'admin-1',
      name: 'Admin',
      email: 'admin@recanto.org',
      role: 'admin',
      created_at: '',
    },
    authProviders: ['google.com'],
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
    ...overrides,
  };
}

describe('Wave 10A — CMS Editors Part 2, Mods & DevRoleSelector', () => {
  it('PillarsEditor adiciona, edita ícone, configura modalBlock via library e remove', () => {
    const changes: unknown[] = [];
    const { unmount } = render(
      <DndContext>
        <PillarsEditor
          value={[
            {
              icon: 'Heart',
              title: 'Amor',
              description: 'Desc',
              iconColor: 'primary',
              actionType: 'url',
              buttonLink: '/sobre',
            },
          ]}
          onChange={(v) => changes.push(v)}
          onOpenLibrary={(cb) => cb('PixMod')}
        />
      </DndContext>,
    );

    // Switch to modal_block and pick PixMod via library callback
    fireEvent.click(screen.getByRole('button', { name: /Modal/i }));
    fireEvent.click(screen.getByText(/Arraste um bloco aqui/i));
    expect(
      changes.some(
        (c) =>
          Array.isArray(c) &&
          (c[0] as { modalBlock?: { modId: string } }).modalBlock?.modId === 'PixMod',
      ),
    ).toBe(true);

    // Add second item & remove it
    fireEvent.click(screen.getByRole('button', { name: /Adicionar Item/i }));
    const removes = screen.getAllByTitle('Remover Item');
    fireEvent.click(removes[removes.length - 1]);
    expect(changes.length).toBeGreaterThanOrEqual(3);
    unmount();
  }, 15000);

  it('InfographicCardsEditor, TestimonialsEditor e ProjectsEditor manipulam listas', () => {
    const cardChanges: unknown[] = [];
    const rCards = render(
      <InfographicCardsEditor
        value={[{ id: 'c1', title: 'Card 1', body: '<p>A</p>', imagePosition: 'float-start' }]}
        onChange={(v) => cardChanges.push(v)}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Adicionar Card/i }));
    expect(cardChanges.length).toBeGreaterThan(0);
    rCards.unmount();

    const testChanges: string[] = [];
    const rTest = render(
      <TestimonialsEditor
        value={JSON.stringify([
          { id: 1, name: 'João', role: 'Membro', avatar: '', comment: 'Bom', date: '2026' },
        ])}
        onChange={(v) => testChanges.push(v)}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }));
    expect(testChanges.length).toBeGreaterThan(0);
    rTest.unmount();

    const projChanges: string[] = [];
    const rProj = render(
      <ProjectsEditor
        value={JSON.stringify([
          { id: 1, title: 'Proj 1', description: 'D', image: '', category: 'formacao' },
        ])}
        onChange={(v) => projChanges.push(v)}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Adicionar Projeto/i }));
    expect(projChanges.length).toBeGreaterThan(0);
    rProj.unmount();
  }, 15000);

  it('TextImageAnimationEditor, Evangelization editors, ProjectsShowcase, ActionsGrid, Sections, Stages, Buttons, Hero & OurLady', () => {
    const tChanges: unknown[] = [];
    const rT = render(
      <TextImageAnimationEditor
        value={{ title: 'Carisma', paragraphs: ['<p>P1</p>'] }}
        onChange={(v) => tChanges.push(v)}
      />,
    );
    fireEvent.change(screen.getByPlaceholderText('Ex: Nossa Espiritualidade'), {
      target: { value: 'Carisma 2' },
    });
    expect(tChanges.length).toBeGreaterThan(0);
    rT.unmount();

    const e1: unknown[] = [];
    const rE1 = render(
      <EvangelizationActionsEditor
        value={{
          actions: JSON.stringify([
            { id: 1, title: 'A1', description: 'D', icon: 'Heart', audience: 'Todos' },
          ]),
        }}
        onChange={(v) => e1.push(v)}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Adicionar Ação/i }));
    expect(e1.length).toBeGreaterThan(0);
    rE1.unmount();

    const e2: unknown[] = [];
    const rE2 = render(
      <EvangelizationActionsVisualEditor
        value={{
          actions: JSON.stringify([
            { title: 'V1', description: 'D', icon: 'Sparkles', audience: 'Jovens' },
          ]),
        }}
        onChange={(v) => e2.push(v)}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Adicionar Ação/i }));
    expect(e2.length).toBeGreaterThan(0);
    rE2.unmount();

    const ps: unknown[] = [];
    const rPs = render(
      <ProjectsShowcaseEditor
        value={{
          projects: JSON.stringify([
            { title: 'P', description: 'D', image: '', category: 'social' },
          ]),
        }}
        onChange={(v) => ps.push(v)}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Adicionar Projeto/i }));
    expect(ps.length).toBeGreaterThan(0);
    rPs.unmount();

    const ag: unknown[] = [];
    const rAg = render(
      <ActionsGridEditor
        value={{ actions: [{ title: 'AG1', description: 'D', image: '' }] }}
        onChange={(v) => ag.push(v)}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Adicionar Card/i }));
    expect(ag.length).toBeGreaterThan(0);
    rAg.unmount();

    const sec: unknown[] = [];
    const rSec = render(
      <SectionsEditor
        value={[{ icon: 'Heart', title: 'S1', content: '', iconColor: 'primary' }]}
        onChange={(v) => sec.push(v)}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Adicionar Seção/i }));
    expect(sec.length).toBeGreaterThan(0);
    rSec.unmount();

    const stg: unknown[] = [];
    const rStg = render(
      <FormationStagesEditor
        value={[{ title: 'Etapa 1', description: 'D', lottieUrl: '/animations/x.json' }]}
        onChange={(v) => stg.push(v)}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Adicionar Etapa/i }));
    expect(stg.length).toBeGreaterThan(0);
    rStg.unmount();

    const btn: unknown[] = [];
    const rBtn = render(
      <ButtonsEditor
        value={[{ text: 'Doar', url: '/doacoes', style: 'primary' }]}
        onChange={(v) => btn.push(v)}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Adicionar Botão/i }));
    expect(btn.length).toBeGreaterThan(0);
    rBtn.unmount();

    const hw: unknown[] = [];
    const rHw = render(
      <HeroWithAnimationEditor
        value={{ title: 'T', subtitle: 'S', variant: 'fullscreen', lottieUrl: '' }}
        onChange={(v) => hw.push(v)}
      />,
    );
    fireEvent.change(screen.getByPlaceholderText('Ex: Espiritualidade e Carisma'), {
      target: { value: 'T2' },
    });
    expect(hw.length).toBeGreaterThan(0);
    rHw.unmount();

    const ol: unknown[] = [];
    const rOl = render(
      <OurLadyHeaderEditor
        value={{ imageUrl: '/images/NSenhoraAM.svg', title: 'Maria', subtitle: 'Mãe' }}
        onChange={(v) => ol.push(v)}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /NSenhoraAM/i }));
    expect(screen.getByText('Selecionar Imagem')).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText('https://exemplo.com/imagem.png'), {
      target: { value: 'https://cdn/maria.png' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Usar URL/i }));
    expect(ol.length).toBeGreaterThan(0);
    rOl.unmount();
  }, 15000);

  it('PageMenuConfig abre modal via portal, altera link/ícone/tema e salva', async () => {
    const page: CMSPage = {
      id: 'pg-1',
      title: 'Sobre',
      slug: '/sobre',
      blocks: [],
      is_published: true,
      created_at: '',
    };
    let savedUpdates: Partial<CMSPage> | null = null;
    const alerts: string[] = [];

    const { rerender, unmount } = render(
      <PageMenuConfig
        page={page}
        onSave={async (u) => {
          savedUpdates = u;
        }}
        alertFn={(m) => alerts.push(m)}
      />,
    );

    fireEvent.click(screen.getByTitle('Configurações de menu'));
    expect(screen.getByText('Configurações de Menu')).toBeInTheDocument();

    fireEvent.click(screen.getByLabelText('URL Externa'));
    fireEvent.change(screen.getByPlaceholderText('https://exemplo.com'), {
      target: { value: 'https://recanto.org' },
    });
    fireEvent.click(screen.getByTitle('Coração'));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar Configurações' }));
    await waitFor(() =>
      expect(savedUpdates).toMatchObject({
        menu_url_type: 'external',
        menu_external_url: 'https://recanto.org',
        menu_icon: 'Heart',
      }),
    );

    rerender(
      <PageMenuConfig
        page={page}
        onSave={async () => {
          throw new Error('fail');
        }}
        alertFn={(m) => alerts.push(m)}
      />,
    );
    fireEvent.click(screen.getByTitle('Configurações de menu'));
    fireEvent.click(screen.getByRole('button', { name: 'Salvar Configurações' }));
    await waitFor(() => expect(alerts).toContain('Erro ao salvar configurações'));
    unmount();
  }, 15000);

  it('LazyModComponents, HeroStructure e DevRoleSelector cobrem módulos públicos e dev', async () => {
    expect(Object.keys(LazyModComponents)).toContain('Hero');
    expect(Object.keys(LazyModComponents)).toContain('PixMod');

    const rEmpty = render(<HeroStructure />);
    expect(rEmpty.container.firstChild).toBeNull();
    rEmpty.unmount();

    const rHero = render(
      <HeroStructure
        title="Estrutura"
        description="Descrição"
        quote="Citação"
        quoteReference="Jo 3,16"
        animationUrl="/animations/test.json"
        fetchFn={
          (async () => ({
            ok: true,
            json: async () => ({ v: '5.0', layers: [] }),
          })) as unknown as typeof fetch
        }
      />,
    );
    await waitFor(() => expect(screen.getByText('Estrutura')).toBeInTheDocument());
    rHero.unmount();

    localStorage.removeItem('dev_temp_role');
    let reloads = 0;
    const rDev = render(
      <AuthContext.Provider value={makeAuth()}>
        <DevRoleSelector
          whitelistOverride={['admin@recanto.org']}
          reloadFn={() => {
            reloads++;
          }}
        />
      </AuthContext.Provider>,
    );
    await waitFor(() => expect(screen.getByText(/ADMIN MODE/i)).toBeInTheDocument());
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'missionario' } });
    expect(localStorage.getItem('dev_temp_role')).toBe('missionario');
    expect(reloads).toBe(1);
    fireEvent.click(screen.getByRole('button', { name: /Voltar ao Admin/i }));
    expect(localStorage.getItem('dev_temp_role')).toBeNull();
    localStorage.removeItem('dev_temp_role');
    rDev.unmount();
  });
});
