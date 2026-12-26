import { parseArgs } from "node:util";
import pg from "pg";
import { RUJUKAN_ANAK_USULAN } from "../../src/lib/master/rujukanAnakUsulan.ts";

const { values: { disetujui: penyetuju } } = parseArgs({ options: { disetujui: { type: "string" } } });
const terapkan = penyetuju !== undefined;
if (terapkan && !penyetuju.trim()) throw new Error('Tulis nama dokter yang menyetujui: --disetujui "dr. Nama, Sp.PK"');

interface ParameterLab {
  id: string;
  satuan: string;
  rujukan: { usiaMin?: number; usiaMax?: number }[] | null;
}

const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
try {
  await db.query("BEGIN");
  let terisi = 0;
  for (const { tes, parameter, satuan, baris } of RUJUKAN_ANAK_USULAN) {
    const sebut = `${tes} · ${parameter}`;
    const { rows } = await db.query<ParameterLab>(
      `SELECT p.id, p.satuan, p.rujukan FROM master.lab_parameter p
       JOIN master.lab_test t ON t.id = p.test_id
       WHERE t.nama = $1 AND p.nama = $2 AND t.deleted_at IS NULL FOR UPDATE OF p`,
      [tes, parameter],
    );
    const [sasaran] = rows;
    const lama = sasaran?.rujukan ?? [];
    if (rows.length !== 1) console.log(`lewati  ${sebut}: ditemukan ${rows.length} parameter`);
    else if (sasaran.satuan !== satuan) console.log(`lewati  ${sebut}: satuannya ${sasaran.satuan || "kosong"}, usulan memakai ${satuan}`);
    else if (lama.some((r) => r.usiaMin !== undefined || r.usiaMax !== undefined)) console.log(`lewati  ${sebut}: rujukan umurnya sudah diisi`);
    else {
      const keterangan = `Disetujui ${penyetuju?.trim()}`;
      await db.query("UPDATE master.lab_parameter SET rujukan = $2::jsonb WHERE id = $1", [
        sasaran.id, JSON.stringify([...lama, ...baris.map((b) => ({ ...b, keterangan }))]),
      ]);
      console.log(`${terapkan ? "diisi   " : "akan isi"} ${sebut}: ${baris.length} rentang umur`);
      terisi += 1;
    }
  }
  await db.query(terapkan ? "COMMIT" : "ROLLBACK");
  console.log(terapkan ? `${terisi} parameter diisi.` : `${terisi} parameter siap diisi. Belum ada yang diubah.`);
} catch (galat) {
  await db.query("ROLLBACK");
  throw galat;
} finally {
  await db.end();
}
