import { NextRequest } from 'next/server';
import { handleAnimationProxyGet } from '../animationsRoutes.core';

export async function GET(request: NextRequest) {
  return handleAnimationProxyGet(request, {
    readLocalFile: async (filename) => {
      const path = await import('path');
      const fs = await import('fs/promises');
      const localPath = path.join(process.cwd(), 'public', 'animations', filename);
      try {
        return await fs.readFile(localPath, 'utf-8');
      } catch {
        return null;
      }
    },
    fetchRemote: (url) => fetch(url),
  });
}
