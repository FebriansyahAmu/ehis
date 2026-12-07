"use client";

// Konfirmasi simpan konfigurasi E-Klaim — hanya untuk perubahan berdampak pada klaim yang sudah ada: kode tarif atau
// kebijakan HCU berganti sementara ada klaim yang datanya sudah dikirim (akan ditandai perlu kirim ulang data), atau
// alamat server berganti (klaim lama hanya dikenal server lama). Dialog menyebut setiap perubahan sebelum → sesudah.
// Fokus awal di "Batal" (aksi aman). Komponen shadcn: Dialog · Button · Spinner.

import { ArrowRight, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import type { KonfigurasiEklaimDTO, SimpanKonfigurasiInput } from "@/lib/schemas/eklaim/klaimInput";
import { angka } from "../shared/klaimLabel";
import { labelBulan, labelHcu } from "./konfigurasiForm";

export default function KonfirmasiSimpanDialog({
  buka,
  data,
  perubahan,
  proses,
  onTutup,
  onSimpan,
}: {
  buka: boolean;
  data: KonfigurasiEklaimDTO;
  perubahan: SimpanKonfigurasiInput;
  proses: boolean;
  onTutup: () => void;
  onSimpan: () => void;
}) {
  const baris: { label: string; lama: string; baru: string }[] = [];
  if (perubahan.kodeTarif !== undefined) baris.push({ label: "Kode tarif RS", lama: data.kodeTarif ?? "kosong", baru: perubahan.kodeTarif ?? "nilai env" });
  if (perubahan.baseUrl !== undefined) baris.push({ label: "Alamat ws.php", lama: data.baseUrl ?? "kosong", baru: perubahan.baseUrl ?? "nilai env" });
  if (perubahan.kunci) baris.push({ label: "Kunci enkripsi", lama: data.kunciTersimpan ? "tersimpan" : "kosong", baru: "kunci baru" });
  if (perubahan.bulanWajibRme) baris.push({ label: "Bulan wajib RME", lama: labelBulan(data.bulanWajibRme), baru: labelBulan(perubahan.bulanWajibRme) });
  if (perubahan.hcuDihitungIcu !== undefined) {
    baris.push({ label: "Hari rawat HCU", lama: labelHcu(data.hcuDihitungIcu), baru: labelHcu(perubahan.hcuDihitungIcu) });
  }

  const tarifBerdampak = perubahan.kodeTarif !== undefined && data.klaimTerdampak > 0;
  const urlBerdampak = perubahan.baseUrl !== undefined && Boolean(data.baseUrl);
  // Kode tarif berganti sudah menandai SEMUA klaim terkirim — kalimat HCU hanya bila kode tarif tetap.
  const hcuBerdampak = perubahan.hcuDihitungIcu !== undefined && data.klaimTerdampak > 0 && !tarifBerdampak;

  return (
    <Dialog open={buka} onOpenChange={(o) => !o && !proses && onTutup()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="gap-1.5">
          <span aria-hidden="true" className="mb-1 flex size-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
            <Settings2 className="size-4" />
          </span>
          <DialogTitle className="text-sm">Simpan konfigurasi E-Klaim?</DialogTitle>
          <DialogDescription className="text-xs">Perubahan ini memengaruhi klaim yang sudah dibuat.</DialogDescription>
        </DialogHeader>

        <ul className="flex flex-col divide-y divide-slate-100 rounded-xl bg-slate-50 px-3 text-[11px]">
          {baris.map((b) => (
            <li key={b.label} className="flex flex-col gap-0.5 py-2">
              <span className="text-muted-foreground">{b.label}</span>
              <span className="flex flex-wrap items-center gap-1.5 break-all font-medium text-slate-900">
                <span className="text-slate-500 line-through decoration-slate-300">{b.lama}</span>
                <ArrowRight aria-hidden="true" className="size-3 shrink-0 text-slate-400" />
                <span className="sr-only">menjadi</span>
                <span>{b.baru}</span>
              </span>
            </li>
          ))}
        </ul>

        {(tarifBerdampak || urlBerdampak || hcuBerdampak) && (
          <ul className="flex list-disc flex-col gap-1 rounded-xl bg-amber-50 py-2.5 pr-3 pl-7 text-[11px] text-amber-950">
            {tarifBerdampak && (
              <li>
                <span className="font-semibold tabular-nums">{angka(data.klaimTerdampak)} klaim</span> yang datanya sudah dikirim ke
                E-Klaim ditandai perlu kirim ulang data. Grouping, final, dan kirim klaim itu tertahan sampai data dikirim ulang.
              </li>
            )}
            {hcuBerdampak && (
              <li>
                Klaim yang pernah dirawat di HCU dan datanya sudah dikirim ke E-Klaim ditandai perlu kirim ulang data — hari ICU dan
                kategori tarif kamarnya berubah.
              </li>
            )}
            {urlBerdampak && <li>Klaim yang sudah dibuat hanya dikenal server E-Klaim lama dan tidak bisa diproses dari server baru.</li>}
          </ul>
        )}

        <DialogFooter>
          <Button type="button" variant="outline" size="sm" autoFocus onClick={onTutup} aria-disabled={proses || undefined} className="aria-disabled:opacity-50">
            Batal
          </Button>
          <Button
            type="button"
            size="sm"
            onClick={() => !proses && onSimpan()}
            aria-disabled={proses || undefined}
            className="bg-teal-700 text-white hover:bg-teal-800 focus-visible:ring-teal-600/40 aria-disabled:cursor-wait"
          >
            {proses && <Spinner className="size-3.5" aria-hidden="true" />}
            {proses ? "Menyimpan…" : "Simpan perubahan"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
