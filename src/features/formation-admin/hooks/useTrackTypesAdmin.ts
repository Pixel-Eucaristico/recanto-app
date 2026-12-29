'use client';

import { useCallback, useEffect, useState } from 'react';
import { formationAdminService } from '@/application/formation/FormationAdminService';
import type { FormationTrackType } from '@/domain/formation/types';

export function useTrackTypesAdmin(
  service: Pick<
    typeof formationAdminService,
    'listTrackTypes' | 'saveTrackType' | 'deleteTrackType'
  > = formationAdminService,
) {
  const [types, setTypes] = useState<FormationTrackType[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setTypes(await service.listTrackTypes());
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [service]);

  useEffect(() => {
    reload();
  }, [reload]);

  async function save(
    input: Parameters<typeof formationAdminService.saveTrackType>[0],
  ): Promise<FormationTrackType> {
    setSaving(true);
    setError(null);
    try {
      const result = await service.saveTrackType(input);
      await reload();
      return result;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      throw e;
    } finally {
      setSaving(false);
    }
  }

  async function remove(id: string): Promise<void> {
    setSaving(true);
    setError(null);
    try {
      await service.deleteTrackType(id);
      await reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      throw e;
    } finally {
      setSaving(false);
    }
  }

  return { types, loading, saving, error, reload, save, remove };
}
