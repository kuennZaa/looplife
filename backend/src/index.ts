import "dotenv/config";
import { createApp } from "./app.js";
import { migrate } from "./migrations/migrate.js";
import { pool } from "./lib/db.js";
import { config } from "./lib/config.js";

async function main() {
  await migrate();
  const app = createApp();
  const server = app.listen(config.port, () => {
    console.log(`LoopLife API listening on port ${config.port}`);
  });

  const shutdown = async () => {
    server.close();
    await pool.end();
    process.exit(0);
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}

main().catch((e) => {
  console.error("Failed to start", e);
  process.exit(1);
});
