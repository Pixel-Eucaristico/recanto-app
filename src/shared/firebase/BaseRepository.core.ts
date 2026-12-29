export interface WithId {
  id: string;
}

/** Remove undefined recursivamente — Firestore rejeita undefined em qualquer nível. */
export function stripUndefined(obj: Record<string, unknown>): Record<string, unknown> {
  return deepStrip(obj) as Record<string, unknown>;
}

export function deepStrip(value: unknown): unknown {
  if (value === undefined) return undefined;
  if (value === null) return null;
  if (Array.isArray(value)) {
    return value.map((v) => deepStrip(v)).filter((v) => v !== undefined);
  }
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const cleaned = deepStrip(v);
      if (cleaned !== undefined) out[k] = cleaned;
    }
    return out;
  }
  return value;
}

export function serializeRepositoryPayload(
  data: Record<string, unknown>,
  nowIso: string = new Date().toISOString(),
): Record<string, unknown> {
  return stripUndefined({ ...data, updated_at: nowIso });
}

export function deserializeRepositoryDoc<T extends WithId>(
  id: string,
  data: Record<string, unknown>,
): T {
  return { id, ...data } as T;
}
