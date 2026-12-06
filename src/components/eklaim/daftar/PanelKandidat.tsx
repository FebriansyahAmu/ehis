"use client";

// Panel "Belum diklaim" (C-A01): kunjungan JKN ber-SEP yang belum punya klaim di E-Klaim, terurut
// tenggat pengajuan terdekat. Saringan = kesiapan (gerbang buat klaim, EKL-FR-F1) + jenis rawat + cari.
// Angka di tiap opsi saringan dihitung dari data yang sudah dimuat. Daftar sudah disaring SERVER per bulan
// layanan (kartu Periode); keadaan kosong & pencarian kosong menawarkan "semua bulan".
// Komponen shadcn: Card · Button (SegmenFilter) · Input (KolomSaring) · Skeleton · Empty.

import { useId, useState } from "react";
import { FileCheck2, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { KepalaKartu, KerangkaDaftar, KosongData, SaringKosong } from "@/components/bpjs/shared/daftarUi";
import type { JenisRawat, KandidatDTO } from "@/lib/schemas/eklaim/klaim";
import { angka } from "../shared/klaimLabel";
import { KARTU, KolomSaring, SegmenFilter } from "../shared/klaimUi";
import TabelKandidat from "./TabelKandidat";
import type { PeriodePanel } from "./periodeTampil";

type SaringSiap = "semua" | "siap" | "belum";
type SaringRawat = "semua" | JenisRawat;

function cocokCari(k: KandidatDTO, q: string): boolean {
  const s = q.trim().toLowerCase();
  if (!s) return true;
  return [k.pasien.nama, k.pasien.noRm, k.noSep, k.dpjp ?? ""].some((v) => v.toLowerCase().includes(s));
}

const cocokSiap = (k: KandidatDTO, s: SaringSiap) => s === "semua" || (s === "siap" ? k.kesiapan.bisaDibuat : !k.kesiapan.bisaDibuat);
const cocokRawat = (k: KandidatDTO, r: SaringRawat) => r === "semua" || k.jenisRawat === r;

export default function PanelKandidat({
  siap,
  items,
  qAwal,
  periode,
  bolehBuat,
  onBuat,
}: {
  siap: boolean;
  items: readonly KandidatDTO[];
  qAwal: string;
  periode: PeriodePanel | null;
  bolehBuat: boolean;
  onBuat: (k: KandidatDTO) => void;
}) {
  const id = useId();
  const [q, setQ] = useState(qAwal);
  const [kesiapan, setKesiapan] = useState<SaringSiap>("semua");
  const [rawat, setRawat] = useState<SaringRawat>("semua");

  const dalamRawat = items.filter((k) => cocokRawat(k, rawat) && cocokCari(k, q));
  const tersaring = dalamRawat.filter((k) => cocokSiap(k, kesiapan));
  const reset = () => {
    setQ("");
    setKesiapan("semua");
    setRawat("semua");
  };

  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-3 py-4">
        <KepalaKartu
          judulId={`${id}-judul`}
          judul="Belum diklaim"
          deskripsi="Kunjungan JKN ber-SEP yang belum dibuat klaimnya — tenggat pengajuan terdekat di atas"
        />

        {!siap ? (
          <div className="px-4">
            <KerangkaDaftar baris={5} tinggi="h-14" />
          </div>
        ) : items.length === 0 ? (
          <KosongData
            ikon={FileCheck2}
            judul={periode ? `Semua kunjungan JKN ${periode.label} sudah diklaim` : "Semua kunjungan JKN sudah diklaim"}
            deskripsi="Kunjungan ber-SEP yang selesai dilayani akan muncul di sini sampai klaimnya dibuat."
          >
            {periode && (
              <Button type="button" variant="ghost" size="xs" onClick={periode.onSemua} className="text-teal-800">
                <Layers aria-hidden="true" />
                Lihat semua bulan
              </Button>
            )}
          </KosongData>
        ) : (
          <>
            <search aria-label="Cari dan saring kunjungan belum diklaim" className="flex flex-col gap-2 px-4">
              <KolomSaring
                id={`${id}-cari`}
                value={q}
                onChange={setQ}
                label="Cari kunjungan belum diklaim"
                placeholder="Cari nama, No. RM, No. SEP, atau DPJP…"
              />
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <SegmenFilter
                  label="Saring kesiapan"
                  value={kesiapan}
                  onChange={setKesiapan}
                  opsi={[
                    { value: "semua", label: "Semua", jumlah: dalamRawat.length },
                    { value: "siap", label: "Siap dibuat", jumlah: dalamRawat.filter((k) => k.kesiapan.bisaDibuat).length },
                    { value: "belum", label: "Syarat kurang", jumlah: dalamRawat.filter((k) => !k.kesiapan.bisaDibuat).length },
                  ]}
                />
                <SegmenFilter
                  label="Saring jenis rawat"
                  value={rawat}
                  onChange={setRawat}
                  opsi={[
                    { value: "semua", label: "Semua rawat" },
                    { value: "RI", label: "Rawat inap" },
                    { value: "RJ", label: "Rawat jalan" },
                  ]}
                />
              </div>
            </search>

            <p role="status" className="px-4 text-[11px] text-muted-foreground tabular-nums">
              {tersaring.length === items.length
                ? `${angka(items.length)} kunjungan`
                : `${angka(tersaring.length)} dari ${angka(items.length)} kunjungan`}
            </p>

            {tersaring.length === 0 ? (
              <SaringKosong
                pesan={
                  <>
                    Tidak ada kunjungan yang cocok dengan pencarian atau saringan ini
                    {periode ? ` di ${periode.label}.` : "."}
                    {periode && q.trim() && (
                      <Button type="button" variant="link" size="xs" onClick={periode.onSemua} className="ml-1 h-auto px-0 text-teal-800">
                        Cari di semua bulan
                      </Button>
                    )}
                  </>
                }
                onReset={reset}
              />
            ) : (
              <div className="px-2">
                <TabelKandidat
                  rows={tersaring}
                  caption="Kunjungan JKN belum diklaim, tenggat pengajuan terdekat dulu"
                  onBuat={onBuat}
                  bolehBuat={bolehBuat}
                />
              </div>
            )}
          </>
        )}
      </section>
    </Card>
  );
}
