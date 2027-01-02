// Helper tampilan sisi klien: instan nyata (ISO dari server) → tanggal kalender LOKAL browser.
// Petugas RS memakai perangkat berzona RS, jadi lokal = zona RS. Jangan `iso.slice(0, 10)`:
// itu tanggal UTC dan mundur sehari untuk jam 00:00–06:59 WIB (07:59 WITA, 08:59 WIT).

import { labelPerangkat } from "./labelZona";

const pad2 = (n: number) => String(n).padStart(2, "0");
const SETENGAH_HARI_MS = 12 * 3_600_000;

/** ISO instan → nilai DateTimePicker "YYYY-MM-DDTHH:mm" lokal (bukan `iso.slice(0, 16)` = jam UTC). */
export function toLocalInputValue(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return `${localYmd(d)}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export const tanggalJam = (iso: string | null | undefined): string => toLocalInputValue(iso).replace("T", " ");

export const jamLokal = (input: string | Date): string =>
  toLocalInputValue(input instanceof Date ? input.toISOString() : input).slice(11);

const KALENDER = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export const tanggalKalender = (ymd: string): string => KALENDER.format(new Date(`${ymd.slice(0, 10)}T00:00Z`));

export const tanggalInstan = (iso: string): string => tanggalKalender(localYmd(iso));

export function waktuSingkat(iso: string): string {
  const waktu = new Date(iso);
  const tahun = waktu.getFullYear() === new Date().getFullYear() ? undefined : "numeric";
  return waktu.toLocaleString("id-ID", { day: "numeric", month: "short", year: tahun, hour: "2-digit", minute: "2-digit" });
}

export function waktuBerzona(iso: string | null | undefined): string {
  const nilai = tanggalJam(iso);
  return nilai && `${nilai} ${labelPerangkat(new Date(iso!))}`;
}

export const tanggalWaktu = (iso: string): string => `${tanggalInstan(iso)}, ${jamLokal(iso)}`;

export const tanggalWaktuBerzona = (iso: string): string => `${tanggalWaktu(iso)} ${labelPerangkat(new Date(iso))}`;

/**
 * Kebalikan `toLocalInputValue`: nilai DateTimePicker "YYYY-MM-DDTHH:mm" (jam lokal browser) → ISO instan.
 * Kirim ini ke server bila nilai awal form diisi dari jam lokal browser — kalau dikirim naif, server
 * membacanya sebagai jam RS dan meleset sebesar selisih zona (perangkat WITA/WIT → "di masa depan").
 * Kosong/tak valid → undefined.
 */
export function localInputToIso(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (!m) return undefined;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]));
  return Number.isNaN(d.getTime()) ? undefined : d.toISOString();
}

/** ISO / Date → "YYYY-MM-DD" lokal; teks tanggal-saja dikembalikan apa adanya; tak valid → "". */
export function localYmd(input: string | Date): string {
  if (typeof input === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input)) return input;
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function tanggalUntukJam(jam: string, kini: Date = new Date()): string {
  const hariIni = localYmd(kini);
  const selisih = new Date(`${hariIni}T${jam}`).getTime() - kini.getTime();
  if (!(selisih > SETENGAH_HARI_MS)) return hariIni;
  return localYmd(new Date(kini.getFullYear(), kini.getMonth(), kini.getDate() - 1));
}
