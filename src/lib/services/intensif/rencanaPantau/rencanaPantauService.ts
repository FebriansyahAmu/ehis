import type { Actor } from "@/lib/auth/actor";
import { systemClock, type Clock } from "@/lib/core/clock";
import * as penilaianDal from "@/lib/dal/intensif/penilaianIntensifDal";
import * as rawatDal from "@/lib/dal/intensif/rawatDal";
import * as dal from "@/lib/dal/intensif/rencanaPantauDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import { transaction, type Tx } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { galatIsian } from "@/lib/errors/galatIsian";
import { tolakKembar } from "@/lib/errors/unik";
import { jedaBerlaku, tulisJeda } from "@/lib/intensif/rencana/jeda";
import { periksaRencana } from "@/lib/intensif/rencana/periksa";
import { TANPA_SASARAN } from "@/lib/intensif/rencana/sasaran";
import { ruangIntensif, type JenisIntensif } from "@/lib/ruangan/jenisRuangan";
import type { DokterTercatat } from "@/lib/schemas/batasTerapi/batasTerapi";
import type {
  KembalikanRencanaInput, KeadaanRencanaDTO, PercepatRencanaInput, RencanaPantauDTO, SimpanRencanaInput, TetapkanRencanaInput,
} from "@/lib/schemas/intensif/rencanaPantau";
import { resolveActorNama } from "@/lib/services/actorName";
import { makeDokterPemutus } from "@/lib/services/intensif/dokterPemutus";
import { rangkaiRawat } from "@/lib/services/intensif/rawatIntensif";
import { kirimanMilik, simpanKiriman } from "@/lib/services/kiriman/simpanKiriman";
import { petugasKlinis } from "@/lib/services/petugasKedua/petugasKlinis";
import { keKolomSasaran, keRencana, keRencanaDTO, type Rencana } from "./barisRencana";
import { susunKeadaanRencana } from "./keadaanRencana";

interface Konteks {
  jenis: JenisIntensif;
  berlaku: Rencana | null;
  beroksigen: boolean;
}

const pemutus = makeDokterPemutus();

const BERUBAH = "Rencananya baru saja diubah petugas lain. Muat ulang, lalu periksa lagi.";

const atauNull = (isi: string): string | null => isi || null;

const bagianDokter = (rencana: Rencana | null) => ({
  jedaMenit: rencana?.jedaMenit ?? null,
  ...keKolomSasaran(rencana?.sasaran ?? TANPA_SASARAN),
  catatan: rencana?.catatan ?? null,
  dokter: rencana?.dokter ?? null,
  dokterPegawaiId: rencana?.dokterPegawaiId ?? null,
});

function susunTetapkan({ jedaMenit, sasaran, catatan }: TetapkanRencanaInput, dokter: DokterTercatat, { berlaku, beroksigen }: Konteks) {
  const salah = periksaRencana({ jedaMenit, sasaran }, { beroksigen, adaRencana: berlaku !== null });
  if (Object.keys(salah).length > 0) throw galatIsian(salah);
  const spo2 = beroksigen ? berlaku?.sasaran.spo2 ?? null : sasaran.spo2;
  return { jedaMenit, ...keKolomSasaran({ ...sasaran, spo2 }), catatan: atauNull(catatan), dokter: dokter.nama, dokterPegawaiId: dokter.pegawaiId };
}

function susunPercepat({ jedaMenit, alasan }: PercepatRencanaInput, { jenis, berlaku }: Konteks) {
  const batas = jedaBerlaku(jenis, berlaku).jedaMenit;
  if (jedaMenit >= batas) throw galatIsian({ jedaMenit: `Pilih yang lebih sering dari ${tulisJeda(batas)}` });
  return { ...bagianDokter(berlaku), jedaPerawatMenit: jedaMenit, alasan };
}

function susunKembalikan({ alasan }: KembalikanRencanaInput, { berlaku }: Konteks) {
  if (berlaku?.jedaPerawatMenit == null) throw Errors.conflict(BERUBAH);
  return { ...bagianDokter(berlaku), alasan };
}

async function hak(actor: Actor): Promise<Pick<KeadaanRencanaDTO, "dokterSendiri" | "bisaMempercepat">> {
  const dokterSendiri = await pemutus.sendiri(actor);
  return { dokterSendiri, bisaMempercepat: dokterSendiri !== null || await petugasKlinis(actor) };
}

async function siapkan(input: SimpanRencanaInput, actor: Actor) {
  const { dokterSendiri, bisaMempercepat } = await hak(actor);
  if (input.aksi === "Tetapkan") {
    if (!dokterSendiri) throw Errors.forbidden("Jeda dan sasaran hanya bisa ditetapkan dokter dari akunnya sendiri");
    return (konteks: Konteks) => susunTetapkan(input, dokterSendiri, konteks);
  }
  if (!bisaMempercepat) throw Errors.forbidden("Jeda pengukuran hanya bisa diubah dokter dan perawat");
  return (konteks: Konteks) => (input.aksi === "Percepat" ? susunPercepat(input, konteks) : susunKembalikan(input, konteks));
}

async function muatKonteks(kunjunganId: string, kini: Date, tx: Tx): Promise<Konteks & { ruanganNama: string }> {
  const kunjungan = await penilaianDal.kunjungan(kunjunganId, tx);
  if (!kunjungan) throw Errors.notFound("Kunjungan tidak ditemukan");
  const ruangan = kunjungan.ruanganId ? await penilaianDal.ruangan(kunjungan.ruanganId, tx) : null;
  if (!ruangan || !ruangIntensif(ruangan.locationType)) throw Errors.forbiddenState("Pasien ini tidak sedang berada di ruangan intensif");
  const jenis = ruangan.locationType;
  const { kunjunganIds, rawat: riwayat } = rangkaiRawat(kunjungan, await rawatDal.listAsalIgd([kunjunganId], tx));
  const rencana = await dal.listRencana(kunjunganIds, tx);
  const oksigen = await dal.listOksigen(kunjunganIds, tx);
  const keadaan = susunKeadaanRencana({ rencana, oksigen, rawat: riwayat, jenis }, kini);
  return { jenis, ruanganNama: ruangan.nama, berlaku: keadaan.berlaku, beroksigen: keadaan.oksigen !== null };
}

async function catat(kunjunganId: string, input: SimpanRencanaInput, actor: Actor, permintaanId: string | undefined, clock: Clock) {
  const [susun, petugas] = await Promise.all([siapkan(input, actor), resolveActorNama(actor)]);
  return transaction(async (tx) => {
    await kunjunganDal.kunci(kunjunganId, tx);
    const kini = clock.now();
    const konteks = await muatKonteks(kunjunganId, kini, tx);
    const menggantikanId = konteks.berlaku?.id ?? null;
    if (menggantikanId !== input.menggantikan) throw Errors.conflict(BERUBAH);
    return tolakKembar(dal.buat({
      ...susun(konteks),
      id: permintaanId,
      kunjunganId,
      aksi: input.aksi,
      menggantikanId,
      ruanganNama: konteks.ruanganNama,
      petugas,
      authorUserId: actor.userId,
      authorPegawaiId: actor.pegawaiId,
      createdAt: kini,
    }, tx), BERUBAH);
  });
}

async function simpan(
  kunjunganId: string, input: SimpanRencanaInput, actor: Actor, permintaanId?: string, clock: Clock = systemClock,
): Promise<RencanaPantauDTO> {
  return keRencanaDTO(keRencana(await simpanKiriman(
    () => catat(kunjunganId, input, actor, permintaanId, clock),
    () => kirimanMilik(permintaanId, actor, (id) => dal.cari(id, kunjunganId)),
  )));
}

export const rencanaPantauService = { hak, simpan };
