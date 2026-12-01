"use client";

// Dialog "Atur min / ROP / max" satu barang di lokasi aktif (PATCH /inventory/stock/policy,
// izin inventory.barang:update). Pratinjau langsung: bilah zona status (kritis · rendah · aman ·
// berlebih) dengan penanda min/ROP/max dan posisi stok sekarang, plus status yang AKAN berlaku —
// bilah hanya hiasan (aria-hidden), informasinya ada di teks di bawahnya.
// Validasi (min ≤ ROP ≤ max; max 0 = tanpa batas) sama dengan Zod server; galat muncul begitu ketiga
// medan terisi, ditautkan ke medan lewat aria-describedby + aria-invalid.
// Komponen shadcn: Dialog · Label · Button · Badge (BadgeNada) · Spinner.

import { useId, useState, type FormEvent } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { setStockPolicy, type InvStockRowDTO, type StockPolicyDTO } from "@/lib/api/inventory/stock";
import { ApiError } from "@/lib/api/client";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { angka } from "../beranda/berandaShared";
import { InputAngka } from "./InputAngka";
import { STATUS_STOK, statusStok } from "./barangShared";

const pct = (n: number, d: number) => `${Math.min(100, Math.max(0, (n / d) * 100))}%`;

export default function KebijakanStokDialog({
  row,
  lokasiNama,
  lokasiId,
  onClose,
  onSaved,
}: {
  row: InvStockRowDTO;
  lokasiNama: string;
  lokasiId: string;
  onClose: () => void;
  onSaved: (p: StockPolicyDTO) => void;
}) {
  const id = useId();
  const [min, setMin] = useState(String(row.min));
  const [rop, setRop] = useState(String(row.reorderPoint));
  const [max, setMax] = useState(String(row.max));
  const [simpan, setSimpan] = useState(false);

  const nMin = Number(min);
  const nRop = Number(rop);
  const nMax = Number(max);
  const terisi = min !== "" && rop !== "" && max !== "";
  const minSalah = terisi && nMin > nRop;
  const ropSalah = terisi && nMax > 0 && nRop > nMax;
  const galat = minSalah ? "Min tidak boleh melebihi ROP." : ropSalah ? "ROP tidak boleh melebihi Max (isi 0 bila tanpa batas)." : "";
  const berubah = nMin !== row.min || nRop !== row.reorderPoint || nMax !== row.max;
  const valid = terisi && !galat && berubah;

  const statusBaru = terisi ? statusStok({ qty: row.qty, reorderPoint: nRop, max: nMax }) : statusStok(row);
  const stBaru = STATUS_STOK[statusBaru];
  const stLama = STATUS_STOK[statusStok(row)];

  // Domain skala pratinjau: mencakup max (atau 2× ROP), min, dan stok sekarang.
  const d = Math.max(nMax > 0 ? nMax : nRop * 2, nMin, row.qty, 1) * 1.05;
  const zona = [
    { dari: 0, ke: nRop * 0.5, kelas: "bg-amber-200" },
    { dari: nRop * 0.5, ke: nRop, kelas: "bg-sky-200" },
    { dari: nRop, ke: nMax > 0 ? nMax * 0.95 : d, kelas: "bg-emerald-200" },
    ...(nMax > 0 ? [{ dari: nMax * 0.95, ke: d, kelas: "bg-cyan-200" }] : []),
  ];
  const penanda: [string, number][] = [
    ["Min", nMin],
    ["ROP", nRop],
  ];
  if (nMax > 0) penanda.push(["Max", nMax]);

  async function kirim(e: FormEvent) {
    e.preventDefault();
    if (!valid || simpan) return;
    setSimpan(true);
    try {
      const dto = await setStockPolicy({ itemJenis: row.itemJenis, itemId: row.itemId, locationId: lokasiId, min: nMin, reorderPoint: nRop, max: nMax });
      toast.success("Kebijakan stok diperbarui", `${row.nama} — Min ${angka(dto.min)} · ROP ${angka(dto.reorderPoint)} · Max ${dto.max ? angka(dto.max) : "—"}`);
      onSaved(dto);
    } catch (err) {
      toast.error("Gagal menyimpan kebijakan", err instanceof ApiError ? err.message : undefined);
      setSimpan(false);
    }
  }

  const galatId = `${id}-galat`;

  return (
    <Dialog open onOpenChange={(o) => !o && !simpan && onClose()}>
      <DialogContent data-accent="emerald" className="gap-0 border-0 p-0 text-foreground sm:max-w-md">
        <form onSubmit={kirim} noValidate>
          <DialogHeader className="px-5 pt-5 text-left">
            <div className="flex items-center gap-3 pr-6">
              <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <SlidersHorizontal className="size-4" />
              </span>
              <div className="min-w-0">
                <DialogTitle className="text-sm font-semibold">Atur min, ROP, dan max</DialogTitle>
                <DialogDescription className="truncate text-xs">
                  {row.nama} · {lokasiNama}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="flex flex-col gap-4 px-5 py-4">
            <p className="rounded-xl bg-slate-50 p-3 text-xs/relaxed text-muted-foreground">
              <span className="font-semibold text-foreground">ROP</span> (titik pesan ulang) menentukan kapan barang ditandai rendah atau kritis dan masuk
              daftar pesan ulang. Urutan: min ≤ ROP ≤ max; isi max 0 bila tanpa batas atas.
            </p>

            <div className="grid grid-cols-3 gap-3">
              {(
                [
                  ["min", "Min", min, setMin, minSalah],
                  ["rop", "ROP", rop, setRop, ropSalah],
                  ["max", "Max", max, setMax, false],
                ] as const
              ).map(([k, label, nilai, set, salah]) => (
                <div key={k} className="flex flex-col gap-1.5">
                  <Label htmlFor={`${id}-${k}`} className={cn("text-[11px] font-medium text-muted-foreground", k === "rop" && "text-emerald-800")}>
                    {label}
                  </Label>
                  <InputAngka
                    id={`${id}-${k}`}
                    label={label}
                    value={nilai}
                    onChange={set}
                    min={0}
                    placeholder="0"
                    aria-invalid={salah}
                    aria-describedby={salah ? galatId : undefined}
                  />
                </div>
              ))}
            </div>

            {galat && (
              <p id={galatId} className="-mt-2 text-[11px] text-rose-700">
                <span className="font-semibold">Galat: </span>
                {galat}
              </p>
            )}

            <div className="flex flex-col gap-2 rounded-xl bg-slate-50 p-3">
              <div aria-hidden="true" className="relative pt-4 pb-5">
                <div className="relative h-2 overflow-hidden rounded-full bg-slate-200">
                  {terisi &&
                    zona
                      .filter((z) => z.ke > z.dari)
                      .map((z, i) => <span key={i} className={cn("absolute inset-y-0", z.kelas)} style={{ left: pct(z.dari, d), width: pct(z.ke - z.dari, d) }} />)}
                </div>
                {terisi &&
                  penanda.map(([l, v]) => (
                    <span key={l} className="absolute bottom-0 -translate-x-1/2 text-[10px] text-muted-foreground tabular-nums" style={{ left: pct(v, d) }}>
                      <span className="mx-auto mb-0.5 block h-1.5 w-px bg-slate-400" />
                      {l}
                    </span>
                  ))}
                <span className="absolute top-0 -translate-x-1/2 text-[10px] font-semibold text-foreground tabular-nums" style={{ left: pct(row.qty, d) }}>
                  ▼
                </span>
              </div>
              <p className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs">
                Stok sekarang <span className="font-semibold tabular-nums">{angka(row.qty)}</span> {row.satuan} → status
                <BadgeNada tone={stBaru.tone} titik>
                  {stBaru.label}
                </BadgeNada>
                {statusBaru !== statusStok(row) && <span className="text-[11px] text-muted-foreground">(sebelumnya {stLama.label.toLowerCase()})</span>}
              </p>
            </div>
          </div>

          <DialogFooter className="px-5 pb-5">
            <Button type="button" size="xs" variant="secondary" onClick={onClose} disabled={simpan}>
              Batal
            </Button>
            <Button type="submit" size="xs" aria-disabled={!valid || simpan} className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50">
              {simpan && <Spinner aria-hidden="true" className="size-3" />}
              {simpan ? "Menyimpan…" : "Simpan kebijakan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
