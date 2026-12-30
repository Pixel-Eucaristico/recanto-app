import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import { DndContext } from '@dnd-kit/core';
import { SectionsEditor } from '@/components/cms-editor/SectionsEditor';
import { FormationStagesEditor } from '@/components/cms-editor/FormationStagesEditor';
import ProjectsEditor from '@/components/cms-editor/ProjectsEditor';
import { ButtonsEditor } from '@/components/cms-editor/ButtonsEditor';
import { ParagraphsEditor } from '@/components/cms-editor/ParagraphsEditor';
import { TextListEditor } from '@/components/cms-editor/TextListEditor';
import { HeroWithAnimationEditor } from '@/components/cms-editor/HeroWithAnimationEditor';
import EvangelizationActionsEditor from '@/components/cms-editor/EvangelizationActionsEditor';
import TestimonialsEditor from '@/components/cms-editor/TestimonialsEditor';
import { TextImageAnimationEditor } from '@/components/cms-editor/TextImageAnimationEditor';
import { EvangelizationActionsVisualEditor } from '@/components/cms-editor/EvangelizationActionsVisualEditor';
import { ProjectsShowcaseEditor } from '@/components/cms-editor/ProjectsShowcaseEditor';
import { ActionsGridEditor } from '@/components/cms-editor/ActionsGridEditor';
import { PillarsEditor } from '@/components/cms-editor/PillarsEditor';
import { InfographicCardsEditor } from '@/components/cms-editor/InfographicCardsEditor';
import PageTab from '@/features/admin/components/PageTab';
import type { HeroWithAnimationProps } from '@/components/mods/HeroWithAnimation';
import type { TextImageAnimationProps } from '@/components/mods/TextImageAnimation';

describe('Wave 11 — CMS Visual Editors & Admin PageTab deep coverage', () => {
  it('SectionsEditor, FormationStagesEditor, ProjectsEditor e HeroWithAnimationEditor cobrem edição', () => {
    let sections = [{ icon: 'Heart', title: 'S1', content: '<p>C</p>', iconColor: 'primary' }];
    const secView = render(
      <SectionsEditor
        value={sections}
        onChange={(next) => {
          sections = next;
        }}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Adicionar Seção/i }));
    expect(sections).toHaveLength(2);
    secView.unmount();

    let stages = [{ title: 'Etapa 1', description: 'Desc', lottieUrl: '/animations/a.json' }];
    const stgView = render(
      <FormationStagesEditor
        value={stages}
        onChange={(next) => {
          stages = next;
        }}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Adicionar Etapa/i }));
    expect(stages).toHaveLength(2);
    stgView.unmount();

    let projJson = JSON.stringify([
      { id: 1, title: 'Proj 1', description: 'D1', image: '', category: 'formacao', link: '' },
    ]);
    const prjView = render(
      <ProjectsEditor
        value={projJson}
        onChange={(next) => {
          projJson = next;
        }}
      />,
    );
    const prjAdd = screen.queryByRole('button', { name: /Adicionar/i });
    if (prjAdd) fireEvent.click(prjAdd);
    prjView.unmount();

    let hero: HeroWithAnimationProps = {
      variant: 'fullscreen',
      title: 'Recanto',
      subtitle: 'Sub',
      lottieUrl: '/animations/h.json',
    };
    const heroView = render(
      <HeroWithAnimationEditor
        value={hero}
        onChange={(next) => {
          hero = next;
        }}
      />,
    );
    const sel = heroView.container.querySelector('select');
    if (sel) fireEvent.change(sel, { target: { value: 'compact' } });
    expect(hero.variant).toBe('compact');
    heroView.unmount();
  });

  it('ButtonsEditor, ParagraphsEditor, TextListEditor e EvangelizationActionsEditor cobrem edição', () => {
    let buttons: Array<{ text: string; url: string; style: 'primary' | 'secondary' | 'outline' }> =
      [{ text: 'Clique', url: '/sobre', style: 'primary' }];
    const btnView = render(
      <ButtonsEditor
        value={buttons}
        onChange={(next) => {
          buttons = next as typeof buttons;
        }}
      />,
    );
    const addBtn = screen.queryByRole('button', { name: /Adicionar/i });
    if (addBtn) fireEvent.click(addBtn);
    btnView.unmount();

    let paragraphs = ['Primeiro parágrafo'];
    const pView = render(
      <ParagraphsEditor
        value={paragraphs}
        onChange={(next) => {
          paragraphs = next;
        }}
      />,
    );
    const pAdd = screen.queryByRole('button', { name: /Adicionar/i });
    if (pAdd) fireEvent.click(pAdd);
    expect(paragraphs.length).toBeGreaterThanOrEqual(2);
    pView.unmount();

    let items = ['Item 1'];
    const tlView = render(
      <TextListEditor
        value={items}
        onChange={(next) => {
          items = next;
        }}
      />,
    );
    const tlAdd = screen.queryByRole('button', { name: /Adicionar/i });
    if (tlAdd) fireEvent.click(tlAdd);
    tlView.unmount();

    let evVal: Record<string, unknown> = {
      title: 'Missão',
      actions: JSON.stringify([
        { id: 1, title: 'Ev 1', description: 'Desc', icon: 'Heart', audience: 'Todos' },
      ]),
    };
    const evView = render(
      <EvangelizationActionsEditor
        value={evVal}
        onChange={(next) => {
          evVal = next;
        }}
      />,
    );
    const evAdd = screen.queryByRole('button', { name: /Adicionar/i });
    if (evAdd) fireEvent.click(evAdd);
    evView.unmount();
  });

  it('PillarsEditor, InfographicCardsEditor, TestimonialsEditor, TIA, ActionsGrid, Showcase e PageTab', async () => {
    let pillars = [
      {
        icon: 'Heart',
        title: 'Carisma',
        description: 'Amor',
        iconColor: 'primary',
        actionType: 'modal_block' as const,
        buttonText: 'Abrir',
        modalBlock: { modId: 'PixMod', props: { pixKey: '123' } },
      },
      {
        icon: 'Book',
        title: 'Formação',
        description: 'Estudo',
        iconColor: 'secondary',
        actionType: 'url' as const,
        buttonText: 'Ver',
        buttonLink: '/formacao',
      },
    ];
    const pilView = render(
      <DndContext>
        <PillarsEditor
          value={pillars}
          blockId="blk-2"
          onChange={(next) => {
            pillars = next as typeof pillars;
          }}
          onOpenLibrary={(cb) => cb('PixMod')}
        />
      </DndContext>,
    );
    const deleteBtns = pilView.container.querySelectorAll('button.text-error');
    if (deleteBtns[deleteBtns.length - 1]) fireEvent.click(deleteBtns[deleteBtns.length - 1]);
    expect(pillars).toHaveLength(1);
    pilView.unmount();

    let cards = [
      { id: 'c1', title: 'C1', body: '<p>B1</p>', imagePosition: 'float-start' as const },
      { id: 'c2', title: 'C2', body: '<p>B2</p>', imagePosition: 'float-end' as const },
    ];
    const icView = render(
      <InfographicCardsEditor
        value={cards}
        onChange={(next) => {
          cards = next as typeof cards;
        }}
      />,
    );
    const cardDelBtns = icView.container.querySelectorAll('button.text-error');
    if (cardDelBtns[0]) fireEvent.click(cardDelBtns[0]);
    expect(cards).toHaveLength(1);
    icView.unmount();

    let tJson = JSON.stringify([
      { id: 1, name: 'João', role: 'Servo', avatar: '', comment: 'Glória', date: '2026' },
      { id: 2, name: 'Maria', role: 'Serva', avatar: '', comment: 'Paz', date: '2026' },
    ]);
    const tView = render(
      <TestimonialsEditor
        value={tJson}
        onChange={(next) => {
          tJson = next;
        }}
      />,
    );
    const delTest = screen.queryByRole('button', { name: /Remover/i });
    if (delTest) fireEvent.click(delTest);
    tView.unmount();

    let tia: TextImageAnimationProps = {
      title: 'T',
      titleColor: 'primary',
      paragraphs: ['<p>P1</p>'],
      image: '',
      imageAlt: '',
      lottieUrl: '',
      layout: 'text-left',
      animationDirection: 'left',
    };
    const tiaView = render(
      <TextImageAnimationEditor
        value={tia}
        onChange={(next) => {
          tia = { ...tia, ...next };
        }}
      />,
    );
    fireEvent.click(screen.getByText('Texto à Direita'));
    tiaView.unmount();

    let evVis: { title?: string; actions?: string } = {
      title: 'Missão',
      actions: JSON.stringify([
        { title: 'A1', description: 'D1', icon: 'Heart', audience: 'J' },
        { title: 'A2', description: 'D2', icon: 'Star', audience: 'F' },
      ]),
    };
    const evvView = render(
      <EvangelizationActionsVisualEditor
        value={evVis}
        onChange={(next) => {
          evVis = next;
        }}
      />,
    );
    const evInputs = evvView.container.querySelectorAll('input');
    if (evInputs[0]) fireEvent.change(evInputs[0], { target: { value: 'Nova Missão' } });
    evvView.unmount();

    let projVis: { title?: string; projects?: string } = {
      title: 'Proj',
      projects: JSON.stringify([
        { title: 'P1', description: 'D1', image: '', category: 'formacao', link: '' },
        { title: 'P2', description: 'D2', image: '', category: 'misericordia', link: '' },
      ]),
    };
    const pvView = render(
      <ProjectsShowcaseEditor
        value={projVis}
        onChange={(next) => {
          projVis = next;
        }}
      />,
    );
    const pvInputs = pvView.container.querySelectorAll('input');
    if (pvInputs[0]) fireEvent.change(pvInputs[0], { target: { value: 'Nossos Projetos V2' } });
    pvView.unmount();

    let agVis = {
      title: 'Grid',
      actions: [
        { title: 'G1', description: 'D1', image: '' },
        { title: 'G2', description: 'D2', image: '' },
      ],
    };
    const agView = render(
      <ActionsGridEditor
        value={agVis}
        onChange={(next) => {
          agVis = next as typeof agVis;
        }}
      />,
    );
    const agInputs = agView.container.querySelectorAll('input');
    if (agInputs[0]) fireEvent.change(agInputs[0], { target: { value: 'Grid V2' } });
    agView.unmount();

    const pageSaved: unknown[] = [];
    const pageTabView = render(
      <PageTab
        fetchFn={async (_url, init) => {
          if (init?.method === 'PUT') {
            pageSaved.push(JSON.parse(String(init.body)));
            return { ok: true, json: async () => ({}) } as Response;
          }
          return {
            ok: true,
            json: async () => ({
              heroMission: {
                title: 'Hero PT',
                subtitle: 'Sub',
                badge: 'B',
                ctaText: 'Go',
                ctaLink: '/',
              },
              communityFeedbacks: [
                { id: 1, name: 'Ana', role: 'Membro', avatar: '', comment: 'Oi', date: '2026' },
              ],
              projects: [
                { id: 1, title: 'Proj', description: 'Desc', image: '', category: 'formacao' },
              ],
              evangelization: [],
            }),
          } as Response;
        }}
      />,
    );
    await waitFor(() => {
      expect(screen.getByDisplayValue('Ana')).toBeInTheDocument();
    });
    const saveBtn = screen.queryByRole('button', { name: /Salvar/i });
    if (saveBtn) fireEvent.click(saveBtn);
    pageTabView.unmount();
  });
});
