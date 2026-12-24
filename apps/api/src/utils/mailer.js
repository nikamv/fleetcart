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
    auth: {
      user: env.MAIL_USERNAME,
      pass: env.MAIL_PASSWORD,
    },
  });
  return transporter;
}

export async function sendOtpEmail({ to, otp, purpose }) {
  const tx = getTransporter();
  const isRegister = purpose === 'register';
  const subject = isRegister
    ? `Your GYMFUEL Verification Code: ${otp}`
    : `Your GYMFUEL Login OTP: ${otp}`;
  const title = isRegister ? 'Verify your email' : 'Sign in to GYMFUEL';
  const subtitle = isRegister
    ? 'Use this 6-digit code to complete your GYMFUEL account registration.'
    : 'Use this 6-digit code to sign in to your GYMFUEL account.';

  const html = `
    <div style="font-family:Arial,sans-serif;background:#0a0a0a;color:#f5f5f5;padding:32px;border-radius:12px;max-width:480px;margin:0 auto;">
      <div style="font-size:22px;font-weight:800;letter-spacing:0.5px;margin-bottom:16px;">
        GYM<span style="color:#10b981;">FUEL</span>
      </div>
      <h2 style="margin:0 0 8px;font-size:18px;color:#ffffff;">${title}</h2>
      <p style="margin:0 0 20px;font-size:14px;color:#a3a3a3;line-height:1.5;">${subtitle}</p>
      <div style="background:#141414;border:1px solid #262626;border-radius:10px;padding:18px;text-align:center;margin-bottom:20px;">
        <span style="font-size:32px;font-weight:800;letter-spacing:8px;color:#10b981;">${otp}</span>
      </div>
      <p style="margin:0;font-size:12px;color:#737373;">This code expires in 10 minutes. If you did not request it, you can ignore this email.</p>
    </div>
  `;

  await tx.sendMail({
    from: `"${env.MAIL_FROM_NAME || 'GYMFUEL'}" <${env.MAIL_FROM_ADDRESS || env.MAIL_USERNAME}>`,
    to,
    subject,
    text: `${title}\n\nYour GYMFUEL OTP is: ${otp}\nValid for 10 minutes.`,
    html,
  });
}
