import Env from "@ioc:Adonis/Core/Env";

export default Env.rules({
  HOST: Env.schema.string({ format: "host" }),
  PORT: Env.schema.number(),
  APP_KEY: Env.schema.string(),
  APP_NAME: Env.schema.string.optional(),
  DRIVE_DISK: Env.schema.enum(["local"] as const),
  NODE_ENV: Env.schema.enum(["development", "production", "test"] as const),

  // ── MySQL ──────────────────────────────────────────────────────────────────
  DB_CONNECTION: Env.schema.string(),
  MYSQL_HOST: Env.schema.string({ format: "host" }),
  MYSQL_PORT: Env.schema.number(),
  MYSQL_USER: Env.schema.string(),
  MYSQL_PASSWORD: Env.schema.string.optional(),
  MYSQL_DB_NAME: Env.schema.string(),

  // ── Stripe ─────────────────────────────────────────────────────────────────
  STRIPE_SECRET_KEY: Env.schema.string(),
  STRIPE_WEBHOOK_SECRET: Env.schema.string(),

  // ── Mercado Pago ───────────────────────────────────────────────────────────
  MP_ACCESS_TOKEN: Env.schema.string(),
  MP_WEBHOOK_SECRET: Env.schema.string.optional(),
  MP_NOTIFICATION_URL: Env.schema.string.optional(),
});
