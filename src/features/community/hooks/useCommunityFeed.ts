'use client';

import { useCallback, useEffect, useState } from 'react';
import { communityService } from '@/application/community/CommunityService';
import { CommunityKind, CommunityPost, CommunityVisibility } from '@/domain/community/types';

interface Options {
  scope: CommunityVisibility;
  /** Um tipo ou lista. Omite pra incluir todos. */
  kind?: CommunityKind | CommunityKind[];
  /** Se true, agrega posts de TODOS escopos (usado no fórum global). Ignora scope.scope. */
  aggregateAll?: boolean;
  service?: Pick<typeof communityService, 'listAllAggregated' | 'listByScope'>;
}

export function useCommunityFeed({
  scope,
  kind,
  aggregateAll = false,
  service = communityService,
}: Options) {
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const kindKey = Array.isArray(kind) ? kind.join(',') : (kind ?? '');
  const scopeKey = JSON.stringify(scope);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = aggregateAll
        ? await service.listAllAggregated()
        : await service.listByScope(scope);
      const filtered = kindKey ? list.filter((p) => kindKey.split(',').includes(p.kind)) : list;
      setPosts(filtered);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scopeKey, kindKey, aggregateAll, service]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { posts, loading, error, reload };
}
