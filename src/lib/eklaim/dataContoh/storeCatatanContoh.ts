// Store data contoh catatan & komentar klaim (C-A23) di memori browser. Meniru aturan server: isi 1–2000
// karakter, hanya penulis yang mengubah/menghapus, sematkan hanya untuk catatan, status hanya untuk komentar.
// Penanda `milikSaya` dihitung dari akun sesi (KODER_SESI) — di backend dari akun login.
// Dibuang saat backend tersedia.

import { ApiError } from "@/lib/api/client";
import {
  BATAS_ISI_CATATAN,
  type BalasKomentarInput,
  type CatatanKlaimDTO,
  type TambahCatatanInput,
  type UbahCatatanInput,
} from "@/lib/schemas/eklaim/catatan";
import { hariLalu } from "./klaimBangun";
import { KODER_SESI, getKlaimContoh } from "./storeContoh";

const PERAN_SESI = "Koder";

type Seed = Omit<CatatanKlaimDTO, "milikSaya" | "klaimId" | "balasan"> & {
  balasan?: Omit<CatatanKlaimDTO["balasan"][number], "milikSaya">[];
};

const SEED: Record<string, Seed[]> = {
  "kl-201": [
    {
      id: "ct-201-1",
      jenis: "catatan",
      topik: "koding_idrg",
      isi: "Laporan tindakan Cath Lab: 1 stent DES di LAD proksimal, didahului kateterisasi jantung kiri. Dikonfirmasi dr. Budi Santoso, Sp.JP lewat telepon.",
      oleh: "Rina Kartika",
      peran: "Koder",
      at: hariLalu(1, 10, 12),
      diubahAt: null,
      disematkan: true,
      status: null,
      selesai: null,
    },
    {
      id: "ct-201-2",
      jenis: "komentar",
      topik: "koding_idrg",
      isi: "Stent 36.07 belum diikuti 00.45 (jumlah stent) dan kateterisasi 37.22 — tolong dilengkapi sebelum grouping supaya tidak jatuh ke 36…",
      oleh: "Hesti Wulandari",
      peran: "Verifikator internal",
      at: hariLalu(1, 9, 40),
      diubahAt: null,
      disematkan: false,
      status: "terbuka",
      selesai: null,
      balasan: [{ id: "bl-201-1", isi: "Siap, sedang dicek ke laporan Cath Lab.", oleh: "Rina Kartika", peran: "Koder", at: hariLalu(1, 10, 5) }],
    },
  ],
  "kl-203": [
    {
      id: "ct-203-1",
      jenis: "komentar",
      topik: "tarif_rs",
      isi: "Top-up perawatan luka kronis hanya bila debridemen terdokumentasi di CPPT. Cek dulu sebelum dipilih.",
      oleh: "dr. Andi Pratama",
      peran: "Casemix",
      at: hariLalu(2, 15, 20),
      diubahAt: null,
      disematkan: false,
      status: "terbuka",
      selesai: null,
    },
  ],
  "kl-204": [
    {
      id: "ct-204-1",
      jenis: "komentar",
      topik: "koding_idrg",
      isi: "N40 (hiperplasia prostat) pada pasien perempuan — kemungkinan salah pilih kode. Mohon cek resume medis.",
      oleh: "Hesti Wulandari",
      peran: "Verifikator internal",
      at: hariLalu(3, 11),
      diubahAt: null,
      disematkan: false,
      status: "terbuka",
      selesai: null,
    },
  ],
  "kl-206": [
    {
      id: "ct-206-1",
      jenis: "catatan",
      topik: "koding_inacbg",
      isi: "J18.90 tidak dikenal INA-CBG (E2101). Sesuai pedoman koding INA-CBG pakai J18.9.",
      oleh: "Dimas Prakoso",
      peran: "Koder",
      at: hariLalu(2, 9, 50),
      diubahAt: null,
      disematkan: true,
      status: null,
      selesai: null,
    },
  ],
  "kl-211": [
    {
      id: "ct-211-1",
      jenis: "catatan",
      topik: "berkas",
      isi: "Berkas lengkap: resume medis ber-TTE, laporan Cath Lab, hasil lab, dan bukti implan stent (stiker).",
      oleh: "Rina Kartika",
      peran: "Koder",
      at: hariLalu(6, 13),
      diubahAt: null,
      disematkan: true,
      status: null,
      selesai: null,
    },
    {
      id: "ct-211-2",
      jenis: "komentar",
      topik: "tarif_rs",
      isi: "Selisih tarif RS dengan INA-CBG cukup besar (alkes stent). Sudah termasuk special prosthesis?",
      oleh: "dr. Andi Pratama",
      peran: "Casemix",
      at: hariLalu(6, 9),
      diubahAt: null,
      disematkan: false,
      status: "selesai",
      selesai: { oleh: "Rina Kartika", at: hariLalu(6, 10, 30) },
      balasan: [{ id: "bl-211-1", isi: "Sudah — RR-04-III dipilih di stage 2.", oleh: "Rina Kartika", peran: "Koder", at: hariLalu(6, 10, 25) }],
    },
  ],
};

let state: Map<string, CatatanKlaimDTO[]> | null = null;
let nomor = 0;

function data(): Map<string, CatatanKlaimDTO[]> {
  if (!state) {
    state = new Map(
      Object.entries(SEED).map(([klaimId, daftar]) => [
        klaimId,
        daftar.map((c) => ({
          ...c,
          klaimId,
          milikSaya: c.oleh === KODER_SESI,
          balasan: (c.balasan ?? []).map((b) => ({ ...b, milikSaya: b.oleh === KODER_SESI })),
        })),
      ]),
    );
  }
  return state;
}

/** Disematkan dulu, lalu terbaru. */
const urut = (a: CatatanKlaimDTO, b: CatatanKlaimDTO) => Number(b.disematkan) - Number(a.disematkan) || b.at.localeCompare(a.at);

function daftar(klaimId: string): CatatanKlaimDTO[] {
  getKlaimContoh(klaimId); // 404 bila klaim tidak ada
  const d = data();
  if (!d.has(klaimId)) d.set(klaimId, []);
  return d.get(klaimId)!;
}

function bersihkan(isi: string): string {
  const t = isi.trim();
  if (!t) throw new ApiError("VALIDATION_ERROR", "Isi tidak boleh kosong", 422);
  if (t.length > BATAS_ISI_CATATAN) throw new ApiError("VALIDATION_ERROR", `Isi maksimal ${BATAS_ISI_CATATAN} karakter`, 422);
  return t;
}

function cari(klaimId: string, catatanId: string): CatatanKlaimDTO {
  const c = daftar(klaimId).find((x) => x.id === catatanId);
  if (!c) throw new ApiError("NOT_FOUND", "Catatan sudah dihapus", 404);
  return c;
}

export function listCatatanContoh(klaimId: string): CatatanKlaimDTO[] {
  return [...daftar(klaimId)].sort(urut);
}

export function tambahCatatanContoh(klaimId: string, input: TambahCatatanInput): CatatanKlaimDTO[] {
  const isi = bersihkan(input.isi);
  daftar(klaimId).push({
    id: `ct-n${++nomor}`,
    klaimId,
    jenis: input.jenis,
    topik: input.topik,
    isi,
    oleh: KODER_SESI,
    peran: PERAN_SESI,
    milikSaya: true,
    at: new Date().toISOString(),
    diubahAt: null,
    disematkan: false,
    status: input.jenis === "komentar" ? "terbuka" : null,
    selesai: null,
    balasan: [],
  });
  return listCatatanContoh(klaimId);
}

export function ubahCatatanContoh(klaimId: string, catatanId: string, input: UbahCatatanInput): CatatanKlaimDTO[] {
  const c = cari(klaimId, catatanId);
  if ("isi" in input) {
    if (!c.milikSaya) throw new ApiError("FORBIDDEN", "Hanya penulis yang bisa mengubah tulisannya", 403);
    c.isi = bersihkan(input.isi);
    c.diubahAt = new Date().toISOString();
  } else if ("disematkan" in input) {
    if (c.jenis !== "catatan") throw new ApiError("VALIDATION_ERROR", "Hanya catatan yang bisa disematkan", 422);
    c.disematkan = input.disematkan;
  } else {
    if (c.jenis !== "komentar") throw new ApiError("VALIDATION_ERROR", "Hanya komentar yang punya status", 422);
    c.status = input.status;
    c.selesai = input.status === "selesai" ? { oleh: KODER_SESI, at: new Date().toISOString() } : null;
  }
  return listCatatanContoh(klaimId);
}

export function balasKomentarContoh(klaimId: string, catatanId: string, input: BalasKomentarInput): CatatanKlaimDTO[] {
  const c = cari(klaimId, catatanId);
  if (c.jenis !== "komentar") throw new ApiError("VALIDATION_ERROR", "Hanya komentar yang bisa dibalas", 422);
  c.balasan.push({ id: `bl-n${++nomor}`, isi: bersihkan(input.isi), oleh: KODER_SESI, peran: PERAN_SESI, milikSaya: true, at: new Date().toISOString() });
  return listCatatanContoh(klaimId);
}

export function hapusCatatanContoh(klaimId: string, catatanId: string): CatatanKlaimDTO[] {
  const c = cari(klaimId, catatanId);
  if (!c.milikSaya) throw new ApiError("FORBIDDEN", "Hanya penulis yang bisa menghapus tulisannya", 403);
  const d = data();
  d.set(
    klaimId,
    daftar(klaimId).filter((x) => x.id !== catatanId),
  );
  return listCatatanContoh(klaimId);
}

export function aturUlangCatatanContoh(): void {
  state = null;
}
