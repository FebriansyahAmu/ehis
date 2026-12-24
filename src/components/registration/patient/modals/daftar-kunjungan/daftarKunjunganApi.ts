// Adapter: state dialog "Daftarkan kunjungan" → RegisterKunjunganInput (API).
// Memetakan vocab kode UI (V-Claim "0/1/2", source "masuk/kontrol") → enum kanonik schema server.

import type { RegisterKunjunganInput, RujukanInput, SepInput } from "@/lib/schemas/kunjungan";
import type { SepDraft } from "@/components/registration/kunjungan/Tabs/sep/sepTypes";
import { NAKER_NAMA } from "@/components/registration/kunjungan/Tabs/penjamin/penjaminConfig";
import { HAK_TO_RIKELAS, isBpjs, type KunjunganForm, type PenjaminForm, type RujukanPick } from "./config";

const SUMBER_MAP = { masuk: "RujukanMasuk", kontrol: "KontrolPascaRanap" } as const;
const JNS_MAP = { "1": "RawatInap", "2": "RawatJalan" } as const;
const TUJUAN_MAP = { "0": "Normal", "1": "Prosedur", "2": "KonsulDokter" } as const;
const LAKA_MAP = { "0": "BKLL", "1": "KLL_BKK", "2": "KLL_KK", "3": "KK" } as const;

const flag = (v: string): boolean => v === "1";
const orUndef = (v?: string): string | undefined => (v && v.trim() ? v : undefined);

export interface BuildRegisterArgs {
  patientId: string;
  kodebooking?: string;
  form: KunjunganForm;
  penjamin: PenjaminForm;
  rujukan: RujukanPick;
  sepDraft: SepDraft;
  /** Terbitkan SEP sekarang. Bila false (ditangguhkan), `sep` tak dikirim — kunjungan tetap terdaftar. */
  issueSep: boolean;
  needsRujukan: boolean;
  /** No. Kartu hasil verifikasi kepesertaan BPJS di langkah Penjamin. */
  noKartu?: string;
  /** Tetap daftarkan walau SEP DITOLAK BPJS → kunjungan dibuat, SEP ditangguhkan. */
  forceSep?: boolean;
  /** RI TITIPAN: kamar ≠ hak kelas (kelas hak penuh) → tagihan ikut hak kelas. */
  titipan?: boolean;
  titipanAlasan?: string;
}

type AsalRujukan = Pick<SepDraft, "asalRujukan" | "ppkRujukan" | "tglRujukan">;

export function asalRujukan(rujukan: RujukanPick, draft: AsalRujukan & Pick<SepDraft, "ppkPelayanan">): AsalRujukan {
  const tglRujukan = rujukan.tglRujukan || draft.tglRujukan;
  if (rujukan.source === "kontrol") return { asalRujukan: "2", ppkRujukan: draft.ppkPelayanan, tglRujukan };
  return {
    asalRujukan: rujukan.asalRujukan ?? draft.asalRujukan,
    ppkRujukan: rujukan.ppkRujukan || draft.ppkRujukan,
    tglRujukan,
  };
}

export function buildRegisterInput(args: BuildRegisterArgs): RegisterKunjunganInput {
  const { patientId, kodebooking, form, penjamin, rujukan, sepDraft, issueSep, needsRujukan, noKartu, forceSep, titipan, titipanAlasan } = args;

  const isIgd = form.unit === "IGD";
  const isRi = form.unit === "Rawat Inap";
  const unit = isIgd ? "IGD" : isRi ? "RawatInap" : "RawatJalan";
  const poli = unit === "RawatJalan" ? form.poli : undefined; // poli hanya Rawat Jalan

  const asal = issueSep ? sepDraft : asalRujukan(rujukan, sepDraft);
  const rujukanInput: RujukanInput | undefined = needsRujukan
    ? {
        sumber: SUMBER_MAP[rujukan.source],
        asalRujukan: asal.asalRujukan === "2" ? "Faskes2" : "Faskes1",
        noRujukan: rujukan.noRujukan,
        tglRujukan: orUndef(asal.tglRujukan),
        ppkRujukan: orUndef(asal.ppkRujukan),
        diagnosaKode: orUndef(rujukan.diagnosa?.code),
        diagnosaNama: orUndef(rujukan.diagnosa?.name),
        poliTujuan: poli,
      }
    : undefined;

  const sepInput: SepInput | undefined = issueSep
    ? {
        ppkPelayanan: sepDraft.ppkPelayanan,
        // Hanya No. Kartu hasil verifikasi (penuh). `penjamin.nomor` UI bisa ter-mask →
        // jangan dipakai; biar server fallback ke nomor tersimpan (enc) bila ini kosong.
        noKartu: noKartu || undefined,
        jnsPelayanan: JNS_MAP[sepDraft.jnsPelayanan],
        klsRawatHak: (sepDraft.klsRawatHak as "1" | "2" | "3") || undefined,
        noMr: orUndef(sepDraft.noMR),
        naikKelas: sepDraft.naikKelas,
        klsRawatNaik: orUndef(sepDraft.klsRawatNaik),
        pembiayaan: orUndef(sepDraft.pembiayaan),
        penanggungJawab: orUndef(sepDraft.penanggungJawab),
        tujuanKunj: TUJUAN_MAP[sepDraft.tujuanKunj],
        flagProcedure: (sepDraft.flagProcedure as "0" | "1") || undefined,
        kdPenunjang: orUndef(sepDraft.kdPenunjang),
        assesmentPel: orUndef(sepDraft.assesmentPel),
        poliEksekutif: flag(sepDraft.poliEksekutif),
        dpjpLayan: orUndef(sepDraft.dpjpLayan),
        poliTujuan: poli,
        diagAwal: orUndef(sepDraft.diagAwal) ?? orUndef(rujukan.diagnosa?.code),
        lakaLantas: LAKA_MAP[sepDraft.lakaLantas],
        noLp: orUndef(sepDraft.noLP),
        tglKejadian: orUndef(sepDraft.tglKejadian),
        keteranganLaka: orUndef(sepDraft.keteranganLaka),
        suplesi: flag(sepDraft.suplesi),
        noSepSuplesi: orUndef(sepDraft.noSepSuplesi),
        cob: flag(sepDraft.cob),
        katarak: flag(sepDraft.katarak),
        skdpNoSurat: orUndef(sepDraft.skdpNoSurat),
        skdpKodeDpjp: orUndef(sepDraft.skdpKodeDPJP),
        noTelp: orUndef(sepDraft.noTelp),
        catatan: orUndef(sepDraft.catatan),
        user: orUndef(sepDraft.user),
      }
    : undefined;

  return {
    patientId,
    unit,
    kodebooking: unit === "RawatJalan" ? kodebooking : undefined,
    tanggal: form.tanggal,
    jam: form.jam || undefined,
    poli,
    triaseLevel: isIgd ? (form.triase ?? undefined) : undefined, // triase opsional di loket
    // Triase pra-pendaftaran → ditautkan server dalam tx pendaftaran (level ikut triase itu).
    triaseId: isIgd ? orUndef(form.triaseId) : undefined,
    // DPJP dari master (dokter ter-assign ruangan/poli) untuk SEMUA unit — RJ kini pilih dokter
    // ter-assign Poli Tujuan (fallback teks-bebas tak persist dpjpId → orUndef("") = undefined).
    dpjpId: orUndef(form.dpjpId),
    // Ruangan master: IGD bay/zona, RI bangsal, atau RJ = Poli Tujuan (Location poli).
    // RJ menyimpan poliRuanganId agar roster dokter bisa di-scope ke poli (SDM Assignment).
    ruanganId: isIgd || isRi ? orUndef(form.ruanganId) : orUndef(form.poliRuanganId),
    // kelas KAMAR = ruangan terpilih (placement fisik).
    kelas: isRi ? ((form.kelasKamar || undefined) as RegisterKunjunganInput["kelas"]) : undefined,
    // hak kelas (basis tagihan TITIPAN) — hanya BPJS yang punya hak kelas.
    kelasHak: isRi && isBpjs(penjamin.tipe) && penjamin.kelas ? HAK_TO_RIKELAS[penjamin.kelas] : undefined,
    titipan: isRi ? (titipan ?? false) : undefined,
    titipanAlasan: isRi ? orUndef(titipanAlasan) : undefined,
    bedId: isRi ? orUndef(form.bedId) : undefined,
    keluhan: orUndef(form.keluhan),
    caraMasuk: orUndef(form.caraMasuk),
    penjaminTipe: penjamin.tipe,
    // Paket Layanan (Rawat Jalan saja) → Kunjungan.paketLayananId → billing charge bundel.
    paketId: unit === "RawatJalan" ? orUndef(form.paketId) : undefined,
    // No. Kartu terverifikasi dikirim terpisah → penjamin tetap tersimpan walau SEP ditangguhkan.
    noKartu: orUndef(noKartu),
    // Non-BPJS → jaminan pasien. BPJS TK dicatat sebagai Asuransi bernama tetap + No. KPJ (pola Ubah Penjamin).
    penjaminNama: penjamin.jenis === "asuransi" ? orUndef(penjamin.nama) : penjamin.jenis === "bpjs-naker" ? NAKER_NAMA : undefined,
    noPolis: penjamin.jenis === "asuransi" ? orUndef(penjamin.noPolis) : penjamin.jenis === "bpjs-naker" ? orUndef(penjamin.kpj) : undefined,
    rujukan: rujukanInput,
    sep: sepInput,
    forceSep: forceSep || undefined,
  };
}
