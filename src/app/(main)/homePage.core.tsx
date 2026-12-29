import React from 'react';
import Link from 'next/link';
import type { Metadata } from 'next';
import { LazyModComponents } from '@/components/mods/lazy';
import type { CMSPage } from '@/types/cms-types';

export async function buildHomeMetadata(loadHomePage: () => Promise<CMSPage>): Promise<Metadata> {
  try {
    const cmsPage = await loadHomePage();

    return {
      title: cmsPage.title,
      description: cmsPage.description || 'Recanto do Amor Misericordioso',
    };
  } catch (error) {
    console.error('Error generating metadata:', error);
    return {
      title: 'Recanto do Amor Misericordioso',
      description: 'Comunidade Católica de Aliança e Vida',
    };
  }
}

export async function renderHomeView(
  loadHomePage: () => Promise<CMSPage>,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  modComponents: Record<string, React.ComponentType<any>> = LazyModComponents,
): Promise<React.ReactElement> {
  try {
    const cmsPage = await loadHomePage();

    if (!cmsPage.is_published) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-base-200">
          <div className="card bg-base-100 shadow-xl max-w-md">
            <div className="card-body items-center text-center">
              <h2 className="card-title text-2xl mb-4">Página em Rascunho</h2>
              <p className="text-base-content/60 mb-6">
                A página inicial está em modo rascunho. Publique-a no editor para visualizar.
              </p>
              <Link href={`/app/dashboard/cms/${cmsPage.id}/edit`} className="btn btn-primary">
                Editar e Publicar
              </Link>
            </div>
          </div>
        </div>
      );
    }

    return (
      <>
        {[...cmsPage.blocks]
          .sort((a, b) => a.order - b.order)
          .map((block, index) => {
            const ModComponent = modComponents[block.modId];

            if (!ModComponent) {
              console.warn(`Mod "${block.modId}" not found`);
              return null;
            }

            const Comp = ModComponent;
            return (
              <Comp
                key={block.id}
                {...block.props}
                {...(block.modId === 'HeroMission' && index === 0 ? { priority: true } : {})}
              />
            );
          })}
      </>
    );
  } catch (error) {
    console.error('Error loading home page:', error);
    return (
      <div className="min-h-screen flex items-center justify-center bg-base-200">
        <div className="card bg-base-100 shadow-xl max-w-md">
          <div className="card-body items-center text-center">
            <h2 className="card-title text-2xl mb-4">Erro ao Carregar Página</h2>
            <p className="text-base-content/60 mb-6">
              Ocorreu um erro ao carregar a página inicial. Por favor, tente novamente ou entre em
              contato com o suporte.
            </p>
            <Link href="/app/dashboard/cms" className="btn btn-primary">
              Ir para Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }
}
