import { NextRequest } from 'next/server';
import {
  adminEmailConfigService,
  formSubmissionService,
} from '@/services/firebase/FormSubmissionService';
import { gmailService } from '@/services/gmail/GmailService';
import { handleStorySubmitPost } from '../formsRoutes.core';

export async function POST(request: NextRequest) {
  return handleStorySubmitPost(request, {
    submissions: formSubmissionService,
    notifications: {
      getEmailConfig: () => adminEmailConfigService.getConfig(),
      sendStoryEmail: async (token, adminEmail, data) => {
        gmailService.setAccessToken(token);
        await gmailService.sendStoryFormNotification(adminEmail, data);
      },
    },
  });
}
