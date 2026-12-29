import { doc, getDoc, setDoc } from 'firebase/firestore';
import { firestore } from '@/domains/auth/services/firebaseClient';
import type { MenuConfig } from '@/types/cms-types';
import {
  MenuConfigServiceCore,
  type MenuConfigStore,
  type RawDefaultMenuItem,
} from './MenuConfigService.core';

export class MenuConfigService {
  private readonly COLLECTION = 'menu_config';
  private readonly DOC_ID = 'main_menu';

  private readonly core: MenuConfigServiceCore;

  constructor(store?: MenuConfigStore) {
    this.core = new MenuConfigServiceCore(
      store ?? {
        get: async () => {
          const docSnap = await getDoc(doc(firestore, this.COLLECTION, this.DOC_ID));
          return docSnap.exists() ? ({ id: docSnap.id, ...docSnap.data() } as MenuConfig) : null;
        },
        save: async (data) => {
          await setDoc(doc(firestore, this.COLLECTION, this.DOC_ID), data);
        },
      },
    );
  }

  async get(): Promise<MenuConfig | null> {
    try {
      return await this.core.get();
    } catch (error) {
      console.error('Error getting menu config:', error);
      throw error;
    }
  }

  async save(menuConfig: Omit<MenuConfig, 'id'>): Promise<MenuConfig> {
    try {
      return await this.core.save(menuConfig);
    } catch (error) {
      console.error('Error saving menu config:', error);
      throw error;
    }
  }

  async publish(): Promise<void> {
    await this.core.publish();
  }

  async unpublish(): Promise<void> {
    await this.core.unpublish();
  }

  async initializeFromDefault(defaultMenu: RawDefaultMenuItem[]): Promise<MenuConfig> {
    return this.core.initializeFromDefault(defaultMenu);
  }
}

export const menuConfigService = new MenuConfigService();
