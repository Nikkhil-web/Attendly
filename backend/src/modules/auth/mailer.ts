import nodemailer from 'nodemailer';
import { env } from '../../config/env.js';

const transport = nodemailer.createTransport({
  host: env.SMTP_HOST,
  port: env.SMTP_PORT,
  secure: env.SMTP_SECURE === 'true',
  ...(env.SMTP_USER && env.SMTP_PASSWORD ? { auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } } : {}),
});

export async function sendPasswordResetEmail(to: string, token: string): Promise<void> {
  const resetUrl = new URL(env.PASSWORD_RESET_URL);
  resetUrl.searchParams.set('token', token);
  await transport.sendMail({
    from: env.MAIL_FROM,
    to,
    subject: 'Reset your Attendly password',
    text: `Use this link to reset your password. It expires in 30 minutes.\n\n${resetUrl.toString()}\n\nIf you did not request this, you can ignore this email.`,
  });
}
