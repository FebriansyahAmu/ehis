import type { Actor } from "@/lib/auth/actor";
import { ringkasPerHari, type IwlManual } from "@/lib/cairan/balans";
import { systemClock, type Clock } from "@/lib/core/clock";
import * as defaultDal from "@/lib/dal/intakeOutput/intakeOutputDal";
import * as penilaianDal from "@/lib/dal/intensif/penilaianIntensifDal";
import * as rawatDal from "@/lib/dal/intensif/rawatDal";
import * as kunjunganDal from "@/lib/dal/kunjunganDal";
import * as observationDal from "@/lib/dal/observationDal";
import { transaction } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import { galatIsian } from "@/lib/errors/galatIsian";
import { galatWaktu } from "@/lib/keperawatan/implementasi/aturanImplementasi";
import type {
  BatalCairanInput, CairanBerjalanDTO, CatatCairanInput, IOEntryDTO, IOTargetDTO, IOTargetInput, IntakeOutputDTO, IwlManualInput,
} from "@/lib/schemas/intakeOutput/intakeOutput";
import { resolveActorNama } from "@/lib/services/actorName";
import { makeDokterPemutus } from "@/lib/services/intensif/dokterPemutus";
import { rangkaiRawat } from "@/lib/services/intensif/rawatIntensif";
import { kirimanMilik, simpanKiriman, tolakTerhapus } from "@/lib/services/kiriman/simpanKiriman";
import { akhirRawatKunjungan } from "@/lib/services/kunjungan/menungguAdmisi";
import { dinasSaat, muatAturanShift } from "@/lib/services/shift/shiftService";
import { parseClientDateTime, rsJamDinding } from "@/lib/time/rsTime";
import { keEntriCairan, keIwlManual, kePengukuran, keTargetCairan } from "./barisCairan";
import { muatCairanBerjalan, rujukAsal } from "./cairanBerjalan";

interface Ketergantungan {
  dal?: typeof defaultDal;
  kunjungan?: Pick<typeof penilaianDal, "kunjungan">;
  rawat?: Pick<typeof rawatDal, "listAsalIgd">;
  observasi?: Pick<typeof observationDal, "suhuDanBerat">;
  dokterSendiri?: ReturnType<typeof makeDokterPemutus>["sendiri"];
  muatBerjalan?: typeof muatCairanBerjalan;
  clock?: Clock;
}

const SUDAH_BATAL = "Catatan cairan ini sudah dibatalkan. Muat ulang untuk melihat yang terbaru.";

const penulis = (actor: Actor) => ({ authorUserId: actor.userId, authorPegawaiId: actor.pegawaiId });

export function makeIntakeOutputService({
  dal = defaultDal, kunjungan: kunjunganIntensif = penilaianDal, rawat = rawatDal, observasi = observationDal,
  dokterSendiri = makeDokterPemutus().sendiri, muatBerjalan = muatCairanBerjalan, clock = systemClock,
}: Ketergantungan = {}) {
  async function rawatPasien(kunjunganId: string) {
    const [kunjungan, asalIgd] = await Promise.all([kunjunganIntensif.kunjungan(kunjunganId), rawat.listAsalIgd([kunjunganId])]);
    if (!kunjungan) throw Errors.notFound("Kunjungan tidak ditemukan");
    const { kunjunganIds, rawat: { mulaiAt } } = rangkaiRawat(kunjungan, asalIgd);
    return { kunjunganIds, mulaiAt, selesaiAt: await akhirRawatKunjungan(kunjungan, clock.now()) };
  }

  async function get(kunjunganId: string, actor: Actor): Promise<IntakeOutputDTO> {
    const { kunjunganIds, mulaiAt, selesaiAt } = await rawatPasien(kunjunganId);
    const [aturan, entri, target, iwl, ukuran, dokter] = await Promise.all([
      muatAturanShift(), dal.listEntries(kunjunganIds), dal.latestTarget(kunjunganIds), dal.listIwl(kunjunganIds),
      observasi.suhuDanBerat(kunjunganIds), dokterSendiri(actor),
    ]);
    return {
      entries: entri.map(keEntriCairan(aturan, kunjunganId)),
      target: target && keTargetCairan(target),
      bolehTarget: dokter !== null,
      pengukuran: ringkasPerHari(ukuran.map(kePengukuran(aturan))),
      iwlManual: iwl.map(keIwlManual),
      aturanShift: aturan,
      masa: { mulai: rsJamDinding(mulaiAt), akhir: selesaiAt && rsJamDinding(selesaiAt) },
    };
  }

  function waktuCatat(tertulis: string | undefined, mulaiAt: Date): Date {
    const kini = clock.now();
    const waktu = tertulis ? parseClientDateTime(tertulis) : kini;
    if (!waktu) throw galatIsian({ waktu: "Jam pencatatan tidak valid" });
    const salah = galatWaktu(waktu, kini, mulaiAt);
    if (salah) throw galatIsian({ waktu: salah });
    return waktu;
  }

  async function kirimanCairan(kunjunganId: string, actor: Actor, permintaanId: string | undefined) {
    const baris = permintaanId ? await dal.entriKiriman(permintaanId, kunjunganId) : [];
    const milik = baris.filter(({ authorUserId }) => authorUserId === actor.userId);
    if (milik.length === 0) return null;
    if (milik.every(({ deletedAt }) => deletedAt)) tolakTerhapus(milik[0], "Catatan cairan");
    return milik;
  }

  async function berjalan(kunjunganId: string): Promise<CairanBerjalanDTO> {
    const { kunjunganIds } = await rawatPasien(kunjunganId);
    return muatBerjalan(kunjunganIds, clock.now());
  }

  function simpanEntri(
    bersama: Omit<defaultDal.CreateEntryData, "tipe" | "kategori" | "subKategori" | "volume">, isi: CatatCairanInput["isi"], kunjunganIds: readonly string[],
  ) {
    const keBaris = (rujukan: ReturnType<typeof rujukAsal>["rujukan"]) => isi.map(({ tipe, kategori, subKategori, volume }, urutan) => ({
      ...bersama, ...(urutan === 0 && { id: bersama.kirimanId }), tipe, kategori, subKategori: subKategori ?? "", volume, ...rujukan[urutan],
    }));
    if (!isi.some((baris) => baris.tipe === "intake" && baris.asal)) return dal.createEntries(keBaris([]));
    return transaction(async (tx) => {
      await kunjunganDal.kunci(bersama.kunjunganId, tx);
      const { galat, rujukan } = rujukAsal(isi, bersama.waktu, await muatBerjalan(kunjunganIds, clock.now(), tx));
      if (Object.keys(galat).length > 0) throw galatIsian(galat);
      return dal.createEntries(keBaris(rujukan), tx);
    });
  }

  async function catat(kunjunganId: string, { waktu: tertulis, catatan, isi }: CatatCairanInput, actor: Actor, permintaanId?: string): Promise<IOEntryDTO[]> {
    const [{ kunjunganIds, mulaiAt }, aturan] = await Promise.all([rawatPasien(kunjunganId), muatAturanShift()]);
    const baris = await simpanKiriman(
      async () => {
        const waktu = waktuCatat(tertulis, mulaiAt);
        const bersama = {
          kunjunganId, kirimanId: permintaanId, waktu, shift: dinasSaat(aturan, waktu).shift, catatan: catatan ?? "",
          pencatat: await resolveActorNama(actor), ...penulis(actor),
        };
        return simpanEntri(bersama, isi, kunjunganIds);
      },
      () => kirimanCairan(kunjunganId, actor, permintaanId),
    );
    return baris.map(keEntriCairan(aturan, kunjunganId));
  }

  async function entriAda(kunjunganId: string, itemId: string) {
    const entri = await dal.findEntry(itemId, kunjunganId);
    if (!entri) throw Errors.notFound("Catatan cairan tidak ditemukan");
    return entri;
  }

  async function batalkan(kunjunganId: string, itemId: string, { alasan }: BatalCairanInput, actor: Actor): Promise<IOEntryDTO> {
    const [{ deletedAt, deletedUserId, alasanHapus }, aturan] = await Promise.all([entriAda(kunjunganId, itemId), muatAturanShift()]);
    const kirimanUlang = deletedAt !== null && deletedUserId === actor.userId && alasanHapus === alasan;
    if (!kirimanUlang) {
      const cap = { deletedAt: clock.now(), deletedOleh: await resolveActorNama(actor), deletedUserId: actor.userId, alasanHapus: alasan };
      if (!(await dal.batalkanEntry(itemId, kunjunganId, cap))) throw Errors.conflict(SUDAH_BATAL);
    }
    return keEntriCairan(aturan, kunjunganId)(await entriAda(kunjunganId, itemId));
  }

  async function setTarget(kunjunganId: string, input: IOTargetInput, actor: Actor, permintaanId?: string): Promise<IOTargetDTO> {
    const [dokter] = await Promise.all([dokterSendiri(actor), rawatPasien(kunjunganId)]);
    if (!dokter) throw Errors.forbidden("Batas dan target cairan hanya bisa ditetapkan dokter dari akunnya sendiri");
    return keTargetCairan(await simpanKiriman(
      () => dal.createTarget({
        id: permintaanId,
        kunjunganId,
        restriksiIntake: input.restriksiIntake,
        targetBalance: input.targetBalance,
        catatan: input.catatan ?? "",
        updatedBy: dokter.nama,
        ...penulis(actor),
      }),
      () => kirimanMilik(permintaanId, actor, (id) => dal.targetKiriman(id, kunjunganId)),
    ));
  }

  async function setIwl(kunjunganId: string, input: IwlManualInput, actor: Actor, permintaanId?: string): Promise<IwlManual> {
    const [{ mulaiAt }, aturan] = await Promise.all([rawatPasien(kunjunganId), muatAturanShift()]);
    const awal = dinasSaat(aturan, mulaiAt).tanggal;
    if (input.tanggal < awal || input.tanggal > dinasSaat(aturan, clock.now()).tanggal) throw Errors.validation("Tanggal IWL di luar masa rawat");
    return keIwlManual(await simpanKiriman(
      async () => dal.createIwl({ id: permintaanId, kunjunganId, ...input, pencatat: await resolveActorNama(actor), ...penulis(actor) }),
      () => kirimanMilik(permintaanId, actor, (id) => dal.iwlKiriman(id, kunjunganId)),
    ));
  }

  return { get, berjalan, catat, batalkan, setTarget, setIwl };
}

export const intakeOutputService = makeIntakeOutputService();
