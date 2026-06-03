import dotenv from "dotenv";

dotenv.config();

export const config = {
  port: parseInt(process.env.PORT ?? "3000", 10),
  mongodbUri: process.env.MONGODB_URI ?? "mongodb://localhost:27017/alltrust",
  redisUrl: process.env.REDIS_URL ?? "redis://localhost:6379",
  webhookSecret: process.env.WEBHOOK_SECRET ?? "bob",
  webhookMaxAgeMs: parseInt(process.env.WEBHOOK_MAX_AGE_MS ?? "300000", 10),
  nonceTtlSeconds: parseInt(process.env.NONCE_TTL_SECONDS ?? "600", 10),
};

export function loadConfigForTests(
  overrides: Partial<typeof config> = {},
): typeof config {
  return { ...config, ...overrides };
}
