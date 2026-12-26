import type {
  AlergiPasienDTO, BatchObatDTO, KondisiPasienDTO, ResepDispensingDTO, ResepItemFarmasiDTO, ResepOrderFarmasiDTO, ResepTelaahDTO, TelaahAnswers,
} from "@/lib/schemas/resep/resep";
import { narkotikaPsikotropika } from "@/lib/obat/golongan";
import type { JenisPenerima } from "@/lib/resep/penerima";
import { localYmd } from "@/lib/time/localTime";

export type { TelaahAnswers };

export type FarmasiStatus  = "Menunggu" | "Diterima" | "Ditelaah" | "Siap Diserahkan" | "Selesai" | "Dikembalikan" | "Dibatalkan";
export type DepoTujuan     = "Depo IGD" | "Apotek RI" | "Apotek RJ";
export type UnitAsal       = "IGD" | "Rawat Inap" | "Rawat Jalan";
export type PrioritasOrder = "CITO" | "Segera" | "Rutin";
export type IntervensiType = "Dose_Adjustment" | "Substitusi" | "Interaksi" | "Efek_Samping" | "Rekomendasi";

export interface SubstitusiItem {
  itemId:      string;
  namaAsli:    string;
  namaGenerik: string;
  alasan?:     string;
}

export interface FarmasiOrderItem {
  id:            string;
  namaObat:      string;
  kodeObat:      string;
  dosis:         string;
  dosisSekali?:  string;
  signa:         string;
  jumlah:        number;
  rute:          string;
  aturanPakai?:  string;
  kategori:      "Reguler" | "Narkotika" | "Psikotropika";
  isHAM:         boolean;
  isLASA:        boolean;
  mirip:         string[];
  isFormularium: boolean | null;
  satuanObat:    string;
  dosisGinjal:   string | null;
  stok:          number | null;
  alergi:        ResepItemFarmasiDTO["alergi"];
  efekSamping:   ResepItemFarmasiDTO["efekSamping"];
  sudahDiganti:  number;
  sisaTroli:     number;
  saranBatch:    ResepItemFarmasiDTO["saranBatch"];
  batchStok:     ResepItemFarmasiDTO["batchStok"];
}

export interface ObatDihentikan {
  id: string;
  namaObat: string;
  pada: string;
  oleh: string;
  alasan: string;
  sebelumSerah: boolean;
}

export interface TelaahCheck {
  administratif: boolean;
  farmasetis:    boolean;
  klinis:        boolean;
}

export interface TelaahIsi {
  checks:          TelaahCheck;
  answers?:        TelaahAnswers;
  catatan?:        string;
  result:          "Disetujui" | "Dikembalikan";
  alasanKembali?:  string;
  substitusi?:     SubstitusiItem[];
  lasaKonfirmasi?: boolean;
  alasanAlergi?:   string;
}

export interface TelaahData extends TelaahIsi {
  id:       string;
  apoteker: string;
  waktu:    string;
  alergi:   ResepTelaahDTO["alergi"];
  fungsiGinjal: ResepTelaahDTO["fungsiGinjal"];
}

export interface SerahTerima {
  id:                string;
  waktu:             string;
  apoteker:          string;
  penerima:          { jenis: JenisPenerima; nama: string; hubungan: string | null } | null;
  pendamping:        { nama: string; profesi: string | null } | null;
  batch:             BatchObatDTO[];
  edukasi:           string[];
  semuaLabelDicetak: boolean;
  lasaKonfirmasi?:   boolean;
  narDoubleCheck?:   boolean;
}

export interface CatatanFarmasi {
  id:            string;
  tipe:          IntervensiType;
  isi:           string;
  rekomendasi?:  string;
  dokterDituju?: string;
  apoteker:      string;
  waktu:         string;
}

export interface FarmasiOrder {
  id:                string;
  kunjunganId?:      string;
  noOrder:           string;
  noRM:              string;
  namaPasien:        string;
  tanggalLahir:      string | null;
  jenisKelamin:      "L" | "P" | null;
  kondisi:           KondisiPasienDTO | null;
  unit:              UnitAsal;
  depo:              DepoTujuan;
  depoNama?:         string;
  depoKode?:         string | null;
  dokterPeminta:     string;
  tanggal:           string;
  jam:               string;
  status:            FarmasiStatus;
  prioritas:         PrioritasOrder;
  isObatPulang?:     boolean;
  hasHAM:            boolean;
  items:             FarmasiOrderItem[];
  obatDihentikan?:   ObatDihentikan[];
  telaah?:           TelaahData;
  serahTerima?:      SerahTerima;
  catatan?:          CatatanFarmasi[];
  alergi:            AlergiPasienDTO | null;
  jenisPenerima:     JenisPenerima[];
  catatanResep?:     string;
  penulisKontak?:    string;
  kondisiGinjal?:    string;
  kondisiKehamilan?: string;
  kondisiMenyusui?:  string;
  tteToken?:         string;
  tteSignedBy?:      string;
  tteSignedAt?:      string;
}

export const STATUS_CFG: Record<FarmasiStatus, {
  label:     string;
  badge:     string;
  dot:       string;
  step:      number;
  action:    string;
  actionCls: string;
}> = {
  Menunggu:          { label: "Belum Diterima",   badge: "bg-slate-100 text-slate-600 ring-1 ring-slate-200",        dot: "bg-slate-400",   step: 0, action: "Terima",     actionCls: "bg-sky-600 hover:bg-sky-700 text-white"           },
  Diterima:          { label: "Menunggu Telaah",  badge: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",         dot: "bg-amber-400",   step: 0, action: "Telaah",     actionCls: "bg-sky-600 hover:bg-sky-700 text-white"           },
  Ditelaah:          { label: "Siap Dispensasi",  badge: "bg-sky-50 text-sky-700 ring-1 ring-sky-200",               dot: "bg-sky-500",     step: 1, action: "Dispensasi", actionCls: "bg-sky-600 hover:bg-sky-700 text-white"           },
  "Siap Diserahkan": { label: "Siap Diserahkan",  badge: "bg-cyan-50 text-cyan-700 ring-1 ring-cyan-200",            dot: "bg-cyan-500",    step: 2, action: "Serahkan",   actionCls: "bg-emerald-600 hover:bg-emerald-700 text-white"   },
  Selesai:           { label: "Diserahkan",        badge: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",   dot: "bg-emerald-500", step: 3, action: "Detail",     actionCls: "bg-slate-100 hover:bg-slate-200 text-slate-700"   },
  Dikembalikan:      { label: "Dikembalikan",      badge: "bg-rose-50 text-rose-700 ring-1 ring-rose-200",            dot: "bg-rose-500",    step:-1, action: "Detail",     actionCls: "bg-slate-100 hover:bg-slate-200 text-slate-700"   },
  Dibatalkan:        { label: "Dibatalkan",        badge: "bg-rose-100 text-rose-700 ring-1 ring-rose-300",           dot: "bg-rose-500",    step:-1, action: "Detail",     actionCls: "bg-slate-100 hover:bg-slate-200 text-slate-700"   },
};

export const DEPO_CFG: Record<DepoTujuan, { badge: string; unit: UnitAsal }> = {
  "Depo IGD":  { badge: "bg-rose-50 text-rose-700 ring-1 ring-rose-200",    unit: "IGD"         },
  "Apotek RI": { badge: "bg-teal-50 text-teal-700 ring-1 ring-teal-200",    unit: "Rawat Inap"  },
  "Apotek RJ": { badge: "bg-sky-50 text-sky-700 ring-1 ring-sky-200",       unit: "Rawat Jalan" },
};

export const DEPO_LABEL: Record<DepoTujuan, string> = {
  "Depo IGD":  "IGD",
  "Apotek RI": "Rawat Inap",
  "Apotek RJ": "Rawat Jalan",
};

export const PRIORITAS_CFG: Record<PrioritasOrder, { badge: string }> = {
  CITO:   { badge: "bg-rose-500 text-white"      },
  Segera: { badge: "bg-amber-500 text-white"     },
  Rutin:  { badge: "bg-slate-100 text-slate-600" },
};

export const INTERVENSI_CFG: Record<IntervensiType, { label: string; badge: string }> = {
  Dose_Adjustment: { label: "Penyesuaian Dosis", badge: "bg-amber-50 text-amber-700 ring-1 ring-amber-200"     },
  Substitusi:      { label: "Substitusi Obat",   badge: "bg-sky-50 text-sky-700 ring-1 ring-sky-200"           },
  Interaksi:       { label: "Interaksi Obat",    badge: "bg-rose-50 text-rose-700 ring-1 ring-rose-200"        },
  Efek_Samping:    { label: "Efek Samping",       badge: "bg-orange-50 text-orange-700 ring-1 ring-orange-200" },
  Rekomendasi:     { label: "Rekomendasi",        badge: "bg-sky-50 text-sky-700 ring-1 ring-sky-200"          },
};

export type TelaahGroupKey = "administrasi" | "farmasetik" | "klinis";
export interface TelaahItem { linkId: string; text: string; prefill?: boolean }
export interface TelaahGroup { key: TelaahGroupKey; label: string; items: TelaahItem[] }

export const TELAAH_GROUPS: TelaahGroup[] = [
  {
    key: "administrasi",
    label: "Administratif",
    items: [
      { linkId: "adm-identitas", text: "Nama & No. RM pasien sesuai (2 penanda identitas)", prefill: true },
      { linkId: "adm-umur-jk",   text: "Umur & jenis kelamin pasien",                        prefill: true },
      { linkId: "adm-dokter",    text: "Nama, no. SIP & paraf dokter penulis",               prefill: true },
      { linkId: "adm-tanggal",   text: "Tanggal penulisan resep",                            prefill: true },
      { linkId: "adm-unit",      text: "Ruangan / unit asal resep",                          prefill: true },
    ],
  },
  {
    key: "farmasetik",
    label: "Farmasetis",
    items: [
      { linkId: "farm-nama-kekuatan", text: "Nama obat, bentuk & kekuatan sediaan jelas" },
      { linkId: "farm-dosis-jumlah",  text: "Dosis & jumlah obat tertulis jelas" },
      { linkId: "farm-stabilitas",    text: "Stabilitas sediaan (penyimpanan / BUD) terjaga" },
      { linkId: "farm-aturan",        text: "Aturan & cara penggunaan jelas" },
      { linkId: "farm-kompatibilitas",text: "Kompatibilitas / tidak ada inkompatibilitas campuran" },
    ],
  },
  {
    key: "klinis",
    label: "Klinis",
    items: [
      { linkId: "klin-indikasi",       text: "Ketepatan indikasi sesuai diagnosa" },
      { linkId: "klin-dosis",          text: "Ketepatan dosis (sesuai BB / usia / fungsi organ)" },
      { linkId: "klin-aturan-lama",    text: "Ketepatan aturan, cara & lama penggunaan" },
      { linkId: "klin-duplikasi",      text: "Tidak ada duplikasi / polifarmasi" },
      { linkId: "klin-rotd",           text: "Tidak ada ROTD / alergi terkait" },
      { linkId: "klin-kontraindikasi", text: "Tidak ada kontraindikasi" },
      { linkId: "klin-interaksi",      text: "Tidak ada interaksi obat signifikan" },
    ],
  },
];

export const TELAAH_GROUP_BY_KEY: Record<TelaahGroupKey, TelaahGroup> =
  Object.fromEntries(TELAAH_GROUPS.map((g) => [g.key, g])) as Record<TelaahGroupKey, TelaahGroup>;

export function initTelaahGroup(key: TelaahGroupKey): Record<string, boolean> {
  return Object.fromEntries(TELAAH_GROUP_BY_KEY[key].items.map((it) => [it.linkId, !!it.prefill]));
}

export function telaahGroupLulus(key: TelaahGroupKey, answers: Record<string, boolean>): boolean {
  return TELAAH_GROUP_BY_KEY[key].items.every((it) => !!answers[it.linkId]);
}

export const TAT_TARGET_UNIT: Record<UnitAsal, number> = {
  "IGD":         30,
  "Rawat Inap":  60,
  "Rawat Jalan": 30,
};

export const isNarPsi = ({ kategori }: FarmasiOrderItem): boolean => narkotikaPsikotropika(kategori);

function unitToDepo(unit: string): DepoTujuan {
  if (unit === "IGD") return "Depo IGD";
  if (unit === "Rawat Inap") return "Apotek RI";
  return "Apotek RJ";
}

const coerceStatus = (s: string): FarmasiStatus => (s in STATUS_CFG ? (s as FarmasiStatus) : "Menunggu");

const jamDari = (iso: string): string => new Date(iso).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

const kategoriDari = (kategori: string): FarmasiOrderItem["kategori"] =>
  kategori === "Narkotika" || kategori === "Psikotropika" ? kategori : "Reguler";

const toSerahTerima = (d: ResepDispensingDTO): SerahTerima => ({
  id:                d.id,
  waktu:             jamDari(d.createdAt),
  apoteker:          d.apoteker,
  penerima:          d.penerima,
  pendamping:        d.petugas2Nar ? { nama: d.petugas2Nar, profesi: d.petugas2Profesi } : null,
  batch:             d.batch,
  edukasi:           d.edukasi,
  semuaLabelDicetak: d.semuaLabelDicetak,
  lasaKonfirmasi:    d.lasaKonfirmasi ?? undefined,
  narDoubleCheck:    d.narDoubleCheck ?? undefined,
});

const toTelaah = (t: ResepTelaahDTO): TelaahData => ({
  id:             t.id,
  checks:         { administratif: t.lulusAdministrasi, farmasetis: t.lulusFarmasetik, klinis: t.lulusKlinis },
  answers:        t.answers,
  catatan:        t.catatan ?? undefined,
  apoteker:       t.apoteker,
  waktu:          jamDari(t.createdAt),
  result:         t.hasil === "Disetujui" ? "Disetujui" : "Dikembalikan",
  alasanKembali:  t.alasanKembali ?? undefined,
  substitusi:     t.substitusi ?? undefined,
  lasaKonfirmasi: t.lasaKonfirmasi ?? undefined,
  alergi:         t.alergi,
  alasanAlergi:   t.alasanAlergi ?? undefined,
  fungsiGinjal:   t.fungsiGinjal,
});

const toItem = (it: ResepItemFarmasiDTO): FarmasiOrderItem => ({
  id:            it.id,
  namaObat:      it.namaObat,
  kodeObat:      it.kodeObat,
  dosis:         it.dosis ?? "",
  dosisSekali:   it.dosisSekali ?? undefined,
  signa:         it.signa ?? "",
  jumlah:        it.jumlah,
  rute:          it.rute ?? "",
  aturanPakai:   it.aturanPakai ?? undefined,
  kategori:      kategoriDari(it.kategori),
  isHAM:         it.isHAM,
  isLASA:        it.acuan?.lasa ?? false,
  mirip:         it.acuan?.mirip ?? [],
  isFormularium: it.acuan?.formularium ?? null,
  satuanObat:    it.acuan?.satuan ?? "unit",
  dosisGinjal:   it.acuan?.dosisGinjal ?? null,
  stok:          it.stok,
  alergi:        it.alergi,
  efekSamping:   it.efekSamping,
  sudahDiganti:  it.sudahDiganti,
  sisaTroli:     it.sisaTroli,
  saranBatch:    it.saranBatch,
  batchStok:     it.batchStok,
});

const obatDihentikan = ({ items }: ResepOrderFarmasiDTO): ObatDihentikan[] =>
  items.flatMap(({ id, namaObat, henti }) => (henti
    ? [{ id, namaObat, pada: henti.pada, oleh: henti.oleh, alasan: [henti.alasan, henti.catatan].filter(Boolean).join(", "), sebelumSerah: henti.sebelumSerah }]
    : []));

export function mapDbResepOrder(o: ResepOrderFarmasiDTO): FarmasiOrder {
  const disiapkan = o.status === "Dibatalkan" ? o.items : o.items.filter((it) => !it.henti?.sebelumSerah);
  const items = disiapkan.map(toItem);
  return {
    id:               o.id,
    kunjunganId:      o.kunjunganId,
    noOrder:          o.noOrder,
    noRM:             o.noRM,
    namaPasien:       o.namaPasien,
    tanggalLahir:     o.tanggalLahir,
    jenisKelamin:     o.jenisKelamin === "L" || o.jenisKelamin === "P" ? o.jenisKelamin : null,
    kondisi:          o.kondisi,
    unit:             o.unit as UnitAsal,
    depo:             unitToDepo(o.unit),
    depoNama:         o.depoNama,
    depoKode:         o.depoKode,
    dokterPeminta:    o.penulis,
    tanggal:          localYmd(o.createdAt),
    jam:              jamDari(o.createdAt),
    status:           coerceStatus(o.status),
    prioritas:        (o.prioritas as PrioritasOrder) || "Rutin",
    isObatPulang:     o.isObatPulang,
    hasHAM:           items.some((i) => i.isHAM),
    items,
    obatDihentikan:   obatDihentikan(o),
    telaah:           o.telaah ? toTelaah(o.telaah) : undefined,
    serahTerima:      o.dispensing ? toSerahTerima(o.dispensing) : undefined,
    alergi:           o.alergi,
    jenisPenerima:    o.jenisPenerima,
    catatanResep:     o.catatan ?? undefined,
    penulisKontak:    o.penulisKontak ?? undefined,
    kondisiGinjal:    o.kondisiGinjal ?? undefined,
    kondisiKehamilan: o.kondisiKehamilan ?? undefined,
    kondisiMenyusui:  o.kondisiMenyusui ?? undefined,
    tteToken:         o.tteToken ?? undefined,
    tteSignedBy:      o.tteSignedBy ?? undefined,
    tteSignedAt:      o.tteSignedAt ?? undefined,
  };
}
