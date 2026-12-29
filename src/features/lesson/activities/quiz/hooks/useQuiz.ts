'use client';

import { useCallback, useEffect, useState } from 'react';
import { quizService } from '@/application/quiz/QuizService';
import { ShuffledQuiz, QuizAttempt, QuestionAnswer } from '@/domain/quiz/types';
import { ScoreResult } from '@/domain/quiz/entities/QuizAttempt';
import { useCurrentUser } from '@/shared/hooks/useCurrentUser';

interface UseQuizOptions {
  lessonId?: string | null;
  quizId?: string | null;
  service?: Pick<
    typeof quizService,
    | 'getShuffledForLesson'
    | 'getShuffled'
    | 'hasPassed'
    | 'hasAttempted'
    | 'getLatestResult'
    | 'submit'
  >;
}

export function useQuiz({ lessonId, quizId, service = quizService }: UseQuizOptions) {
  const user = useCurrentUser();
  const [shuffled, setShuffled] = useState<ShuffledQuiz | null>(null);
  const [loading, setLoading] = useState<boolean>(!!(lessonId || quizId));
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<{
    attempt: QuizAttempt;
    scoreDetail: ScoreResult;
    persisted: boolean;
  } | null>(null);
  const [passed, setPassed] = useState<boolean>(false);
  const [hasAttempted, setHasAttempted] = useState<boolean>(false);

  const load = useCallback(async () => {
    if (!lessonId && !quizId) return;
    try {
      setLoading(true);
      setError(null);
      const q = lessonId
        ? await service.getShuffledForLesson(lessonId)
        : quizId
          ? await service.getShuffled(quizId)
          : null;
      setShuffled(q);
      if (q && user) {
        setPassed(await service.hasPassed(user.id, q.quiz.id));
        const attempted = await service.hasAttempted(user.id, q.quiz.id);
        setHasAttempted(attempted);
        // Se já tentou, carrega último resultado pra mostrar direto (sem reabrir player).
        if (attempted) {
          const prev = await service.getLatestResult(user.id, q.quiz.id);
          if (prev) setResult({ ...prev, persisted: true });
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [lessonId, quizId, user?.id]);

  useEffect(() => {
    load();
  }, [load]);

  const submit = useCallback(
    async (answers: Record<string, QuestionAnswer>) => {
      if (!shuffled || !user) return null;
      setSubmitting(true);
      setError(null);
      try {
        const res = await service.submit({
          userId: user.id,
          quizId: shuffled.quiz.id,
          answers,
          questionOrder: shuffled.order,
        });
        setResult(res);
        setPassed(res.attempt.passed || passed);
        if (res.persisted) setHasAttempted(true);
        return res;
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
        throw err;
      } finally {
        setSubmitting(false);
      }
    },
    [shuffled, user, passed],
  );

  const restart = useCallback(() => {
    // Só limpa result — não re-fetch (sobrescreveria pra mostrar resultado anterior de novo).
    setResult(null);
  }, []);

  return { shuffled, loading, error, submitting, result, passed, hasAttempted, submit, restart };
}
