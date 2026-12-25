import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  JWT_ACCESS_SECRET: z.string().min(32, 'JWT_ACCESS_SECRET must be at least 32 characters'),
  JWT_REFRESH_SECRET: z.string().min(32, 'JWT_REFRESH_SECRET must be at least 32 characters'),
  API_BASE_URL: z.string().default('http://localhost:4000/api/v1'),
  FRONTEND_URL: z.string().default('http://localhost:5173'),
  BUSINESS_TIMEZONE: z.string().default('Asia/Kolkata'),
  RAZORPAY_MODE: z.enum(['test', 'live']).default('test'),
  RAZORPAY_TEST_KEY_ID: z.string().optional(),
  RAZORPAY_TEST_KEY_SECRET: z.string().optional(),
  RAZORPAY_LIVE_KEY_ID: z.string().optional(),
  RAZORPAY_LIVE_KEY_SECRET: z.string().optional(),
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  MAIL_MAILER: z.string().default('smtp'),
  MAIL_HOST: z.string().optional(),
  MAIL_PORT: z.coerce.number().int().positive().default(587),
  MAIL_USERNAME: z.string().optional(),
  MAIL_PASSWORD: z.string().optional(),
  MAIL_ENCRYPTION: z.string().default('tls'),
  MAIL_FROM_ADDRESS: z.string().optional(),
  MAIL_FROM_NAME: z.string().default('FleetCart'),
  BREVO_API_KEY: z.string().optional(),
  MAIL_WEBHOOK_URL: z.string().optional(),
});

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n');
  console.error(`Invalid environment configuration:\n${issues}\nSee .env.example.`);
  process.exit(1);
}

export const env = parsed.data;

const isLive = env.RAZORPAY_MODE === 'live';
const rzpKeyId = isLive ? env.RAZORPAY_LIVE_KEY_ID : env.RAZORPAY_TEST_KEY_ID || env.RAZORPAY_KEY_ID;
const rzpKeySecret = isLive ? env.RAZORPAY_LIVE_KEY_SECRET : env.RAZORPAY_TEST_KEY_SECRET || env.RAZORPAY_KEY_SECRET;

if (isLive && (!rzpKeyId || !rzpKeySecret)) {
  console.error('RAZORPAY_MODE=live requires RAZORPAY_LIVE_KEY_ID and RAZORPAY_LIVE_KEY_SECRET.');
  process.exit(1);
}

/** Active Razorpay credentials selected by RAZORPAY_MODE ("test" | "live"). */
export const razorpayConfig = {
  mode: env.RAZORPAY_MODE,
  keyId: rzpKeyId || null,
  keySecret: rzpKeySecret || null,
};
