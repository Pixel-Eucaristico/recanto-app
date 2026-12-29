import { NextRequest } from 'next/server';
import { google } from 'googleapis';
import nodemailer from 'nodemailer';
import { adminEmailConfigService } from '@/services/firebase/FormSubmissionService';
import { firestore } from '@/domains/auth/services/firebaseAdmin';
import { handleContactSendPost } from '../contactSend.core';

export async function POST(request: NextRequest) {
  const configRef = firestore.collection('config').doc('gmail_oauth');

  return handleContactSendPost(request, {
    getAdminConfig: () => adminEmailConfigService.getConfig(),
    sendSmtp: async ({ host, port, secure, user, pass, from, to, replyTo, subject, html }) => {
      const transporter = nodemailer.createTransport({
        host,
        port,
        secure,
        auth: { user, pass },
      });
      await transporter.sendMail({ from, to, replyTo, subject, html });
    },
    getGmailOAuth: async () => {
      const snap = await configRef.get();
      return { exists: snap.exists, data: snap.data() };
    },
    refreshGmailToken: async (refreshToken) => {
      const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || process.env.GOOGLE_CLIENT_ID;
      const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
      const oauth2Client = new google.auth.OAuth2(clientId, clientSecret);
      oauth2Client.setCredentials({ refresh_token: refreshToken });
      const { credentials } = await oauth2Client.refreshAccessToken();
      return credentials;
    },
    saveGmailOAuth: async (patch) => {
      await configRef.set(patch, { merge: true });
    },
    sendGmailRaw: async (accessToken, raw) => {
      const oauth2Client = new google.auth.OAuth2();
      oauth2Client.setCredentials({ access_token: accessToken });
      const gmail = google.gmail({ version: 'v1', auth: oauth2Client });
      await gmail.users.messages.send({ userId: 'me', requestBody: { raw } });
    },
  });
}
