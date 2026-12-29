import { contentPageServerService } from '@/services/firebase/ContentPageService.server';
import { getDefaultHomePage, resolveHomePage } from '@/lib/cms-helpers.core';
import type { CMSPage } from '@/types/cms-types';

export { getDefaultHomePage, resolveHomePage };

/**
 * Obtém a home page do banco ou retorna a versão padrão
 * Se existir no banco: usa a versão editada
 * Se não existir: usa a versão padrão (hardcoded)
 */
export async function getHomePage(): Promise<CMSPage> {
  return resolveHomePage((slug) => contentPageServerService.getBySlug(slug));
}
