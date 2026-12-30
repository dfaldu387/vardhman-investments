function required(name: string, value: string | undefined): string {
  if (!value || value.trim() === "") {
    throw new Error(
      `Missing environment variable ${name}. Copy .env.local.example to .env.local and fill it in.`,
    );
  }
  return value;
}

export const DATABASE_URL = () =>
  required("DATABASE_URL", process.env.DATABASE_URL);

export const SESSION_SECRET = () =>
  required("SESSION_SECRET", process.env.SESSION_SECRET);

export const UPLOAD_DIR = () =>
  process.env.UPLOAD_DIR ?? "/var/www/html/vardhman-investments/uploads";
