import { notFound } from 'next/navigation';
import { contentPageServerService } from '@/services/firebase/ContentPageService.server';
import {
  buildDynamicMetadata,
  renderDynamicPageView,
  type DynamicPageParams,
} from './dynamicPage.core';

interface PageProps {
  params: Promise<DynamicPageParams>;
}

/**
 * Renderizador Dinâmico de Páginas CMS
 *
 * Este componente captura todas as rotas e renderiza páginas CMS dinamicamente.
 * Cada página é composta por blocos (Mods) configurados no Firestore.
 */
export default async function DynamicPage({ params }: PageProps) {
  return renderDynamicPageView(params, {
    getPageBySlug: (slug) => contentPageServerService.getBySlug(slug),
    notFoundFn: notFound,
  });
}

/**
 * Gerar metadata dinâmica para SEO
 */
export async function generateMetadata({ params }: PageProps) {
  return buildDynamicMetadata(params, (slug) => contentPageServerService.getBySlug(slug));
}
