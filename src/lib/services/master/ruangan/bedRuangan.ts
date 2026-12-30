import { assertCan, type Actor } from "@/lib/auth/actor";
import type { Clock } from "@/lib/core/clock";
import * as alokasiAsli from "@/lib/dal/bedAllocationDal";
import type * as ruanganDal from "@/lib/dal/ruanganDal";
import type { Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { tolakKembar } from "@/lib/errors/unik";
import { bedaBed, galatBed } from "@/lib/master/ruangan/bed";
import type { BedInput } from "@/lib/schemas/ruangan";

const IZIN = "master.ruangan";
const KODE_BARU_DIPAKAI = "Salah satu kode bed baru saja dipakai ruangan lain. Periksa kodenya, lalu simpan lagi.";

type Dal = Pick<typeof ruanganDal, "findBedByKode" | "softDeleteBeds" | "lepasKodeBed" | "updateBed" | "createBeds">;
type Alokasi = Pick<typeof alokasiAsli, "bedDipakai" | "ruanganDitempati">;

interface Ruangan {
  id?: string;
  locationType: string;
  kapasitas: number;
}

interface BedTersimpan {
  id: string;
  nama: string;
  kode: string;
  status: string;
}

const MASIH_BERPASIEN =
  "Jenis ruangannya belum bisa diganti, karena masih ada pasien yang dirawat di sini atau akan dipindahkan ke sini.";

const isiBed = ({ nama, kode, status }: BedInput) => ({ nama, kode, status });

function tolakIsian(fields: Record<string, string>): void {
  const [pertama] = Object.values(fields);
  if (pertama) throw Errors.validation(pertama, { fields });
}

export function makeBedRuangan({ dal, clock, alokasi = alokasiAsli }: { dal: Dal; clock: Clock; alokasi?: Alokasi }) {
  async function periksa(ruangan: Ruangan, tersimpan: readonly BedTersimpan[], isian: readonly BedInput[] | undefined, tx: Tx): Promise<void> {
    tolakIsian(galatBed({ ...ruangan, beds: isian ?? tersimpan }));
    if (!isian?.length) return;
    const dipakai = await dal.findBedByKode(isian.map((b) => b.kode), ruangan.id, tx);
    const lokasi = new Map(dipakai.map((b) => [b.kode, b.location.nama]));
    tolakIsian(
      Object.fromEntries(
        isian.flatMap(({ kode }, i) => (lokasi.has(kode) ? [[`beds.${i}.kode`, `Kode ${kode} sudah dipakai di ${lokasi.get(kode)}.`]] : [])),
      ),
    );
  }

  async function pastikanKosong(ruanganId: string, beds: readonly BedTersimpan[], tx: Tx): Promise<void> {
    const dipakai = (await alokasi.ruanganDitempati(ruanganId, tx)) || (await alokasi.bedDipakai(beds.map((b) => b.id), tx)).length > 0;
    if (dipakai) throw Errors.forbiddenState(MASIH_BERPASIEN, { fields: { locationType: MASIH_BERPASIEN } });
  }

  async function hapus(beds: readonly BedTersimpan[], actor: Actor, tx: Tx): Promise<void> {
    if (beds.length === 0) return;
    assertCan(actor, IZIN, "delete");
    const id = beds.map((b) => b.id);
    const dipakai = new Set(await alokasi.bedDipakai(id, tx));
    const tertahan = beds.filter((b) => dipakai.has(b.id)).map((b) => `${b.nama} (${b.kode})`);
    if (tertahan.length > 0) {
      const pesan = `${tertahan.join(", ")} sedang dipakai atau dipesan pasien, jadi belum bisa dihapus.`;
      throw Errors.forbiddenState(pesan, { fields: { beds: pesan } });
    }
    await dal.softDeleteBeds(id, clock.now(), tx);
  }

  async function simpan(locationId: string, tersimpan: readonly BedTersimpan[], isian: readonly BedInput[], actor: Actor, tx: Tx): Promise<void> {
    const { asing, baru, diubah, gantiKode, dihapus } = bedaBed(tersimpan, isian);
    if (asing.length > 0) throw Errors.validation("Salah satu bed bukan milik ruangan ini. Muat ulang halamannya.");
    if (baru.length > 0) assertCan(actor, IZIN, "create");

    await hapus(dihapus, actor, tx);
    if (gantiKode.length > 0) await dal.lepasKodeBed(gantiKode, tx);
    for (const bed of diubah) await tolakKembar(dal.updateBed(bed.id, isiBed(bed), tx), KODE_BARU_DIPAKAI);
    if (baru.length > 0) await tolakKembar(dal.createBeds(baru.map((bed) => ({ locationId, ...isiBed(bed) })), tx), KODE_BARU_DIPAKAI);
  }

  return { periksa, pastikanKosong, simpan };
}
