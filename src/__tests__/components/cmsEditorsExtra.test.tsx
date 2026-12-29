import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { DndContext } from '@dnd-kit/core';
import { PillarsEditor } from '@/components/cms-editor/PillarsEditor';
import { InfographicCardsEditor } from '@/components/cms-editor/InfographicCardsEditor';
import { ActionsGridEditor } from '@/components/cms-editor/ActionsGridEditor';
import { ProjectsShowcaseEditor } from '@/components/cms-editor/ProjectsShowcaseEditor';
import { TextImageAnimationEditor } from '@/components/cms-editor/TextImageAnimationEditor';
import { FormationStagesEditor } from '@/components/cms-editor/FormationStagesEditor';
import { OurLadyHeaderEditor } from '@/components/cms-editor/OurLadyHeaderEditor';
import { MenuItemEditor } from '@/components/cms-editor/MenuItemEditor';
import { EvangelizationActionsVisualEditor } from '@/components/cms-editor/EvangelizationActionsVisualEditor';
import { HeroWithAnimationEditor } from '@/components/cms-editor/HeroWithAnimationEditor';
import { PageMenuConfig } from '@/components/cms-editor/PageMenuConfig';

describe('Remaining CMS Editor components', () => {
  it('renderiza editores visuais de blocos CMS sem mocks', async () => {
    const prevFetch = globalThis.fetch;
    globalThis.fetch = (async () => ({
      ok: true,
      json: async () => [{ id: 'none', name: 'Sem Animação', file: null }],
    })) as unknown as typeof fetch;

    const changes: unknown[] = [];

    try {
      render(
        <DndContext>
          <PillarsEditor
            value={[
              {
                icon: 'Heart',
                title: 'Caridade',
                description: 'Amar sempre',
                iconColor: 'primary',
                actionType: 'url',
                buttonText: 'Ver',
                buttonLink: '/caridade',
              },
            ]}
            onChange={(v) => changes.push(v)}
          />
          <InfographicCardsEditor
            value={[
              {
                id: 'card-1',
                title: 'Maria',
                body: '<p>Mãe da Igreja</p>',
                imagePosition: 'float-start',
                iconName: 'Heart',
              },
            ]}
            onChange={(v) => changes.push(v)}
          />
          <ActionsGridEditor
            value={{
              title: 'Ações',
              actions: [{ title: 'Acolher', description: 'Escuta', image: '/a.jpg' }],
            }}
            onChange={(v) => changes.push(v)}
          />
          <ProjectsShowcaseEditor
            value={{
              title: 'Projetos',
              projects: JSON.stringify([
                {
                  title: 'Retiro',
                  description: 'Fim de semana',
                  image: '/r.jpg',
                  category: 'retiro',
                },
              ]),
            }}
            onChange={(v) => changes.push(v)}
          />
          <TextImageAnimationEditor
            value={{
              title: 'História',
              paragraphs: ['<p>Início</p>'],
              image: '/h.jpg',
              layout: 'text-left',
            }}
            onChange={(v) => changes.push(v)}
          />
          <FormationStagesEditor
            value={[{ title: 'Etapa 1', description: 'Base', lottieUrl: '' }]}
            onChange={(v) => changes.push(v)}
          />
          <OurLadyHeaderEditor
            value={{
              imageUrl: '/ns.svg',
              title: 'Nossa Senhora',
              subtitle: 'Mãe de Deus',
            }}
            onChange={(v) => changes.push(v)}
          />
          <HeroWithAnimationEditor
            value={{
              title: 'Hero',
              subtitle: 'Subtítulo',
              lottieUrl: '',
              variant: 'fullscreen',
            }}
            onChange={(v) => changes.push(v)}
          />
          <EvangelizationActionsVisualEditor
            value={{
              title: 'Evangelização',
              actions: JSON.stringify([
                { title: 'Oração', description: 'Terço', icon: 'Heart', audience: 'Jovens' },
              ]),
            }}
            onChange={(v) => changes.push(v)}
          />
          <MenuItemEditor
            item={{
              id: 'm1',
              title: 'Institucional',
              url: '/sobre',
              icon: 'Heart',
              order: 0,
              items: [{ id: 'm2', title: 'Carisma', url: '/carisma', order: 0 }],
            }}
            onUpdate={(id, u) => changes.push({ id, u })}
            onDelete={(id) => changes.push(id)}
            onAddSubItem={(id) => changes.push(id)}
          />
          <PageMenuConfig
            page={{
              id: 'p1',
              title: 'Sobre',
              slug: '/sobre',
              blocks: [],
              is_published: true,
              show_in_menu: true,
              created_at: '2025-01-01T00:00:00Z',
              updated_at: '2025-01-01T00:00:00Z',
            }}
            onSave={async (u) => {
              changes.push(u);
            }}
          />
        </DndContext>,
      );

      await waitFor(() => expect(screen.getByDisplayValue('Caridade')).toBeInTheDocument());
      const addBtns = screen.getAllByRole('button', { name: /Adicionar/i });
      addBtns.forEach((btn) => fireEvent.click(btn));

      const configBtn = screen
        .getAllByRole('button')
        .find(
          (b) =>
            b.getAttribute('title')?.includes('Configurar') ||
            b.textContent?.includes('Configurar'),
        );
      if (configBtn) fireEvent.click(configBtn);

      expect(changes.length).toBeGreaterThanOrEqual(3);
    } finally {
      globalThis.fetch = prevFetch;
    }
  });
});
