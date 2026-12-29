'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { StudentWriting, WritingsCounts } from '@/domain/formation/writings';

export interface StudentWritingsData {
  writings: StudentWriting[];
  counts: WritingsCounts | null;
  /** Fontes que falharam — exibir sem esconder o que carregou. */
  warnings: string[];
  /** True quando a lista foi cortada pelo teto de exibição. */
  truncated: boolean;
  loading: boolean;
  error: string | null;
  patch: (key: string, changes: Partial<StudentWriting>) => void;
}

export interface StudentWritingsResult {
  writings: StudentWriting[];
  counts: WritingsCounts;
  warnings: string[];
  truncated: boolean;
}

export type ListStudentWritingsFn = (params: {
  viewerId: string;
  isAdmin: boolean;
  studentId: string;
}) => Promise<StudentWritingsResult>;

/** Escritos de UM aluno, cortados pelas trilhas do viewer. */
export function useStudentWritings(
  viewerId: string | undefined,
  isAdmin: boolean,
  studentId: string,
  listForStudent?: ListStudentWritingsFn,
): StudentWritingsData {
  const [writings, setWritings] = useState<StudentWriting[]>([]);
  const [counts, setCounts] = useState<WritingsCounts | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [truncated, setTruncated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const loaderRef = useRef(listForStudent);
  loaderRef.current = listForStudent;

  const patch = useCallback((key: string, changes: Partial<StudentWriting>) => {
    setWritings((prev) => prev.map((w) => (w.key === key ? { ...w, ...changes } : w)));
  }, []);

  useEffect(() => {
    if (!viewerId || !studentId) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);

    const load = async () => {
      if (loaderRef.current) {
        return loaderRef.current({ viewerId, isAdmin, studentId });
      }
      const { studentWritingsService } =
        await import('@/application/formation/StudentWritingsService');
      return studentWritingsService.listForStudent({ viewerId, isAdmin, studentId });
    };

    load()
      .then((result) => {
        if (cancelled) return;
        setWritings(result.writings);
        setCounts(result.counts);
        setWarnings(result.warnings);
        setTruncated(result.truncated);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : String(e));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [viewerId, isAdmin, studentId]);

  return { writings, counts, warnings, truncated, loading, error, patch };
}
