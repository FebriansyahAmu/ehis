import { randomUUID } from "node:crypto";
import pg from "pg";

interface PosAwal {
  nama: string;
  kelompok: string[];
  loket: { nama: string; huruf: string }[];
}

const POS_AWAL: readonly PosAwal[] = [
  {
    nama: "Pendaftaran Rawat Jalan",
    kelompok: ["Umum"],
    loket: [
      { nama: "Loket 1", huruf: "A" },
      { nama: "Loket 2", huruf: "B" },
      { nama: "Loket 3", huruf: "C" },
    ],
  },
  {
    nama: "Pendaftaran BPJS",
    kelompok: ["BPJS"],
    loket: [
      { nama: "Loket BPJS 1", huruf: "D" },
      { nama: "Loket BPJS 2", huruf: "E" },
    ],
  },
  {
    nama: "Loket Prioritas",
    kelompok: ["Prioritas"],
    loket: [{ nama: "Loket Prioritas", huruf: "F" }],
  },
];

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

async function jumlah(tabel: "pos" | "poli"): Promise<number> {
  const { rows } = await client.query<{ n: number }>(`SELECT count(*)::int AS n FROM antrean.${tabel}`);
  return rows[0].n;
}

async function isiPoli(): Promise<void> {
  if ((await jumlah("poli")) > 0) {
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

async function isiPos(): Promise<void> {
  if ((await jumlah("pos")) > 0) {
    console.log("Pos pelayanan sudah ada, dilewati");
    return;
  }
  for (const [urutan, pos] of POS_AWAL.entries()) {
    const posId = randomUUID();
    await client.query(
      `INSERT INTO antrean.pos (id, nama, urutan, kelompok_pasien_baru, updated_at) VALUES ($1, $2, $3, $4, now())`,
      [posId, pos.nama, urutan, pos.kelompok],
    );
    for (const [i, loket] of pos.loket.entries()) {
      await client.query(
        `INSERT INTO antrean.loket (id, pos_id, nama, huruf, urutan, updated_at) VALUES ($1, $2, $3, $4, $5, now())`,
        [randomUUID(), posId, loket.nama, loket.huruf, i],
      );
    }
    await client.query(`INSERT INTO antrean.pos_poli (pos_id, poli_id) SELECT $1, id FROM antrean.poli`, [posId]);
    console.log(`${pos.nama}: ${pos.loket.map((l) => `${l.nama} (${l.huruf})`).join(", ")}`);
  }
}

await client.connect();
try {
  await client.query("BEGIN");
  await isiPoli();
  await isiPos();
  await client.query("COMMIT");
} catch (e) {
  await client.query("ROLLBACK");
  console.error("Seed antrean dibatalkan:", (e as Error).message);
  process.exitCode = 1;
} finally {
  await client.end();
}
