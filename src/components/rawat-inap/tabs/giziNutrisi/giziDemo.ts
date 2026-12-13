// Mode demo (kunjungan bukan UUID) — data contoh + pembentuk DTO lokal agar alur tab bisa dicoba
// tanpa DB. Bentuk DTO SAMA dengan server (lib/schemas/gizi/giziNutrisi) sehingga UI satu jalur.

import { hitungImt, nilaiGlim } from "@/lib/gizi/katalogGizi";
import { localYmd } from "@/lib/time/localTime";
import type {
  AsuhanGiziDTO, AsuhanGiziInput, AsupanDTO, AsupanInput, GiziNutrisiDTO, InstruksiDietDTO, InstruksiDietInput,
} from "@/lib/schemas/gizi/giziNutrisi";

const id = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Math.random()).slice(2));
const isoDari = (raw: string | undefined) => (raw ? new Date(raw).toISOString() : new Date().toISOString());

export function instruksiDemo(v: InstruksiDietInput, pemberi: string): InstruksiDietDTO {
  const puasa = !!v.puasa;
  const rute = v.rute ?? "oral";
  return {
    id: id(),
    waktuMulai: isoDari(v.waktuMulai),
    puasa,
    alasanPuasa: puasa ? v.alasanPuasa ?? null : null,
    jenisDiet: puasa ? [] : v.jenisDiet ?? [],
    jenisDietLain: puasa ? null : v.jenisDietLain ?? null,
    bentuk: puasa || rute === "enteral" ? null : v.bentuk ?? null,
    rute: puasa ? "oral" : rute,
    enteral: !puasa && rute !== "oral" && v.enteral ? v.enteral : null,
    frekuensiUtama: puasa ? 0 : v.frekuensiUtama ?? 3,
    frekuensiSelingan: puasa ? 0 : v.frekuensiSelingan ?? 2,
    target: puasa ? {} : Object.fromEntries(Object.entries(v.target ?? {}).filter(([, n]) => typeof n === "number")),
    pantangan: v.pantangan ?? null,
    instruksi: v.instruksi ?? null,
    pemberi,
    pemberiProfesi: "Dokter",
    status: "aktif",
    berakhirAt: null,
    alasanHenti: null,
    dihentikanOleh: null,
    createdAt: new Date().toISOString(),
  };
}

export function asuhanDemo(v: AsuhanGiziInput, petugas: string): AsuhanGiziDTO {
  const fen = v.glimFenotip ?? [];
  const eti = v.glimEtiologi ?? [];
  const glim = nilaiGlim(fen, eti);
  return {
    id: id(),
    waktu: isoDari(v.waktu),
    bb: v.bb ?? null, tb: v.tb ?? null, imt: hitungImt(v.bb, v.tb), lla: v.lla ?? null, bbBiasa: v.bbBiasa ?? null,
    biokimia: v.biokimia ?? null, klinis: v.klinis ?? null, riwayatGizi: v.riwayatGizi ?? null, riwayatPersonal: v.riwayatPersonal ?? null,
    glimFenotip: fen, glimEtiologi: eti, malnutrisi: glim.malnutrisi, keparahan: glim.malnutrisi ? v.keparahan ?? null : null,
    kebutuhanEnergi: v.kebutuhanEnergi ?? null, kebutuhanProtein: v.kebutuhanProtein ?? null, kebutuhanCairan: v.kebutuhanCairan ?? null,
    diagnosis: v.diagnosis.map((d) => ({ kode: d.kode ?? null, masalah: d.masalah, etiologi: d.etiologi, tanda: d.tanda })),
    tujuan: v.tujuan ?? null, rencana: v.rencana ?? null, edukasi: !!v.edukasi, konseling: !!v.konseling,
    indikatorMonev: v.indikatorMonev ?? null, evaluasiTanggal: v.evaluasiTanggal ?? null,
    petugas, petugasProfesi: "Dietisien",
    createdAt: new Date().toISOString(),
  };
}

export function asupanDemo(v: AsupanInput, pencatat: string): AsupanDTO {
  return {
    id: id(), tanggal: v.tanggal, waktu: v.waktu, persen: v.persen,
    alasan: v.persen === 100 ? [] : v.alasan ?? [], catatan: v.catatan ?? null,
    pencatat, createdAt: new Date().toISOString(),
  };
}

/** Geser tanggal "YYYY-MM-DD" sejumlah hari (kalender lokal). */
function geser(ymd: string, hari: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  return localYmd(new Date(y, m - 1, d + hari));
}

/** Data contoh pasien GJK NYHA III (ri-1 / RM-2025-003). Pasien demo lain mulai kosong. */
export function seedDemo(noRM: string): GiziNutrisiDTO {
  if (noRM !== "RM-2025-003") return { instruksi: [], asuhan: [], asupan: [] };
  const hariIni = localYmd(new Date());
  const h = (n: number) => geser(hariIni, n);
  const jam = (ymd: string, hh: string) => new Date(`${ymd}T${hh}:00`).toISOString();

  const instruksiLama: InstruksiDietDTO = {
    ...instruksiDemo({ jenisDiet: ["jantung"], bentuk: "biasa", frekuensiUtama: 3, frekuensiSelingan: 2, target: { energi: 1700 } }, "dr. Budi Santoso, Sp.JP"),
    waktuMulai: jam(h(-4), "08:30"), createdAt: jam(h(-4), "08:30"), status: "diganti", berakhirAt: jam(h(-3), "10:15"),
  };
  const instruksiAktif: InstruksiDietDTO = {
    ...instruksiDemo({
      jenisDiet: ["jantung", "rendah_garam"], bentuk: "lunak", frekuensiUtama: 3, frekuensiSelingan: 2,
      target: { energi: 1700, protein: 65, natrium: 2000 },
      pantangan: "Makanan kalengan, kecap asin, ikan asin",
      instruksi: "Cairan total ≤ 1.500 mL/24 jam. Porsi kecil, sering.",
    }, "Siti Fatimah, S.Gz, RD"),
    pemberiProfesi: "Dietisien",
    waktuMulai: jam(h(-3), "10:15"), createdAt: jam(h(-3), "10:15"),
  };
  const asuhan: AsuhanGiziDTO = {
    ...asuhanDemo({
      bb: 68, tb: 165, lla: 26, bbBiasa: 72,
      biokimia: "Na 132 mmol/L, albumin 3,1 g/dL, NT-proBNP meningkat",
      klinis: "Edema tungkai +2, sesak saat aktivitas ringan, nafsu makan turun",
      riwayatGizi: "Asupan SMRS ±60% (recall 24 jam). Suka makanan asin; sering makan mi instan.",
      glimFenotip: ["bb_turun"], glimEtiologi: ["asupan_turun", "inflamasi"], keparahan: "sedang",
      kebutuhanEnergi: 1700, kebutuhanProtein: 65, kebutuhanCairan: 1500,
      diagnosis: [
        { kode: "NI-2.1", masalah: "Asupan oral tidak adekuat", etiologi: "sesak dan penurunan nafsu makan akibat gagal jantung", tanda: "asupan SMRS ±60% kebutuhan, BB turun 5,6% dalam 3 bulan" },
        { kode: "NI-5.10.2", masalah: "Asupan natrium berlebih", etiologi: "kebiasaan makan makanan asin dan olahan", tanda: "riwayat konsumsi mi instan dan ikan asin, edema tungkai" },
      ],
      tujuan: "Asupan ≥ 80% kebutuhan dalam 3 hari; natrium ≤ 2.000 mg/hari",
      rencana: "Diet jantung rendah garam bentuk lunak, 3x makan + 2x selingan. Edukasi pembatasan garam & cairan kepada pasien dan keluarga.",
      edukasi: true, konseling: false,
      indikatorMonev: "Sisa makan (Comstock) tiap waktu makan, BB harian, edema, natrium serum",
      evaluasiTanggal: h(0),
    }, "Siti Fatimah, S.Gz, RD"),
    waktu: jam(h(-3), "09:40"), createdAt: jam(h(-3), "09:40"),
  };
  const pola: [number, number, number][] = [[50, 25, 50], [50, 50, 75], [75, 75, 75], [100, 75, 100]];
  const asupan: AsupanDTO[] = [];
  pola.forEach((p, i) => {
    const t = h(i - 3);
    (["pagi", "siang", "malam"] as const).forEach((w, j) => {
      asupan.push({ ...asupanDemo({ tanggal: t, waktu: w, persen: p[j], alasan: p[j] < 75 ? (i === 0 ? ["sesak"] : ["nafsu"]) : [] }, "Ns. Rini Lestari") });
    });
    asupan.push(asupanDemo({ tanggal: t, waktu: "selingan_pagi", persen: i < 2 ? 50 : 100 }, "Ns. Rini Lestari"));
  });
  return { instruksi: [instruksiAktif, instruksiLama], asuhan: [asuhan], asupan };
}
