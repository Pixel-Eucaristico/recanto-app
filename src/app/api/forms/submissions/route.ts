import { formSubmissionService } from '@/services/firebase/FormSubmissionService';
import { handleSubmissionsGet } from '../formsRoutes.core';

export async function GET() {
  return handleSubmissionsGet(formSubmissionService);
}
