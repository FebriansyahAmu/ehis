"use client";

// Konfirmasi "Buat klaim" (C-A03). Membuat klaim = tindakan ke sistem luar: E-Klaim menerima new_claim untuk
// SEP ini lalu set_claim_data dari data EHIS. Dialog menyebut apa yang dikirim (episode, tanggal, kelas,
// tarif RS) dan syarat final yang masih kurang, supaya koder tahu sebelum menekan tombol.
// Dua langkah yang terjadi di E-Klaim ditampilkan berurutan (daftarkan SEP → kirim data klaim).
// Galat ditampilkan di dalam dialog (dialog tetap terbuka); sukses → klaim tampil & disorot di tab Klaim.
// Komponen shadcn: Dialog · Button · Alert (GalatSederhana).

import { useState, type ReactNode } from "react";
import { FilePlus2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { buatKlaim } from "@/lib/api/eklaim/klaim";
import type { KandidatDTO, KlaimDetailDTO } from "@/lib/schemas/eklaim/klaim";
import { SYARAT_LABEL, lamaRawat, rp, waktu } from "../shared/klaimLabel";
import { EpisodeRangkai, GalatSederhana, JenisRawatBadge, pesanGalat } from "../shared/klaimUi";

function Baris({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[8.5rem_1fr] gap-2 py-1.5 text-xs">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="min-w-0 tabular-nums">{children}</dd>
    </div>
  );
}

export default function BuatKlaimDialog({
  kandidat,
  modeContoh,
  onTutup,
  onBerhasil,
}: {
  kandidat: KandidatDTO | null;
  modeContoh: boolean;
  onTutup: () => void;
  onBerhasil: (k: KlaimDetailDTO) => void;
}) {
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  const tutup = (buka: boolean) => {
    if (buka || proses) return;
    setGalat(null);
    onTutup();
  };

  const kirim = async () => {
    if (!kandidat || proses) return;
    setProses(true);
    setGalat(null);
    try {
      const k = await buatKlaim(kandidat.kunjunganId);
      onBerhasil(k);
    } catch (e) {
      setGalat(pesanGalat(e));
    } finally {
      setProses(false);
    }
  };

  const k = kandidat;
  const catatanFinal = k?.kesiapan.syarat.filter((s) => s.menghalangi === "final_klaim" && (s.status === "kurang" || s.status === "peringatan")) ?? [];
  const los = k ? lamaRawat(k.masukAt, k.pulangAt) : null;

  return (
    <Dialog open={k !== null} onOpenChange={tutup}>
      <DialogContent data-accent="teal" className="max-h-[calc(100dvh-2rem)] gap-4 overflow-y-auto overscroll-contain sm:max-w-md">
        {k && (
          <>
            <DialogHeader className="gap-1.5">
              <span aria-hidden="true" className="mb-1 flex size-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
                <FilePlus2 className="size-4" />
              </span>
              <DialogTitle className="text-sm">Buat klaim untuk {k.pasien.nama}?</DialogTitle>
              <DialogDescription className="text-xs">
                EHIS membuat klaim di E-Klaim untuk SEP ini, lalu mengirim data klaim dari rekam medis dan invoice
                Final. Koding dan grouping iDRG dilakukan sesudahnya.
              </DialogDescription>
            </DialogHeader>

            <dl className="divide-y divide-slate-100 rounded-lg bg-slate-50 px-3 py-1">
              <Baris label="No. SEP">{k.noSep}</Baris>
              <Baris label="Jenis rawat">
                <span className="flex flex-wrap items-center gap-1.5">
                  <JenisRawatBadge jenis={k.jenisRawat} />
                  <EpisodeRangkai episode={k.episode} />
                </span>
              </Baris>
              <Baris label="Masuk – pulang">
                {waktu(k.masukAt)} – {k.pulangAt ? waktu(k.pulangAt) : "—"}
                {los !== null && <span className="text-muted-foreground"> · {los} hari</span>}
              </Baris>
              <Baris label="Kelas hak">{k.jenisRawat === "RI" ? `Kelas ${k.kelasHak}` : "Rawat jalan"}</Baris>
              <Baris label="Tarif RS (bruto)">{rp(k.tarifRsBruto)}</Baris>
            </dl>

            <ol aria-label="Yang dilakukan di E-Klaim" className="flex flex-col gap-1.5 text-xs">
              {[
                ["Daftarkan SEP sebagai klaim baru", "Identitas pasien & No. SEP"],
                ["Kirim data klaim", "Tanggal, kelas, tarif RS 18 kategori, DPJP, NIK koder"],
              ].map(([judul, ket], i) => (
                <li key={judul} className="flex items-start gap-2">
                  <span
                    aria-hidden="true"
                    className="mt-px flex size-4 shrink-0 items-center justify-center rounded-full bg-teal-600 text-[10px] font-semibold text-white tabular-nums"
                  >
                    {i + 1}
                  </span>
                  <span className="flex flex-col">
                    <span className="font-medium">{judul}</span>
                    <span className="text-[11px] text-muted-foreground">{ket}</span>
                  </span>
                </li>
              ))}
            </ol>

            {catatanFinal.length > 0 && (
              <div className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
                <p className="font-semibold">Belum menghalangi pembuatan, tetapi perlu dilengkapi sebelum final:</p>
                <ul className="mt-1 list-disc pl-4">
                  {catatanFinal.map((s) => (
                    <li key={s.kode}>
                      {SYARAT_LABEL[s.kode]} — {s.keterangan.toLowerCase()}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {modeContoh && (
              <p className="text-[11px] text-muted-foreground">
                Mode data contoh: klaim hanya dibuat di data contoh browser ini, tidak dikirim ke server E-Klaim.
              </p>
            )}

            {galat && <GalatSederhana judul="Klaim gagal dibuat" pesan={galat} />}

            <DialogFooter>
              <Button type="button" variant="outline" size="sm" onClick={() => tutup(false)} aria-disabled={proses} className="aria-disabled:opacity-50">
                Batal
              </Button>
              <Button type="button" size="sm" onClick={kirim} aria-disabled={proses} className="aria-disabled:cursor-wait">
                {proses ? <Spinner className="size-3.5" aria-label="Sedang membuat klaim" /> : <FilePlus2 aria-hidden="true" />}
                {proses ? "Membuat klaim…" : "Buat klaim"}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
