import { sesudahGagal } from "@/lib/antrean/aturan/kirim";
import { kunciTanggal } from "@/lib/antrean/aturan/tanggal";
import { getBpjsConfig } from "@/lib/bpjs/server/config";
import { BpjsConfigError } from "@/lib/bpjs/server/errors";
import { systemClock, type Clock } from "@/lib/core/clock";
import { decryptPii } from "@/lib/crypto/pii";
import * as defaultAntreanDal from "@/lib/dal/antrean/antreanDal";
import type { AntreanKirimEntity } from "@/lib/dal/antrean/antreanDal";
import * as defaultTaskDal from "@/lib/dal/antrean/taskDal";
import type { TaskJatuhTempo } from "@/lib/dal/antrean/taskDal";
import type { TaskId } from "@/lib/schemas/antrean/nilai";
import * as defaultAntreanRs from "@/lib/services/bpjs/antreanRs";
import type { HasilAntreanRs } from "@/lib/services/bpjs/antreanRs";
import { resolveKodeDpjpBpjs } from "@/lib/services/bpjs/referensiDpjp";
import { susunTambah } from "./payloadTambah";
import { terpakaiPerSlot } from "./slotHariIni";

type Task = AntreanKirimEntity["tasks"][number];

const MACET_MS = 5 * 60_000;
const JEDA_KONFIGURASI_MS = 5 * 60_000;
const PANJANG_GALAT = 300;
const SUDAH_TERDAFTAR = "208";
const GAGAL_DI_SERVER: HasilAntreanRs = {
  ok: false,
  kode: null,
  pesan: "Gagal menyiapkan data di server",
  bisaDiulang: true,
};

interface Deps {
  clock?: Clock;
  antreanDal?: Pick<typeof defaultAntreanDal, "findUntukKirim" | "tandaiDidaftarkan">;
  taskDal?: Pick<typeof defaultTaskDal, "ambil" | "simpanHasil" | "listJatuhTempo" | "pulihkanMacet">;
  antreanRs?: Pick<typeof defaultAntreanRs, "tambahAntrean" | "perbaruiWaktu">;
  susun?: typeof susunLengkap;
}

async function susunLengkap(a: AntreanKirimEntity) {
  const kartu = a.pasien?.penjamin.find((p) => p.tipe.startsWith("BPJS_") && p.nomorEnc)?.nomorEnc;
  const terpakai = a.slotId ? await terpakaiPerSlot(kunciTanggal(a.tanggal), [a.slotId]) : null;
  return susunTambah(a, {
    kodeDokter: await resolveKodeDpjpBpjs(a.dokterId),
    nik: a.pasien?.nikEnc ? decryptPii(a.pasien.nikEnc) : "",
    noKartu: kartu ? decryptPii(kartu) : "",
    terpakai: (a.slotId && terpakai?.get(a.slotId)) || { jkn: 0, nonJkn: 0 },
  });
}

export function makeTaskKirimService(deps: Deps = {}) {
  const clock = deps.clock ?? systemClock;
  const antreanDal = deps.antreanDal ?? defaultAntreanDal;
  const taskDal = deps.taskDal ?? defaultTaskDal;
  const antreanRs = deps.antreanRs ?? defaultAntreanRs;
  const susun = deps.susun ?? susunLengkap;

  const pernahDiterima = (t: Task): boolean => t.terkirimAt !== null && t.mode === getBpjsConfig().mode;

  async function pastikanTerdaftar(a: AntreanKirimEntity): Promise<HasilAntreanRs> {
    const { mode } = getBpjsConfig();
    if (a.sumber === "MJKN" || a.didaftarkanMode === mode) return { ok: true };
    const disusun = await susun(a);
    if (!disusun.ok) return { ok: false, kode: null, pesan: disusun.alasan, bisaDiulang: false };
    const hasil = await antreanRs.tambahAntrean(disusun.payload);
    if (!hasil.ok && hasil.kode !== SUDAH_TERDAFTAR) return hasil;
    await antreanDal.tandaiDidaftarkan(a.id, clock.now(), mode);
    return { ok: true };
  }

  async function kirimWaktu(a: AntreanKirimEntity, t: Task): Promise<HasilAntreanRs> {
    const hasil = await antreanRs.perbaruiWaktu({
      kodebooking: a.kodebooking,
      taskid: t.taskid as TaskId,
      waktu: t.waktu.getTime(),
    });
    const jawabanHilang = !hasil.ok && hasil.kode === SUDAH_TERDAFTAR && !pernahDiterima(t);
    return jawabanHilang ? { ok: true } : hasil;
  }

  async function catatHasil(t: Task, hasil: HasilAntreanRs): Promise<void> {
    const kini = clock.now();
    if (hasil.ok) {
      const { mode } = getBpjsConfig();
      await taskDal.simpanHasil(t.id, { kirim: "terkirim", terkirimAt: kini, mode, galat: null });
      return;
    }
    const sesudah = sesudahGagal(t.percobaan, hasil.bisaDiulang, kini);
    const koreksiDitolak = sesudah.kirim === "gagal" && pernahDiterima(t);
    await taskDal.simpanHasil(t.id, {
      ...sesudah,
      kirim: koreksiDitolak ? "terkirim" : sesudah.kirim,
      galat: `${koreksiDitolak ? "Koreksi waktu tidak diterima: " : ""}${hasil.pesan}`.slice(0, PANJANG_GALAT),
    });
  }

  async function tundaKonfigurasi(t: Task): Promise<void> {
    await taskDal.simpanHasil(t.id, {
      kirim: "menunggu",
      jadwalAt: new Date(clock.now().getTime() + JEDA_KONFIGURASI_MS),
      galat: "Koneksi BPJS Antrean belum dikonfigurasi di server",
    });
  }

  async function kirimTask(a: AntreanKirimEntity, t: Task): Promise<HasilAntreanRs> {
    const pendaftaran = await pastikanTerdaftar(a);
    return pendaftaran.ok ? kirimWaktu(a, t) : pendaftaran;
  }

  async function proses({ id, antreanId }: TaskJatuhTempo): Promise<boolean> {
    if (!(await taskDal.ambil(id, clock.now()))) return true;
    const antrean = await antreanDal.findUntukKirim(antreanId);
    const task = antrean?.tasks.find((t) => t.id === id);
    if (!antrean || !task) return true;
    try {
      await catatHasil(task, await kirimTask(antrean, task));
    } catch (e) {
      if (e instanceof BpjsConfigError) {
        await tundaKonfigurasi(task);
        return false;
      }
      console.error(`[antrean-task] ${antrean.kodebooking} task ${task.taskid}: ${(e as Error).name}`);
      await catatHasil(task, GAGAL_DI_SERVER);
    }
    return true;
  }

  async function prosesJatuhTempo(limit: number): Promise<void> {
    const kini = clock.now();
    await taskDal.pulihkanMacet(new Date(kini.getTime() - MACET_MS), kini);
    for (const jatuhTempo of await taskDal.listJatuhTempo(kini, limit)) {
      const bisaLanjut = await proses(jatuhTempo);
      if (!bisaLanjut) return;
    }
  }

  return { prosesJatuhTempo };
}

export const { prosesJatuhTempo } = makeTaskKirimService();
