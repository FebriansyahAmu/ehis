import type { Actor } from "@/lib/auth/actor";
import { systemClock, type Clock } from "@/lib/core/clock";
import { findLocationNames } from "@/lib/dal/inventory/stockDal";
import * as defaultDal from "@/lib/dal/resep/troliDal";
import type { Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { bagiFefo, galatBatch, type BatchTertulis } from "@/lib/inventory/bagiBatch";
import { narkotikaPsikotropika } from "@/lib/obat/golongan";
import { tujuanGanti } from "@/lib/petugas/tujuanBukti";
import { sudahDiserahkan } from "@/lib/resep/henti";
import { belumDiganti, bisaDialihkan, isiBerlebih, milikPasien, penarikanBerikut, penggantianBerikut } from "@/lib/resep/troli";
import type { BuktiPetugasDTO, KonfirmasiPetugasInput, PetugasPilihanDTO } from "@/lib/schemas/petugas/petugasPilihan";
import type { IsiTroliDTO, PemakaiLainDTO, TroliBerlebihDTO, TroliPerluDigantiDTO } from "@/lib/schemas/resep/penggantian";
import { keluarObatService } from "@/lib/services/inventory/keluarObatService";
import { bagiKembali, type BatchKembali } from "@/lib/services/inventory/masukObatService";
import { acuanObatService } from "@/lib/services/obat/acuanObatService";
import {
  listPetugasKedua, PENDAMPING_NARKOTIKA, petugasKeduaService, petugasKeduaWajib, type PetugasKedua,
} from "@/lib/services/petugasKedua/petugasKeduaService";
import { rsDayKey } from "@/lib/time/rsTime";

export type Troli = defaultDal.TroliTerbuka;
type Penggantian = Awaited<ReturnType<typeof defaultDal.listPenggantian>>[number];
type AcuanObat = Awaited<ReturnType<typeof acuanObatService.peta>>;

const kunciStok = (depoKode: string | null, obatId: string | undefined) => `${depoKode ?? ""}|${obatId ?? ""}`;

const tanggalBatch = (kedaluwarsa: Date | null): string | null => kedaluwarsa?.toISOString().slice(0, 10) ?? null;

const identitasBatch = ({ batchNo, kedaluwarsa }: { batchNo: string; kedaluwarsa: string | null }) => ({ batchNo, kedaluwarsa });

const tulisBatch = ({ batchNo, kedaluwarsa, jumlah }: { batchNo: string; kedaluwarsa: string | null; jumlah: number }) => ({ batchNo, kedaluwarsa, jumlah });

export const kurangTroli = (t: Troli) =>
  penggantianBerikut(t, milikPasien({ ...t, diganti: t.terganti }, sudahDiserahkan(t.statusResep) && !t.hentiSebelumSerah));

export const lebihTroli = (t: Troli) => penarikanBerikut(t, t.dariPasien);

const setempat = (a: Troli, b: Troli): boolean =>
  a.kodeObat === b.kodeObat && a.tempatId === b.tempatId && (a.tempatId !== null || a.ruanganId === b.ruanganId);

export const maksAlih = (lebih: Troli, pemakai: Troli): number =>
  setempat(pemakai, lebih) ? Math.min(belumDiganti(pemakai), bisaDialihkan(lebih, lebih.dariPasien)) : 0;

const pemakaiLain = (lebih: Troli, semua: readonly Troli[]): PemakaiLainDTO[] => semua.flatMap((t) => {
  const jumlah = t.resepItemId === lebih.resepItemId ? 0 : maksAlih(lebih, t);
  return jumlah > 0 ? [{ resepItemId: t.resepItemId, noRM: t.noRM, namaPasien: t.namaPasien, jumlah }] : [];
});

export function batchDariDepo(penggantian: readonly Penggantian[], { resepItemId, tempatId }: Troli): { asal: BatchKembali[]; sudahMasuk: number } {
  const milik = penggantian.filter((p) => p.resepItemId === resepItemId && p.tempatId === tempatId);
  return {
    asal: milik.flatMap(({ lewat, batchNo, kedaluwarsa, jumlah }) => (lewat === "Depo" && batchNo ? [{ batchNo, kedaluwarsa, jumlah }] : [])),
    sudahMasuk: milik.filter((p) => p.lewat === "Ditarik").reduce((n, p) => n + p.jumlah, 0),
  };
}

export function periksaNarkotika(
  { kategori, namaObat }: Troli, { batch, jumlah }: { batch: readonly BatchTertulis[]; jumlah: number },
  pendamping: PetugasKedua | null, { keperluan, hariIni }: { keperluan: string; hariIni: string | null },
): readonly BatchTertulis[] | undefined {
  if (!narkotikaPsikotropika(kategori)) return undefined;
  if (!pendamping) throw petugasKeduaWajib(PENDAMPING_NARKOTIKA, keperluan);
  const galat = galatBatch(batch, jumlah, hariIni);
  if (galat) throw Errors.validation(`${namaObat}: ${galat}`, { fields: { batch: galat } });
  return batch;
}

export function makeIsiTroliService({ dal = defaultDal, clock = systemClock }: { dal?: typeof defaultDal; clock?: Clock } = {}) {
  const hariIni = () => rsDayKey(clock.now());

  async function muat(itemId: string, tempatId: string | null, tx?: Tx): Promise<Troli> {
    const troli = (await dal.listTerbuka([itemId], tx)).find((t) => t.tempatId === tempatId);
    if (!troli) throw Errors.conflict("Isi troli ini sudah dibereskan. Muat ulang daftarnya");
    return troli;
  }

  async function muatStok(daftar: readonly Troli[], acuan: AcuanObat) {
    const depo = [...new Set(daftar.map((t) => t.depoKode))];
    const stok = await Promise.all(depo.map(async (kode) => {
      const obatIds = daftar.filter((t) => t.depoKode === kode).flatMap((t) => acuan.get(t.kodeObat)?.id ?? []);
      return [...await keluarObatService.stokDepo(kode, obatIds)].map(([obatId, isi]) => [kunciStok(kode, obatId), isi] as const);
    }));
    return new Map(stok.flat());
  }

  async function daftar(_actor: Actor): Promise<IsiTroliDTO> {
    const semua = await dal.listTerbuka();
    if (semua.length === 0) return { perluDiganti: [], berlebih: [] };
    const kurang = semua.filter((t) => belumDiganti(t) > 0);
    const lebih = semua.filter((t) => isiBerlebih(t) > 0);
    const acuan = await acuanObatService.peta(semua.map((t) => t.kodeObat));
    const [lokasi, stok, penggantian] = await Promise.all([
      findLocationNames([...new Set(semua.flatMap((t) => t.ruanganId ?? []))]),
      muatStok(kurang, acuan),
      lebih.length > 0 ? dal.listPenggantian(lebih.map((t) => t.resepItemId)) : [],
    ]);
    const ruangan = new Map(lokasi.map((l) => [l.id, l.nama]));
    const dasar = (t: Troli) => ({
      resepItemId: t.resepItemId,
      tempatId: t.tempatId,
      tempat: t.tempatNama,
      namaObat: t.namaObat,
      satuan: acuan.get(t.kodeObat)?.satuan?.toLowerCase() ?? "unit",
      narkotika: narkotikaPsikotropika(t.kategori),
      noRM: t.noRM,
      namaPasien: t.namaPasien,
      ruangan: ruangan.get(t.ruanganId ?? "") ?? null,
      depo: t.depoNama,
    });

    return {
      perluDiganti: kurang.map((t): TroliPerluDigantiDTO => {
        const { jumlah, dariObatPasien } = kurangTroli(t);
        const persediaan = stok.get(kunciStok(t.depoKode, acuan.get(t.kodeObat)?.id));
        return {
          ...dasar(t), jumlah, dariObatPasien, stok: persediaan?.jumlah ?? null,
          saranBatch: bagiFefo(persediaan?.batch ?? [], jumlah, hariIni()).bagian.map(tulisBatch),
          batchStok: (persediaan?.tercatat ?? []).map(identitasBatch),
        };
      }),
      berlebih: lebih.map((t): TroliBerlebihDTO => {
        const { jumlah, kePasien } = lebihTroli(t);
        const { asal, sudahMasuk } = batchDariDepo(penggantian, t);
        const kembali = asal.length === 0 ? [] : bagiKembali(asal, jumlah, sudahMasuk);
        return {
          ...dasar(t), jumlah, kePasien,
          saranBatch: kembali.map((b) => tulisBatch({ ...b, kedaluwarsa: tanggalBatch(b.kedaluwarsa) })),
          batchStok: asal.map((b) => ({ batchNo: b.batchNo, kedaluwarsa: tanggalBatch(b.kedaluwarsa) })),
          pemakaiLain: pemakaiLain(t, semua),
        };
      }),
    };
  }

  async function depoObat(itemId: string): Promise<string | null> {
    const [troli] = await dal.listTerbuka([itemId]);
    if (!troli) throw Errors.conflict("Isi troli ini sudah dibereskan. Muat ulang daftarnya");
    return troli.depoKode;
  }

  async function listPendamping(itemId: string, actor: Actor): Promise<PetugasPilihanDTO[]> {
    return listPetugasKedua(PENDAMPING_NARKOTIKA, actor, { kode: await depoObat(itemId) });
  }

  async function konfirmasiPendamping(itemId: string, input: KonfirmasiPetugasInput, actor: Actor): Promise<BuktiPetugasDTO> {
    await depoObat(itemId);
    return petugasKeduaService.konfirmasi(input, PENDAMPING_NARKOTIKA, tujuanGanti(itemId), actor);
  }

  const terimaPendamping = (itemId: string, bukti: string | undefined, actor: Actor): Promise<PetugasKedua> | null =>
    bukti ? petugasKeduaService.terima(bukti, PENDAMPING_NARKOTIKA, tujuanGanti(itemId), actor) : null;

  return { daftar, muat, listPendamping, konfirmasiPendamping, terimaPendamping };
}

export const isiTroliService = makeIsiTroliService();
