import path from "node:path";

export const APP_ROOT = process.cwd();
export const PRIVATE_ROOT = path.join(APP_ROOT, "data/private");
export const PUBLIC_ROOT = path.join(APP_ROOT, "data/public");

export const ALLOWED_FILE_EXTENSIONS = [".ai", ".svg", ".png", ".jpg", ".jpeg", ".webp", ".pdf"];
export const MAX_FILE_SIZE_BYTES = 50 * 1024 * 1024;
export const UPLOAD_RATE_LIMIT_PER_MINUTE = 12;
export const UPLOAD_OPERATION_TIMEOUT_MS = 12000;
export const DB_OPERATION_TIMEOUT_MS = 5000;
