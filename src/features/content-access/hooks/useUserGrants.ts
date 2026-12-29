'use client';

import { useEffect, useRef, useState } from 'react';
import { ContentType } from '@/shared/types/content-access';

const EMPTY: ReadonlySet<string> = new Set();

export type ListGrantedContentIdsFn = (
  userId: string,
  contentType: ContentType,
) => Promise<ReadonlySet<string>>;

/**
 * Carrega o conjunto de IDs de conteúdos que o usuário tem grant explícito.
 * Use no catálogo pra desbloquear itens via `evaluateAccess`.
 */
export function useUserGrants(
  userId: string | undefined,
  contentType: ContentType,
  listGranted?: ListGrantedContentIdsFn,
) {
  const [grantedIds, setGrantedIds] = useState<ReadonlySet<string>>(EMPTY);
  const [loading, setLoading] = useState(false);
  const loaderRef = useRef(listGranted);
  loaderRef.current = listGranted;

  useEffect(() => {
    if (!userId) {
      setGrantedIds(EMPTY);
      return;
    }
    let alive = true;
    setLoading(true);
    const load = async () => {
      if (loaderRef.current) {
        return loaderRef.current(userId, contentType);
      }
      const { contentGrantService } =
        await import('@/application/content-access/ContentGrantService');
      return contentGrantService.listGrantedContentIds(userId, contentType);
    };

    load()
      .then((set) => {
        if (alive) setGrantedIds(set);
      })
      .catch((err) => {
        console.error('[useUserGrants] erro:', err);
        if (alive) setGrantedIds(EMPTY);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [userId, contentType]);

  return { grantedIds, loading };
}
