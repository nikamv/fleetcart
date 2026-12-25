import nodemailer from 'nodemailer';
import { env } from '../config/env.js';
import { ApiError } from './ApiError.js';

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  if (!env.MAIL_HOST || !env.MAIL_USERNAME || !env.MAIL_PASSWORD) {
    throw new ApiError(500, 'MAIL_NOT_CONFIGURED', 'Email SMTP is not configured on the server');
  }
  transporter = nodemailer.createTransport({
    host: env.MAIL_HOST,
    port: env.MAIL_PORT,
    secure: env.MAIL_PORT === 465 || env.MAIL_ENCRYPTION === 'ssl',
    requireTLS: env.MAIL_ENCRYPTION === 'tls',
    connectionTimeout: 6000,
    greetingTimeout: 6000,
    socketTimeout: 10000,
    auth: {
      user: env.MAIL_USERNAME,
      pass: env.MAIL_PASSWORD,
    },
  });
  return transporter;
}

export async function sendOtpEmail({ to, otp, purpose }) {
  const isRegister = purpose === 'register';
  const subject = isRegister
    ? `Your FleetCart Verification Code: ${otp}`
    : `Your FleetCart Login OTP: ${otp}`;
  const title = isRegister ? 'Verify your email' : 'Sign in to FleetCart';
  const subtitle = isRegister
    ? 'Use this 6-digit code to complete your FleetCart account registration.'
    : 'Use this 6-digit code to sign in to your FleetCart account.';

  const html = `
    <div style="font-family:Arial,sans-serif;background:#0a0a0a;color:#f5f5f5;padding:32px;border-radius:12px;max-width:480px;margin:0 auto;">
      <div style="font-size:22px;font-weight:800;letter-spacing:0.5px;margin-bottom:16px;">
        FLEET<span style="color:#10b981;">CART</span>
      </div>
      <h2 style="margin:0 0 8px;font-size:18px;color:#ffffff;">${title}</h2>
      <p style="margin:0 0 20px;font-size:14px;color:#a3a3a3;line-height:1.5;">${subtitle}</p>
      <div style="background:#141414;border:1px solid #262626;border-radius:10px;padding:18px;text-align:center;margin-bottom:20px;">
        <span style="font-size:32px;font-weight:800;letter-spacing:8px;color:#10b981;">${otp}</span>
      </div>
      <p style="margin:0;font-size:12px;color:#737373;">This code expires in 10 minutes. If you did not request it, you can ignore this email.</p>
    </div>
  `;
  const text = `${title}\n\nYour FleetCart OTP is: ${otp}\nValid for 10 minutes.`;
  const fromName = env.MAIL_FROM_NAME || 'FleetCart';
  const fromEmail = env.MAIL_FROM_ADDRESS || env.MAIL_USERNAME;

  // 1. HTTPS Webhook (e.g. Google Apps Script — works on Render Free Tier without SMTP ports)
  if (env.MAIL_WEBHOOK_URL) {
    const res = await fetch(env.MAIL_WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ to, subject, text, html, fromName }),
    });
    if (!res.ok) {
      throw new ApiError(502, 'EMAIL_SEND_FAILED', `Mail webhook failed (${res.status})`);
    }
    return;
  }

  // 2. Brevo HTTPS API (works on Render Free Tier, 300 free emails/day)
  if (env.BREVO_API_KEY) {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': env.BREVO_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sender: { name: fromName, email: fromEmail },
        to: [{ email: to }],
        subject,
        htmlContent: html,
        textContent: text,
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new ApiError(502, 'EMAIL_SEND_FAILED', `Brevo API error (${res.status}): ${body.slice(0, 120)}`);
    }
    return;
  }

  // 3. Direct SMTP (local / paid servers with outbound SMTP ports open)
  const tx = getTransporter();
  await tx.sendMail({
    from: `"${fromName}" <${fromEmail}>`,
    to,
    subject,
    text,
    html,
  });
}
