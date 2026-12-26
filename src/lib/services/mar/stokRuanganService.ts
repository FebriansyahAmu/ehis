import type { Actor } from "@/lib/auth/actor";
import { listTempatBerstok } from "@/lib/dal/inventory/batchStokDal";
import * as defaultDal from "@/lib/dal/mar/marDal";
import { perbaruiTroliTerbuka } from "@/lib/dal/resep/troliDal";
import type { Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { batchKemasan } from "@/lib/inventory/bagiBatch";
import { dariRuangan } from "@/lib/mar/sisaObat";
import type { SumberObat } from "@/lib/mar/sumberObat";
import { JENIS_TEMPAT, TEMPAT_OBAT } from "@/lib/ruangan/tempatObat";
import type { MarEntryInput, MarObatDTO, TempatObatDTO } from "@/lib/schemas/mar/mar";
import { keluarObatService } from "@/lib/services/inventory/keluarObatService";
import { balikkanKeluar } from "@/lib/services/inventory/masukObatService";

const REF_MAR = "MAR";

interface PilihanTempat {
  kunjunganId: string;
  obat: Pick<MarObatDTO, "kodeObat">;
  input: Pick<MarEntryInput, "tempatId" | "sumberObat">;
  sebelumnya: Pick<defaultDal.MarEntryEntity, "tempatId" | "tempatNama" | "sumberObat"> | null;
}

interface PemakaianRuangan {
  entri: defaultDal.MarEntryEntity;
  sebelumnya: defaultDal.MarEntryEntity | null;
  obat: MarObatDTO;
  batch: MarEntryInput["batch"];
  petugas: string;
  actor: Actor;
}

export function makeStokRuanganService({ dal = defaultDal }: { dal?: typeof defaultDal } = {}) {
  async function daftar(kunjunganId: string, kodeObat: string, tx?: Tx): Promise<TempatObatDTO[]> {
    const tempat = new Map<string, TempatObatDTO>();
    for (const { tempatId, nama, jenis, batchNo, kedaluwarsa, jumlah } of await listTempatBerstok(kunjunganId, kodeObat, TEMPAT_OBAT, tx)) {
      const sumber = (Object.keys(JENIS_TEMPAT) as SumberObat[]).find((s) => JENIS_TEMPAT[s] === jenis);
      if (!sumber) continue;
      const isi = tempat.get(tempatId) ?? { id: tempatId, nama, sumber, jumlah: 0, batch: [] };
      tempat.set(tempatId, isi);
      if (!batchNo || !jumlah) continue;
      isi.jumlah += jumlah;
      if (batchKemasan({ batchNo, kedaluwarsa })) isi.batch.push({ batchNo, kedaluwarsa, jumlah });
    }
    return [...tempat.values()];
  }

  async function pilih({ kunjunganId, obat, input: { tempatId, sumberObat }, sebelumnya }: PilihanTempat, tx: Tx): Promise<Pick<TempatObatDTO, "id" | "nama"> | null> {
    if (!tempatId) return null;
    if (sebelumnya?.tempatId === tempatId && sebelumnya.sumberObat === sumberObat) return { id: tempatId, nama: sebelumnya.tempatNama ?? "" };
    const tempat = (await daftar(kunjunganId, obat.kodeObat, tx)).find((t) => t.id === tempatId && t.sumber === sumberObat);
    if (!tempat) throw Errors.validation("Troli atau persediaan ini tidak ada di ruangan pasien. Pilih lagi dari daftar");
    return tempat;
  }

  async function sesuaikan({ entri, sebelumnya, obat, batch, petugas, actor }: PemakaianRuangan, tx: Tx): Promise<void> {
    const rujukan = { refId: obat.resepId, refNo: entri.id, petugas, actorId: actor.userId };
    if (sebelumnya?.tempatId) {
      await balikkanKeluar({ refType: REF_MAR, refNo: sebelumnya.id }, { ...rujukan, refType: "MAR_KOREKSI" }, tx);
    }
    if (entri.tempatId && entri.jumlah) {
      const { id, jumlah } = entri;
      const keluar = await keluarObatService.keluarkan(
        { id: entri.tempatId }, [{ id, kodeObat: obat.kodeObat, jumlah, tertulis: batch && [{ ...batch, jumlah }] }],
        { ...rujukan, refType: REF_MAR }, tx, { sudahTerjadi: true },
      );
      if (batch) await dal.createBatch(id, keluar.get(id) ?? [], tx);
    }
    if (dariRuangan(entri.sumberObat) || dariRuangan(sebelumnya?.sumberObat)) await perbaruiTroliTerbuka([obat.id], tx);
  }

  return { daftar, pilih, sesuaikan };
}

export const stokRuanganService = makeStokRuanganService();
