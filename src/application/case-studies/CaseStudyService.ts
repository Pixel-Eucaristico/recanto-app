import { caseStudyRepository } from '@/infrastructure/case-studies/CaseStudyRepository';
import { caseRunRepository } from '@/infrastructure/case-studies/CaseRunRepository';
import {
  CaseStudyService,
  type SubmitRunInput,
  type SubmitRunResult,
} from './CaseStudyService.core';

export { CaseStudyService, type SubmitRunInput, type SubmitRunResult };

export const caseStudyService = new CaseStudyService(caseStudyRepository, caseRunRepository);
