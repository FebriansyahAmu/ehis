import type { Actor } from "@/lib/auth/actor";
import { systemClock, type Clock } from "@/lib/core/clock";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import * as resepDal from "@/lib/dal/resep/resepDal";
import * as defaultDal from "@/lib/dal/resep/troliDal";
import { transaction, type Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { tolakKembar } from "@/lib/errors/unik";
import type { IsiTroliDTO, PenarikanInput, PenggantianInput } from "@/lib/schemas/resep/penggantian";
import { resolveActorNama } from "@/lib/services/actorName";
import { idTempat, keluarObatService, type ObatKeluar, type RujukanStok } from "@/lib/services/inventory/keluarObatService";
import { masukkanObat } from "@/lib/services/inventory/masukObatService";
import { kirimanMilik, simpanKiriman } from "@/lib/services/kiriman/simpanKiriman";
import type { PetugasKedua } from "@/lib/services/petugasKedua/petugasKeduaService";
import { rsDayKey } from "@/lib/time/rsTime";
import { muatBatchPasien } from "./batchPasien";
import { batchDariDepo, isiTroliService, kurangTroli, lebihTroli, maksAlih, periksaNarkotika, type Troli } from "./isiTroliService";

type Baris = Pick<defaultDal.CreatePenggantianData, "jumlah" | "batchNo" | "kedaluwarsa">;

const PENDAMPING_TERPAKAI = "Konfirmasi petugas pendamping sudah dipakai. Minta konfirmasi sekali lagi.";

interface Pencatat {
  petugas: string;
  pendamping: PetugasKedua | null;
  actor: Actor;
}

const susunBaris = (
  { kunjunganId, resepItemId, tempatId, namaObat }: Troli, lewat: defaultDal.CreatePenggantianData["lewat"],
  baris: Baris[], { petugas, pendamping, actor }: Pencatat, id?: string,
): defaultDal.CreatePenggantianData[] => baris.map((b, urutan) => ({
  ...b,
  id: urutan === 0 ? id : undefined,
  kunjunganId,
  resepItemId,
  tempatId,
  namaObat,
  lewat,
  petugas,
  pendamping: pendamping?.nama,
  pendampingProfesi: pendamping?.profesi,
  pendampingPegawaiId: pendamping?.pegawaiId,
  pendampingBukti: urutan === 0 ? pendamping?.bukti : undefined,
  authorUserId: actor.userId,
  authorPegawaiId: actor.pegawaiId,
}));

export function makePenggantianTroliService({ dal = defaultDal, clock = systemClock }: { dal?: typeof defaultDal; clock?: Clock } = {}) {
  const hariIni = () => rsDayKey(clock.now());

  async function kunci(troli: Troli, tx: Tx, ...lain: Troli[]): Promise<void> {
    const kunjungan = new Set([troli, ...lain].map((t) => t.kunjunganId));
    for (const id of [...kunjungan].sort()) await kunjunganDal.kunci(id, tx);
    await resepDal.kunci(troli.resepId, troli.kunjunganId, tx);
  }

  async function dariDepo(
    troli: Troli, { jumlah, batch }: PenggantianInput, pendamping: PetugasKedua | null, rujukan: RujukanStok, tx: Tx,
  ): Promise<Baris[]> {
    const tertulis = periksaNarkotika(troli, { batch, jumlah }, pendamping, {
      keperluan: "penggantian narkotika dan psikotropika", hariIni: hariIni(),
    });
    const { kodeObat, resepItemId, depoKode, tempatId } = troli;
    const keluar = await keluarObatService.keluarkan(
      { kode: depoKode }, [{ id: resepItemId, kodeObat, jumlah, tertulis }], rujukan, tx, { tujuanId: tempatId ?? undefined },
    );
    const bagian = keluar.get(resepItemId) ?? [];
    const tercatat = bagian.reduce((n, b) => n + b.jumlah, 0);
    return [
      ...bagian.map(({ batchNo, kedaluwarsa, jumlah: n }) => ({ jumlah: n, batchNo, kedaluwarsa: kedaluwarsa ? new Date(kedaluwarsa) : null })),
      ...(tercatat < jumlah ? [{ jumlah: jumlah - tercatat }] : []),
    ];
  }

  async function dariPasien({ resepItemId, tempatId, kodeObat }: Troli, jumlah: number, rujukan: RujukanStok, tx: Tx): Promise<void> {
    if (!tempatId) return;
    const batch = (await muatBatchPasien([resepItemId], tx))(resepItemId);
    await masukkanObat({ tempat: { id: tempatId }, kodeObat, jumlah, ...batch }, rujukan, tx);
  }

  async function simpanGanti(itemId: string, input: PenggantianInput, actor: Actor, permintaanId: string | undefined): Promise<void> {
    const awal = await isiTroliService.muat(itemId, input.tempatId);
    const [petugas, pendamping] = await Promise.all([
      resolveActorNama(actor), isiTroliService.terimaPendamping(itemId, input.buktiPendamping, actor),
    ]);
    await transaction(async (tx) => {
      await kunci(awal, tx);
      const troli = await isiTroliService.muat(itemId, input.tempatId, tx);
      const { jumlah: perlu, dariObatPasien } = kurangTroli(troli);
      if (input.jumlah > perlu) throw Errors.conflict(`Yang perlu diganti tinggal ${perlu}. Muat ulang daftarnya`);
      const rujukan = { refType: "PENGGANTIAN_OBAT", refId: troli.resepId, petugas, actorId: actor.userId };
      const baris = dariObatPasien ? [{ jumlah: input.jumlah }] : await dariDepo(troli, input, pendamping, rujukan, tx);
      if (dariObatPasien) await dariPasien(troli, input.jumlah, rujukan, tx);
      const isi = susunBaris(troli, dariObatPasien ? "Resep" : "Depo", baris, { petugas, pendamping, actor }, permintaanId);
      await tolakKembar(dal.createPenggantian(isi, tx), PENDAMPING_TERPAKAI);
    });
  }

  async function keDepo(
    troli: Troli, { jumlah, batch }: PenarikanInput, pendamping: PetugasKedua | null, rujukan: RujukanStok, tx: Tx,
  ): Promise<void> {
    const tertulis = periksaNarkotika(troli, { batch, jumlah }, pendamping, {
      keperluan: "penarikan narkotika dan psikotropika", hariIni: null,
    });
    const { kodeObat, resepItemId, depoKode, tempatId } = troli;
    const depo = { kode: depoKode };
    if (!tempatId) {
      const asal = tertulis?.map((b) => ({ ...b, kedaluwarsa: b.kedaluwarsa ? new Date(b.kedaluwarsa) : null }));
      const tercatat = asal ? { asal } : batchDariDepo(await dal.listPenggantian([resepItemId], tx), troli);
      await masukkanObat({ tempat: depo, kodeObat, jumlah, ...tercatat }, rujukan, tx);
      return;
    }
    const tujuanId = await idTempat(depo, tx);
    const keluar: ObatKeluar = { id: resepItemId, kodeObat, jumlah, tertulis };
    if (tujuanId) await keluarObatService.keluarkan({ id: tempatId }, [keluar], rujukan, tx, { tujuanId, sudahTerjadi: true });
  }

  async function kePasien({ resepItemId, kodeObat, tempatId }: Troli, jumlah: number, rujukan: RujukanStok, tx: Tx): Promise<void> {
    if (!tempatId) return;
    await keluarObatService.keluarkan({ id: tempatId }, [{ id: resepItemId, kodeObat, jumlah }], rujukan, tx, { sudahTerjadi: true });
  }

  async function simpanTarik(itemId: string, input: PenarikanInput, actor: Actor, permintaanId: string | undefined): Promise<void> {
    const [awal, untuk] = await Promise.all([
      isiTroliService.muat(itemId, input.tempatId),
      input.untukItemId ? isiTroliService.muat(input.untukItemId, input.tempatId) : null,
    ]);
    const [petugas, pendamping] = await Promise.all([
      resolveActorNama(actor), isiTroliService.terimaPendamping(itemId, input.buktiPendamping, actor),
    ]);
    const pencatat: Pencatat = { petugas, pendamping, actor };
    await transaction(async (tx) => {
      await kunci(awal, tx, ...(untuk ? [untuk] : []));
      const troli = await isiTroliService.muat(itemId, input.tempatId, tx);
      const baris = [{ jumlah: input.jumlah }];
      if (untuk) {
        const penerima = await isiTroliService.muat(untuk.resepItemId, input.tempatId, tx);
        if (input.jumlah > maksAlih(troli, penerima)) throw Errors.conflict("Pemakaian pasien yang dipilih sudah berubah. Muat ulang daftarnya");
        await dal.createPenggantian([
          ...susunBaris(troli, "Dialihkan", baris, { ...pencatat, pendamping: null }, permintaanId),
          ...susunBaris(penerima, "Alihan", baris, { ...pencatat, pendamping: null }),
        ], tx);
        return;
      }
      const { jumlah: lebih, kePasien: dariObatPasien } = lebihTroli(troli);
      if (input.jumlah > lebih) throw Errors.conflict(`Yang berlebih tinggal ${lebih}. Muat ulang daftarnya`);
      const rujukan = { refType: "PENARIKAN_TROLI", refId: troli.resepId, petugas, actorId: actor.userId };
      if (dariObatPasien) await kePasien(troli, input.jumlah, rujukan, tx);
      else await keDepo(troli, input, pendamping, rujukan, tx);
      const isi = susunBaris(troli, dariObatPasien ? "KePasien" : "Ditarik", baris, pencatat, permintaanId);
      await tolakKembar(dal.createPenggantian(isi, tx), PENDAMPING_TERPAKAI);
    });
  }

  async function sekali(simpan: () => Promise<void>, actor: Actor, permintaanId: string | undefined): Promise<IsiTroliDTO> {
    await simpanKiriman<true>(
      async () => { await simpan(); return true; },
      async () => (await kirimanMilik(permintaanId, actor, (id) => dal.findPenggantian(id))) ? true : null,
    );
    return isiTroliService.daftar(actor);
  }

  const ganti = (itemId: string, input: PenggantianInput, actor: Actor, permintaanId?: string) =>
    sekali(() => simpanGanti(itemId, input, actor, permintaanId), actor, permintaanId);

  const tarik = (itemId: string, input: PenarikanInput, actor: Actor, permintaanId?: string) =>
    sekali(() => simpanTarik(itemId, input, actor, permintaanId), actor, permintaanId);

  return { ganti, tarik };
}

export const penggantianTroliService = makePenggantianTroliService();
