"use client";

// Siklus "Selesaikan Kunjungan" bersama shell rekam medis IGD & RI:
//   Selesaikan (disposisi baru + kunci) → Batal Selesai (koreksi | ubah data kepulangan) →
//   Selesaikan Kembali (koreksi: kunci ulang LANGSUNG dengan disposisi & waktu keluar lama).
// Server sudah mendukung kunci ulang tanpa disposisi (`complete` tanpa `disposisi` = pakai
// disposisi terakhir & `selesaiAt` lama) — dipakai juga RJ. Disposisi terakhir dimuat di sini
// sekali per versi kunjungan, lalu dibagikan ke dialog & tab Pasien Pulang.

import { useEffect, useState } from "react";
import { toast } from "@/lib/ui/toastStore";
import { ApiError } from "@/lib/api/client";
import { getKunjungan, transitionKunjungan, type KunjunganDTO } from "@/lib/api/kunjungan";
import { getDisposisi } from "@/lib/api/disposisi/disposisi";
import type { DisposisiInput, DisposisiDTO } from "@/lib/schemas/disposisi/disposisi";
import { localInputToIso } from "@/lib/time/localTime";
import type { ReopenMode, SelesaiInfo } from "./selesaiShared";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

interface Life {
  status: string;
  version: number;
  locked: boolean;
  selesaiAt: string | null;
  diterimaAt: string | null;
  disposisi: string | null;
}

const lifeFrom = (k: KunjunganDTO): Life => ({
  status: k.status,
  version: k.version,
  locked: !!k.lockedAt,
  selesaiAt: k.selesaiAt,
  diterimaAt: k.dilayaniAt,
  disposisi: k.disposisi,
});

/** Pasien demo: disposisi lokal agar ringkasan tetap tampil (tak tersimpan). */
function demoDto(d: DisposisiInput, waktu: string): DisposisiDTO {
  const iso = localInputToIso(waktu) ?? new Date().toISOString();
  return {
    id: "demo",
    jenis: d.jenis,
    waktuKeluar: iso,
    dokter: d.dokter ?? "",
    kondisiUmum: d.kondisiUmum,
    diagnosaKeluar: d.diagnosaKeluar ?? [],
    instruksi: d.instruksi ?? "",
    catatan: d.catatan,
    pemeriksa: d.dokter ?? "",
    createdAt: iso,
  };
}

export function useSelesaiKunjungan({
  kunjunganId,
  initialKunjungan,
  pesanSelesai = "Rekam medis terkunci",
  afterComplete,
}: {
  kunjunganId: string;
  initialKunjungan?: KunjunganDTO;
  pesanSelesai?: string;
  /** Sesudah complete / kunci ulang berhasil (mis. RI: toast pengiriman tanggal pulang SEP). */
  afterComplete?: (k: KunjunganDTO) => void;
}) {
  const isPersisted = UUID_RE.test(kunjunganId);
  const [life, setLife] = useState<Life>(() =>
    initialKunjungan
      ? lifeFrom(initialKunjungan)
      : { status: "InService", version: 0, locked: false, selesaiAt: null, diterimaAt: null, disposisi: null },
  );
  const [disposisi, setDisposisi] = useState<DisposisiDTO | null>(null);

  // Lifecycle (bila resolver tak memberi).
  useEffect(() => {
    if (!isPersisted || initialKunjungan) return;
    const ac = new AbortController();
    getKunjungan(kunjunganId, ac.signal)
      .then((k) => setLife(lifeFrom(k)))
      .catch(() => { /* abaikan — fallback lifecycle bawaan */ });
    return () => ac.abort();
  }, [isPersisted, initialKunjungan, kunjunganId]);

  // Disposisi terakhir — dimuat ulang tiap versi kunjungan berubah (selesai/batal/kunci ulang).
  useEffect(() => {
    if (!isPersisted || !life.disposisi) return;
    const ac = new AbortController();
    getDisposisi(kunjunganId, ac.signal)
      .then((d) => { if (!ac.signal.aborted) setDisposisi(d); })
      .catch(() => { /* gagal muat → ringkasan tak tampil; alur tetap jalan */ });
    return () => ac.abort();
  }, [isPersisted, kunjunganId, life.version, life.disposisi]);

  /** Dibuka untuk koreksi: tak terkunci, tapi waktu keluar & disposisi lama masih berlaku. */
  const bisaKunciUlang =
    !life.locked && life.status === "InService" && !!life.selesaiAt && !!life.disposisi;

  // Selesaikan dengan disposisi BARU. Throw saat gagal → form/dialog pemanggil tetap terbuka.
  async function complete(input: DisposisiInput, waktuSelesai: string) {
    if (!isPersisted) {
      const dto = demoDto(input, waktuSelesai);
      setDisposisi(dto);
      setLife((l) => ({ ...l, status: "Completed", locked: true, selesaiAt: dto.waktuKeluar, disposisi: input.jenis }));
      toast.info("Pasien demo — penyelesaian tidak tersimpan ke database");
      return;
    }
    try {
      const k = await transitionKunjungan(kunjunganId, "complete", life.version, { waktuSelesai, disposisi: input });
      setLife(lifeFrom(k));
      toast.success("Kunjungan diselesaikan", pesanSelesai);
      afterComplete?.(k);
    } catch (e) {
      toast.error("Gagal menyelesaikan kunjungan", e instanceof ApiError ? e.message : undefined);
      throw e;
    }
  }

  // Selesaikan kembali (koreksi): kunci ulang dengan disposisi & waktu keluar yang sudah tercatat.
  async function relock() {
    if (!isPersisted) {
      setLife((l) => ({ ...l, status: "Completed", locked: true }));
      toast.info("Pasien demo — perubahan tidak tersimpan");
      return;
    }
    try {
      const k = await transitionKunjungan(kunjunganId, "complete", life.version, {});
      setLife(lifeFrom(k));
      toast.success("Kunjungan diselesaikan kembali", "Data kepulangan dipertahankan · rekam medis terkunci");
      afterComplete?.(k);
    } catch (e) {
      toast.error("Gagal menyelesaikan kembali", e instanceof ApiError ? e.message : undefined);
      throw e;
    }
  }

  // Batal Selesai. "ubah-pulang" mengosongkan waktu keluar (ditetapkan ulang saat selesai lagi);
  // waktu selesai pertama tetap tersimpan sebagai jejak audit di kedua mode.
  async function reopen(mode: ReopenMode, alasan: string, konfirmasiKlaim: boolean) {
    if (!isPersisted) {
      setLife((l) => ({
        ...l,
        status: "InService",
        locked: false,
        selesaiAt: mode === "ubah-pulang" ? null : l.selesaiAt,
      }));
      toast.info("Pasien demo — perubahan tidak tersimpan");
      return;
    }
    try {
      const k = await transitionKunjungan(kunjunganId, "reopen", life.version, {
        alasanReopen: alasan.trim() || undefined,
        resetSelesai: mode === "ubah-pulang",
        konfirmasiKlaim,
      });
      setLife(lifeFrom(k));
      toast.success(
        "Penyelesaian dibatalkan",
        mode === "ubah-pulang"
          ? "Tetapkan data kepulangan baru saat menyelesaikan lagi"
          : "Perbaiki rekam medis, lalu tekan Selesaikan Kembali — data kepulangan tidak perlu diisi ulang",
      );
    } catch (e) {
      toast.error("Gagal membatalkan penyelesaian", e instanceof ApiError ? e.message : undefined);
      throw e;
    }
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
