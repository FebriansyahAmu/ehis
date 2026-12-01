// Update SEP kunjungan — tab Update SEP (detail kunjungan registrasi).
// Alur: scope kunjungan → guard (BPJS, SEP terbit, versi sama) → aturan V-Claim (naik kelas hanya
// rawat inap; DPJP pelayanan & poli eksekutif hanya rawat jalan) → panggil V-Claim `SEP/2.0/update`
// (konektor, DI LUAR transaksi DB — R4) → simpan ke bpjs.SEP dengan penjaga versi.
// Field lain SEP punya pintu sendiri (rujukan, jaminan kecelakaan, penerbitan) — tidak disentuh;
// blok jaminan & poli tujuan dikirim apa adanya dari SEP tersimpan karena V-Claim meminta t_sep utuh.
// Ditolak BPJS → Errors.validation + details.sepReject (pola SPRI) → FE menampilkan pesan BPJS.

import type { Actor } from "@/lib/auth/actor";
import type {
  KlsRawatHakKode, KlsRawatNaikKode, LakaLantasKode, PembiayaanKenaikanKelasKode, BPJSError,
} from "@/lib/bpjs/bpjsShared";
import type { UpdateSEPPayload } from "@/lib/bpjs/bpjsContracts";
import * as bpjsDal from "@/lib/dal/bpjsDal";
import { Errors } from "@/lib/errors/appError";
import type { SepDTO } from "@/lib/schemas/kunjungan";
import type { UpdateSepInput } from "@/lib/schemas/sep/updateSep";
import { resolveActorNama } from "@/lib/services/actorName";
import { updateSepVclaim } from "@/lib/services/bpjs/sepUpdate";
import { toSepDTO } from "@/lib/services/bpjsService";
import { loadKunjunganInScope } from "@/lib/services/clinicalScope";

const isBpjs = (t: string): boolean => t === "BPJS_Non_PBI" || t === "BPJS_PBI";

const LAKA_KODE: Record<string, LakaLantasKode> = { BKLL: "0", KLL_BKK: "1", KLL_KK: "2", KK: "3" };
const z01 = (b: boolean) => (b ? "1" : "0") as "0" | "1";
const tglStr = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : undefined);
const pesanGalat = (e: BPJSError): string => ("message" in e && typeof e.message === "string" ? e.message : e.type);

export function makeUpdateSepService(deps: { dal?: typeof bpjsDal } = {}) {
  const dal = deps.dal ?? bpjsDal;

  async function update(kunjunganId: string, input: UpdateSepInput, actor: Actor): Promise<SepDTO> {
    const k = await loadKunjunganInScope(kunjunganId, actor);
    if (k.status === "Cancelled") throw Errors.validation("Kunjungan dibatalkan — SEP tidak dapat diubah");
    if (!isBpjs(k.penjaminTipe)) throw Errors.validation("Update SEP hanya untuk peserta BPJS Kesehatan");

    const sep = await dal.findSepByKunjungan(kunjunganId);
    if (!sep || sep.status !== "Terbit" || !sep.noSep) {
      throw Errors.validation("SEP belum terbit — terbitkan dulu lewat tab Ubah Penjamin");
    }
    if (sep.version !== input.version) {
      throw Errors.conflictVersion("SEP telah diubah petugas lain — muat ulang, lalu ulangi perubahan");
    }

    const ranap = sep.jnsPelayanan === "RawatInap";
    if (input.naikKelas && !ranap) throw Errors.validation("Naik kelas hanya berlaku untuk SEP rawat inap");
    if (!ranap && !input.dpjpLayan) {
      throw Errors.validation("DPJP pelayanan wajib diisi untuk SEP rawat jalan", { field: "dpjpLayan" });
    }

    const naik = ranap && input.naikKelas;
    const data = {
      naikKelas: naik,
      klsRawatNaik: naik ? input.klsRawatNaik : null,
      pembiayaan: naik ? input.pembiayaan : null,
      penanggungJawab: naik ? (input.pembiayaan === "1" ? "Pribadi" : input.penanggungJawab) : null,
      diagAwal: input.diagAwal.toUpperCase(),
      poliEksekutif: !ranap && input.poliEksekutif,
      dpjpLayan: ranap ? null : input.dpjpLayan, // V-Claim: dpjpLayan WAJIB kosong untuk rawat inap
      noTelp: input.noTelp,
      catatan: input.catatan,
      cob: input.cob,
      katarak: input.katarak,
    };

    const payload: UpdateSEPPayload = {
      noSep: sep.noSep,
      klsRawat: {
        klsRawatHak: (sep.klsRawatHak ?? "3") as KlsRawatHakKode,
        ...(naik
          ? {
              klsRawatNaik: data.klsRawatNaik as KlsRawatNaikKode,
              pembiayaan: data.pembiayaan as PembiayaanKenaikanKelasKode,
              penanggungJawab: data.penanggungJawab ?? undefined,
            }
          : {}),
      },
      noMR: sep.noMr ?? undefined,
      catatan: data.catatan ?? undefined,
      diagAwal: data.diagAwal,
      poli: { tujuan: sep.poliTujuan ?? "", eksekutif: z01(data.poliEksekutif) },
      cob: { cob: z01(data.cob) },
      katarak: { katarak: z01(data.katarak) },
      jaminan: {
        lakaLantas: LAKA_KODE[sep.lakaLantas] ?? "0",
        noLP: sep.noLp ?? undefined,
        penjamin: {
          tglKejadian: tglStr(sep.tglKejadian),
          keterangan: sep.keteranganLaka ?? undefined,
          suplesi: { suplesi: z01(sep.suplesi), noSepSuplesi: sep.noSepSuplesi ?? undefined },
        },
      },
      dpjpLayan: data.dpjpLayan ?? undefined,
      noTelp: data.noTelp,
      user: await resolveActorNama(actor),
    };

    // Panggilan eksternal DI LUAR transaksi DB (R4); audit di dalam konektor (R9).
    const ws = await updateSepVclaim(payload, {
      actor: actor.userId,
      actorRole: actor.roles[0] ?? "registration",
      noKartu: sep.noKartu,
    });
    if (!ws.ok) throw Errors.validation(pesanGalat(ws.error), { sepReject: ws.error });
    if (ws.value.metaData.code !== "200") {
      throw Errors.validation(`BPJS ${ws.value.metaData.code}: ${ws.value.metaData.message}`, { sepReject: ws.value.metaData });
    }

    const n = await dal.updateSepFields(sep.id, input.version, data);
    if (n === 0) {
      // Balapan sempit: SEP berubah sesudah pemeriksaan versi. BPJS sudah menerima isi ini.
      throw Errors.conflictVersion("SEP diubah bersamaan oleh petugas lain — BPJS sudah menerima perubahan Anda; muat ulang untuk melihat data terbaru");
    }
    const baru = await dal.findSepByKunjungan(kunjunganId);
    if (!baru) throw Errors.internal("SEP tidak ditemukan sesudah diperbarui");
    return toSepDTO(baru);
  }

  return { update };
}

export const updateSepService = makeUpdateSepService();
