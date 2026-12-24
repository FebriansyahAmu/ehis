import { randomUUID } from "node:crypto";
import pg from "pg";

type Layanan = "Admisi" | "Farmasi";

interface PosAwal {
  layanan: Layanan;
  nama: string;
  kelompok: string[];
  loket: string[];
}

const POS_AWAL: readonly PosAwal[] = [
  {
    layanan: "Admisi",
    nama: "Pendaftaran Rawat Jalan",
    kelompok: ["Umum"],
    loket: ["Loket 1", "Loket 2", "Loket 3"],
  },
  { layanan: "Admisi", nama: "Pendaftaran BPJS", kelompok: ["BPJS"], loket: ["Loket BPJS 1", "Loket BPJS 2"] },
  { layanan: "Admisi", nama: "Loket Prioritas", kelompok: ["Prioritas"], loket: ["Loket Prioritas"] },
  {
    layanan: "Farmasi",
    nama: "Farmasi Rawat Jalan",
    kelompok: [],
    loket: ["Loket farmasi 1", "Loket farmasi 2"],
  },
];
const ALFABET = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];

const KODE_POLI: Record<string, { kode: string; kodeBpjs: string | null }> = {
  "Poli Bedah": { kode: "BED", kodeBpjs: "BED" },
  "Poli Interna": { kode: "INT", kodeBpjs: "INT" },
  "Poli Mata": { kode: "MAT", kodeBpjs: "MAT" },
  "Poli Obgyn": { kode: "OBG", kodeBpjs: "OBG" },
  "Poli Saraf": { kode: "SAR", kodeBpjs: "SAR" },
  "Klinik MCU": { kode: "MCU", kodeBpjs: null },
};

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL belum di-set (node --env-file=.env prisma/scripts/seed-antrean.mts)");
  process.exit(1);
}

const client = new pg.Client({ connectionString: url });

async function adaBaris(sql: string, nilai: string[] = []): Promise<boolean> {
  return (await client.query(sql, nilai)).rows.length > 0;
}

async function ambilHuruf(jumlah: number): Promise<string[]> {
  const { rows } = await client.query<{ huruf: string }>(
    `SELECT huruf FROM antrean.loket WHERE huruf IS NOT NULL`,
  );
  const terpakai = new Set(rows.map((r) => r.huruf));
  const bebas = ALFABET.filter((h) => !terpakai.has(h)).slice(0, jumlah);
  if (bebas.length < jumlah) throw new Error("Huruf loket tidak cukup, tambahkan lewat Pengaturan antrean");
  return bebas;
}

async function isiPoli(): Promise<void> {
  if (await adaBaris(`SELECT 1 FROM antrean.poli LIMIT 1`)) {
    console.log("Poli antrean sudah ada, dilewati");
    return;
  }
  const { rows } = await client.query<{ id: string; nama: string }>(
    `SELECT id, nama FROM master.location
     WHERE location_type::text = 'Rawat_Jalan' AND active AND deleted_at IS NULL ORDER BY nama`,
  );
  for (const { id, nama } of rows) {
    const poli = KODE_POLI[nama];
    if (!poli) {
      console.log(`${nama}: belum ada kode, isi lewat Pengaturan antrean`);
      continue;
    }
    await client.query(
      `INSERT INTO antrean.poli (id, location_id, kode, kode_bpjs, updated_at) VALUES ($1, $2, $3, $4, now())`,
      [randomUUID(), id, poli.kode, poli.kodeBpjs],
    );
    console.log(`${nama} → ${poli.kode}`);
  }
}

async function isiPos(layanan: Layanan): Promise<void> {
  if (await adaBaris(`SELECT 1 FROM antrean.pos WHERE layanan = $1 LIMIT 1`, [layanan])) {
    console.log(`Pos ${layanan} sudah ada, dilewati`);
    return;
  }
  for (const [urutan, pos] of POS_AWAL.entries()) {
    if (pos.layanan !== layanan) continue;
    const posId = randomUUID();
    const huruf = layanan === "Admisi" ? await ambilHuruf(pos.loket.length) : [];
    await client.query(
      `INSERT INTO antrean.pos (id, nama, layanan, urutan, kelompok_pasien_baru, updated_at) VALUES ($1, $2, $3, $4, $5, now())`,
      [posId, pos.nama, layanan, urutan, pos.kelompok],
    );
    for (const [i, nama] of pos.loket.entries()) {
      await client.query(
        `INSERT INTO antrean.loket (id, pos_id, nama, huruf, urutan, updated_at) VALUES ($1, $2, $3, $4, $5, now())`,
        [randomUUID(), posId, nama, huruf[i] ?? null, i],
      );
    }
    if (layanan === "Admisi") {
      await client.query(`INSERT INTO antrean.pos_poli (pos_id, poli_id) SELECT $1, id FROM antrean.poli`, [posId]);
    }
    console.log(`${pos.nama}: ${pos.loket.map((nama, i) => (huruf[i] ? `${nama} (${huruf[i]})` : nama)).join(", ")}`);
  }
}

await client.connect();
try {
  await client.query("BEGIN");
  await isiPoli();
  await isiPos("Admisi");
  await isiPos("Farmasi");
  await client.query("COMMIT");
} catch (e) {
  await client.query("ROLLBACK");
  console.error("Seed antrean dibatalkan:", (e as Error).message);
  process.exitCode = 1;
} finally {
  await client.end();
}
