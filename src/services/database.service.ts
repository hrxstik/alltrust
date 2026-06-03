import mongoose from "mongoose";
import { config } from "../config";

export async function connectDatabase(uri = config.mongodbUri): Promise<void> {
  if (mongoose.connection.readyState === 1) {
    return;
  }
  await mongoose.connect(uri);
  console.log("MongoDB connected");
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}
