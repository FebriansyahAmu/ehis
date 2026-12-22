"use client";

import { CircleQuestionMark, FileText } from "lucide-react";
import { getPoli } from "@/lib/antrean/onsiteMock";
import type { Dasar } from "@/lib/antrean/apm/rencana";
import { KartuPilihan } from "../KartuPilihan";
import { Layar } from "../Layar";

/** Hanya muncul bila pasien BPJS punya lebih dari satu rujukan yang masih berlaku. */
export function LayarRujukan({ daftar, pilihan, onPilih, onKembali, onMulaiLagi }: {
  daftar: readonly Dasar[];
  pilihan: Dasar | null;
  /** null = rujukan pasien tidak ada di daftar. */
  onPilih: (r: Dasar | null) => void;
  onKembali: () => void;
  onMulaiLagi: () => void;
}) {
  return (
    <Layar judul="Pilih rujukan untuk hari ini" ket="Poliklinik mengikuti rujukan yang Anda pilih." onKembali={onKembali} onMulaiLagi={onMulaiLagi}>
      <div className="flex flex-col gap-3">
        {daftar.map((r) => (
          <KartuPilihan
            key={r.nomor} judul={getPoli(r.poliKode)?.nama ?? r.poliKode} ikon={FileText} terpilih={pilihan?.nomor === r.nomor} onClick={() => onPilih(r)}
            ket={<>Dari {r.asal}<span className="block tabular-nums">No. {r.nomor}</span></>}
          />
        ))}
        <KartuPilihan judul="Rujukan saya tidak ada di sini" ket="Pilih poliklinik sendiri, lalu ke loket admisi untuk pemeriksaan rujukan" ikon={CircleQuestionMark} onClick={() => onPilih(null)} />
      </div>
    </Layar>
  );
}
