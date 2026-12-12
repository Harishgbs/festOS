import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';

const envSchema = z
  .object({
    PORT: z.coerce.number().int().positive().default(4000),
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
    JWT_SECRET: z.string().min(16, 'JWT_SECRET must be at least 16 characters'),
    CORS_ORIGIN: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production') {
      if (data.JWT_SECRET.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'JWT_SECRET must be at least 32 characters in production',
          path: ['JWT_SECRET'],
        });
      }
      if (!data.CORS_ORIGIN || !data.CORS_ORIGIN.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'CORS_ORIGIN is required in production',
          path: ['CORS_ORIGIN'],
        });
      }
    }
  })
  .transform((data) => ({
    ...data,
    CORS_ORIGIN: data.CORS_ORIGIN?.trim() || 'http://localhost:5173',
  }));

export type AppEnv = z.infer<typeof envSchema>;

let cachedEnv: AppEnv | null = null;
let envFileLoaded = false;

export function loadLocalEnvFile(): void {
  if (envFileLoaded) return;
  envFileLoaded = true;
  if (process.env.NODE_ENV === 'production') return;
  const candidates = [
    resolve(process.cwd(), '.env'),
    resolve(process.cwd(), 'apps/api/.env'),
  ];
  for (const path of candidates) {
    if (existsSync(path) && typeof process.loadEnvFile === 'function') {
      process.loadEnvFile(path);
      break;
    }
  }
}

export function getEnv(): AppEnv {
  if (cachedEnv) return cachedEnv;
  loadLocalEnvFile();
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }
  cachedEnv = parsed.data;
  return cachedEnv;
}

export function resetEnvCache(): void {
  cachedEnv = null;
}
