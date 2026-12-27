import nodemailer, { Transporter } from 'nodemailer';
import { AppError } from '../core/AppError';

export interface PasswordResetOtpEmailParams {
  toEmail: string;
  firstName?: string;
  otpCode: string;
  expiresInMinutes: number;
  instituteName?: string;
}

export interface MailService {
  ensureConfigured(): void;
  sendPasswordResetOtp(params: PasswordResetOtpEmailParams): Promise<void>;
}

interface SmtpConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function readSmtpConfig(): SmtpConfig {
  const host = (process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const parsedPort = Number.parseInt(process.env.SMTP_PORT || '465', 10);
  const port = Number.isFinite(parsedPort) && parsedPort > 0 ? parsedPort : 465;
  const user = (process.env.SMTP_USER || '').trim();
  const rawPass = process.env.SMTP_PASS || '';
  const pass = host.toLowerCase().includes('gmail')
    ? rawPass.replace(/\s+/g, '')
    : rawPass.trim();
  const from = (process.env.SMTP_FROM || '').trim() || (user ? `"LPF IntelliLearn" <${user}>` : '');

  return { host, port, user, pass, from };
}

export class SmtpMailService implements MailService {
  private cachedConfigKey = '';
  private cachedTransporter: Transporter | null = null;

  private getTransporter(config: SmtpConfig): Transporter {
    const configKey = `${config.host}:${config.port}:${config.user}:${config.pass}`;
    if (!this.cachedTransporter || this.cachedConfigKey !== configKey) {
      this.cachedTransporter = nodemailer.createTransport({
        host: config.host,
        port: config.port,
        secure: config.port === 465,
        requireTLS: config.port === 587,
        auth: {
          user: config.user,
          pass: config.pass,
        },
        connectionTimeout: 10000,
        greetingTimeout: 10000,
        socketTimeout: 15000,
      });
      this.cachedConfigKey = configKey;
    }
    return this.cachedTransporter;
  }

  ensureConfigured(): void {
    const config = readSmtpConfig();
    if (!config.user || !config.pass) {
      throw new AppError(
        'Gmail email service is not configured. Please set SMTP_USER and SMTP_PASS (Google App Password) in .env.',
        503,
        'EMAIL_NOT_CONFIGURED'
      );
    }
  }

  async sendPasswordResetOtp(params: PasswordResetOtpEmailParams): Promise<void> {
    this.ensureConfigured();
    const config = readSmtpConfig();
    const transporter = this.getTransporter(config);

    const instituteName = params.instituteName?.trim() || 'LPF IntelliLearn';
    const greetingName = params.firstName?.trim() || 'User';
    const safeInstitute = escapeHtml(instituteName);
    const safeGreeting = escapeHtml(greetingName);
    const safeCode = escapeHtml(params.otpCode);

    const subject = `${params.otpCode} is your ${instituteName} password reset code`;
    const text = [
      `Hello ${greetingName},`,
      '',
      `We received a request to reset your ${instituteName} password.`,
      `Your 6-digit verification code is: ${params.otpCode}`,
      '',
      `This code will expire in ${params.expiresInMinutes} minutes.`,
      'If you did not request a password reset, you can safely ignore this email.',
    ].join('\n');

    const html = `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; background-color: #f7f6fa; padding: 32px 16px; color: #24212d;">
        <div style="max-width: 480px; margin: 0 auto; background: #ffffff; border-radius: 16px; border: 1px solid #eae7f0; padding: 28px;">
          <div style="font-size: 13px; font-weight: 700; color: #7655c9; margin-bottom: 6px;">${safeInstitute}</div>
          <h1 style="font-size: 20px; margin: 0 0 12px; color: #24212d;">Password Reset Verification Code</h1>
          <p style="font-size: 14px; line-height: 1.6; color: #4d495a; margin: 0 0 20px;">
            Hello ${safeGreeting},<br />
            Use the 6-digit code below to reset your password. Do not share this code with anyone.
          </p>
          <div style="background: #f0ebfa; border: 1px solid #d9cdf3; border-radius: 12px; padding: 18px; text-align: center; margin-bottom: 20px;">
            <span style="font-family: monospace; font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #5436a3;">${safeCode}</span>
          </div>
          <p style="font-size: 13px; color: #777386; margin: 0 0 8px;">
            This code expires in <strong>${params.expiresInMinutes} minutes</strong>.
          </p>
          <p style="font-size: 12px; color: #9a96a6; margin: 0;">
            If you did not request a password reset, you can safely ignore this email.
          </p>
        </div>
      </div>
    `;

    try {
      await transporter.sendMail({
        from: config.from,
        to: params.toEmail,
        subject,
        text,
        html,
      });
    } catch (err: any) {
      console.error('[MailService]: Failed to send password reset OTP email:', err?.message || err);
      throw new AppError(
        'Unable to send the verification code to your email right now. Please verify Gmail SMTP configuration and try again.',
        502,
        'EMAIL_SEND_FAILED'
      );
    }
  }
}

export const mailService = new SmtpMailService();
