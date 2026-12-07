"use client";

// Daftar berkas klaim tersimpan (C-A26) dengan saringan Semua · Dari RME · Unggahan · Perlu tarik ulang, plus dialog
// konfirmasi hapus. Sesudah hapus, fokus pindah ke judul daftar (item yang fokus sudah hilang).
// Komponen shadcn: Dialog · Button · Spinner · Empty + SegmenFilter (Button aria-pressed).

import { useId, useState } from "react";
import { FolderOpen, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import type { BerkasDTO } from "@/lib/schemas/eklaim/berkas";
import { angka } from "../../shared/klaimLabel";
import { SegmenFilter } from "../../shared/klaimUi";
import { JENIS_INFO } from "./berkasLabel";
import ItemBerkas, { type AksiBerkas } from "./ItemBerkas";

type Saring = "semua" | "rme" | "unggahan" | "berubah";

const KOSONG: Record<Saring, string> = {
  semua: "Tarik dokumen dari rekam medis di atas, atau unggah berkas pendukung.",
  rme: "Belum ada dokumen yang ditarik dari RME atau E-Klaim.",
  unggahan: "Belum ada berkas yang diunggah.",
  berubah: "Semua berkas tarikan sudah memuat data rekam medis terbaru.",
};

const cocok = (b: BerkasDTO, s: Saring) =>
  s === "semua" || (s === "rme" ? b.sumber !== "unggahan" : s === "unggahan" ? b.sumber === "unggahan" : b.berubahDiRme);

export default function DaftarBerkas({
  berkas,
  izinUbah,
  izinHapus,
  terkunci,
  aksi,
  onHapus,
}: {
  berkas: BerkasDTO[];
  izinUbah: boolean;
  izinHapus: boolean;
  /** Klaim terkirim: berkas tidak bisa dihapus. */
  terkunci: boolean;
  aksi: Omit<AksiBerkas, "hapus">;
  /** Null = berhasil; string = pesan galat. */
  onHapus: (b: BerkasDTO) => Promise<string | null>;
}) {
  const id = useId();
  const [saringPilih, setSaring] = useState<Saring>("semua");
  const [target, setTarget] = useState<BerkasDTO | null>(null);
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  const jumlah = (s: Saring) => berkas.filter((b) => cocok(b, s)).length;
  const nBerubah = jumlah("berubah");
  // Saringan "Perlu tarik ulang" hilang sendiri begitu semua sudah ditarik ulang → kembali ke Semua.
  const saring: Saring = saringPilih === "berubah" && nBerubah === 0 ? "semua" : saringPilih;
  const tampil = berkas.filter((b) => cocok(b, saring));

  const hapus = async () => {
    if (!target || proses) return;
    setProses(true);
    const g = await onHapus(target);
    setProses(false);
    if (g) return setGalat(g);
    setTarget(null);
    window.requestAnimationFrame(() => document.getElementById(`${id}-judul`)?.focus());
  };

  return (
    <section aria-labelledby={`${id}-judul`} className="flex min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id={`${id}-judul`} tabIndex={-1} className="rounded text-xs font-semibold outline-none focus-visible:ring-2 focus-visible:ring-teal-600">
          Berkas tersimpan <span className="font-normal text-muted-foreground tabular-nums">({angka(berkas.length)})</span>
        </h3>
        {berkas.length > 0 && (
          <SegmenFilter
            label="Saring berkas"
            value={saring}
            onChange={setSaring}
            opsi={[
              { value: "semua", label: "Semua", jumlah: berkas.length },
              { value: "rme", label: "Dari RME", jumlah: jumlah("rme") },
              { value: "unggahan", label: "Unggahan", jumlah: jumlah("unggahan") },
              ...(nBerubah > 0 ? [{ value: "berubah" as const, label: "Perlu tarik ulang", jumlah: nBerubah }] : []),
            ]}
          />
        )}
      </div>

      {tampil.length === 0 ? (
        <Empty className="rounded-xl border border-dashed border-slate-200 bg-white py-8">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FolderOpen aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle className="text-sm">{berkas.length === 0 ? "Belum ada berkas" : "Tidak ada yang cocok"}</EmptyTitle>
            <EmptyDescription className="text-xs">{KOSONG[saring]}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <ul className="flex flex-col gap-2">
          {tampil.map((b) => (
            <ItemBerkas
              key={b.id}
              berkas={b}
              izinUbah={izinUbah}
              izinHapus={izinHapus && !terkunci}
              aksi={{
                ...aksi,
                hapus: (x) => {
                  setGalat(null);
                  setTarget(x);
                },
              }}
            />
          ))}
        </ul>
      )}
      {izinHapus && terkunci && berkas.length > 0 && (
        <p className="text-[11px] text-muted-foreground">Klaim sudah terkirim — berkas dikunci dan tidak bisa dihapus. Keterangan tetap bisa dilengkapi.</p>
      )}

      <Dialog open={target !== null} onOpenChange={(buka) => !buka && !proses && setTarget(null)}>
        <DialogContent data-accent="teal" className="gap-3 p-5 sm:max-w-md">
          {target && (
            <>
              <DialogHeader className="text-left">
                <DialogTitle className="text-sm">Hapus {JENIS_INFO[target.jenis].label.toLowerCase()}?</DialogTitle>
                <DialogDescription className="text-xs">
                  <span className="font-medium text-foreground">{target.namaFile}</span> akan dihapus dari klaim ini beserta keterangannya.{" "}
                  {target.sumber === "unggahan"
                    ? "Berkas unggahan tidak bisa dipulihkan — unggah ulang bila masih diperlukan."
                    : "Dokumen tetap ada di rekam medis dan bisa ditarik lagi kapan saja."}
                </DialogDescription>
              </DialogHeader>
              {galat && (
                <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-[11px] text-rose-900">
                  {galat}
                </p>
              )}
              <DialogFooter className="gap-2 sm:gap-2">
                <Button type="button" size="xs" variant="ghost" onClick={() => setTarget(null)} aria-disabled={proses || undefined}>
                  Batal
                </Button>
                <Button type="button" size="xs" variant="destructive" onClick={() => void hapus()} aria-disabled={proses || undefined} className="aria-disabled:opacity-70">
                  {proses ? <Spinner className="size-3" aria-hidden="true" /> : <Trash2 aria-hidden="true" />}
                  Hapus berkas
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
