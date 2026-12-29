import { NextRequest, NextResponse } from 'next/server';
import type { AdminEmailConfig } from '@/types/form-submissions';

export interface GmailOAuthState {
  exists: boolean;
  data?: {
    access_token?: string;
    refresh_token?: string;
    expires_at?: string;
  };
}

export interface ContactSendDeps {
  getAdminConfig: () => Promise<AdminEmailConfig | null>;
  sendSmtp: (params: {
    host: string;
    port: number;
    secure: boolean;
    user: string;
    pass: string;
    from: string;
    to: string;
    replyTo: string;
    subject: string;
    html: string;
  }) => Promise<void>;
  getGmailOAuth: () => Promise<GmailOAuthState>;
  refreshGmailToken: (refreshToken: string) => Promise<{
    access_token?: string | null;
    expiry_date?: number | null;
  }>;
  saveGmailOAuth: (patch: {
    access_token?: string | null;
    refresh_token: string;
    expires_at: string;
    updated_at: string;
  }) => Promise<void>;
  sendGmailRaw: (accessToken: string, raw: string) => Promise<void>;
}

export async function handleContactSendPost(request: NextRequest, deps: ContactSendDeps) {
  try {
    const body = await request.json();
    const { name, email, subject, message, phone, type = 'contact' } = body;

    if (!name || !email || !message) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const adminConfig = await deps.getAdminConfig();
    const recipientEmail = adminConfig?.email;

    if (!recipientEmail) {
      return NextResponse.json(
        { error: 'Recipient email not configured', code: 'CONFIG_MISSING' },
        { status: 503 },
      );
    }

    const htmlContent = [
      `<h3>Novo contato recebido pelo site</h3>`,
      `<p><strong>Nome:</strong> ${name}</p>`,
      `<p><strong>Email:</strong> ${email}</p>`,
      phone ? `<p><strong>Telefone:</strong> ${phone}</p>` : '',
      `<p><strong>Mensagem:</strong></p>`,
      `<p style="white-space: pre-wrap; background-color: #f5f5f5; padding: 10px; border-radius: 4px;">${message}</p>`,
      `<hr/>`,
      `<small>Este email foi enviado automaticamente pelo sistema do site.</small>`,
    ].join('\n');

    const emailSubject =
      type === 'vocational'
        ? `[Vocacional] Novo contato de ${name}`
        : `[Site] ${subject || `Novo contato de ${name}`}`;

    if (adminConfig?.provider === 'smtp') {
      const { smtp } = adminConfig;
      if (!smtp || !smtp.host || !smtp.user || !smtp.pass) {
        return NextResponse.json(
          { error: 'SMTP configuration incomplete', code: 'SMTP_CONFIG_MISSING' },
          { status: 503 },
        );
      }

      await deps.sendSmtp({
        host: smtp.host,
        port: smtp.port || 587,
        secure: smtp.secure !== undefined ? smtp.secure : false,
        user: smtp.user,
        pass: smtp.pass,
        from: `"${adminConfig.name || 'Site Recanto'}" <${smtp.user}>`,
        to: recipientEmail,
        replyTo: email,
        subject: emailSubject,
        html: htmlContent,
      });

      return NextResponse.json({ success: true, provider: 'smtp' });
    }

    const configSnap = await deps.getGmailOAuth();
    if (!configSnap.exists) {
      return NextResponse.json(
        { error: 'Gmail account not connected', code: 'GMAIL_NOT_CONNECTED' },
        { status: 503 },
      );
    }

    const authConfig = configSnap.data || {};
    let accessToken = authConfig.access_token;
    const refreshToken = authConfig.refresh_token;
    const expiresAt = new Date(authConfig.expires_at ?? 0);

    if (expiresAt < new Date()) {
      if (!refreshToken) {
        return NextResponse.json(
          { error: 'Gmail session expired and no refresh token', code: 'TOKEN_EXPIRED' },
          { status: 401 },
        );
      }

      try {
        const credentials = await deps.refreshGmailToken(refreshToken);
        accessToken = credentials.access_token ?? undefined;

        await deps.saveGmailOAuth({
          access_token: accessToken,
          refresh_token: refreshToken,
          expires_at: new Date(Date.now() + (credentials.expiry_date || 3600 * 1000)).toISOString(),
          updated_at: new Date().toISOString(),
        });
      } catch (refreshError) {
        console.error('Failed to refresh token:', refreshError);
        return NextResponse.json(
          { error: 'Failed to refresh Gmail session', code: 'REFRESH_FAILED' },
          { status: 401 },
        );
      }
    }

    const emailBody = [
      `From: "Site Recanto" <${recipientEmail}>`,
      `To: ${recipientEmail}`,
      `Reply-To: ${email}`,
      `Subject: =?utf-8?B?${Buffer.from(emailSubject).toString('base64')}?=`,
      'Content-Type: text/html; charset=utf-8',
      'MIME-Version: 1.0',
      '',
      htmlContent,
    ].join('\n');

    const encodedMessage = Buffer.from(emailBody)
      .toString('base64')
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');

    await deps.sendGmailRaw(accessToken ?? '', encodedMessage);

    return NextResponse.json({ success: true, provider: 'gmail' });
  } catch (error) {
    console.error('Error sending email:', error);
    return NextResponse.json(
      { error: 'Internal server error processing email', details: (error as Error).message },
      { status: 500 },
    );
  }
}
