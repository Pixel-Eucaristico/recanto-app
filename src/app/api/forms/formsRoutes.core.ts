import { NextRequest, NextResponse } from 'next/server';
import type {
  AdminEmailConfig,
  ContactFormData,
  FormSubmission,
  StoryFormData,
} from '@/types/form-submissions';

export interface FormsSubmissionsRepo {
  create(data: Omit<FormSubmission, 'id'>): Promise<FormSubmission>;
  getRecentSubmissions(limit?: number): Promise<FormSubmission[]>;
  markAsRead(submissionId: string): Promise<void>;
  markAsReplied(submissionId: string, repliedBy: string): Promise<void>;
  archive(submissionId: string): Promise<void>;
}

export interface FormsNotificationDeps {
  getEmailConfig: () => Promise<AdminEmailConfig | null>;
  getAccessToken?: () => string | undefined;
  sendContactEmail?: (token: string, adminEmail: string, data: ContactFormData) => Promise<void>;
  sendStoryEmail?: (token: string, adminEmail: string, data: StoryFormData) => Promise<void>;
}

export interface FormsRoutesDeps {
  submissions: FormsSubmissionsRepo;
  notifications?: FormsNotificationDeps;
}

export async function handleContactSubmitPost(request: NextRequest, deps: FormsRoutesDeps) {
  try {
    const formData: ContactFormData = await request.json();

    if (!formData.name || !formData.email || !formData.subject || !formData.message) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const submission = await deps.submissions.create({
      type: 'contact',
      data: formData,
      submitted_at: new Date().toISOString(),
      status: 'new',
    });

    if (deps.notifications) {
      try {
        const config = await deps.notifications.getEmailConfig();
        const accessToken = deps.notifications.getAccessToken?.() ?? process.env.GMAIL_ACCESS_TOKEN;
        if (
          config?.notify_on_contact &&
          config.email &&
          accessToken &&
          deps.notifications.sendContactEmail
        ) {
          await deps.notifications.sendContactEmail(accessToken, config.email, formData);
        }
      } catch (emailError) {
        console.error('Failed to send email notification:', emailError);
      }
    }

    return NextResponse.json({
      success: true,
      message: 'Mensagem enviada com sucesso!',
      id: submission.id,
    });
  } catch (error) {
    console.error('Error submitting contact form:', error);
    return NextResponse.json({ error: 'Failed to submit contact form' }, { status: 500 });
  }
}

export async function handleStorySubmitPost(request: NextRequest, deps: FormsRoutesDeps) {
  try {
    const formData: StoryFormData = await request.json();

    if (!formData.name || !formData.email || !formData.story || formData.consent === undefined) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const submission = await deps.submissions.create({
      type: 'story',
      data: formData,
      submitted_at: new Date().toISOString(),
      status: 'new',
    });

    if (deps.notifications) {
      try {
        const config = await deps.notifications.getEmailConfig();
        const accessToken = deps.notifications.getAccessToken?.() ?? process.env.GMAIL_ACCESS_TOKEN;
        if (
          config?.notify_on_story &&
          config.email &&
          accessToken &&
          deps.notifications.sendStoryEmail
        ) {
          await deps.notifications.sendStoryEmail(accessToken, config.email, formData);
        }
      } catch (emailError) {
        console.error('Failed to send email notification:', emailError);
      }
    }

    return NextResponse.json({
      success: true,
      message: 'História enviada com sucesso!',
      id: submission.id,
    });
  } catch (error) {
    console.error('Error submitting story form:', error);
    return NextResponse.json({ error: 'Failed to submit story form' }, { status: 500 });
  }
}

export async function handleSubmissionsGet(
  submissions: Pick<FormsSubmissionsRepo, 'getRecentSubmissions'>,
) {
  try {
    const list = await submissions.getRecentSubmissions(100);
    return NextResponse.json(list);
  } catch (error) {
    console.error('Error getting submissions:', error);
    return NextResponse.json({ error: 'Failed to get submissions' }, { status: 500 });
  }
}

export async function handleSubmissionStatusPut(
  request: NextRequest,
  submissionId: string,
  submissions: Pick<FormsSubmissionsRepo, 'markAsRead' | 'markAsReplied' | 'archive'>,
) {
  try {
    const { status } = await request.json();

    if (status === 'read') {
      await submissions.markAsRead(submissionId);
    } else if (status === 'replied') {
      await submissions.markAsReplied(submissionId, 'admin');
    } else if (status === 'archived') {
      await submissions.archive(submissionId);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error updating submission status:', error);
    return NextResponse.json({ error: 'Failed to update submission status' }, { status: 500 });
  }
}
