import {
  pointerWithin,
  rectIntersection,
  type CollisionDetection,
  type DragEndEvent,
} from '@dnd-kit/core';
import { arrayMove } from '@dnd-kit/sortable';
import { availableMods } from '@/components/mods';
import type { CMSBlock } from '@/types/cms-types';

export const customCollisionDetection: CollisionDetection = (args) => {
  const pointerCollisions = pointerWithin(args);

  if (pointerCollisions.length > 0) {
    const nestedDrop = pointerCollisions.find((c) => String(c.id).startsWith('drop:'));
    if (nestedDrop) return [nestedDrop];
    return pointerCollisions;
  }

  return rectIntersection(args);
};

export function formatCmsSlug(value: string): string {
  if (value.startsWith('http')) {
    return value;
  }
  return value
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-/]/g, '')
    .replace(/^\/+/, '');
}

export function resolveFinalCmsSlug(slug: string, urlType: 'home' | 'custom'): string {
  if (urlType === 'home' && !slug.startsWith('/')) {
    return `/${slug}`;
  }
  return slug;
}

export function cleanUndefined<T>(obj: T): T {
  if (Array.isArray(obj)) {
    return obj.map(cleanUndefined) as T;
  }
  if (obj !== null && typeof obj === 'object') {
    const record = obj as Record<string, unknown>;
    const cleaned: Record<string, unknown> = {};
    Object.keys(record).forEach((key) => {
      if (record[key] !== undefined) {
        cleaned[key] = cleanUndefined(record[key]);
      }
    });
    return cleaned as T;
  }
  return obj;
}

export function buildDefaultModProps(modId: string): Record<string, unknown> | null {
  const modConfig = availableMods[modId];
  if (!modConfig) return null;

  const defaultProps: Record<string, unknown> = {};
  const globalDefaults = modConfig.defaultProps || {};
  const propConfigs = modConfig.props || modConfig.fields || [];

  const hasNestedPropsEditor =
    propConfigs.length === 1 && (propConfigs[0].name === 'props' || propConfigs[0].key === 'props');

  if (hasNestedPropsEditor) {
    defaultProps['props'] = { ...globalDefaults };
  } else {
    propConfigs.forEach((propConfig) => {
      const propName = propConfig.name || propConfig.key || '';
      const propDefault =
        propConfig.default ?? propConfig.defaultValue ?? globalDefaults[propName] ?? '';
      if (propName) {
        defaultProps[propName] = propDefault;
      }
    });
  }

  return defaultProps;
}

export function insertCmsBlock(
  blocks: CMSBlock[],
  modId: string,
  insertIndex?: number,
  nowMs: () => number = () => Date.now(),
): CMSBlock[] {
  const defaultProps = buildDefaultModProps(modId);
  if (!defaultProps) return blocks;

  const newBlock: CMSBlock = {
    id: `block-${modId}-${nowMs()}`,
    modId,
    props: defaultProps,
    order: insertIndex !== undefined ? insertIndex : blocks.length,
  };

  const next =
    insertIndex !== undefined && insertIndex < blocks.length
      ? [...blocks.slice(0, insertIndex), newBlock, ...blocks.slice(insertIndex)]
      : [...blocks, newBlock];

  return next.map((block, i) => ({ ...block, order: i }));
}

export function moveCmsBlock(
  blocks: CMSBlock[],
  index: number,
  direction: 'up' | 'down',
): CMSBlock[] {
  const targetIndex = direction === 'up' ? index - 1 : index + 1;
  if (targetIndex < 0 || targetIndex >= blocks.length) return blocks;

  const next = [...blocks];
  [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
  return next.map((block, i) => ({ ...block, order: i }));
}

export type CmsDropOutcome =
  | { type: 'noop' }
  | { type: 'add'; modId: string; insertIndex?: number }
  | { type: 'reorder'; blocks: CMSBlock[] };

export function computeCmsDropOutcome(
  blocks: CMSBlock[],
  event: Pick<DragEndEvent, 'active' | 'over'>,
): CmsDropOutcome {
  const { active, over } = event;
  if (!over) return { type: 'noop' };
  if (String(over.id).startsWith('drop:')) return { type: 'noop' };

  if (active.data?.current?.type === 'mod') {
    const modId = active.data.current.modId as string;
    if (over.id === 'blocks-area') {
      return { type: 'add', modId };
    }
    const dropIndex = blocks.findIndex((b) => b.id === over.id);
    if (dropIndex !== -1) {
      return { type: 'add', modId, insertIndex: dropIndex };
    }
    return { type: 'noop' };
  }

  if (active.id === over.id) return { type: 'noop' };
  const oldIndex = blocks.findIndex((b) => b.id === active.id);
  const newIndex = blocks.findIndex((b) => b.id === over.id);
  if (oldIndex === -1 || newIndex === -1) return { type: 'noop' };

  const next = arrayMove(blocks, oldIndex, newIndex).map((b, i) => ({ ...b, order: i }));
  return { type: 'reorder', blocks: next };
}
