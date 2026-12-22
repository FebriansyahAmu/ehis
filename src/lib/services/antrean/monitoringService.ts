import { hariIni, kunciTanggal, tanggalDb } from "@/lib/antrean/aturan/tanggal";
import { periksaWaktu } from "@/lib/antrean/monitorTask";
import type { Actor } from "@/lib/auth/actor";
import { getBpjsConfig } from "@/lib/bpjs/server/config";
import { systemClock, type Clock } from "@/lib/core/clock";
import { listMonitoring } from "@/lib/dal/antrean/antreanDal";
import * as riwayatDal from "@/lib/dal/antrean/riwayatDal";
import * as taskDal from "@/lib/dal/antrean/taskDal";
import { transaction } from "@/lib/db/prisma";
import { Errors } from "@/lib/errors/appError";
import type {
  KirimUlangDTO,
  KirimUlangInput,
  KoreksiWaktuInput,
  MonitoringDTO,
  MonitoringQuery,
} from "@/lib/schemas/antrean/monitoring";
import { KirimTask, type JenisPasien, type TaskId } from "@/lib/schemas/antrean/nilai";
import { toAntreanDTO } from "./antreanMapper";
import { pelakuDari } from "./pelaku";

export function makeMonitoringAntreanService(deps: { clock?: Clock } = {}) {
  const clock = deps.clock ?? systemClock;

  async function ringkas(query: MonitoringQuery): Promise<MonitoringDTO> {
    const tanggal = query.tanggal ?? hariIni(clock.now());
    const antrean = (await listMonitoring(tanggalDb(tanggal))).map(toAntreanDTO);
    const semua = antrean.flatMap((a) => a.tasks);
    const jumlah = Object.fromEntries(
      KirimTask.options.map((k) => [k, semua.filter((t) => t.kirim === k).length]),
    ) as MonitoringDTO["jumlah"];
    return { tanggal, mode: getBpjsConfig().mode, jumlah, antrean };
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

  return { ringkas, koreksiWaktu, kirimUlang };
}

export const monitoringAntreanService = makeMonitoringAntreanService();
