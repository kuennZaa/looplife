import "dotenv/config";
process.env.JWT_ACCESS_SECRET = process.env.JWT_ACCESS_SECRET || "test-access-secret-1234567890abcd";
process.env.JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || "test-refresh-secret-1234567890abcd";
process.env.DATABASE_URL = process.env.DATABASE_URL || "postgresql://localhost:5432/looplife_test";
process.env.NODE_ENV = "test";

import { beforeAll } from "vitest";
import { createTestDb } from "./helpers.js";

beforeAll(async () => {
  await createTestDb();
});
