import { hariIni, kunciTanggal, tanggalDb } from "@/lib/antrean/aturan/tanggal";
import { periksaWaktu } from "@/lib/antrean/aturan/waktuTask";
import type { Actor } from "@/lib/auth/actor";
import { getBpjsConfig } from "@/lib/bpjs/server/config";
import { systemClock, type Clock } from "@/lib/core/clock";
import * as antreanDal from "@/lib/dal/antrean/antreanDal";
import * as riwayatDal from "@/lib/dal/antrean/riwayatDal";
import * as taskDal from "@/lib/dal/antrean/taskDal";
import { transaction } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import type {
  KirimUlangDTO,
  KirimUlangInput,
  KoreksiWaktuInput,
  ModeKirim,
  MonitoringQuery,
} from "@/lib/schemas/antrean/monitoring";
import type { JenisPasien, TaskId } from "@/lib/schemas/antrean/nilai";
import { toAntreanDTO } from "./antreanMapper";
import { pelakuDari } from "./pelaku";

export interface HalamanMonitoring {
  items: AntreanDTO[];
  cursor: string | null;
  mode: ModeKirim;
}

export function makeMonitoringAntreanService(deps: { clock?: Clock } = {}) {
  const clock = deps.clock ?? systemClock;

  async function list({ tanggal, ...halaman }: MonitoringQuery): Promise<HalamanMonitoring> {
    const { items, nextCursor } = await antreanDal.list({
      ...halaman,
      tanggal: tanggalDb(tanggal ?? hariIni(clock.now())),
      adaTask: true,
    });
    return { items: items.map(toAntreanDTO), cursor: nextCursor, mode: getBpjsConfig().mode };
  }

  async function koreksiWaktu(taskId: string, input: KoreksiWaktuInput, actor: Actor): Promise<void> {
    const task = await taskDal.findById(taskId);
    if (!task) throw Errors.notFound("Task tidak ditemukan");
    if (task.kirim === "diproses") throw Errors.forbiddenState("Task sedang dikirim ke BPJS. Coba sebentar lagi");
    const kini = clock.now();
    const urutan = {
      jenisPasien: task.antrean.jenisPasien as JenisPasien,
      tasks: task.antrean.tasks.map((t) => ({ taskid: t.taskid as TaskId, waktu: t.waktu.getTime() })),
    };
    const hasil = periksaWaktu(urutan, task.taskid as TaskId, new Date(input.waktu).getTime(), kini.getTime());
    if (!hasil.ok) throw Errors.validation(hasil.error);
    const waktu = new Date(hasil.waktu);
    const tanggal = kunciTanggal(task.antrean.tanggal);
    if (hariIni(waktu) !== tanggal) throw Errors.validation(`Waktu harus pada tanggal antrean, ${tanggal}`);

    const pelaku = await pelakuDari(actor);
    await transaction(async (tx) => {
      if (!(await taskDal.koreksiWaktu(taskId, task.waktu, waktu, kini, tx))) throw Errors.conflictVersion();
      await riwayatDal.create(
        {
          antreanId: task.antreanId,
          aksi: "koreksiWaktu",
          keterangan: input.alasan,
          data: { taskid: task.taskid, lama: task.waktu.toISOString(), baru: waktu.toISOString() },
          oleh: pelaku.nama,
          olehUserId: pelaku.userId,
          waktu: kini,
        },
        tx,
      );
    });
  }

  async function kirimUlang({ tanggal, taskIds }: KirimUlangInput): Promise<KirimUlangDTO> {
    const kini = clock.now();
    const kunci = tanggal ?? (taskIds ? undefined : hariIni(kini));
    const saring = { tanggal: kunci ? tanggalDb(kunci) : undefined, taskIds };
    return { dijadwalkan: await taskDal.jadwalkanUlang(saring, kini) };
  }

  return { list, koreksiWaktu, kirimUlang };
}

export const monitoringAntreanService = makeMonitoringAntreanService();
