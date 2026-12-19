// Pemetaan DTO asuhan keperawatan ⇄ entry/form FE + helper waktu (dipindah dari KeperawatanTab
// IGD/RI yang dulu kembar). tanggalInput/verifiedAt di FE = "YYYY-MM-DDTHH:mm" lokal.

import type { AsuhanKeperawatanEntry } from "@/lib/data";
import type { AsuhanFormState } from "@/components/shared/medical-records/keperawatanShared";
import type { AsuhanKeperawatanDTO } from "@/lib/api/keperawatan/asuhanKeperawatan";

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function genId() { return `ak-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`; }

/** ISO (UTC) → "YYYY-MM-DDTHH:mm" lokal (kontrak DateTimePicker / tampilan kartu). */
export function isoToLocal(iso: string): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** "YYYY-MM-DDTHH:mm" lokal → ISO payload. */
export function localToIso(local: string): string {
  const d = new Date(local);
  return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
}

export function dtDisplayDate(local: string): string {
  const d = new Date(local);
  if (Number.isNaN(d.getTime())) return local.split("T")[0] ?? local;
  return d.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
}

export function dtTimePart(local: string): string {
  return (local.split("T")[1] ?? "").slice(0, 5);
}

export function dtoToEntry(d: AsuhanKeperawatanDTO): AsuhanKeperawatanEntry {
  return {
    id: d.id,
    kodeSdki: d.kodeSdki,
    dataMayor: d.dataMayor,
    dataMinor: d.dataMinor,
    faktorResiko: d.faktorResiko,
    diagnosa: d.diagnosa,
    penyebab: d.penyebab,
    tujuanDurasi: d.tujuanDurasi,
    tujuanUnit: d.tujuanUnit,
    selama: d.selama,
    kriteriaHasil: d.kriteriaHasil,
    intervensi: d.intervensi,
    tanggalInput: isoToLocal(d.tanggalInput),
    perawat: d.perawat,
    verified: d.verified,
    verifiedBy: d.verifiedBy,
    verifiedAt: d.verifiedAt ? isoToLocal(d.verifiedAt) : "",
    statusLuaran: d.statusLuaran,
    evaluasi: d.evaluasi,
    aktif: d.aktif,
  };
}

export function formToInput(data: AsuhanFormState) {
  return {
    kodeSdki: data.kodeSdki || undefined,
    diagnosa: data.diagnosa,
    penyebab: data.penyebab || undefined,
    faktorResiko: data.faktorResiko || undefined,
    dataMayor: data.dataMayor,
    dataMinor: data.dataMinor,
    tujuanDurasi: data.tujuanDurasi || undefined,
    tujuanUnit: data.tujuanUnit,
    selama: data.selama || undefined,
    kriteriaHasil: data.kriteriaHasil,
    statusLuaran: data.statusLuaran,
    intervensi: data.intervensi,
    tanggalInput: data.tanggalInput ? new Date(data.tanggalInput).toISOString() : undefined,
    perawat: data.perawat || undefined,
  };
}

export function formStateFromEntry(e: AsuhanKeperawatanEntry): AsuhanFormState {
  return {
    kodeSdki: e.kodeSdki,
    dataMayor: { ...e.dataMayor },
    dataMinor: { ...e.dataMinor },
    faktorResiko: e.faktorResiko,
    diagnosa: e.diagnosa,
    penyebab: e.penyebab,
    tujuanDurasi: e.tujuanDurasi,
    tujuanUnit: e.tujuanUnit,
    selama: e.selama,
    kriteriaHasil: [...e.kriteriaHasil],
    intervensi: {
      observasi: [...e.intervensi.observasi],
      terapeutik: [...e.intervensi.terapeutik],
      edukasi: [...e.intervensi.edukasi],
      kolaborasi: [...e.intervensi.kolaborasi],
    },
    tanggalInput: e.tanggalInput,
    perawat: e.perawat,
    statusLuaran: e.statusLuaran,
  };
}
