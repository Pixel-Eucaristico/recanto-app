import { mindMapTemplateRepository } from '@/infrastructure/mind-maps/MindMapTemplateRepository';
import { studentMindMapRepository } from '@/infrastructure/mind-maps/StudentMindMapRepository';
import { contentVersionService } from '@/application/content-versions/ContentVersionService';
import { MindMapService } from './MindMapService.core';

export { MindMapService };

export const mindMapService = new MindMapService(
  mindMapTemplateRepository,
  studentMindMapRepository,
  contentVersionService,
);
