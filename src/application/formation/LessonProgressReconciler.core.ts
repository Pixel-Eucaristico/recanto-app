/**
 * Reconcilia LessonProgress com estado real de outras collections.
 *
 * Casos resolvidos:
 * 1. Vídeo atingiu mínimo mas video_completed_at ainda null (ex: queda de energia antes do save).
 * 2. Reflexão existe com status submitted/reviewed mas reflection_submitted=false.
 * 3. Quiz tem attempt passed=true mas quiz_passed=false.
 * 4. Usuário postou no fórum da aula mas forum_post_made=false.
 *
 * Rodado uma vez por load da página da aula — idempotente, só atualiza se divergente.
 */
import type { LessonProgress, FormationLesson } from '@/domain/formation/types';

export interface ReconcileResult {
  updated: boolean;
  changed: string[];
  progress: LessonProgress;
}

export interface LessonProgressReconcilerDeps {
  progress: {
    getOrCreate(
      userId: string,
      lessonId: string,
      moduleId: string,
      trackId: string,
    ): Promise<LessonProgress>;
    upsert(
      userId: string,
      lessonId: string,
      patch: Partial<LessonProgress>,
    ): Promise<LessonProgress>;
  };
  reflection?: {
    findByLesson(userId: string, lessonId: string): Promise<{ status: string } | null>;
  };
  quiz?: {
    hasPassed(userId: string, quizId: string): Promise<boolean>;
  };
  communityPost?: {
    findByLesson(
      trackId: string,
      lessonId: string,
    ): Promise<Array<{ created_by: string; kind: string }>>;
  };
  crossword?: {
    getByLesson(lessonId: string): Promise<{ id: string } | null>;
    getLatestResult(
      userId: string,
      puzzleId: string,
    ): Promise<{ correct: number; total: number } | null>;
  };
  wordSearch?: {
    getByLesson(lessonId: string): Promise<{ id: string } | null>;
    hasCompleted(userId: string, puzzleId: string): Promise<boolean>;
  };
  flashcard?: {
    getDeckByLesson(lessonId: string): Promise<{ id: string } | null>;
    hasReviewed(userId: string, deckId: string): Promise<boolean>;
  };
  caseStudy?: {
    getByLesson(lessonId: string): Promise<{ id: string } | null>;
    hasRun(userId: string, caseStudyId: string): Promise<boolean>;
  };
  mindMap?: {
    getTemplateByLesson(lessonId: string): Promise<{ id: string } | null>;
  };
  studentMindMap?: {
    findByUserAndTemplate(userId: string, templateId: string): Promise<unknown>;
  };
}

export class LessonProgressReconciler {
  constructor(private readonly deps: LessonProgressReconcilerDeps) {}

  /**
   * Checa divergências e upserta quando necessário.
   * Retorna o progress final + lista do que mudou (pra log/UI).
   */
  async reconcile(
    userId: string,
    lesson: FormationLesson,
    moduleId: string,
    trackId: string,
  ): Promise<ReconcileResult> {
    const current = await this.deps.progress.getOrCreate(userId, lesson.id, moduleId, trackId);
    const patch: Partial<LessonProgress> = {};
    const changed: string[] = [];

    // 1. Vídeo atingiu mínimo mas completed_at null
    const min = lesson.min_watch_percent ?? 0;
    if (min > 0 && current.video_watch_percent >= min && !current.video_completed_at) {
      patch.video_completed_at = new Date().toISOString();
      changed.push('video_completed_at');
    }

    // 2. Reflexão enviada mas flag false
    if (!current.reflection_submitted && lesson.requires_reflection && this.deps.reflection) {
      const ref = await this.deps.reflection.findByLesson(userId, lesson.id);
      if (ref && (ref.status === 'submitted' || ref.status === 'reviewed')) {
        patch.reflection_submitted = true;
        changed.push('reflection_submitted');
      }
    }

    // 3. Quiz aprovado mas flag false
    if (!current.quiz_passed && lesson.requires_quiz && lesson.quiz_id && this.deps.quiz) {
      const passed = await this.deps.quiz.hasPassed(userId, lesson.quiz_id);
      if (passed) {
        patch.quiz_passed = true;
        changed.push('quiz_passed');
      }
    }

    // 4. Post no fórum da aula mas flag false
    if (!current.forum_post_made && lesson.requires_forum_post && this.deps.communityPost) {
      const posts = await this.deps.communityPost.findByLesson(trackId, lesson.id);
      if (posts.some((p) => p.created_by === userId && p.kind === 'forum')) {
        patch.forum_post_made = true;
        changed.push('forum_post_made');
      }
    }

    // 5. Crossword finalizado mas flag false
    if (!current.crossword_passed && lesson.requires_crossword && this.deps.crossword) {
      try {
        const puzzle = await this.deps.crossword.getByLesson(lesson.id);
        if (puzzle) {
          const res = await this.deps.crossword.getLatestResult(userId, puzzle.id);
          if (res && res.correct === res.total) {
            patch.crossword_passed = true;
            changed.push('crossword_passed');
          }
        }
      } catch {
        /* optional activity check */
      }
    }

    // 6. Word search finalizado mas flag false
    if (!current.word_search_passed && lesson.requires_word_search && this.deps.wordSearch) {
      try {
        const puzzle = await this.deps.wordSearch.getByLesson(lesson.id);
        if (puzzle) {
          const done = await this.deps.wordSearch.hasCompleted(userId, puzzle.id);
          if (done) {
            patch.word_search_passed = true;
            changed.push('word_search_passed');
          }
        }
      } catch {
        /* optional activity check */
      }
    }

    // 7. Flashcards revisado mas flag false
    if (!current.flashcards_passed && lesson.requires_flashcards && this.deps.flashcard) {
      try {
        const deck = await this.deps.flashcard.getDeckByLesson(lesson.id);
        if (deck) {
          const done = await this.deps.flashcard.hasReviewed(userId, deck.id);
          if (done) {
            patch.flashcards_passed = true;
            changed.push('flashcards_passed');
          }
        }
      } catch {
        /* optional activity check */
      }
    }

    // 8. Case study finalizado mas flag false
    if (!current.case_study_passed && lesson.requires_case_study && this.deps.caseStudy) {
      try {
        const cs = await this.deps.caseStudy.getByLesson(lesson.id);
        if (cs) {
          const done = await this.deps.caseStudy.hasRun(userId, cs.id);
          if (done) {
            patch.case_study_passed = true;
            changed.push('case_study_passed');
          }
        }
      } catch {
        /* optional activity check */
      }
    }

    // 9. Mind map salvo mas flag false
    if (
      !current.mind_map_passed &&
      lesson.requires_mind_map &&
      this.deps.mindMap &&
      this.deps.studentMindMap
    ) {
      try {
        const tpl = await this.deps.mindMap.getTemplateByLesson(lesson.id);
        if (tpl) {
          const saved = await this.deps.studentMindMap.findByUserAndTemplate(userId, tpl.id);
          if (saved) {
            patch.mind_map_passed = true;
            changed.push('mind_map_passed');
          }
        }
      } catch {
        /* optional activity check */
      }
    }

    // 10. Auto-complete: obrigatórias feitas → status=completed (desbloqueia próxima aula)
    // Mapa mental fica de fora: é atividade exploratória, sempre opcional (ver
    // ActivityManager `canBeRequired: false`). O builder liga `requires_mind_map`
    // só pra indicar que a aula TEM mapa — tratá-lo como obrigatório travava a
    // conclusão da aula até o aluno salvar o mapa.
    const merged = { ...current, ...patch };
    const videoOk =
      (lesson.min_watch_percent ?? 0) === 0 ||
      (merged.video_watch_percent ?? 0) >= (lesson.min_watch_percent ?? 0);
    const reflectionOk = !lesson.requires_reflection || !!merged.reflection_submitted;
    const quizOk = !lesson.requires_quiz || !!merged.quiz_passed;
    const forumOk = !lesson.requires_forum_post || !!merged.forum_post_made;
    const crosswordOk = !lesson.requires_crossword || !!merged.crossword_passed;
    const wordSearchOk = !lesson.requires_word_search || !!merged.word_search_passed;
    const flashcardsOk = !lesson.requires_flashcards || !!merged.flashcards_passed;
    const caseStudyOk = !lesson.requires_case_study || !!merged.case_study_passed;
    const allRequiredOk =
      videoOk &&
      reflectionOk &&
      quizOk &&
      forumOk &&
      crosswordOk &&
      wordSearchOk &&
      flashcardsOk &&
      caseStudyOk;

    if (allRequiredOk && merged.status !== 'completed') {
      patch.status = 'completed';
      if (!merged.completed_at) patch.completed_at = new Date().toISOString();
      changed.push('status=completed');
    }

    if (changed.length === 0) {
      return { updated: false, changed: [], progress: current };
    }

    const updated = await this.deps.progress.upsert(userId, lesson.id, patch);
    return { updated: true, changed, progress: updated };
  }
}
