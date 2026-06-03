import { createApp } from "./app";
import { config } from "./config";
import { connectDatabase } from "./services/database.service";
import { connectRedis } from "./services/redis.service";
import { findOrCreateMerchant } from "./services/merchant.service";

async function bootstrap(): Promise<void> {
  await connectDatabase();
  await connectRedis();

  await findOrCreateMerchant("merchant-demo", 0.03);
  await findOrCreateMerchant("merchant-zero-fee", 0);

  const app = createApp();
  app.listen(config.port, () => {
    console.log(`Server listening on port ${config.port}`);
  });
}

bootstrap().catch((err) => {
  console.error("Failed to start:", err);
  process.exit(1);
});
