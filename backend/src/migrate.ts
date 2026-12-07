import "dotenv/config";
import { migrate } from "./migrations/migrate.js";
import { pool } from "./lib/db.js";

migrate()
  .then(() => { console.log("Migrations complete"); return pool.end(); })
  .catch((e) => { console.error(e); process.exit(1); });
