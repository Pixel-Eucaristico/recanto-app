import { NextRequest } from 'next/server';
import { handleAnimationUploadPost } from '../animationsRoutes.core';

export async function POST(request: NextRequest) {
  return handleAnimationUploadPost(request, {
    uploadFile: async (file, type, origin) => {
      const { storageService } = await import('@/services/storage/R2StorageService');
      return storageService.uploadFile(file, type, origin);
    },
  });
}
