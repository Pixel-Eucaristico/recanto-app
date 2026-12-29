import path from 'path';
import { handleAnimationsDelete, handleAnimationsListGet } from './animationsRoutes.core';

export async function GET() {
  return handleAnimationsListGet({
    readLocalFiles: async () => {
      const fs = await import('fs/promises');
      const animationsPath = path.join(process.cwd(), 'public', 'animations');
      const stats = await fs.stat(animationsPath).catch(() => null);
      if (!stats || !stats.isDirectory()) return [];
      return fs.readdir(animationsPath);
    },
    listR2Files: async () => {
      const { storageService } = await import('@/services/storage/R2StorageService');
      return storageService.listFiles('cms/animations');
    },
  });
}

export async function DELETE(request: Request) {
  return handleAnimationsDelete(request, {
    deleteR2File: async (url) => {
      const { storageService } = await import('@/services/storage/R2StorageService');
      await storageService.deleteFile(url);
    },
  });
}
