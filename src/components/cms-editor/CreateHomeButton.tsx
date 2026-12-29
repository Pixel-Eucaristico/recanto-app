'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { contentPageService } from '@/services/firebase';
import { getDefaultHomePage } from '@/lib/cms-helpers';
import { Edit } from 'lucide-react';

export interface CreateHomeButtonDeps {
  createPageFn?: typeof contentPageService.create;
  onNavigate?: (url: string) => void;
  alertFn?: (msg: string) => void;
}

export default function CreateHomeButton({ deps = {} }: { deps?: CreateHomeButtonDeps }) {
  const router = useRouter();
  const createPageFn =
    deps.createPageFn ??
    ((data: Parameters<typeof contentPageService.create>[0]) => contentPageService.create(data));
  const navigate = deps.onNavigate ?? ((url: string) => router.push(url));
  const alertFn = deps.alertFn ?? ((msg: string) => window.alert(msg));
  const [isCreating, setIsCreating] = useState(false);

  const handleCreate = async () => {
    try {
      setIsCreating(true);

      // Pega a home padrão
      const defaultHome = getDefaultHomePage();

      // Cria no banco sem o ID (será gerado pelo Firestore)
      const { id: _id, ...pageData } = defaultHome;

      const createdPage = await createPageFn(pageData);

      // Redireciona para o editor
      navigate(`/app/dashboard/cms/${createdPage.id}/edit`);
    } catch (error) {
      console.error('Error creating home page:', error);
      alertFn('Erro ao criar página inicial');
      setIsCreating(false);
    }
  };

  return (
    <button onClick={handleCreate} disabled={isCreating} className="btn btn-sm btn-ghost gap-1">
      {isCreating ? (
        <>
          <span className="loading loading-spinner loading-xs"></span>
          Criando...
        </>
      ) : (
        <>
          <Edit className="w-4 h-4" />
          Personalizar
        </>
      )}
    </button>
  );
}
