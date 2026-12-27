import { tanggalAda } from "@/lib/pasien/nik";
import { localYmd } from "@/lib/time/localTime";

export type HasilTanggal = { ok: true; ymd: string } | { ok: false; pesan: string };

const CONTOH = "contoh 12/03/1990";
const TAHUN_TERTUA = 1900;

const duaAngka = (n: number): string => String(n).padStart(2, "0");
const tolak = (pesan: string): HasilTanggal => ({ ok: false, pesan });

function pisahkan(teks: string): { hari: number; bulan: number; tahun: number } | string {
  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(teks);
  if (iso) return { tahun: Number(iso[1]), bulan: Number(iso[2]), hari: Number(iso[3]) };
  if (/^\d{8}$/.test(teks)) return { hari: Number(teks.slice(0, 2)), bulan: Number(teks.slice(2, 4)), tahun: Number(teks.slice(4)) };
  const bagian = teks.split(/[\s/.\-]+/).filter(Boolean);
  if (bagian.length !== 3 || !bagian.every((b) => /^\d+$/.test(b))) return `Format tanggal tidak dikenali — ${CONTOH}`;
  if (bagian[2].length !== 4) return `Tulis tahun 4 digit — ${CONTOH}`;
  const [hari, bulan, tahun] = bagian.map(Number);
  return { hari, bulan, tahun };
}

export function uraiTanggalLahir(teks: string): HasilTanggal | null {
  const rapi = teks.trim();
  if (!rapi) return null;
  const bagian = pisahkan(rapi);
  if (typeof bagian === "string") return tolak(bagian);
  const { hari, bulan, tahun } = bagian;
  if (bulan < 1 || bulan > 12) return tolak(`Bulan harus 01–12 — ${CONTOH}`);
  if (!tanggalAda(tahun, bulan, hari)) return tolak("Tanggal tersebut tidak ada di kalender");
  if (tahun < TAHUN_TERTUA) return tolak(`Tahun lahir sebelum ${TAHUN_TERTUA} — periksa kembali`);
  const ymd = `${tahun}-${duaAngka(bulan)}-${duaAngka(hari)}`;
  return ymd > localYmd(new Date()) ? tolak("Tanggal lahir tidak boleh di masa depan") : { ok: true, ymd };
}

export function keTeksTanggal(ymd: string): string {
  const cocok = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  return cocok ? `${cocok[3]}/${cocok[2]}/${cocok[1]}` : "";
}
