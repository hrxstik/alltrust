import {
  connectDatabase,
  disconnectDatabase,
} from "./services/database.service";
import { findOrCreateMerchant } from "./services/merchant.service";

async function seed(): Promise<void> {
  await connectDatabase();
  await findOrCreateMerchant("merchant-demo", 0.03);
  await findOrCreateMerchant("merchant-zero-fee", 0);
  console.log("Seed completed");
  await disconnectDatabase();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
