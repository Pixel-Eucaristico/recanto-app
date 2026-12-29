'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { contentPageService } from '@/services/firebase';
import { ArrowLeft, Plus } from 'lucide-react';
import { useRequireFeature } from '@/hooks/useRequireFeature';
import { formatCmsSlug, resolveFinalCmsSlug } from '../[pageId]/edit/_cmsEditorHelpers';

export interface CmsNewPageViewDeps {
  pageService?: Pick<typeof contentPageService, 'create'>;
  hasAccessOverride?: boolean;
  onNavigate?: (url: string) => void;
}

export function CmsNewPageView({ deps }: { deps?: CmsNewPageViewDeps }) {
  const accessCheck = useRequireFeature('manage:cms');
  const checkingAccess = deps?.hasAccessOverride !== undefined ? false : accessCheck.isLoading;
  const hasAccess = deps?.hasAccessOverride ?? accessCheck.hasAccess;
  const router = useRouter();
  const pageSvc = deps?.pageService ?? contentPageService;
  const navigate = deps?.onNavigate ?? ((url: string) => router.push(url));

  const [formData, setFormData] = useState({
    title: '',
    slug: '',
    description: '',
  });
  const [slugType, setSlugType] = useState<'home' | 'custom'>('home');
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (checkingAccess || !hasAccess) {
    return (
      <div className="flex items-center justify-center h-64">
        <span className="loading loading-spinner loading-lg text-primary"></span>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!formData.title.trim()) {
      setError('O título é obrigatório');
      return;
    }

    if (!formData.slug.trim()) {
      setError('A URL é obrigatória');
      return;
    }

    const finalSlug = resolveFinalCmsSlug(formData.slug, slugType);

    if (finalSlug.startsWith('/app')) {
      setError(
        'Não é permitido criar páginas CMS em /app/* - essa área é reservada para o dashboard',
      );
      return;
    }

    if (!finalSlug.startsWith('http')) {
      const slugRegex = /^[a-z0-9-/]+$/;
      if (!slugRegex.test(finalSlug)) {
        setError('URLs internas devem conter apenas letras minúsculas, números, hífens e barras');
        return;
      }
    }

    try {
      setIsCreating(true);
      const newPage = await pageSvc.create({
        title: formData.title,
        slug: finalSlug,
        description: formData.description || undefined,
        blocks: [],
        is_published: false,
        created_at: new Date().toISOString(),
      });
      navigate(`/app/dashboard/cms/${newPage.id}/edit`);
    } catch (err: unknown) {
      console.error('Error creating page:', err);
      setError(err instanceof Error ? err.message : 'Erro ao criar página');
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="container mx-auto p-3 md:p-6 max-w-3xl">
      <div className="mb-4 md:mb-6">
        <Link href="/app/dashboard/cms" className="btn btn-ghost btn-sm gap-2 mb-3 md:mb-4">
          <ArrowLeft className="w-4 h-4" />
          Voltar
        </Link>
        <h1 className="text-2xl md:text-3xl font-bold">Criar Nova Página</h1>
        <p className="text-base-content/60 mt-1 text-sm md:text-base">
          Defina as informações básicas da página. Você poderá adicionar blocos na próxima etapa.
        </p>
      </div>

      {error && (
        <div className="alert alert-error mb-6">
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="card bg-base-100 shadow-xl">
        <div className="card-body space-y-4 p-4 md:p-6">
          <div className="form-control">
            <label className="label">
              <span className="label-text font-semibold">Título da Página *</span>
            </label>
            <input
              type="text"
              placeholder="Ex: Sobre Nós, Contato, Galeria de Fotos"
              className="input input-bordered w-full"
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              required
            />
            <label className="label">
              <span className="label-text-alt text-base-content/60">
                O título aparecerá no navegador e nos resultados de busca
              </span>
            </label>
          </div>

          <div className="form-control">
            <label className="label">
              <span className="label-text font-semibold">URL *</span>
            </label>
            <div className="join w-full">
              <select
                className="select select-bordered join-item w-24"
                value={slugType}
                onChange={(e) => setSlugType(e.target.value as 'home' | 'custom')}
              >
                <option value="home">/</option>
                <option value="custom">URL</option>
              </select>
              <input
                type="text"
                placeholder={slugType === 'home' ? 'sobre-nos' : 'https://exemplo.com'}
                className="input input-bordered join-item flex-1"
                value={formData.slug}
                onChange={(e) => setFormData({ ...formData, slug: formatCmsSlug(e.target.value) })}
                required
              />
            </div>
            <label className="label">
              <span className="label-text-alt text-base-content/60 text-xs md:text-sm">
                {slugType === 'home'
                  ? '✓ A barra "/" será adicionada automaticamente. Digite apenas: sobre, contatos, etc.'
                  : 'URL externa completa: "https://exemplo.com"'}
              </span>
            </label>
          </div>

          <div className="form-control">
            <label className="label">
              <span className="label-text font-semibold">Descrição (opcional)</span>
            </label>
            <textarea
              className="textarea textarea-bordered h-24"
              placeholder="Breve descrição da página para SEO"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            />
            <label className="label">
              <span className="label-text-alt text-base-content/60">
                Esta descrição aparecerá nos resultados de busca (recomendado 150-160 caracteres)
              </span>
            </label>
          </div>

          <div className="card-actions justify-end pt-4">
            <Link href="/app/dashboard/cms" className="btn btn-ghost">
              Cancelar
            </Link>
            <button type="submit" className="btn btn-primary gap-2" disabled={isCreating}>
              {isCreating ? (
                <>
                  <span className="loading loading-spinner loading-sm"></span>
                  Criando...
                </>
              ) : (
                <>
                  <Plus className="w-5 h-5" />
                  Criar e Editar Página
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
