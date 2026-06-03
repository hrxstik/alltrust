import Redis from "ioredis";
import { config } from "../config";

let redis: Redis | null = null;

export function getRedis(): Redis {
  if (!redis) {
    redis = new Redis(config.redisUrl, {
      maxRetriesPerRequest: 3,
      lazyConnect: true,
    });
  }
  return redis;
}

export function setRedisClient(client: Redis): void {
  redis = client;
}

export async function connectRedis(): Promise<void> {
  const client = getRedis();
  if (client.status === "wait") {
    await client.connect();
  }
  await client.ping();
  console.log("Redis connected");
}

export async function disconnectRedis(): Promise<void> {
  if (redis) {
    await redis.quit();
    redis = null;
  }
}

const NONCE_PREFIX = "webhook:nonce:";

export async function registerNonce(
  nonce: string,
  ttlSeconds: number,
): Promise<boolean> {
  const client = getRedis();
  const key = `${NONCE_PREFIX}${nonce}`;
  const result = await client.set(key, "1", "EX", ttlSeconds, "NX");
  return result === "OK";
}
