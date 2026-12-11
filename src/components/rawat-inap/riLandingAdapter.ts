// Adapter landing Rawat Inap: KunjunganListItemDTO (worklist DB) → model tampilan census
// (RawatInapPatient) & kartu order masuk (RIOrder). Ruangan/bed/DPJP diresolusi dari master
// (tree ruangan · alokasi bed aktif · daftar dokter). Murni — tanpa fetch.

import type { KunjunganListItemDTO } from "@/lib/api/kunjungan";
import type { BedAllocationDTO } from "@/lib/api/bedAllocation";
import type { LocationNode, BedSubRecord } from "@/components/master/ruangan/ruanganShared";
import type { RawatInapPatient, RIKelas, RIPenjamin, RIStatus } from "@/lib/data";
import { riKelasOf, toRIPenjamin, ageFrom, hariKeFrom, isToday } from "./riLandingShared";

const KELAS_SET = new Set<RIKelas>(["VIP", "Kelas_1", "Kelas_2", "Kelas_3", "ICU", "HCU", "Isolasi"]);

/** Order RI yang sudah didaftarkan admisi (Registered) tapi belum diterima bangsal. */
export interface RIOrder {
  id: string;
  version: number;
  noRM: string;
  noKunjungan: string;
  name: string;
  age: number;
  gender: string;
  ruangan: string;
  kelas: RIKelas; // kelas KAMAR (placement fisik)
  titipan: boolean; // kamar ≠ hak kelas → tagihan ikut hak
  kelasHak: string | null; // RIKelas hak (basis tagihan saat titipan)
  bedKode: string | null; // bed yang direservasi admisi (null = belum direservasi)
  dpjp: string;
  admitDate: string; // waktuKunjungan = rencana masuk
  penjamin: RIPenjamin;
  sepNoSep: string | null;
}

export interface Lookups {
  roomById: Map<string, LocationNode>;
  bedByIdCode: Map<string, BedSubRecord>;
  allocByKunjungan: Map<string, BedAllocationDTO>;
  dokterById: Map<string, { namaTampil: string; spesialisLabel: string }>;
}

/** Bangun lookup sekali per muat. Mutasi Diajukan → 2 alokasi per kunjungan: pakai yang DITEMPATI. */
export function buildLookups(
  rooms: LocationNode[],
  allocs: BedAllocationDTO[],
  dokter: { id: string; namaTampil: string; spesialisLabel: string }[],
): Lookups {
  const allocByKunjungan = new Map<string, BedAllocationDTO>();
  for (const a of allocs) {
    const cur = allocByKunjungan.get(a.kunjunganId);
    if (!cur || (cur.status !== "Occupied" && a.status === "Occupied")) allocByKunjungan.set(a.kunjunganId, a);
  }
  const bedByIdCode = new Map<string, BedSubRecord>();
  const roomById = new Map<string, LocationNode>();
  for (const r of rooms) {
    roomById.set(r.id, r);
    for (const b of r.beds) bedByIdCode.set(b.id, b);
  }
  return { roomById, bedByIdCode, allocByKunjungan, dokterById: new Map(dokter.map((d) => [d.id, d])) };
}

/**
 * Kelas = ruangan tempat bed berada (placement fisik) — lebih otoritatif daripada
 * kunjungan.kelas (kelas hak/dipesan) yang bisa tak sinkron dengan pilihan kamar saat admisi.
 */
function kelasDari(k: KunjunganListItemDTO, room: LocationNode | undefined): RIKelas {
  if (room) return riKelasOf(room);
  return k.kelas && KELAS_SET.has(k.kelas as RIKelas) ? (k.kelas as RIKelas) : "Kelas_3";
}

export function toPatient(k: KunjunganListItemDTO, L: Lookups): RawatInapPatient {
  const room = k.ruanganId ? L.roomById.get(k.ruanganId) : undefined;
  const alloc = L.allocByKunjungan.get(k.id);
  const bed = alloc ? L.bedByIdCode.get(alloc.bedId) : undefined;
  const dok = k.dpjpId ? L.dokterById.get(k.dpjpId) : undefined;

  // Lifecycle kunjungan → status board (klinis Kritis/Observasi belum terderivasi dari worklist).
  // selesaiAt terisi = sudah diselesaikan: hari ini → "Pulang Hari Ini", lebih lama → "Selesai".
  const status: RIStatus = k.selesaiAt ? (isToday(k.selesaiAt) ? "Pulang Hari Ini" : "Selesai") : "Aktif";

  return {
    id: k.id,
    noRM: k.pasien.noRm,
    name: k.pasien.nama,
    age: ageFrom(k.pasien.tanggalLahir),
    gender: k.pasien.gender,
    ruangan: room?.name ?? "—",
    kelas: kelasDari(k, room),
    noBed: bed?.kode ?? alloc?.bedId?.slice(0, 6) ?? "—",
    dpjp: dok?.namaTampil ?? "Belum ditetapkan",
    spesialis: dok?.spesialisLabel ?? "—",
    diagnosis: k.diagnosaMasuk ?? "—",
    kodeIcd: k.kodeIcdMasuk ?? "—",
    admitDate: k.waktuKunjungan,
    hariKe: hariKeFrom(k.waktuKunjungan),
    status,
    penjamin: toRIPenjamin(k.penjaminTipe),
    catatan: k.keluhan ?? undefined,
    titipan: k.titipan,
    kelasHak: k.kelasHak ?? undefined,
  };
}

export function toOrder(k: KunjunganListItemDTO, L: Lookups): RIOrder {
  const room = k.ruanganId ? L.roomById.get(k.ruanganId) : undefined;
  const alloc = L.allocByKunjungan.get(k.id);
  const bed = alloc ? L.bedByIdCode.get(alloc.bedId) : undefined;
  const dok = k.dpjpId ? L.dokterById.get(k.dpjpId) : undefined;

  return {
    id: k.id,
    version: k.version,
    noRM: k.pasien.noRm,
    noKunjungan: k.noKunjungan,
    name: k.pasien.nama,
    age: ageFrom(k.pasien.tanggalLahir),
    gender: k.pasien.gender,
    ruangan: room?.name ?? "—",
    kelas: kelasDari(k, room),
    titipan: k.titipan,
    kelasHak: k.kelasHak,
    bedKode: bed?.kode ?? null,
    dpjp: dok?.namaTampil ?? "Belum ditetapkan",
    admitDate: k.waktuKunjungan,
    penjamin: toRIPenjamin(k.penjaminTipe),
    sepNoSep: k.sep?.noSep ?? null,
  };
}
