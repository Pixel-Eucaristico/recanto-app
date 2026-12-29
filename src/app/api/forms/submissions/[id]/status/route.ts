import { NextRequest } from 'next/server';
import { formSubmissionService } from '@/services/firebase/FormSubmissionService';
import { handleSubmissionStatusPut } from '../../../formsRoutes.core';

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id: submissionId } = await params;
  return handleSubmissionStatusPut(request, submissionId, formSubmissionService);
}
