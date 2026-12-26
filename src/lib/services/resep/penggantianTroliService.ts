import type { Actor } from "@/lib/auth/actor";
import { systemClock, type Clock } from "@/lib/core/clock";
import { findLocationNames } from "@/lib/dal/inventory/stockDal";
import * as resepDal from "@/lib/dal/resep/resepDal";
import * as defaultDal from "@/lib/dal/resep/troliDal";
import { transaction, type Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { tolakKembar } from "@/lib/errors/unik";
import { bagiFefo, galatBatch, type BagianBatch } from "@/lib/inventory/bagiBatch";
import { narkotikaPsikotropika } from "@/lib/obat/golongan";
import { tujuanGanti } from "@/lib/petugas/tujuanBukti";
import { sudahDiserahkan } from "@/lib/resep/henti";
import { penggantianBerikut } from "@/lib/resep/troli";
import type { BuktiPetugasDTO, KonfirmasiPetugasInput, PetugasPilihanDTO } from "@/lib/schemas/petugas/petugasPilihan";
import type { PenggantianInput, TroliPerluDigantiDTO } from "@/lib/schemas/resep/penggantian";
import { resolveActorNama } from "@/lib/services/actorName";
import { keluarObatService } from "@/lib/services/inventory/keluarObatService";
import { kirimanMilik, simpanKiriman } from "@/lib/services/kiriman/simpanKiriman";
import { acuanObatService } from "@/lib/services/obat/acuanObatService";
import {
  listPetugasKedua, PENDAMPING_NARKOTIKA, petugasKeduaService, petugasKeduaWajib, type PetugasKedua,
} from "@/lib/services/petugasKedua/petugasKeduaService";
import { rsDayKey } from "@/lib/time/rsTime";

type Troli = defaultDal.TroliPerluDiganti;

const berikut = (troli: Troli) => penggantianBerikut(troli, sudahDiserahkan(troli.statusResep) && !troli.hentiSebelumSerah);

const kunciStok = (depoKode: string | null, obatId: string | undefined) => `${depoKode ?? ""}|${obatId ?? ""}`;

export function makePenggantianTroliService({ dal = defaultDal, clock = systemClock }: { dal?: typeof defaultDal; clock?: Clock } = {}) {
  const hariIni = () => rsDayKey(clock.now());

  async function muat(itemId: string, tx?: Tx): Promise<Troli> {
    const troli = await dal.findPerluDiganti(itemId, tx);
    if (!troli) throw Errors.conflict("Obat troli ini sudah diganti. Muat ulang daftarnya");
    return troli;
  }

  async function muatStok(daftar: readonly Troli[], acuan: Awaited<ReturnType<typeof acuanObatService.peta>>) {
    const depo = [...new Set(daftar.map((t) => t.depoKode))];
    const stok = await Promise.all(depo.map(async (kode) => {
      const obatIds = daftar.filter((t) => t.depoKode === kode).flatMap((t) => acuan.get(t.kodeObat)?.id ?? []);
      return [...await keluarObatService.stokDepo(kode, obatIds)].map(([obatId, isi]) => [kunciStok(kode, obatId), isi] as const);
    }));
    return new Map(stok.flat());
  }

  async function daftar(_actor: Actor): Promise<TroliPerluDigantiDTO[]> {
    const troli = await dal.listPerluDiganti();
    const ruanganIds = [...new Set(troli.flatMap((t) => t.ruanganId ?? []))];
    const [acuan, lokasi] = await Promise.all([acuanObatService.peta(troli.map((t) => t.kodeObat)), findLocationNames(ruanganIds)]);
    const stok = await muatStok(troli, acuan);
    const ruangan = new Map(lokasi.map((l) => [l.id, l.nama]));
    return troli.map((t) => {
      const { jumlah, dariObatPasien } = berikut(t);
      const obat = acuan.get(t.kodeObat);
      const persediaan = stok.get(kunciStok(t.depoKode, obat?.id));
      return {
        resepItemId: t.resepItemId,
        resepId: t.resepId,
        namaObat: t.namaObat,
        satuan: obat?.satuan?.toLowerCase() ?? "unit",
        narkotika: narkotikaPsikotropika(t.kategori),
        noRM: t.noRM,
        namaPasien: t.namaPasien,
        ruangan: ruangan.get(t.ruanganId ?? "") ?? null,
        depo: t.depoNama,
        jumlah,
        dariObatPasien,
        stok: persediaan?.jumlah ?? null,
        saranBatch: bagiFefo(persediaan?.batch ?? [], jumlah, hariIni()).bagian
          .map(({ batchNo, kedaluwarsa, jumlah: n }) => ({ batchNo, kedaluwarsa, jumlah: n })),
      };
    });
  }

  async function listPendamping(itemId: string, actor: Actor): Promise<PetugasPilihanDTO[]> {
    const { depoKode } = await muat(itemId);
    return listPetugasKedua(PENDAMPING_NARKOTIKA, actor, { kode: depoKode });
  }

  async function konfirmasiPendamping(itemId: string, input: KonfirmasiPetugasInput, actor: Actor): Promise<BuktiPetugasDTO> {
    await muat(itemId);
    return petugasKeduaService.konfirmasi(input, PENDAMPING_NARKOTIKA, tujuanGanti(itemId), actor);
  }

  async function keluarkanDariDepo(
    { kodeObat, namaObat, kategori, depoKode, resepId, resepItemId }: Troli, { jumlah, batch }: PenggantianInput,
    pendamping: PetugasKedua | null, oleh: { petugas: string; actorId: string }, tx: Tx,
  ): Promise<BagianBatch[]> {
    const narkotika = narkotikaPsikotropika(kategori);
    if (narkotika) {
      if (!pendamping) throw petugasKeduaWajib(PENDAMPING_NARKOTIKA, "penggantian narkotika dan psikotropika");
      const galat = galatBatch(batch, jumlah, hariIni());
      if (galat) throw Errors.validation(`${namaObat}: ${galat}`, { fields: { batch: galat } });
    }
    const keluar = await keluarObatService.keluarkan(
      depoKode, [{ id: resepItemId, kodeObat, jumlah, tertulis: narkotika ? batch : undefined }],
      { refType: "PENGGANTIAN_OBAT", refId: resepId, ...oleh }, tx,
    );
    return keluar.get(resepItemId) ?? [];
  }

  async function simpan(itemId: string, input: PenggantianInput, actor: Actor, permintaanId: string | undefined): Promise<void> {
    const awal = await muat(itemId);
    const [petugas, pendamping] = await Promise.all([
      resolveActorNama(actor),
      input.buktiPendamping ? petugasKeduaService.terima(input.buktiPendamping, PENDAMPING_NARKOTIKA, tujuanGanti(itemId), actor) : null,
    ]);
    await transaction(async (tx) => {
      await resepDal.kunci(awal.resepId, awal.kunjunganId, tx);
      const { jumlah: perlu, dariObatPasien } = berikut(await muat(itemId, tx));
      if (input.jumlah > perlu) throw Errors.conflict(`Yang perlu diganti tinggal ${perlu}. Muat ulang daftarnya`);
      const bagian = dariObatPasien
        ? []
        : await keluarkanDariDepo(awal, input, pendamping, { petugas, actorId: actor.userId }, tx);
      const tercatat = bagian.reduce((n, b) => n + b.jumlah, 0);
      const baris = [
        ...bagian.map(({ batchNo, kedaluwarsa, jumlah }) => ({
          jumlah, batchNo, kedaluwarsa: kedaluwarsa ? new Date(kedaluwarsa) : null,
        })),
        ...(tercatat < input.jumlah ? [{ jumlah: input.jumlah - tercatat }] : []),
      ];
      await tolakKembar(dal.createPenggantian(baris.map((b, urutan) => ({
        ...b,
        id: urutan === 0 ? permintaanId : undefined,
        kunjunganId: awal.kunjunganId,
        resepItemId: itemId,
        namaObat: awal.namaObat,
        lewat: dariObatPasien ? "Resep" as const : "Depo" as const,
        petugas,
        pendamping: pendamping?.nama,
        pendampingProfesi: pendamping?.profesi,
        pendampingPegawaiId: pendamping?.pegawaiId,
        pendampingBukti: urutan === 0 ? pendamping?.bukti : undefined,
        authorUserId: actor.userId,
        authorPegawaiId: actor.pegawaiId,
      })), tx), "Konfirmasi petugas pendamping sudah dipakai. Minta konfirmasi sekali lagi.");
    });
  }

  async function ganti(
    itemId: string, input: PenggantianInput, actor: Actor, permintaanId?: string,
  ): Promise<TroliPerluDigantiDTO[]> {
    await simpanKiriman<true>(
      async () => { await simpan(itemId, input, actor, permintaanId); return true; },
      async () => (await kirimanMilik(permintaanId, actor, (id) => dal.findPenggantian(id))) ? true : null,
    );
    return daftar(actor);
  }

  return { daftar, listPendamping, konfirmasiPendamping, ganti };
}

export const penggantianTroliService = makePenggantianTroliService();
