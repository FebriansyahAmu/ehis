"use client";

import { useEffect, useState } from "react";
import type { KunjunganTerhubung } from "@/components/shared/rekam-medis/useRekamMedis";
import { toast } from "@/lib/ui/toastStore";
import { ApiError } from "@/lib/api/client";
import { transitionKunjungan, type KunjunganDTO } from "@/lib/api/kunjungan";
import { getDisposisi } from "@/lib/api/disposisi/disposisi";
import type { DisposisiInput, DisposisiDTO } from "@/lib/schemas/disposisi/disposisi";
import { localInputToIso } from "@/lib/time/localTime";
import type { ReopenMode, SelesaiInfo } from "./selesaiShared";

interface Life {
  status: string;
  version: number;
  locked: boolean;
  menungguAdmisi: boolean;
  selesaiAt: string | null;
  diterimaAt: string | null;
  disposisi: string | null;
}

const LIFE_DEMO: Life = { status: "InService", version: 0, locked: false, menungguAdmisi: false, selesaiAt: null, diterimaAt: null, disposisi: null };

const lifeFrom = (k: KunjunganDTO): Life => ({
  status: k.status,
  version: k.version,
  locked: !!k.lockedAt,
  menungguAdmisi: k.menungguAdmisi,
  selesaiAt: k.selesaiAt,
  diterimaAt: k.dilayaniAt,
  disposisi: k.disposisi,
});

function demoDto(d: DisposisiInput, waktu: string): DisposisiDTO {
  const iso = localInputToIso(waktu) ?? new Date().toISOString();
  return {
    id: "demo",
    jenis: d.jenis,
    waktuKeluar: iso,
    dokter: "",
    kondisiUmum: d.kondisiUmum,
    diagnosaKeluar: d.diagnosaKeluar ?? [],
    instruksi: d.instruksi ?? "",
    catatan: d.catatan,
    pemeriksa: "",
    createdAt: iso,
  };
}

async function pindahStatus(
  { kunjungan, gantiKunjungan, muat }: KunjunganTerhubung,
  aksi: "complete" | "reopen",
  opsi: Parameters<typeof transitionKunjungan>[3],
  judulGagal: string,
): Promise<KunjunganDTO> {
  try {
    const terbaru = await transitionKunjungan(kunjungan.id, aksi, kunjungan.version, opsi);
    gantiKunjungan(terbaru);
    return terbaru;
  } catch (e) {
    const ditolak = e instanceof ApiError ? e : null;
    toast.error(judulGagal, ditolak?.message);
    if (ditolak?.status === 409) void muat();
    throw e;
  }
}

export function useSelesaiKunjungan({
  kunjunganId,
  terhubung,
  pesanSelesai = "Rekam medis terkunci",
  afterComplete,
}: {
  kunjunganId: string;
  terhubung?: KunjunganTerhubung;
  pesanSelesai?: string;
  afterComplete?: (k: KunjunganDTO) => void;
}) {
  const isPersisted = terhubung !== undefined;
  const [demo, setDemo] = useState(LIFE_DEMO);
  const life = terhubung ? lifeFrom(terhubung.kunjungan) : demo;
  const [disposisi, setDisposisi] = useState<DisposisiDTO | null>(null);

  useEffect(() => {
    if (!isPersisted || !life.disposisi) return;
    const ac = new AbortController();
    getDisposisi(kunjunganId, ac.signal)
      .then((d) => { if (!ac.signal.aborted) setDisposisi(d); })
      .catch(() => undefined);
    return () => ac.abort();
  }, [isPersisted, kunjunganId, life.version, life.disposisi]);

  const bisaKunciUlang =
    !life.locked && life.status === "InService" && !!life.selesaiAt && !!life.disposisi;

  async function complete(input: DisposisiInput, waktuSelesai: string) {
    if (!terhubung) {
      const dto = demoDto(input, waktuSelesai);
      setDisposisi(dto);
      setDemo((l) => ({ ...l, status: "Completed", locked: true, selesaiAt: dto.waktuKeluar, disposisi: input.jenis }));
      toast.info("Pasien demo — penyelesaian tidak tersimpan ke database");
      return;
    }
    const k = await pindahStatus(terhubung, "complete", { waktuSelesai, disposisi: input }, "Gagal menyelesaikan kunjungan");
    toast.success("Kunjungan diselesaikan", pesanSelesai);
    afterComplete?.(k);
  }

  async function relock() {
    if (!terhubung) {
      setDemo((l) => ({ ...l, status: "Completed", locked: true }));
      toast.info("Pasien demo — perubahan tidak tersimpan");
      return;
    }
    const k = await pindahStatus(terhubung, "complete", {}, "Gagal menyelesaikan kembali");
    toast.success("Kunjungan diselesaikan kembali", "Data kepulangan dipertahankan · rekam medis terkunci");
    afterComplete?.(k);
  }

  async function reopen(mode: ReopenMode, alasan: string, konfirmasiKlaim: boolean) {
    const ubahPulang = mode === "ubah-pulang";
    if (!terhubung) {
      setDemo((l) => ({ ...l, status: "InService", locked: false, selesaiAt: ubahPulang ? null : l.selesaiAt }));
      toast.info("Pasien demo — perubahan tidak tersimpan");
      return;
    }
    await pindahStatus(
      terhubung,
      "reopen",
      { alasanReopen: alasan.trim() || undefined, resetSelesai: ubahPulang, konfirmasiKlaim },
      "Gagal membatalkan penyelesaian",
    );
    toast.success(
      "Penyelesaian dibatalkan",
      ubahPulang
        ? "Tetapkan data kepulangan baru saat menyelesaikan lagi"
        : "Perbaiki rekam medis, lalu tekan Selesaikan Kembali — data kepulangan tidak perlu diisi ulang",
    );
  }

  const selesai: SelesaiInfo = {
    disposisi,
    locked: life.locked,
    selesaiAt: life.selesaiAt,
    diterimaAt: life.diterimaAt,
    bisaKunciUlang,
    onRelock: relock,
  };

  return { isPersisted, life, disposisi, bisaKunciUlang, selesai, complete, relock, reopen };
}
