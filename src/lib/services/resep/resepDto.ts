import type {
  ResepDispensingEntity, ResepOrderEntity, ResepOrderFarmasiEntity, ResepTelaahEntity,
} from "@/lib/dal/resep/resepDal";
import { labelHenti } from "@/lib/resep/henti";
import { statusBisaDibatalkan } from "@/lib/resep/pembatalan";
import type {
  HentiObatDTO, ResepDispensingDTO, ResepItemDTO, ResepOrderDTO, ResepOrderFarmasiDTO, ResepTelaahDTO,
  TelaahAnswers, TelaahSubstitusiItem,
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

function toItemDTO(i: ItemEntity, diberikan?: ReadonlySet<string>): ResepItemDTO {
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
  };
}

export function toResepDTO(o: ResepOrderEntity, diberikan?: ReadonlySet<string>): ResepOrderDTO {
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
    items: o.items.map((i) => toItemDTO(i, diberikan)),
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
    narDoubleCheck: d.narDoubleCheck,
    apoteker: d.apoteker,
    createdAt: d.createdAt.toISOString(),
  };
}

export function toResepFarmasiDTO(o: ResepOrderFarmasiEntity): ResepOrderFarmasiDTO {
  const [telaah] = o.telaahs;
  const [dispensing] = o.dispensings;
  return {
    ...toResepDTO(o),
    noOrder: o.kunjungan.noKunjungan,
    noRM: o.kunjungan.pasien.noRm,
    namaPasien: o.kunjungan.pasien.nama,
    unit: UNIT_FE_LABEL[o.kunjungan.unit] ?? o.kunjungan.unit,
    telaah: telaah ? toTelaahDTO(telaah) : null,
    dispensing: dispensing ? toDispensingDTO(dispensing) : null,
  };
}
