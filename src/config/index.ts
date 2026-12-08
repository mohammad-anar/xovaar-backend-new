import dotenv from "dotenv";
import path from "path";

dotenv.config({ path: path.join(process.cwd(), ".env") });

export default {
  env: process.env.NODE_ENV || "development",
  port: Number(process.env.PORT) || 5002,
  database_url: process.env.DATABASE_URL,
  bcrypt_salt_rounds: Number(process.env.BCRYPT_SALT_ROUNDS) || 12,
  jwt: {
    access_secret: process.env.JWT_ACCESS_SECRET || "xovaar_jwt_access_secret",
    access_expires_in: process.env.JWT_ACCESS_EXPIRES_IN || "15m",
    refresh_secret: process.env.JWT_REFRESH_SECRET || "xovaar_jwt_refresh_secret",
    refresh_expires_in: process.env.JWT_REFRESH_EXPIRES_IN || "30d",
  },
  frontend_url: process.env.FRONTEND_URL || "https://xovaar.com",
  cors_origins: process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(",").map((s) => s.trim())
    : [
        "https://xovaar.com",
        "https://www.xovaar.com",
        "http://localhost:3000",
        "http://localhost:3002",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:3002",
      ],
  redis_url: process.env.REDIS_URL || "redis://localhost:6379",
  smtp: {
    host: process.env.SMTP_HOST || "smtp.gmail.com",
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER || "ai.anarul4232@gmail.com",
    pass: process.env.SMTP_PASS || "",
    from: process.env.SMTP_FROM || '"XOVAAR Security" <ai.anarul4232@gmail.com>',
  },
  meta: {
    pixel_id: process.env.META_PIXEL_ID?.trim() || "",
    capi_access_token: process.env.META_CAPI_ACCESS_TOKEN?.trim() || "",
    test_event_code: process.env.META_PIXEL_TEST_EVENT_CODE?.trim() || "",
  },
};
