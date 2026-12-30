import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import { BlockReader } from '@/features/library/components/BookReader/components/BlockReader';
import { CreditsEditor } from '@/features/library/components/CreditsEditor/CreditsEditor';
import { LessonComponentsEditor } from '@/features/formation-admin/components/LessonComponentsEditor';
import { EvangelizationActionsVisualEditor } from '@/components/cms-editor/EvangelizationActionsVisualEditor';
import { ProjectsShowcaseEditor } from '@/components/cms-editor/ProjectsShowcaseEditor';
import { ActionsGridEditor } from '@/components/cms-editor/ActionsGridEditor';
import { ChapterEditor } from '@/features/library/components/ChapterEditor/ChapterEditor';
import ModsLibrary from '@/components/cms-editor/ModsLibrary';
import type { BookCredits, BookChapter } from '@/domain/library/types';
import type { LessonComponentInstance } from '@/domain/lesson-components/types';

describe('Wave 11 push past 80% C — readers, library editors and visual CMS editors', () => {
  it('exercises BlockReader, CreditsEditor, ChapterEditor and LessonComponentsEditor', () => {
    const events: string[] = [];
    const blocks = [
      { id: 'b1', kind: 'heading' as const, heading_level: 2, ref: '1', content: 'Cabecalho' },
      { id: 'b2', kind: 'quote' as const, ref: '2', content: 'Citacao de santo' },
      { id: 'b3', kind: 'list' as const, ref: '3', content: '- Item um\n- Item dois' },
      { id: 'b4', kind: 'code' as const, ref: '4', content: 'const y = 2;' },
      { id: 'b5', kind: 'image_ref' as const, ref: '5', content: '/foto.png|Legenda foto' },
      {
        id: 'b6',
        kind: 'paragraph' as const,
        ref: '6',
        content: 'Paragrafo importante sobre a graca de Deus[^1].',
      },
    ];

    const brR = render(
      <div>
        {blocks.map((block) => (
          <BlockReader
            key={block.id}
            block={block}
            chapter={1}
            fontPx={16}
            isBookmarked={block.id === 'b2'}
            onBookmark={() => events.push(`bm:${block.id}`)}
            onVisible={() => {}}
            blockHighlights={
              block.id === 'b6'
                ? [
                    {
                      id: 'h1',
                      user_id: 'u1',
                      book_id: 'bk1',
                      ref: '6',
                      color: 'yellow',
                      selected_text: 'graca',
                      occurrence_index: 0,
                      created_at: '',
                    },
                  ]
                : []
            }
            commentCount={block.id === 'b6' ? 2 : 0}
            blockTags={
              block.id === 'b6'
                ? [
                    {
                      id: 'tg1',
                      user_id: 'u1',
                      book_id: 'bk1',
                      chapter_order: 1,
                      ref: '6',
                      text: 'Oração',
                      color: 'yellow',
                      created_at: '',
                    },
                  ]
                : []
            }
            footnotes={[
              { id: 'fn1', anchor_block_id: 'b6', number: 1, content: 'Referencia de nota' },
            ]}
            onAddHighlight={async () => {}}
            onRemoveHighlight={async () => {}}
            onAddTag={async () => {}}
            onRemoveTag={async () => {}}
            onOpenComment={() => events.push(`cmt:${block.id}`)}
          />
        ))}
      </div>,
    );
    const moreBtns = brR.container.querySelectorAll('button[aria-label*="Mostrar mais"]');
    if (moreBtns[0]) fireEvent.click(moreBtns[0]);
    expect(screen.getByText('Oração')).toBeTruthy();
    brR.unmount();

    const creditUpdates: BookCredits[] = [];
    const creditsR = render(
      <CreditsEditor
        credits={{
          title: 'Suma',
          authors: ['São Tomás'],
          translators: ['Trad 1'],
          publisher: 'Recanto',
          year: 2025,
          isbn: '978-000',
          copyright: '© 2025',
          license: 'CC',
        }}
        onChange={(c) => creditUpdates.push(c)}
      />,
    );
    fireEvent.change(screen.getByDisplayValue('São Tomás'), {
      target: { value: 'Tomás de Aquino' },
    });
    fireEvent.change(screen.getByDisplayValue('978-000'), { target: { value: '978-111' } });
    fireEvent.change(screen.getByDisplayValue('© 2025'), { target: { value: '© 2026' } });
    fireEvent.change(screen.getByDisplayValue('CC'), { target: { value: 'MIT' } });
    const addPeopleBtns = screen.getAllByRole('button', { name: /Adicionar/i });
    fireEvent.click(addPeopleBtns[0]);
    creditsR.unmount();

    const specialKinds: BookChapter['kind'][] = ['bibliography', 'glossary', 'credits'];
    for (const kind of specialKinds) {
      const chap: BookChapter = {
        id: `c-${kind}`,
        book_id: 'bk1',
        order: 1,
        kind,
        title: `Secao ${kind}`,
        blocks: [],
        references: [],
        glossary_terms: [],
        credits: { title: 'Suma' },
        created_at: '',
        updated_at: '',
      };
      const ceR = render(
        <ChapterEditor
          bookId="bk1"
          chapter={chap}
          defaultOrder={1}
          saving={false}
          onSave={async () => {}}
          onCancel={() => {}}
        />,
      );
      expect(screen.getByDisplayValue(`Secao ${kind}`)).toBeTruthy();
      ceR.unmount();
    }

    let comps: LessonComponentInstance[] = [];
    const lceR = render(
      <LessonComponentsEditor
        value={comps}
        onChange={(next) => {
          comps = next;
        }}
      />,
    );
    const addCompSelect = lceR.container.querySelector('select');
    if (addCompSelect) {
      for (const opt of Array.from(addCompSelect.options).filter((o) => o.value)) {
        fireEvent.change(addCompSelect, { target: { value: opt.value } });
      }
    }
    lceR.unmount();
    expect(creditUpdates.length).toBeGreaterThan(0);
  });

  it('exercises ModsLibrary and visual CMS editors move/delete actions', () => {
    const addedMods: string[] = [];
    const modsR = render(<ModsLibrary onAddMod={(id) => addedMods.push(id)} disableDrag />);
    const addModBtns = screen.getAllByTitle('Adicionar');
    fireEvent.click(addModBtns[0]);
    expect(addedMods).toHaveLength(1);
    modsR.unmount();

    const cmsOut: unknown[] = [];
    const evR = render(
      <EvangelizationActionsVisualEditor
        value={{
          title: 'Acoes',
          actions: JSON.stringify([
            { title: 'A1', description: 'D1', icon: 'Heart', audience: 'Jovens' },
            { title: 'A2', description: 'D2', icon: 'Star', audience: 'Familias' },
          ]),
        }}
        onChange={(v) => cmsOut.push(v)}
      />,
    );
    evR.container
      .querySelectorAll('button[title="Mover para baixo"], button[title="Mover para cima"]')
      .forEach((b) => fireEvent.click(b));
    evR.unmount();

    const prR = render(
      <ProjectsShowcaseEditor
        value={{
          title: 'Projetos',
          projects: JSON.stringify([
            { title: 'Pr1', description: 'D1', category: 'social', image: '/1.png' },
            { title: 'Pr2', description: 'D2', category: 'educacao', image: '/2.png' },
          ]),
        }}
        onChange={(v) => cmsOut.push(v)}
      />,
    );
    prR.container
      .querySelectorAll('button[title="Mover para baixo"], button[title="Mover para cima"]')
      .forEach((b) => fireEvent.click(b));
    prR.unmount();

    const agR = render(
      <ActionsGridEditor
        value={{
          title: 'Grid',
          actions: [
            {
              iconName: 'Heart',
              title: 'Ag1',
              description: 'D1',
              buttonText: 'Go',
              buttonUrl: '/',
            },
            {
              iconName: 'Star',
              title: 'Ag2',
              description: 'D2',
              buttonText: 'Go2',
              buttonUrl: '/2',
            },
          ] as never,
        }}
        onChange={(v) => cmsOut.push(v)}
      />,
    );
    agR.container
      .querySelectorAll('button[title="Mover para baixo"], button[title="Mover para cima"]')
      .forEach((b) => fireEvent.click(b));
    agR.unmount();
    expect(cmsOut.length).toBeGreaterThan(0);
  });
});
