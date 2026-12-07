import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { config, assertConfig } from "./lib/config.js";
import { authRouter } from "./routes/auth.js";
import { categoriesRouter } from "./routes/categories.js";
import { transactionsRouter } from "./routes/transactions.js";
import { workoutRouter } from "./routes/workout.js";
import { errorHandler } from "./middleware/error.js";

export function createApp() {
  assertConfig();
  const app = express();
  app.disable("x-powered-by");
  app.set("trust proxy", 1);

  app.use(helmet());
  app.use(morgan(process.env.NODE_ENV === "production" ? "combined" : "dev"));
  app.use(express.json({ limit: "100kb" }));

  const origins = config.corsOrigin;
  app.use(cors({
    origin: (origin, cb) => {
      if (!origin) return cb(null, true); // native apps / curl / server-to-server
      if (origins.length === 0) {
        // No CORS_ORIGIN configured: allow in dev, deny in production.
        if (config.nodeEnv !== "production") return cb(null, true);
        return cb(null, false);
      }
      if (origins.includes(origin)) return cb(null, true);
      return cb(null, false);
    },
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: false,
    maxAge: 86400,
  }));

  app.get("/api/health", (_req, res) => res.json({ ok: true, name: "looplife-api" }));

  app.use("/api/auth", authRouter);
  app.use("/api/categories", categoriesRouter);
  app.use("/api/transactions", transactionsRouter);
  app.use("/api/workout", workoutRouter);

  app.use((req, res) => res.status(404).json({ error: "not_found" }));
  app.use(errorHandler);
  return app;
}
