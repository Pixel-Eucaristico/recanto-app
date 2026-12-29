import { NextRequest } from 'next/server';
import { storageService } from '@/services/storage/R2StorageService';
import { handleUploadR2Delete, handleUploadR2Get, handleUploadR2Post } from './uploadR2Route.core';

export async function GET() {
  return handleUploadR2Get();
}

export async function POST(request: NextRequest) {
  return handleUploadR2Post(request, {
    uploadFile: (file, type, origin, customFileName) =>
      storageService.uploadFile(file, type, origin, customFileName),
  });
}

export async function DELETE(request: NextRequest) {
  return handleUploadR2Delete(request, {
    deleteFile: (url) => storageService.deleteFile(url),
  });
}
