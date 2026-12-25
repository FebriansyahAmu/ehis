import { useCallback, useState } from "react";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { pesanKirim } from "@/hooks/useKirim";
import { semuaHalaman } from "@/lib/api/antrean/antrean";
import { kirimUlangTask, koreksiWaktuTask, listMonitoring } from "@/lib/api/antrean/monitoring";
import type { TaskDTO } from "@/lib/schemas/antrean/antrean";
import type { KirimUlangInput, ModeKirim } from "@/lib/schemas/antrean/monitoring";
import { toast } from "@/lib/ui/toastStore";
import { useAntreanBerkala, type AmbilAntrean } from "../shared/useAntreanBerkala";

const JEDA_MS = 15_000;

export function useMonitoring(tanggal: string) {
  const ambil = useCallback<AmbilAntrean<{ mode: ModeKirim }>>(
    async ({ sejak, signal }) => {
      const { items, mode } = await semuaHalaman((halaman) =>
        listMonitoring({ ...halaman, tanggal, diubahSejak: sejak }, signal),
      );
      return { antrean: items, lain: { mode } };
    },
    [tanggal],
  );
  return useAntreanBerkala(ambil, { jedaMs: JEDA_MS });
}

type Muat = ReturnType<typeof useMonitoring>["muat"];

export function useAksiKirim(muat: Muat) {
  const [sibuk, setSibuk] = useState(false);

  async function kirimUlang(input: KirimUlangInput) {
    if (sibuk) return;
    setSibuk(true);
    try {
      const { dijadwalkan } = await kirimUlangTask(input);
      if (dijadwalkan > 0) toast.success(`${dijadwalkan} task dijadwalkan ulang`, "Dikirim ke BPJS dalam beberapa saat.");
      else toast.info("Tidak ada task yang perlu dikirim ulang", "Statusnya sudah berubah sejak halaman ini dimuat.");
    } catch (e) {
      toast.error("Task belum dijadwalkan ulang", pesanGalat(e));
    }
    await muat("perubahan");
    setSibuk(false);
  }

  async function koreksi(task: TaskDTO, waktu: number, alasan: string): Promise<string | null> {
    try {
      await koreksiWaktuTask(task.id, { waktu: new Date(waktu).toISOString(), alasan });
    } catch (e) {
      return pesanKirim(e);
    } finally {
      await muat("perubahan");
    }
    toast.success(
      `Waktu task ${task.taskid} dikoreksi`,
      task.kirim === "tertahan" ? "Dikirim sesudah poli, dokter, dan kode poli BPJS terisi." : "Waktu baru dikirim ke BPJS dalam beberapa saat.",
    );
    return null;
  }

  return { sibuk, kirimUlang, koreksi };
}
