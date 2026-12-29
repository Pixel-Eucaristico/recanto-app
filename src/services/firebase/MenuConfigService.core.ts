import type { MenuConfig, MenuItem } from '@/types/cms-types';

export interface RawDefaultMenuItem {
  title: string;
  url?: string;
  description?: string;
  icon?: unknown;
  items?: RawDefaultMenuItem[];
}

export interface MenuConfigStore {
  get(): Promise<MenuConfig | null>;
  save(data: MenuConfig): Promise<void>;
}

export class MenuConfigServiceCore {
  private readonly DOC_ID = 'main_menu';

  constructor(
    private readonly store: MenuConfigStore,
    private readonly nowIso: () => string = () => new Date().toISOString(),
    private readonly createId: () => string = () =>
      `menu_item_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`,
  ) {}

  async get(): Promise<MenuConfig | null> {
    return this.store.get();
  }

  async save(menuConfig: Omit<MenuConfig, 'id'>): Promise<MenuConfig> {
    const now = this.nowIso();
    const existing = await this.store.get();
    const cleanedItems = this.removeUndefinedFields(menuConfig.items);

    const data: MenuConfig = {
      id: this.DOC_ID,
      items: cleanedItems,
      is_published: menuConfig.is_published,
      created_at: existing?.created_at ?? now,
      updated_at: now,
    };

    await this.store.save(data);
    return data;
  }

  removeUndefinedFields(items: MenuItem[]): MenuItem[] {
    return items.map((item) => {
      const cleaned: MenuItem = {
        id: item.id,
        title: item.title,
        url: item.url,
        order: item.order,
      };

      if (item.description !== undefined) cleaned.description = item.description;
      if (item.icon !== undefined) cleaned.icon = item.icon;
      if (item.items !== undefined && Array.isArray(item.items)) {
        cleaned.items = this.removeUndefinedFields(item.items);
      }

      return cleaned;
    });
  }

  async publish(): Promise<void> {
    const config = await this.get();
    if (!config) throw new Error('Menu config not found');
    await this.save({ ...config, is_published: true });
  }

  async unpublish(): Promise<void> {
    const config = await this.get();
    if (!config) throw new Error('Menu config not found');
    await this.save({ ...config, is_published: false });
  }

  async initializeFromDefault(defaultMenu: RawDefaultMenuItem[]): Promise<MenuConfig> {
    const menuConfig: Omit<MenuConfig, 'id'> = {
      items: this.convertToMenuItems(defaultMenu),
      is_published: false,
      created_at: this.nowIso(),
    };
    return this.save(menuConfig);
  }

  convertToMenuItems(items: RawDefaultMenuItem[], parentOrder = 0): MenuItem[] {
    return items.map((item, index) => {
      const menuItem: MenuItem = {
        id: this.createId(),
        title: item.title,
        url: item.url || '#',
        order: parentOrder * 1000 + index,
      };

      if (item.description) menuItem.description = item.description;
      const iconName =
        item.icon &&
        (typeof item.icon === 'object' || typeof item.icon === 'function') &&
        'name' in item.icon &&
        typeof (item.icon as { name?: unknown }).name === 'string'
          ? (item.icon as { name: string }).name
          : typeof item.icon === 'string'
            ? item.icon
            : undefined;
      if (iconName) menuItem.icon = iconName;
      if (item.items && item.items.length > 0) {
        menuItem.items = this.convertToMenuItems(item.items, index);
      }

      return menuItem;
    });
  }
}
