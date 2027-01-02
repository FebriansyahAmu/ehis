import type { KategoriCatatan } from "@/lib/kunjungan/catatanKlinis";

export interface TabelCatatan {
  nama: string;
  bisaDihapus: boolean;
  bisaDibatalkan: boolean;
  hanyaBila?: string;
}

const tetap = (...nama: string[]): TabelCatatan[] =>
  nama.map((n) => ({ nama: n, bisaDihapus: false, bisaDibatalkan: false }));
const bisaDihapus = (...nama: string[]): TabelCatatan[] =>
  nama.map((n) => ({ nama: n, bisaDihapus: true, bisaDibatalkan: false }));
const order = (nama: string): TabelCatatan[] => [{ nama, bisaDihapus: true, bisaDibatalkan: true }];

export const TABEL_CATATAN: Record<KategoriCatatan, readonly TabelCatatan[]> = {
  diagnosa: bisaDihapus("diagnosa", "diagnosa_prosedur"),
  cppt: bisaDihapus("cppt"),
  observasi: [{ nama: "observation", bisaDihapus: false, bisaDibatalkan: false, hanyaBila: "ditarik_at IS NULL" }],
  asesmen: [
    ...tetap(
      "anamnesis",
      "asesmen_penyakit_dahulu",
      "asesmen_gaya_hidup",
      "asesmen_faktor_resiko",
      "asesmen_tuberkulosis",
      "asesmen_ginekologi",
      "asesmen_obat",
      "asesmen_penyakit_keluarga",
      "asesmen_perawatan",
      "asesmen_obstetri",
      "asesmen_alergi_nka",
      "asesmen_gizi",
      "batas_terapi",
    ),
    ...bisaDihapus(
      "asesmen_alergi",
      "asesmen_edukasi_pasien",
      "asesmen_edukasi_emergency",
      "pertemuan_keluarga",
    ),
  ],
  pemeriksaan: [
    ...tetap("pemeriksaan_fisik"),
    ...bisaDihapus("pemeriksaan_penunjang", "penandaan_anatomi", "penandaan_gambar"),
  ],
  penilaian: [
    ...tetap(
      "penilaian_fisik",
      "penilaian_nyeri",
      "penilaian_status",
      "penilaian_pediatrik",
      "penilaian_skala",
      "penilaian_komposit",
    ),
    { nama: "penilaian_intensif", bisaDihapus: false, bisaDibatalkan: false, hanyaBila: "jawaban IS NULL" },
  ],
  keperawatan: [
    ...tetap("mar_entry", "intake_output_target", "iwl_manual", "rencana_pantau", "pengesahan_pantau"),
    ...bisaDihapus(
      "asuhan_keperawatan",
      "asuhan_implementasi",
      "care_plan_masalah",
      "intake_output",
      "serah_terima",
    ),
  ],
  gizi: [...tetap("gizi_instruksi", "gizi_asuhan"), ...bisaDihapus("gizi_asupan")],
  tindakan: bisaDihapus("tindakan_medis", "informed_consent", "terapi", "terapi_catatan", "ventilasi"),
  konsultasi: bisaDihapus("konsultasi"),
  resep: [...order("resep_order"), ...tetap("rekonsiliasi"), ...bisaDihapus("pengembalian_obat", "farmasi_klinis")],
  bmhp: order("bmhp_order"),
  lab: order("lab_order"),
  rad: order("rad_order"),
  kepulangan: [
    ...tetap("discharge_asesmen", "discharge_checklist", "resume_medik", "resume_pulang"),
    ...bisaDihapus("discharge_edukasi", "disposisi"),
  ],
  surat: bisaDihapus("jadwal_kontrol", "rujukan_eksternal", "surat_keterangan_sakit", "surat_keterangan_sehat"),
};

export const TABEL_IKUT_ORDER: Readonly<Record<string, string>> = {
  resep_telaah: "resep_order",
  resep_dispensing: "resep_order",
  resep_item_instruksi: "resep_order",
  penggantian_obat: "resep_order",
  lab_result: "lab_order",
  rad_result: "rad_order",
  rad_akuisisi: "rad_order",
  rad_kontras_skrining: "rad_order",
  rad_kontras_pemberian: "rad_order",
  reaksi_kontras: "rad_order",
};

export const TABEL_BOLEH_BATAL: readonly string[] = ["triase"];
