import { mediaRegistryRepository } from '@/infrastructure/media/MediaRegistryRepository';
import {
  MAX_MEDIA_BYTES,
  MediaService,
  type MediaServiceOptions,
  type UploadMediaInput,
  type UploadMediaResult,
} from './MediaService.core';

export {
  MAX_MEDIA_BYTES,
  MediaService,
  type MediaServiceOptions,
  type UploadMediaInput,
  type UploadMediaResult,
};

export const mediaService = new MediaService(mediaRegistryRepository);
