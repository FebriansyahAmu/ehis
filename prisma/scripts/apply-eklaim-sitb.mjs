// Apply: kolom validasi SITB di eklaim.klaim (sitb_nomor, sitb_valid_at, sitb_valid_by) — C-A20.
// Idempoten via guard information_schema. Via pg langsung (drift-safe — JANGAN migrate dev).
// Jalankan: node --env-file=.env prisma/scripts/apply-eklaim-sitb.mjs
//   lalu:   npx prisma migrate resolve --applied 20261205120000_eklaim_sitb → npx prisma generate
import { readFileSync } from "node:fs";
import { Client } from "pg";

const sql = readFileSync(new URL("../migrations/20261205120000_eklaim_sitb/migration.sql", import.meta.url), "utf8");

const kolom = async (c) =>
  (
    await c.query(
      `SELECT column_name FROM information_schema.columns
       WHERE table_schema='eklaim' AND table_name='klaim' AND column_name LIKE 'sitb\\_%' ORDER BY column_name`,
    )
  ).rows.map((r) => r.column_name);

const c = new Client({ connectionString: process.env.DATABASE_URL });
await c.connect();
try {
  if ((await kolom(c)).length > 0) {
    console.log("SKIP: kolom sitb_* sudah ada di eklaim.klaim");
  } else {
    await c.query(sql);
    console.log("OK: kolom sitb_* ditambahkan ke eklaim.klaim");
  }
  console.log("Kolom ada:", (await kolom(c)).join(", "));
} finally {
  await c.end();
}
