import type {
  InstruksiEntity, ResepDispensingEntity, ResepOrderEntity, ResepOrderFarmasiEntity, ResepTelaahEntity,
} from "@/lib/dal/resep/resepDal";
import type { FungsiGinjal } from "@/lib/ginjal/fungsiGinjal";
import { labelHenti } from "@/lib/resep/henti";
import { statusBisaDibatalkan } from "@/lib/resep/pembatalan";
import { penerimaBoleh, type JenisPenerima } from "@/lib/resep/penerima";
import type { PenilaiBatas } from "@/lib/services/obat/batasObatService";
import type {
  AlergiDitelaahDTO, AlergiPasienDTO, HentiObatDTO, InstruksiObatDTO, KondisiPasienDTO, ResepDispensingDTO, ResepItemDTO, ResepItemFarmasiDTO, ResepOrderDTO,
  ResepOrderFarmasiDTO, ResepTelaahDTO, TelaahAnswers, TelaahSubstitusiItem,
} from "@/lib/schemas/resep/resep";

type ItemEntity = ResepOrderEntity["items"][number];

const UNIT_FE_LABEL: Record<string, string> = { IGD: "IGD", RawatJalan: "Rawat Jalan", RawatInap: "Rawat Inap" };
const TANPA_JAWABAN: TelaahAnswers = { administrasi: {}, farmasetik: {}, klinis: {} };

function toHentiDTO(i: ItemEntity): HentiObatDTO | null {
  return i.dihentikanAt && {
    pada: i.dihentikanAt.toISOString(),
    oleh: i.dihentikanOleh ?? "",
    alasan: labelHenti(i.alasanHenti),
    catatan: i.catatanHenti,
    sebelumSerah: i.hentiSebelumSerah,
  };
}

export const toInstruksiDTO = (i: InstruksiEntity): InstruksiObatDTO => ({
  id: i.id,
  jenis: i.jenis as InstruksiObatDTO["jenis"],
  berlakuSampai: i.berlakuSampai?.toISOString() ?? null,
  sumber: i.sumber,
  dokter: i.dokter,
  dokterPegawaiId: i.dokterPegawaiId,
  pencatat: i.pencatat,
  pada: i.createdAt.toISOString(),
  dikonfirmasi: i.dikonfirmasiAt?.toISOString() ?? null,
});

export interface PelengkapKlinis {
  diberikan?: ReadonlySet<string>;
  batas?: PenilaiBatas;
}

function toItemDTO(i: ItemEntity, dipesan: Date, { diberikan, batas }: PelengkapKlinis = {}): ResepItemDTO {
  const berakhir = batas?.(i, dipesan);
  return {
    id: i.id,
    kodeObat: i.kodeObat,
    namaObat: i.namaObat,
    bzaKode: i.bzaKode,
    dosis: i.dosis,
    dosisSekali: i.dosisSekali,
    signa: i.signa,
    jumlah: i.jumlah,
    rute: i.rute,
    aturanPakai: i.aturanPakai,
    kategori: i.kategori,
    durasiHari: i.durasiHari,
    keterangan: i.keterangan,
    isHAM: i.isHAM,
    harga: i.harga,
    henti: toHentiDTO(i),
    diberikan: diberikan?.has(i.id),
    batas: berakhir ? { sampai: berakhir.sampai.toISOString(), otomatis: berakhir.otomatis } : null,
    instruksi: i.instruksi.map(toInstruksiDTO),
  };
}

export function toResepDTO(o: ResepOrderEntity, pelengkap?: PelengkapKlinis): ResepOrderDTO {
  return {
    id: o.id,
    kunjunganId: o.kunjunganId,
    depoKode: o.depoKode,
    depoNama: o.depoNama,
    catatan: o.catatan,
    kondisiGinjal: o.kondisiGinjal,
    kondisiMenyusui: o.kondisiMenyusui,
    kondisiKehamilan: o.kondisiKehamilan,
    prioritas: o.prioritas,
    status: o.status,
    bisaDibatalkan: statusBisaDibatalkan(o.kunjungan.unit).includes(o.status),
    isObatPulang: o.isObatPulang,
    penulis: o.penulis,
    penulisKontak: o.penulisKontak,
    tteToken: o.tteToken,
    tteSignedBy: o.tteSignedBy,
    tteSignedAt: o.tteSignedAt?.toISOString() ?? null,
    items: o.items.map((i) => toItemDTO(i, o.createdAt, pelengkap)),
    createdAt: o.createdAt.toISOString(),
  };
}

function toTelaahDTO(t: ResepTelaahEntity): ResepTelaahDTO {
  return {
    id: t.id,
    hasil: t.hasil,
    alasanKembali: t.alasanKembali,
    catatan: t.catatan,
    lulusAdministrasi: t.lulusAdministrasi,
    lulusFarmasetik: t.lulusFarmasetik,
    lulusKlinis: t.lulusKlinis,
    answers: (t.answers as unknown as TelaahAnswers) ?? TANPA_JAWABAN,
    substitusi: t.substitusi as unknown as TelaahSubstitusiItem[] | null,
    justifikasiNonFormularium: t.justifikasiNonFormularium as unknown as Record<string, string> | null,
    lasaKonfirmasi: t.lasaKonfirmasi,
    alergi: (t.alergi as unknown as AlergiDitelaahDTO[] | null) ?? [],
    alasanAlergi: t.alasanAlergi,
    fungsiGinjal: t.fungsiGinjal as unknown as FungsiGinjal | null,
    apoteker: t.apoteker,
    createdAt: t.createdAt.toISOString(),
  };
}

function toDispensingDTO(d: ResepDispensingEntity): ResepDispensingDTO {
  return {
    id: d.id,
    edukasi: d.edukasi,
    semuaLabelDicetak: d.semuaLabelDicetak,
    lasaKonfirmasi: d.lasaKonfirmasi,
    petugas2Nar: d.petugas2Nar,
    petugas2Profesi: d.petugas2NarProfesi,
    narDoubleCheck: d.narDoubleCheck,
    penerima: d.penerimaJenis && d.penerimaNama
      ? { jenis: d.penerimaJenis as JenisPenerima, nama: d.penerimaNama, hubungan: d.penerimaHubungan }
      : null,
    batch: d.batch.map((b) => ({
      itemId: b.resepItemId,
      batchNo: b.batchNo,
      kedaluwarsa: b.kedaluwarsa?.toISOString().slice(0, 10) ?? null,
      jumlah: b.jumlah,
    })),
    apoteker: d.apoteker,
    createdAt: d.createdAt.toISOString(),
  };
}

export type PelengkapItem = Omit<ResepItemFarmasiDTO, keyof ResepItemDTO>;

export interface PelengkapFarmasi {
  item: (item: ItemEntity) => PelengkapItem;
  alergi?: AlergiPasienDTO;
  kondisi?: KondisiPasienDTO;
}

export function toResepFarmasiDTO(o: ResepOrderFarmasiEntity, { item, alergi, kondisi }: PelengkapFarmasi): ResepOrderFarmasiDTO {
  const [telaah] = o.telaahs;
  const [dispensing] = o.dispensings;
  return {
    ...toResepDTO(o),
    items: o.items.map((i) => ({ ...toItemDTO(i, o.createdAt), ...item(i) })),
    alergi: alergi ?? null,
    jenisPenerima: penerimaBoleh({ unit: o.kunjungan.unit, isObatPulang: o.isObatPulang }),
    noOrder: o.kunjungan.noKunjungan,
    noRM: o.kunjungan.pasien.noRm,
    namaPasien: o.kunjungan.pasien.nama,
    tanggalLahir: o.kunjungan.pasien.tanggalLahir?.toISOString().slice(0, 10) ?? null,
    jenisKelamin: o.kunjungan.pasien.gender,
    kondisi: kondisi ?? null,
    unit: UNIT_FE_LABEL[o.kunjungan.unit] ?? o.kunjungan.unit,
    telaah: telaah ? toTelaahDTO(telaah) : null,
    dispensing: dispensing ? toDispensingDTO(dispensing) : null,
  };
}
