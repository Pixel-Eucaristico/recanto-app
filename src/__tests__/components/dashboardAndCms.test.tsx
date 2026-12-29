import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'jotai';
import { DndContext } from '@dnd-kit/core';
import { AuthProvider } from '@/components/auth-provider';
import {
  AuthContext,
  type AuthContextProps,
} from '@/features/dashboard/contexts/authContextInstance';
import { DevRoleSelector } from '@/components/dev/DevRoleSelector';
import { Navbar } from '@/components/blocks/navbar';
import PublicEvents from '@/components/blocks/public-events';
import DonationImpact from '@/components/dashboard/DonationImpact';
import QuickNavigation from '@/components/dashboard/QuickNavigation';
import WhatsAppContact from '@/components/dashboard/WhatsAppContact';
import { ButtonsEditor } from '@/components/cms-editor/ButtonsEditor';
import { ParagraphsEditor } from '@/components/cms-editor/ParagraphsEditor';
import { TextListEditor } from '@/components/cms-editor/TextListEditor';
import { IconPicker } from '@/components/cms-editor/IconPicker';
import { FontFamilyPicker } from '@/components/cms-editor/FontFamilyPicker';
import { BgColorPicker } from '@/components/cms-editor/BgColorPicker';
import { HtmlEditor } from '@/components/cms-editor/HtmlEditor';
import { AnimationPicker } from '@/components/cms-editor/AnimationPicker';
import BlockEditor from '@/components/cms-editor/BlockEditor';
import ProjectsEditor from '@/components/cms-editor/ProjectsEditor';
import TestimonialsEditor from '@/components/cms-editor/TestimonialsEditor';
import EvangelizationActionsEditor from '@/components/cms-editor/EvangelizationActionsEditor';
import { SectionsEditor } from '@/components/cms-editor/SectionsEditor';
import DynamicModForm from '@/components/cms-editor/DynamicModForm';
import ModsLibrary from '@/components/cms-editor/ModsLibrary';

function buildAuth(overrides: Partial<AuthContextProps> = {}): AuthContextProps {
  return {
    user: {
      id: 'admin-1',
      name: 'Admin',
      email: 'admin@recanto.org.br',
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
    ...overrides,
  };
}

describe('Blocks, Dashboard, AuthProvider, DevRoleSelector e CMS Editors', () => {
  it('renderiza Navbar, PublicEvents, DonationImpact, QuickNavigation, WhatsAppContact e AuthProvider', async () => {
    render(
      <Provider>
        <AuthProvider>
          <Navbar
            loadMenuPages={async () => [
              {
                id: 'p1',
                title: 'Espiritualidade',
                slug: '/espiritualidade',
                blocks: [],
                is_published: true,
                show_in_menu: true,
                menu_order: 1,
                created_at: '2025-01-01T00:00:00Z',
                updated_at: '2025-01-01T00:00:00Z',
              },
              {
                id: 'p2',
                title: 'Subitem',
                slug: '/sub',
                blocks: [],
                is_published: true,
                show_in_menu: true,
                menu_parent_id: 'p1',
                menu_order: 2,
                created_at: '2025-01-01T00:00:00Z',
                updated_at: '2025-01-01T00:00:00Z',
              },
            ]}
            subscribeAuth={(cb) => {
              cb(null);
              return () => {};
            }}
          />
          <PublicEvents
            loadEvents={async () => [
              {
                id: 'e1',
                title: 'Vigília Jovem',
                description: 'Encontro comunitário',
                type: 'oracao',
                start: '2026-06-01T19:00:00Z',
                end: '2026-06-01T21:00:00Z',
                location: 'Capela',
                target_audience: [],
                is_public: true,
                created_by: 'u1',
                created_at: '2026-01-01T00:00:00Z',
              },
            ]}
          />
          <DonationImpact loadDonations={async () => [{ value: 120 }, { value: 80 }]} />
          <QuickNavigation />
          <WhatsAppContact missionarioPhone="5511988887777" missionarioName="Lucas" />
        </AuthProvider>
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByText('Vigília Jovem')).toBeInTheDocument();
      expect(screen.getByText('R$ 200.00')).toBeInTheDocument();
    });
    expect(screen.getByText('Formação Contínua')).toBeInTheDocument();
    expect(screen.getByText(/Conversa Livre/i)).toBeInTheDocument();

    render(
      <AuthContext.Provider value={buildAuth()}>
        <DevRoleSelector />
        <DevRoleSelector whitelistOverride={['admin@recanto.org.br']} />
      </AuthContext.Provider>,
    );
    expect(screen.getByText(/ADMIN MODE/i)).toBeInTheDocument();
  });

  it('renderiza editores CMS e auxiliares', async () => {
    const prevFetch = globalThis.fetch;
    globalThis.fetch = (async () => ({
      ok: true,
      json: async () => [{ id: 'none', name: 'Sem Animação', file: null }],
    })) as unknown as typeof fetch;

    const updates: unknown[] = [];

    try {
      render(
        <DndContext>
          <ButtonsEditor
            value={[{ text: 'Entrar', url: '/app', style: 'primary' }]}
            onChange={(v) => updates.push(v)}
          />
          <ParagraphsEditor value={['Texto 1']} onChange={(v) => updates.push(v)} />
          <TextListEditor value={['Item A']} onChange={(v) => updates.push(v)} />
          <IconPicker value="Heart" onChange={(v) => updates.push(v)} />
          <FontFamilyPicker value="Inter" onChange={(v) => updates.push(v)} />
          <BgColorPicker value="primary" onChange={(v) => updates.push(v)} />
          <HtmlEditor value="<p>Oi</p>" onChange={(v) => updates.push(v)} />
          <AnimationPicker value="none" onChange={(v) => updates.push(v)} />
          <ProjectsEditor
            value={JSON.stringify([
              { id: 1, title: 'Proj 1', description: 'Desc', image: '/p.jpg', category: 'social' },
            ])}
            onChange={(v) => updates.push(v)}
          />
          <TestimonialsEditor
            value={JSON.stringify([
              {
                id: 1,
                name: 'Ana',
                role: 'Membro',
                avatar: '/a.jpg',
                comment: 'Bom',
                date: '2025',
              },
            ])}
            onChange={(v) => updates.push(v)}
          />
          <EvangelizationActionsEditor
            value={{
              title: 'Ações',
              actions: JSON.stringify([
                { id: 1, title: 'Visita', description: 'Desc', icon: 'Heart', audience: 'Jovens' },
              ]),
            }}
            onChange={(v) => updates.push(v)}
          />
          <SectionsEditor
            value={[{ icon: 'Heart', title: 'Carisma', content: 'Amor', iconColor: 'primary' }]}
            onChange={(v) => updates.push(v)}
          />
          <BlockEditor
            block={{
              id: 'blk-1',
              modId: 'Hero',
              props: { title: 'Bloco Hero', subtitle: 'Sub' },
              order: 0,
            }}
            index={0}
            totalBlocks={2}
            onUpdate={(b) => updates.push(b)}
            onDelete={() => updates.push('del')}
            onMoveUp={() => updates.push('up')}
            onMoveDown={() => updates.push('down')}
            isSelected
          />
          <BlockEditor
            block={{ id: 'blk-bad', modId: 'NaoExiste', props: {}, order: 1 }}
            index={1}
            totalBlocks={2}
            onUpdate={() => {}}
            onDelete={() => updates.push('del-bad')}
            onMoveUp={() => {}}
            onMoveDown={() => {}}
          />
          <DynamicModForm
            modId="Hero"
            propConfigs={[
              { name: 'title', label: 'Título', type: 'string', default: 'Olá' },
              {
                name: 'variant',
                label: 'Variante',
                type: 'select',
                options: ['a', 'b'],
                default: 'a',
              },
              { name: 'active', label: 'Ativo', type: 'boolean', default: true },
              { name: 'count', label: 'Qtd', type: 'number', default: 2 },
              { name: 'body', label: 'Corpo', type: 'string', multiline: true, default: '' },
            ]}
            values={{}}
            onChange={(v) => updates.push(v)}
          />
          <ModsLibrary onAddMod={(id) => updates.push(id)} disableDrag />
        </DndContext>,
      );

      await waitFor(() => expect(screen.getByText('Bloco Desconhecido')).toBeInTheDocument());
      fireEvent.click(screen.getByRole('button', { name: /Adicionar Parágrafo/i }));
      fireEvent.click(screen.getByRole('button', { name: /Adicionar Item/i }));
      fireEvent.click(screen.getAllByRole('button', { name: /Coração/i })[0]);
      expect(screen.getByText('Selecionar Ícone')).toBeInTheDocument();
      expect(updates.length).toBeGreaterThanOrEqual(2);
    } finally {
      globalThis.fetch = prevFetch;
    }
  });
});
