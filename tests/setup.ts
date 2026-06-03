import { MongoMemoryReplSet } from 'mongodb-memory-server';
import Redis from 'ioredis-mock';
import { setRedisClient } from '../src/services/redis.service';
import { connectDatabase, disconnectDatabase } from '../src/services/database.service';
import { Merchant } from '../src/models/merchant.model';
import { Invoice } from '../src/models/invoice.model';

let mongoReplSet: MongoMemoryReplSet;

beforeAll(async () => {
  mongoReplSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
  });
  const uri = mongoReplSet.getUri();
  process.env.MONGODB_URI = uri;

  setRedisClient(new Redis() as unknown as import('ioredis').default);
  await connectDatabase(uri);
});

beforeEach(async () => {
  await Invoice.deleteMany({});
  await Merchant.deleteMany({});
  await Merchant.create([
    { merchantId: 'merchant-demo', feePercent: 0.03, balanceMinor: 0 },
    { merchantId: 'merchant-zero-fee', feePercent: 0, balanceMinor: 0 },
  ]);
});

afterAll(async () => {
  await disconnectDatabase();
  if (mongoReplSet) {
    await mongoReplSet.stop();
  }
});
