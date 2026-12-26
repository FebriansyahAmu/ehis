/**
 * L21 — MAR (`medicalrecord.MarEntry`) → MedicationAdministration. docs/fhir-mapping/L21-mar-to-medicationadministration.md.
 *
 * Murni (tanpa I/O) — aman diimpor client maupun server.
 */

import type { JadwalMar } from "@/lib/mar/jadwalMar";
import type { Shift } from "@/lib/shift/jamShift";
import { parseClientDateTime } from "@/lib/time/rsTime";
import { MAR_STATUS, lookup } from "../conceptMap";
import type { Issue } from "./types";

export interface MarRow {
  id: string;
  resepItemId: string;
  dosis: string;
  rute: string;
  tanggal: string;
  shift: string;
  jadwal: string;
  status: string;
  waktuPemberian: string | null;
  perawat2: string;
  sumberObat: string | null;
  catatan: string;
  authorPegawaiId: string | null;
  createdAt: Date;
}

export const marLocalId = (m: Pick<MarRow, "resepItemId" | "tanggal" | "shift" | "jadwal">) =>
  `${m.resepItemId}:${m.tanggal}:${m.shift}:${m.jadwal}`;

/** Entri terakhir per slot (input urut createdAt asc). */
export function marSlotsOf<T extends MarRow>(rows: T[]): T[] {
  const bySlot = new Map<string, T>();
  for (const r of [...rows].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())) bySlot.set(marLocalId(r), r);
  return [...bySlot.values()];
}

const saatJam = ({ tanggal, shift }: Pick<MarRow, "tanggal" | "shift">, jam: string, jadwal: JadwalMar): Date | null =>
  parseClientDateTime(jadwal.waktuNyata({ tanggal, shift: shift as Shift }, jam));

export const waktuBeri = (m: Pick<MarRow, "tanggal" | "shift" | "waktuPemberian">, jadwal: JadwalMar): Date | null =>
  m.waktuPemberian ? saatJam(m, m.waktuPemberian, jadwal) : null;

function waktuTidakDiberikan(m: MarRow, jadwal: JadwalMar): Date {
  const dijadwalkan = saatJam(m, m.jadwal, jadwal);
  return dijadwalkan && dijadwalkan < m.createdAt ? dijadwalkan : m.createdAt;
}

const UCUM: Record<string, string> = {
  mg: "mg", g: "g", mcg: "ug", "µg": "ug", ug: "ug", ml: "mL", l: "L", iu: "[IU]", ui: "[IU]", unit: "[U]", u: "[U]",
};

/**
 * Dosis teks MAR → `dosage.dose` UCUM (playbook RI §19: "UCUM unit") — hanya bentuk sederhana "<angka> <satuan UCUM>",
 * mis. "500 mg", "2,5 ml". Selain itu (mis. "1 tablet", "2x1") → null; teks tetap di `dosage.text`.
 */
export function doseOf(dosis: string): { value: number; unit: string; system: string; code: string } | null {
  const m = /^\s*(\d+(?:[.,]\d+)?)\s*([a-zA-Zµ]+)\s*$/.exec(dosis);
  if (!m) return null;
  const code = UCUM[m[2].toLowerCase()];
  const value = Number(m[1].replace(",", "."));
  return code && Number.isFinite(value) && value > 0
    ? { value, unit: m[2], system: "http://unitsofmeasure.org", code }
    : null;
}

export type MarRencana =
  | { aksi: "kirim"; status: "completed" | "not-done"; alasan?: string; waktu: Date }
  /** Belum diberikan (Ditunda) — tidak dibuat; ditarik bila slot pernah terkirim. */
  | { aksi: "tarik"; waktu: Date }
  | { aksi: "tahan"; issue: Issue };

/** Rencana kirim 1 slot MAR (entri terakhir). */
export function marRencanaOf(m: MarRow, jadwal: JadwalMar): MarRencana {
  const localId = marLocalId(m);
  if (!Object.prototype.hasOwnProperty.call(MAR_STATUS, m.status)) {
    return { aksi: "tahan", issue: { link: "L21", resourceType: "MedicationAdministration", localId, code: "kode-tidak-valid", message: `Status MAR "${m.status}" tidak dikenal — ditahan` } };
  }
  const st = lookup(MAR_STATUS, m.status);
  if (!st) return { aksi: "tarik", waktu: m.createdAt };
  if (st.status === "not-done") return { aksi: "kirim", status: "not-done", alasan: st.alasan, waktu: waktuTidakDiberikan(m, jadwal) };
  const waktu = waktuBeri(m, jadwal);
  if (!waktu) {
    return {
      aksi: "tahan",
      issue: { link: "L21", resourceType: "MedicationAdministration", localId, code: "kode-kosong", message: `Pemberian obat ${m.tanggal} shift ${m.shift} tanpa jam pemberian yang valid — ditahan` },
    };
  }
  return { aksi: "kirim", status: "completed", waktu };
}
