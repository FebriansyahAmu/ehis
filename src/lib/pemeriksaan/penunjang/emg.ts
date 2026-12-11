// EMG / KHS (studi hantar saraf) — struktur laporan elektrodiagnostik AANEM: tabel KHS per saraf
// (latensi, amplitudo, kecepatan hantar, gelombang F) + EMG jarum per otot (aktivitas spontan,
// morfologi MUAP, rekrutmen) → kesimpulan pola, derajat & lokasi. Nilai normal bergantung laboratorium
// (suhu, umur, tinggi) → tiap baris dinilai pemeriksa sendiri, bukan ambang tetap.

import type { FormPenunjang, Isian, NilaiBaris, Opsi, Turunan } from "./katalogTipe";
import { fmt, kalimat, labelOpsi, paragraf, sebutPilih, teks } from "./bantu";

const SARAF: Opsi[] = [
  { v: "median", label: "Medianus" }, { v: "ulnar", label: "Ulnaris" }, { v: "radial", label: "Radialis" },
  { v: "peroneal", label: "Peroneus" }, { v: "tibial", label: "Tibialis" }, { v: "sural", label: "Suralis" },
  { v: "lain", label: "Lainnya" },
];
const SISI: Opsi[] = [{ v: "ka", label: "Kanan" }, { v: "ki", label: "Kiri" }];
const MODUS: Opsi[] = [{ v: "motorik", label: "Motorik" }, { v: "sensorik", label: "Sensorik" }];
const NILAI_BARIS: Opsi[] = [{ v: "normal", label: "Normal", nada: "normal" }, { v: "abnormal", label: "Abnormal", nada: "abnormal" }];

const SPONTAN: Opsi[] = [
  { v: "tidak_ada", label: "Tidak ada", nada: "normal" },
  { v: "fib_psw", label: "Fibrilasi / PSW", nada: "abnormal" },
  { v: "fasikulasi", label: "Fasikulasi", nada: "abnormal" },
  { v: "miotonik", label: "Lepasan miotonik", nada: "abnormal" },
];
const MUAP: Opsi[] = [
  { v: "normal", label: "Normal", nada: "normal" },
  { v: "neurogenik", label: "Neurogenik (besar, panjang)", nada: "abnormal" },
  { v: "miopatik", label: "Miopatik (kecil, pendek)", nada: "abnormal" },
  { v: "polifasik", label: "Polifasik", nada: "waspada" },
];
const REKRUTMEN: Opsi[] = [
  { v: "normal", label: "Normal", nada: "normal" },
  { v: "menurun", label: "Menurun", nada: "abnormal" },
  { v: "dini", label: "Dini (early)", nada: "abnormal" },
];

const POLA: Opsi[] = [
  { v: "normal", label: "Normal", nada: "normal" },
  { v: "jepitan", label: "Neuropati jepitan / mononeuropati", nada: "abnormal" },
  { v: "poli_aksonal", label: "Polineuropati aksonal", nada: "abnormal" },
  { v: "poli_demielinasi", label: "Polineuropati demielinasi", nada: "abnormal" },
  { v: "poli_campuran", label: "Polineuropati campuran", nada: "abnormal" },
  { v: "radikulopati", label: "Radikulopati", nada: "abnormal" },
  { v: "pleksopati", label: "Pleksopati", nada: "abnormal" },
  { v: "miopati", label: "Miopati", nada: "abnormal" },
  { v: "nmj", label: "Gangguan taut saraf-otot", nada: "abnormal" },
  { v: "mnd", label: "Penyakit neuron motorik", nada: "abnormal" },
];
const DERAJAT: Opsi[] = [
  { v: "ringan", label: "Ringan", nada: "waspada" }, { v: "sedang", label: "Sedang", nada: "abnormal" }, { v: "berat", label: "Berat", nada: "abnormal" },
];

function baris(d: Isian, key: string): NilaiBaris[] {
  const v = d[key];
  return Array.isArray(v) ? (v as unknown[]).filter((b): b is NilaiBaris => typeof b === "object" && b !== null && !Array.isArray(b)) : [];
}
const s = (b: NilaiBaris, k: string) => (typeof b[k] === "string" ? (b[k] as string) : "");
const n = (b: NilaiBaris, k: string) => (typeof b[k] === "number" ? (b[k] as number) : undefined);

function hitung(d: Isian): Turunan[] {
  const khs = baris(d, "khs");
  const jarum = baris(d, "jarum");
  const out: Turunan[] = [];
  if (khs.length) {
    const ab = khs.filter((b) => s(b, "nilai") === "abnormal").length;
    out.push({ label: "KHS", nilai: `${ab} dari ${khs.length} saraf abnormal`, nada: ab ? "abnormal" : "normal" });
  }
  if (jarum.length) {
    const denervasi = jarum.filter((b) => s(b, "spontan") === "fib_psw").length;
    out.push({
      label: "EMG jarum",
      nilai: `${jarum.length} otot · ${denervasi} dengan fibrilasi/PSW`,
      nada: denervasi ? "abnormal" : "normal",
      ket: denervasi ? "Fibrilasi/PSW menandakan denervasi aktif." : undefined,
    });
  }
  return out;
}

function ringkasKhs(b: NilaiBaris): string {
  const nama = `${labelOpsi(SARAF, s(b, "saraf"))} ${s(b, "modus") ? labelOpsi(MODUS, s(b, "modus")).toLowerCase() : ""} ${s(b, "sisi") ? labelOpsi(SISI, s(b, "sisi")).toLowerCase() : ""}`.replace(/\s+/g, " ").trim();
  const sat = s(b, "modus") === "sensorik" ? "µV" : "mV";
  const isi = [
    n(b, "latensi") !== undefined && `latensi ${fmt(n(b, "latensi")!, 1)} ms`,
    n(b, "amplitudo") !== undefined && `amplitudo ${fmt(n(b, "amplitudo")!, 1)} ${sat}`,
    n(b, "khs") !== undefined && `KHS ${fmt(n(b, "khs")!, 1)} m/dtk`,
    n(b, "f") !== undefined && `F ${fmt(n(b, "f")!, 1)} ms`,
    s(b, "nilai") && labelOpsi(NILAI_BARIS, s(b, "nilai")).toLowerCase(),
  ].filter(Boolean).join(", ");
  return `${nama}${isi ? ` (${isi})` : ""}`;
}

function ringkas(d: Isian): string {
  const khs = baris(d, "khs");
  const jarum = baris(d, "jarum");
  return paragraf(
    khs.length ? `KHS: ${khs.map(ringkasKhs).join("; ")}.` : "",
    jarum.length
      ? `EMG jarum: ${jarum.map((b) => `${s(b, "otot") || "otot"}${s(b, "sisi") ? ` ${labelOpsi(SISI, s(b, "sisi")).toLowerCase()}` : ""} (${[
          s(b, "spontan") && `spontan ${labelOpsi(SPONTAN, s(b, "spontan")).toLowerCase()}`,
          s(b, "muap") && `MUAP ${labelOpsi(MUAP, s(b, "muap")).toLowerCase()}`,
          s(b, "rekrutmen") && `rekrutmen ${labelOpsi(REKRUTMEN, s(b, "rekrutmen")).toLowerCase()}`,
        ].filter(Boolean).join(", ")})`).join("; ")}.`
      : "",
    kalimat(sebutPilih(d, "pola", POLA, "kesimpulan "), sebutPilih(d, "derajat", DERAJAT, "derajat "), teks(d, "lokasi") && `lokasi ${teks(d, "lokasi")}`),
    teks(d, "catatan"),
  );
}

export const FORM_EMG: FormPenunjang = {
  jenis: "EMG",
  judul: "Elektromiografi (EMG) & KHS",
  singkat: "EMG",
  deskripsi: "Studi hantar saraf per saraf + EMG jarum per otot, lalu kesimpulan pola elektrodiagnostik.",
  acuan: ["AANEM — Recommended Policy for Electrodiagnostic Medicine & laporan elektrodiagnostik"],
  seksi: [
    {
      id: "khs",
      judul: "Kecepatan hantar saraf (KHS)",
      ket: "Amplitudo motorik dalam mV, sensorik dalam µV. Nilai normal mengikuti acuan laboratorium.",
      isian: [
        {
          key: "khs", label: "Saraf diperiksa", tipe: "tabel", lebar: 6, maksBaris: 16, labelTambah: "Tambah saraf",
          kolom: [
            { key: "saraf", label: "Saraf", tipe: "pilih", opsi: SARAF },
            { key: "sisi", label: "Sisi", tipe: "pilih", opsi: SISI },
            { key: "modus", label: "Jenis", tipe: "pilih", opsi: MODUS },
            { key: "latensi", label: "Latensi", tipe: "angka", satuan: "ms", min: 0.5, max: 30, desimal: 1 },
            { key: "amplitudo", label: "Amplitudo", tipe: "angka", min: 0, max: 200, desimal: 1 },
            { key: "khs", label: "KHS", tipe: "angka", satuan: "m/dtk", min: 5, max: 90, desimal: 1 },
            { key: "f", label: "Gel. F", tipe: "angka", satuan: "ms", min: 10, max: 80, desimal: 1 },
            { key: "nilai", label: "Penilaian", tipe: "pilih", opsi: NILAI_BARIS },
          ],
        },
      ],
    },
    {
      id: "jarum",
      judul: "EMG jarum",
      isian: [
        {
          key: "jarum", label: "Otot diperiksa", tipe: "tabel", lebar: 6, maksBaris: 20, labelTambah: "Tambah otot",
          kolom: [
            { key: "otot", label: "Otot", tipe: "teks", maks: 60, placeholder: "Mis. abductor pollicis brevis" },
            { key: "sisi", label: "Sisi", tipe: "pilih", opsi: SISI },
            { key: "spontan", label: "Aktivitas spontan", tipe: "pilih", opsi: SPONTAN },
            { key: "muap", label: "MUAP", tipe: "pilih", opsi: MUAP },
            { key: "rekrutmen", label: "Rekrutmen", tipe: "pilih", opsi: REKRUTMEN },
          ],
        },
      ],
    },
    {
      id: "kesimpulan",
      judul: "Kesimpulan elektrodiagnostik",
      isian: [
        { key: "pola", label: "Pola", tipe: "pilih", lebar: 6, opsi: POLA },
        { key: "derajat", label: "Derajat", tipe: "pilih", lebar: 3, opsi: DERAJAT, tampil: (d) => !!teks(d, "pola") && teks(d, "pola") !== "normal" },
        { key: "lokasi", label: "Lokasi / distribusi", tipe: "teks", lebar: 3, maks: 120, placeholder: "Mis. n. medianus kanan setinggi pergelangan", tampil: (d) => !!teks(d, "pola") && teks(d, "pola") !== "normal" },
        { key: "catatan", label: "Catatan tambahan", tipe: "teks", lebar: 6, baris: 2, maks: 1000 },
      ],
    },
  ],
  hitung: (d) => hitung(d),
  ringkas: (d) => ringkas(d),
};
