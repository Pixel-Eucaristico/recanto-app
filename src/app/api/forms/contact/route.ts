import { NextRequest } from 'next/server';
import {
  adminEmailConfigService,
  formSubmissionService,
} from '@/services/firebase/FormSubmissionService';
import { gmailService } from '@/services/gmail/GmailService';
import { handleContactSubmitPost } from '../formsRoutes.core';

export async function POST(request: NextRequest) {
  return handleContactSubmitPost(request, {
    submissions: formSubmissionService,
    notifications: {
      getEmailConfig: () => adminEmailConfigService.getConfig(),
      sendContactEmail: async (token, adminEmail, data) => {
        gmailService.setAccessToken(token);
        await gmailService.sendContactFormNotification(adminEmail, data);
      },
    },
  });
}
