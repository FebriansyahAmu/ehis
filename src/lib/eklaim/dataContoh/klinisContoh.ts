// Diagnosa & prosedur klinis RME contoh (C-D07) — sumber SARAN koding iDRG di ruang kerja koding.
//
// Di backend nanti: `medicalrecord.Diagnosa` (ICD-10 WHO) + prosedur klinis episode, padanan IM dari pencarian
// E-Klaim (C-M28/29). Diagnosa klinis ditulis DPJP/PPA dan TIDAK diubah koder.
// • Klaim yang sudah punya koding contoh → diagnosa klinis diturunkan dari koding itu (kode IM 5 karakter →
//   kode WHO 4 karakter) + baris tambahan per klaim (mis. prosedur di RME yang belum dikoding).
// • Kandidat (belum diklaim) → isi eksplisit per kunjungan utama.
// • Padanan `null` = kode WHO butuh subkode IM (mis. S72.0 → S72.00/S72.01) → koder mencari manual.
// DATA CONTOH — bukan data RS; deskripsi kode hanya ilustrasi.

import type { DiagnosaKlinisDTO, KlinisKlaimDTO, ProsedurKlinisDTO } from "@/lib/schemas/eklaim/klaim";
import { plusMenit, type EpisodeSeed, type KodeSeed } from "./klaimBangun";
import { referensiKode } from "./referensiKodeContoh";

/** [kode WHO, nama, tipe, status, padanan IM (undefined = kode sama, null = tidak ada), dicatat di IGD pra-admisi] */
export type DxKlinisSeed = [
  kode: string,
  nama: string,
  tipe?: DiagnosaKlinisDTO["tipe"],
  status?: DiagnosaKlinisDTO["status"],
  padanan?: [string, string] | null,
  igd?: boolean,
];
/** [kode ICD-9-CM, nama, jumlah, padanan IM, dicatat di IGD pra-admisi] */
export type PxKlinisSeed = [kode: string, nama: string, jumlah?: number, padanan?: [string, string] | null, igd?: boolean];

export interface KlinisSeed {
  dx: DxKlinisSeed[];
  px: PxKlinisSeed[];
}

const DOKTER_IGD = "dr. Rizky Ananda";

function padanan(jenis: "dx" | "px", kode: string, nama: string, p: [string, string] | null | undefined) {
  if (p === null) return null;
  const [k, d] = p ?? [kode, nama];
  return { kode: k, deskripsi: d, berlakuInacbg: referensiKode(jenis, k)?.berlakuInacbg ?? true };
}

export function klinisDari(id: string, episode: EpisodeSeed[], dpjp: string | null, s: KlinisSeed): KlinisKlaimDTO {
  const utama = episode.find((e) => e.peran === "utama") ?? episode[0];
  const igd = episode.find((e) => e.peran === "pra_admisi");
  const tempat = (diIgd?: boolean) => (diIgd && igd ? igd : utama);
  const penulis = (diIgd?: boolean) => (diIgd && igd ? DOKTER_IGD : (dpjp ?? "DPJP"));

  const diagnosa: DiagnosaKlinisDTO[] = s.dx.map(([kode, nama, tipe, status, p, diIgd], i) => {
    const e = tempat(diIgd);
    return {
      id: `${id}-kdx-${i + 1}`,
      kunjunganId: e.kunjunganId,
      unit: e.unit,
      kode,
      nama,
      tipe: tipe ?? (i === 0 ? "Utama" : "Sekunder"),
      status: status ?? "Pasti",
      penulis: penulis(diIgd),
      at: plusMenit(e.masukAt, 60 + i * 12),
      padananIm: padanan("dx", kode, nama, p),
    };
  });
  const prosedur: ProsedurKlinisDTO[] = s.px.map(([kode, nama, jumlah, p, diIgd], i) => {
    const e = tempat(diIgd);
    return {
      id: `${id}-kpx-${i + 1}`,
      kunjunganId: e.kunjunganId,
      unit: e.unit,
      kode,
      nama,
      jumlah: jumlah ?? 1,
      penulis: penulis(diIgd),
      at: plusMenit(e.masukAt, 180 + i * 25),
      padananIm: padanan("px", kode, nama, p),
    };
  });
  // Utama dulu (C-D07), lalu urutan tercatat.
  diagnosa.sort((a, b) => Number(b.tipe === "Utama") - Number(a.tipe === "Utama"));
  return { diagnosa, prosedur };
}

/** Kode IM 5 karakter → kode WHO 4 karakter (I70.24 → I70.2); kode 3–4 karakter tetap. */
const keWho = (kode: string) => kode.replace(/^(\w\d\d\.\d)\d$/, "$1");

/** Diagnosa klinis yang diturunkan dari koding contoh + baris tambahan per klaim. */
export function klinisDariKoding(id: string, episode: EpisodeSeed[], dpjp: string, dx: KodeSeed[], px: KodeSeed[]): KlinisKlaimDTO {
  const tambahan = KLINIS_TAMBAHAN[id];
  return klinisDari(id, episode, dpjp, {
    dx: [
      ...dx.map(([kode, deskripsi], i): DxKlinisSeed => [keWho(kode), deskripsi, i === 0 ? "Utama" : "Sekunder", "Pasti", [kode, deskripsi]]),
      ...(tambahan?.dx ?? []),
    ],
    px: [...px.map(([kode, deskripsi, jumlah]): PxKlinisSeed => [kode, deskripsi, jumlah ?? 1, [kode, deskripsi]]), ...(tambahan?.px ?? [])],
  });
}

/** Baris RME yang belum (atau tidak perlu) dikoding — per id klaim contoh. */
const KLINIS_TAMBAHAN: Record<string, KlinisSeed> = {
  "kl-201": {
    dx: [["R07.4", "Nyeri dada, tidak spesifik", "Sekunder", "Pasti", undefined, true]],
    px: [
      ["37.22", "Kateterisasi jantung kiri"],
      ["00.45", "Pemasangan satu stent vaskular"],
      ["89.52", "Elektrokardiogram", 1, undefined, true],
    ],
  },
  "kl-203": { dx: [["E87.6", "Hipokalemia", "Sekunder", "Pasti"]], px: [] },
  "kl-204": { dx: [["R31", "Hematuria, tidak spesifik", "Sekunder", "Dicurigai"]], px: [] },
};

/** Klaim contoh tahap Draft tanpa koding. */
export const KLINIS_KLAIM: Record<string, KlinisSeed> = {
  "kl-202": {
    dx: [
      ["G43.9", "Migren, tidak spesifik"],
      ["R51", "Nyeri kepala", "Sekunder", "Pasti"],
    ],
    px: [],
  },
};

/** Kandidat (belum diklaim) — kunci = kunjungan utama. */
export const KLINIS_KANDIDAT: Record<string, KlinisSeed> = {
  "kj-ri-101": {
    dx: [
      ["I50.0", "Gagal jantung kongestif"],
      ["I11.0", "Penyakit jantung hipertensi dengan gagal jantung", "Komorbid"],
      ["R06.0", "Dispnea", "Sekunder", "Pasti", undefined, true],
    ],
    px: [
      ["88.72", "Ekokardiografi"],
      ["89.52", "Elektrokardiogram", 1, undefined, true],
      ["93.96", "Terapi oksigen", 3],
    ],
  },
  "kj-rj-102": {
    dx: [
      ["E11.9", "Diabetes melitus tipe 2 tanpa komplikasi"],
      ["I10", "Hipertensi esensial", "Komorbid"],
    ],
    px: [],
  },
  "kj-ri-103": {
    dx: [
      ["O80.0", "Persalinan spontan presentasi belakang kepala"],
      ["Z37.0", "Lahir hidup tunggal"],
    ],
    px: [
      ["73.59", "Persalinan dibantu manual lainnya"],
      ["75.69", "Penjahitan robekan perineum lainnya"],
    ],
  },
  "kj-ri-104": {
    dx: [
      ["J18.9", "Pneumonia, tidak spesifik", "Utama", "Pasti", null],
      ["J96.0", "Gagal napas akut"],
    ],
    px: [["96.71", "Ventilasi mekanik kontinu < 96 jam"]],
  },
  "kj-igd-105": {
    dx: [
      ["A09", "Diare dan gastroenteritis diduga infeksi"],
      ["E86", "Dehidrasi"],
    ],
    px: [],
  },
  "kj-ri-106": {
    dx: [
      ["A15.0", "Tuberkulosis paru, terkonfirmasi bakteriologis"],
      ["R04.2", "Hemoptisis"],
    ],
    px: [["33.22", "Bronkoskopi fiberoptik"]],
  },
  "kj-rj-107": {
    dx: [["N18.5", "Penyakit ginjal kronik stadium 5"]],
    px: [["39.95", "Hemodialisis"]],
  },
  "kj-ri-108": {
    dx: [
      ["S72.0", "Fraktur kolum femur", "Utama", "Pasti", null],
      ["W19", "Jatuh, tidak spesifik", "Sekunder", "Pasti", null],
    ],
    px: [["79.35", "Reduksi terbuka fraktur femur dengan fiksasi interna"]],
  },
};
