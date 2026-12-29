import React from 'react';
import type { Metadata } from 'next';
import { LazyModComponents } from '@/components/mods/lazy';
import type { CMSBlock, CMSPage } from '@/types/cms-types';

export interface DynamicPageParams {
  slug?: string[];
}

export async function resolveDynamicSlug(params: Promise<DynamicPageParams>): Promise<string> {
  const resolvedParams = await params;
  return resolvedParams.slug ? `/${resolvedParams.slug.join('/')}` : '/';
}

export function cleanDynamicBlockProps(block: CMSBlock): Record<string, unknown> {
  const actualProps =
    block.props?.props && Object.keys(block.props.props).length > 0
      ? block.props.props
      : block.props;

  return Object.entries(actualProps || {}).reduce(
    (acc, [key, value]) => {
      if (value !== '' && value !== undefined && value !== null) {
        acc[key] = value;
      }
      return acc;
    },
    {} as Record<string, unknown>,
  );
}

export async function buildDynamicMetadata(
  params: Promise<DynamicPageParams>,
  getPageBySlug: (slug: string) => Promise<CMSPage | null>,
): Promise<Metadata> {
  const slug = await resolveDynamicSlug(params);
  let page: CMSPage | null = null;
  try {
    page = await getPageBySlug(slug);
  } catch (error) {
    console.error('Error fetching page:', error);
    page = null;
  }

  if (!page) {
    return {
      title: 'Página não encontrada',
      description: 'A página solicitada não foi encontrada.',
    };
  }

  return {
    title: page.seo?.meta_title || page.title,
    description: page.seo?.meta_description || page.description,
    openGraph: {
      title: page.seo?.meta_title || page.title,
      description: page.seo?.meta_description || page.description,
      images: page.seo?.og_image ? [page.seo.og_image] : [],
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: page.seo?.meta_title || page.title,
      description: page.seo?.meta_description || page.description,
      images: page.seo?.og_image ? [page.seo.og_image] : [],
    },
  };
}

export async function renderDynamicPageView(
  params: Promise<DynamicPageParams>,
  deps: {
    getPageBySlug: (slug: string) => Promise<CMSPage | null>;
    notFoundFn: () => never;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    modComponents?: Record<string, React.ComponentType<any>>;
  },
): Promise<React.ReactElement> {
  const slug = await resolveDynamicSlug(params);
  let page: CMSPage | null = null;
  try {
    page = await deps.getPageBySlug(slug);
  } catch (error) {
    console.error('Error fetching page:', error);
    page = null;
  }

  if (!page || !page.is_published) {
    deps.notFoundFn();
  }

  const fontFamily = page.font_family || 'Inter';
  const bgColor = page.bg_color || 'base-100';
  const fontLink =
    fontFamily !== 'system-ui'
      ? `https://fonts.googleapis.com/css2?family=${fontFamily.replace(' ', '+')}:wght@300;400;500;600;700&display=swap`
      : null;

  const blocks = Array.isArray(page.blocks) ? page.blocks : [];
  const sortedBlocks = [...blocks].sort((a, b) => a.order - b.order);

  if (sortedBlocks.length === 0) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className="card bg-base-200 shadow-xl max-w-md">
          <div className="card-body text-center">
            <h2 className="card-title">Página sem conteúdo</h2>
            <p className="text-base-content/60">
              Esta página está publicada mas não possui blocos de conteúdo. Adicione blocos no
              editor CMS.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const modComponents = deps.modComponents ?? LazyModComponents;

  return (
    <>
      {fontLink && <link rel="stylesheet" href={fontLink} />}

      <div
        className={`bg-${bgColor} min-h-screen`}
        style={{
          fontFamily: fontFamily === 'system-ui' ? 'system-ui' : `'${fontFamily}', sans-serif`,
        }}
      >
        {sortedBlocks.map((block: CMSBlock, index: number) => {
          const Component = modComponents[block.modId];

          if (!Component) {
            return (
              <div key={block.id} className="alert alert-error">
                <span>Erro: Mod &ldquo;{block.modId}&rdquo; não encontrado</span>
              </div>
            );
          }

          const cleanProps = cleanDynamicBlockProps(block);
          const Comp = Component;
          return (
            <Comp
              key={block.id}
              {...cleanProps}
              {...(block.modId === 'HeroMission' && index === 0 ? { priority: true } : {})}
            />
          );
        })}
      </div>
    </>
  );
}
