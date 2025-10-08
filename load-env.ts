import fs from "fs";
import path from "path";
import dotenv from "dotenv";

export function loadDotenv() {
  const envPath = path.resolve(process.cwd(), ".env");
  let raw = "";
  try {
    raw = fs.readFileSync(envPath, { encoding: "utf8" });
  } catch {
    console.warn(`.env file not found at ${envPath}`);
  }
  // strip BOM if present
  if (raw.startsWith("\uFEFF")) {
    raw = raw.slice(1);
  }
  // Normalize CRLF → LF
  raw = raw.replace(/\r\n/g, "\n");
  // Trim lines and remove empty/comment lines
  const lines = raw.split("\n").map(line => line.trim()).filter(line => line !== "" && !line.startsWith("#"));
  const norm = lines.join("\n");
  let parsed = {} as Record<string, string>;
  try {
    parsed = dotenv.parse(norm);
  } catch (err) {
    console.warn("Failed to parse .env:", err);
  }
  console.log("Parsed keys:", Object.keys(parsed));
  for (const [k, v] of Object.entries(parsed)) {
    if (process.env[k] === undefined) {
      process.env[k] = v as string;
    }
  }
  console.log(`Loaded .env from ${envPath}`);
  // Fallback DATABASE_URL
  if (!process.env.DATABASE_URL && process.env.PGHOST) {
    const user = process.env.PGUSER ?? "postgres";
    const pass = process.env.PGPASSWORD ?? "";
    const db = process.env.PGDATABASE ?? "postgres";
    const port = process.env.PGPORT ?? "5432";
    const host = process.env.PGHOST as string;
    process.env.DATABASE_URL = `postgresql://${user}:${pass}@${host}:${port}/${db}`;
    console.warn("DATABASE_URL constructed fallback:", process.env.DATABASE_URL);
  }
  // Fallback for VITE_SUPABASE_URL from SUPABASE_URL
  if (!process.env.VITE_SUPABASE_URL && process.env.SUPABASE_URL) {
    process.env.VITE_SUPABASE_URL = process.env.SUPABASE_URL;
    console.warn("VITE_SUPABASE_URL fallback used SUPABASE_URL:", process.env.VITE_SUPABASE_URL);
  }
}

export default loadDotenv;
