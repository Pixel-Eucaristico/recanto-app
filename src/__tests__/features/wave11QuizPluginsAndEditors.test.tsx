import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import '@testing-library/jest-dom';
import MindMapPlugin from '@/features/lesson/activities/mind-map-plugin/MindMapPlugin';
import HabitDaysPlugin from '@/features/lesson/activities/habit-days-plugin/HabitDaysPlugin';
import CrosswordPlugin from '@/features/lesson/activities/crossword-plugin/CrosswordPlugin';
import VideoPlugin from '@/features/lesson/activities/video-plugin/VideoPlugin';
import ReflectionPlugin from '@/features/lesson/activities/reflection-plugin/ReflectionPlugin';
import { ClassifyPlayer } from '@/features/lesson/activities/quiz/components/ClassifyQuestion/ClassifyQuestion';
import { FillBlankPlayer } from '@/features/lesson/activities/quiz/components/FillBlankQuestion/FillBlankQuestion';
import { ClassifyEditor } from '@/features/lesson/activities/quiz/components/QuizBuilder/components/editors/ClassifyEditor';
import { MultipleChoiceEditor } from '@/features/lesson/activities/quiz/components/QuizBuilder/components/editors/MultipleChoiceEditor';
import { BlockEditor } from '@/features/library/components/BlockEditor/BlockEditor';
import { CreditsEditor } from '@/features/library/components/CreditsEditor';
import { GlossaryEditor } from '@/features/library/components/GlossaryEditor';
import { BibliographyEditor } from '@/features/library/components/BibliographyEditor';
import { detectVideoDuration } from '@/features/lesson/video-player';
import type { LessonComponentRuntimeContext } from '@/domain/lesson-components/types';
import type {
  ClassifyQuestion,
  FillBlankQuestion,
  MultipleChoiceQuestion,
} from '@/domain/quiz/types';
import type {
  BookBlock,
  BookCredits,
  BookGlossaryTerm,
  BookReference,
} from '@/domain/library/types';

describe('Wave 11 — Lesson Plugins, Quiz & Library Editors deep coverage', () => {
  it('MindMapPlugin, HabitDaysPlugin, CrosswordPlugin, VideoPlugin e ReflectionPlugin cobrem UI e summary', () => {
    const ctx: LessonComponentRuntimeContext = {
      userId: 'u-plug',
      trackId: 't-1',
      moduleId: 'm-1',
      lessonId: 'l-1',
    };

    const mmCfg = { template_id: 'tpl-1' };
    const MM_Ed = MindMapPlugin.EditorComponent;
    const MM_Pl = MindMapPlugin.PlayerComponent;
    const MM_Row = MindMapPlugin.ChecklistRowComponent;

    const hdCfg = { habit_id: 'hab-1', min_days: 3, window_days: 7 };
    const HD_Ed = HabitDaysPlugin.EditorComponent;
    const HD_Pl = HabitDaysPlugin.PlayerComponent;
    const HD_Row = HabitDaysPlugin.ChecklistRowComponent;

    const cwCfg = { puzzle_id: 'puz-1', min_score: 80 };
    const CW_Ed = CrosswordPlugin.EditorComponent;
    const CW_Pl = CrosswordPlugin.PlayerComponent;
    const CW_Row = CrosswordPlugin.ChecklistRowComponent;

    const vidCfg = { url: 'https://youtu.be/abc123', min_watch_percent: 80, duration_seconds: 90 };
    const V_Ed = VideoPlugin.EditorComponent;
    const V_Pl = VideoPlugin.PlayerComponent;
    const V_Row = VideoPlugin.ChecklistRowComponent;

    const view = render(
      <div>
        <MM_Ed config={mmCfg} required={false} onChange={(p) => Object.assign(mmCfg, p.config)} />
        <MM_Pl config={mmCfg} ctx={ctx} />
        <MM_Row config={mmCfg} ctx={ctx} />
        <HD_Ed config={hdCfg} required={true} onChange={(p) => Object.assign(hdCfg, p.config)} />
        <HD_Pl config={hdCfg} ctx={ctx} />
        <HD_Row config={hdCfg} ctx={ctx} />
        <CW_Ed config={cwCfg} required={true} onChange={(p) => Object.assign(cwCfg, p.config)} />
        <CW_Pl config={cwCfg} ctx={ctx} />
        <CW_Row config={cwCfg} ctx={ctx} />
        <V_Ed config={vidCfg} required={true} onChange={(p) => Object.assign(vidCfg, p.config)} />
        <V_Pl config={vidCfg} ctx={ctx} />
        <V_Row config={vidCfg} ctx={ctx} />
      </div>,
    );

    const inputs = view.container.querySelectorAll('input');
    if (inputs[0]) fireEvent.change(inputs[0], { target: { value: 'tpl-2' } });
    if (inputs[1]) fireEvent.change(inputs[1], { target: { value: 'hab-2' } });
    expect(MindMapPlugin.summary(mmCfg).label).toBe('Mapa mental');
    expect(HabitDaysPlugin.summary(hdCfg).label).toContain('Hábito');
    expect(CrosswordPlugin.summary(cwCfg).label).toContain('Palavras cruzadas');
    expect(VideoPlugin.summary(vidCfg).label).toBe('Vídeo');
    expect(ReflectionPlugin.summary({ require_submitted: false }).description).toContain(
      'rascunho',
    );
    view.unmount();
  });

  it('ClassifyQuestion, FillBlankQuestion, ClassifyEditor e MultipleChoiceEditor cobrem interações', () => {
    const classifyQ: ClassifyQuestion = {
      id: 'q-cls',
      kind: 'classify',
      text: 'Classifique',
      buckets: [
        { id: 'b1', label: 'Virtude Teologal' },
        { id: 'b2', label: 'Virtude Cardeal' },
      ],
      cards: [
        { id: 'c1', text: 'Fé', bucket_id: 'b1' },
        { id: 'c2', text: 'Prudência', bucket_id: 'b2' },
      ],
    };
    let clsVal: Record<string, string> = { c1: 'b1' };
    const clsView = render(
      <ClassifyPlayer
        question={classifyQ}
        value={clsVal}
        onChange={(next) => {
          clsVal = next;
        }}
        feedback={true}
      />,
    );
    const cardBtns = screen.getAllByRole('button', { name: 'Virtude Cardeal' });
    if (cardBtns[1]) fireEvent.click(cardBtns[1]);
    expect(clsVal.c2).toBe('b2');
    clsView.unmount();

    const fillQ: FillBlankQuestion = {
      id: 'q-fill',
      kind: 'fill_blank',
      text: 'Complete',
      template: 'Deus é __ e __.',
      blanks: [{ accepted: ['amor'] }, { accepted: ['luz'] }],
    };
    let fillVal = ['', ''];
    const fillView = render(
      <FillBlankPlayer
        question={fillQ}
        value={fillVal}
        onChange={(next) => {
          fillVal = next;
        }}
        feedback={{
          isCorrect: true,
          correctBlanks: [{ accepted: ['amor'] }, { accepted: ['luz'] }],
        }}
      />,
    );
    const blankInputs = fillView.container.querySelectorAll('input[type="text"]');
    if (blankInputs[0]) fireEvent.change(blankInputs[0], { target: { value: 'amor' } });
    expect(fillVal[0]).toBe('amor');
    fillView.unmount();

    const clsPatches: unknown[] = [];
    const ceView = render(
      <ClassifyEditor question={classifyQ} onChange={(patch) => clsPatches.push(patch)} />,
    );
    fireEvent.click(screen.getByRole('button', { name: /Categoria/i }));
    const catInput = screen.getByPlaceholderText('Categoria 1');
    fireEvent.change(catInput, { target: { value: 'Teologal' } });
    expect(clsPatches.length).toBeGreaterThanOrEqual(2);
    ceView.unmount();

    const mcQ: MultipleChoiceQuestion = {
      id: 'q-mc',
      kind: 'multiple_choice',
      text: 'Escolha',
      options: [
        { id: 'o1', text: 'Opção A', is_correct: true },
        { id: 'o2', text: 'Opção B', is_correct: false },
      ],
    };
    const mcPatches: unknown[] = [];
    const mceView = render(
      <MultipleChoiceEditor question={mcQ} onChange={(p) => mcPatches.push(p)} locked={true} />,
    );
    const radios = mceView.container.querySelectorAll('input[type="radio"]');
    if (radios[1]) fireEvent.click(radios[1]);
    expect(mcPatches.length).toBeGreaterThanOrEqual(1);
    mceView.unmount();
  });

  it('BlockEditor, CreditsEditor, GlossaryEditor e BibliographyEditor cobrem tipos/edição completa', () => {
    const block: BookBlock = {
      id: 'blk-ed-1',
      kind: 'paragraph',
      ref: '1:1',
      content: 'Conteúdo inicial',
    };
    const patches: unknown[] = [];
    let moved = '';
    let deleted = false;
    const beView = render(
      <BlockEditor
        block={block}
        index={1}
        total={3}
        onChange={(p) => patches.push(p)}
        onDelete={() => {
          deleted = true;
        }}
        onMoveUp={() => {
          moved = 'up';
        }}
        onMoveDown={() => {
          moved = 'down';
        }}
      />,
    );
    const selectKind = beView.container.querySelector('select') as HTMLSelectElement;
    if (selectKind) fireEvent.change(selectKind, { target: { value: 'quote' } });
    const btns = beView.container.querySelectorAll('button');
    if (btns[0]) fireEvent.click(btns[0]);
    if (btns[1]) fireEvent.click(btns[1]);
    const delBtn = beView.container.querySelector('button.text-error') as HTMLButtonElement;
    if (delBtn) fireEvent.click(delBtn);
    expect(patches.length).toBeGreaterThanOrEqual(1);
    expect(moved).not.toBe('');
    expect(deleted).toBe(true);
    beView.unmount();

    let credits: BookCredits = {
      title: 'Título',
      subtitle: 'Sub',
      authors: ['Autor A'],
      translators: ['Tradutor A'],
      illustrators: ['Ilust A'],
      editors: ['Ed A'],
      publisher: 'Ed Vozes',
      city: 'Petrópolis',
      edition: '2ª',
      year: 2022,
    };
    const credView = render(
      <CreditsEditor
        credits={credits}
        onChange={(next) => {
          credits = next;
        }}
      />,
    );
    const yearInput = credView.container.querySelector('input[type="number"]') as HTMLInputElement;
    if (yearInput) fireEvent.change(yearInput, { target: { value: '2025' } });
    expect(credits.year).toBe(2025);
    credView.unmount();

    let terms: BookGlossaryTerm[] = [{ id: 'gt_amor', term: 'Amor', definition: '<p>Dom</p>' }];
    const gView = render(
      <GlossaryEditor
        terms={terms}
        onChange={(next) => {
          terms = next;
        }}
      />,
    );
    const expandTermBtn = gView.container.querySelector('button[type="button"]');
    if (expandTermBtn) fireEvent.click(expandTermBtn);
    const saveTermBtn = screen.queryByRole('button', { name: /Salvar termo/i });
    if (saveTermBtn) fireEvent.click(saveTermBtn);
    const trashBtns = gView.container.querySelectorAll('button.text-error');
    if (trashBtns[0]) fireEvent.click(trashBtns[0]);
    gView.unmount();

    let refs: BookReference[] = [
      {
        id: 'ref-a',
        type: 'article',
        authors: [{ surname: 'SILVA', given_name: 'Ana' }],
        title: 'Artigo',
        journal: 'Revista',
        year: 2023,
      },
    ];
    const bView = render(
      <BibliographyEditor
        references={refs}
        citationStyle="abnt"
        onChange={(nextR) => {
          refs = nextR;
        }}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'APA' }));
    fireEvent.click(screen.getByRole('button', { name: 'CHICAGO' }));
    const editRefBtn = bView.container.querySelector('button.btn-ghost.btn-sm:not(.text-error)');
    if (editRefBtn) fireEvent.click(editRefBtn);
    bView.unmount();
  });

  it('detectVideoDuration cobre YouTube via fetchFn e HTML5 timeout/cleanup via fake timers', async () => {
    expect(await detectVideoDuration('')).toBeNull();
    expect(
      await detectVideoDuration(
        'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        async () => ({ ok: true, json: async () => ({ durationSeconds: 212 }) }) as Response,
      ),
    ).toBe(212);
    expect(
      await detectVideoDuration(
        'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
        async () => ({ ok: false }) as Response,
      ),
    ).toBeNull();
    expect(
      await detectVideoDuration('https://www.youtube.com/watch?v=dQw4w9WgXcQ', async () => {
        throw new Error('net err');
      }),
    ).toBeNull();

    jest.useFakeTimers();
    try {
      const pending = detectVideoDuration('https://cdn.example/video.mp4');
      jest.advanceTimersByTime(10_000);
      expect(await pending).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });
});
