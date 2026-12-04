import "server-only";

/**
 * C-A09 — import koding iDRG final ke INA-CBG (`idrg_to_inacbg_import`, C-M13).
 *
 * Aturan:
 * • Hanya dari tahap IdrgFinal. Sesudah import, perbaikan lewat koding INA-CBG (C-A10); mengulang dari iDRG
 *   = re-edit iDRG (koding & hasil INA-CBG gugur), lalu final dan import lagi.
 * • Koding hasil import SELALU dibaca balik dari `get_claim_data` (`diagnosa`/`procedure`, teruji dev) —
 *   bentuk respons import belum teruji, dan E-Klaim bisa mengubah/menyaring kode saat menyalin.
 * • E2101 (IM tidak berlaku) pada import = import TETAP terjadi; kode IM ditandai dan koder menggantinya
 *   (C-E1 kelas koding_inacbg), bukan kegagalan.
 * • Baca balik gagal sesudah import sukses → tahap tetap dicatat InacbgKoding (E-Klaim sudah berubah) dan
 *   galat menyuruh "Tarik" — sinkron melengkapi koding INA-CBG (`kodingInacbgCermin`).
 * • `nomor_sep` dikirim di data + metadata (letak belum teruji dev, C-T8 fase H).
 */

import type { Actor } from "@/lib/auth/actor";
import { transaction } from "@/lib/db/prisma";
import { AppError, Errors } from "@/lib/errors/appError";
import { METHOD } from "@/lib/eklaim/server/methods";
import * as klaimDal from "@/lib/dal/eklaim/klaimDal";
import type { KlaimDetailDTO, KlaimTahap } from "@/lib/schemas/eklaim/klaim";
import { indeksTahap, tahapDari } from "./klaimMapper";
import { detailDto, muatKlaim } from "./klaimService";
import { galatIm, siapkanKodingInacbg } from "./kodingInacbgCermin";
import { galatDto, galatKeAppError, panggilTeraudit } from "./koneksiService";
import { denganKunciSep } from "./kunciSep";
import { cekVersi, gagal, konteks, sudahFinalKlaim } from "./langkahKlaim";

const METHOD_IMPORT = METHOD.idrgToInacbgImport;

function periksa(t: KlaimTahap) {
  if (t === "IdrgFinal") return;
  if (sudahFinalKlaim(t)) throw Errors.forbiddenState("Klaim sudah final — buka final klaim dulu (E2009)");
  if (indeksTahap(t) > indeksTahap("IdrgFinal")) {
    throw Errors.forbiddenState("Koding iDRG sudah diimpor ke INA-CBG — perbaiki di koding INA-CBG, atau re-edit iDRG untuk mengulang dari iDRG");
  }
  throw Errors.forbiddenState("iDRG belum final — grouping dan final iDRG dulu sebelum import ke INA-CBG");
}

export async function importInacbg(id: string, expectedVersion: number, actor: Actor): Promise<KlaimDetailDTO> {
  const awal = await muatKlaim(id);
  cekVersi(awal, expectedVersion);
  periksa(tahapDari(awal.tahap));

  await denganKunciSep(awal.noSep, async () => {
    const k = await muatKlaim(id);
    cekVersi(k, expectedVersion);
    periksa(tahapDari(k.tahap));
    const pc = await konteks(actor, k);

    const h = await panggilTeraudit(pc, METHOD_IMPORT, { nomor_sep: k.noSep }, { nomor_sep: k.noSep });
    const imDariImport = !h.ok && h.error.kode === "E2101" ? h.error : null;
    if (!h.ok && !imDariImport) await gagal(k, pc, h.error, METHOD_IMPORT);

    const baca = await panggilTeraudit(pc, METHOD.getClaimData, { nomor_sep: k.noSep });
    if (!baca.ok) {
      // Import sudah terjadi di E-Klaim — DB mengikuti tahapnya walau kodingnya belum terbaca.
      await klaimDal.updateSinkron(k.id, {
        tahap: "InacbgKoding",
        koderNama: pc.actorNama,
        koderUserId: actor.userId,
        galat: galatDto(baca.error, METHOD.getClaimData),
      });
      const g = galatKeAppError(baca.error, METHOD.getClaimData);
      throw new AppError(g.code, `Import ke INA-CBG berhasil, tetapi koding hasil import gagal dibaca (${g.message}) — tekan Tarik untuk melengkapinya`, g.details);
    }

    const siap = await siapkanKodingInacbg(baca.respons.response.data, await klaimDal.listKoding(k.id), { actor, nama: pc.actorNama, pegawaiId: actor.pegawaiId });
    await transaction(async (tx) => {
      await klaimDal.gantiKoding(k.id, "inacbg", "dx", siap.dx, tx);
      await klaimDal.gantiKoding(k.id, "inacbg", "px", siap.px, tx);
      await klaimDal.updateSinkron(
        k.id,
        {
          tahap: "InacbgKoding",
          inacbgFinalAt: null,
          koderNama: pc.actorNama,
          koderUserId: actor.userId,
          // Kode IM menurut referensi INA-CBG; bila referensi tidak menemukannya tetapi E-Klaim melapor E2101, galat aslinya dipakai.
          galat: galatIm(siap.im, METHOD_IMPORT) ?? (imDariImport ? galatDto(imDariImport, METHOD_IMPORT) : null),
        },
        tx,
      );
    });
  });
  return detailDto(await muatKlaim(id), actor);
}
