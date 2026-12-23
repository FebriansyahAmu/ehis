"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { ApiError } from "@/lib/api/client";
import { panggilanBaru } from "@/lib/antrean/display/panggilan";
import { sambungkanSiaran, type SumberSiaran } from "@/lib/antrean/display/siaran";
import type { DisplayDTO, PanggilanDTO } from "@/lib/schemas/antrean/display";

function pesanPutus(galat: unknown): string {
  const ditolak = galat instanceof ApiError && (galat.status === 401 || galat.status === 403);
  return ditolak
    ? "Sesi layar ini berakhir. Masuk lagi untuk menampilkan panggilan."
    : "Sambungan ke server terputus. Panggilan terbaru belum tampil.";
}

export function useSiaranDisplay(sumber: SumberSiaran | null, onPanggilan: (baru: PanggilanDTO[]) => void) {
  const [isi, setIsi] = useState<DisplayDTO | null>(null);
  const [putus, setPutus] = useState<string | null>(null);
  const sudah = useRef<ReadonlySet<string> | null>(null);

  const terima = useEffectEvent((baru: DisplayDTO) => {
    const belumDiumumkan = sudah.current ? panggilanBaru(sudah.current, baru) : [];
    sudah.current = new Set(baru.panggilan.map((p) => p.id));
    setIsi(baru);
    setPutus(null);
    if (belumDiumumkan.length > 0) onPanggilan(belumDiumumkan);
  });

  useEffect(() => {
    if (!sumber) return;
    sudah.current = null;
    return sambungkanSiaran(
      { onIsi: (baru) => terima(baru), onPutus: (galat) => setPutus(pesanPutus(galat)) },
      sumber,
    );
  }, [sumber]);

  return { isi, putus };
}
