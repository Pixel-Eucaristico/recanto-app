export type FirestoreFilterOperator =
  '<' | '<=' | '==' | '!=' | '>=' | '>' | 'array-contains' | 'in' | 'not-in' | 'array-contains-any';

export interface FirestoreQueryFilter {
  field: string;
  operator: FirestoreFilterOperator;
  value: unknown;
}

export interface FirebaseServiceStore<T extends { id: string }> {
  create(data: Omit<T, 'id'>): Promise<T & { id: string }>;
  get(id: string): Promise<T | null>;
  list(orderByField?: string, direction?: 'asc' | 'desc'): Promise<T[]>;
  update(id: string, data: Partial<T>): Promise<T | null>;
  delete(id: string): Promise<void>;
  queryByField(field: string, value: unknown): Promise<T[]>;
  queryWithFilters(filters: FirestoreQueryFilter[]): Promise<T[]>;
}

export function removeUndefinedValues<T extends Record<string, unknown>>(obj: T): T {
  const result: Record<string, unknown> = { ...obj };
  for (const key in result) {
    const value = result[key];
    if (value === undefined) {
      delete result[key];
    } else if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      result[key] = removeUndefinedValues(value as Record<string, unknown>);
    }
  }
  return result as T;
}
