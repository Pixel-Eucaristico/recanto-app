import { NextRequest } from 'next/server';
import { adminEmailConfigService } from '@/services/firebase/FormSubmissionService';
import { handleEmailConfigGet, handleEmailConfigPut } from '../adminRoutes.core';

export const dynamic = 'force-dynamic';

export async function GET() {
  return handleEmailConfigGet({
    getEmailConfig: () => adminEmailConfigService.getConfig(),
  });
}

export async function PUT(request: NextRequest) {
  return handleEmailConfigPut(request, {
    updateEmailConfig: (config, updatedBy) =>
      adminEmailConfigService.updateConfig(config, updatedBy),
  });
}
