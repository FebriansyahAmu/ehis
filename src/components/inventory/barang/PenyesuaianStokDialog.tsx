"use client";

// Dialog "Penyesuaian stok" satu barang di lokasi aktif (POST /inventory/stock/adjust, izin
// inventory.opname:create) — koreksi cepat tanpa opname penuh, tercatat sebagai 1 movement ADJUST.
// • Mode (RadioGroup bergaya segmen): set ke jumlah fisik · selisih ±.
// • Pratinjau sebelum → sesudah (+delta) langsung; galat (stok negatif / tanpa perubahan) muncul
//   setelah angka diisi, ditautkan ke medan via aria-describedby + aria-invalid.
// • Alasan = pilihan radio (bukan dropdown) sesuai kategori server; catatan opsional (maks 200).
// Komponen shadcn: Dialog · RadioGroup · Label · Textarea · Button · Spinner.

import { useId, useState, type FormEvent } from "react";
import { ArrowRight, Scale } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { adjustStock, type InvStockRowDTO } from "@/lib/api/inventory/stock";
import { ApiError } from "@/lib/api/client";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { angka } from "../beranda/berandaShared";
import { InputAngka, MEDAN_INPUT } from "./InputAngka";

type Mode = "set" | "delta";

const MODE: { value: Mode; label: string; ket: string }[] = [
  { value: "set", label: "Set ke jumlah fisik", ket: "Hasil hitung di rak" },
  { value: "delta", label: "Selisih (±)", ket: "Tambah atau kurangi" },
];
const ALASAN = ["Koreksi", "Rusak", "Hilang", "Kadaluwarsa", "Temuan", "Lainnya"] as const;
const MAKS_CATATAN = 200;
const RADIO = "text-emerald-600 data-[state=checked]:border-emerald-600 [&_svg]:fill-emerald-600";

export default function PenyesuaianStokDialog({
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
  onSaved: (qtyAfter: number) => void;
}) {
  const id = useId();
  const [mode, setMode] = useState<Mode>("set");
  const [nilai, setNilai] = useState("");
  const [alasan, setAlasan] = useState<string>(ALASAN[0]);
  const [catatan, setCatatan] = useState("");
  const [simpan, setSimpan] = useState(false);

  const n = nilai === "" || nilai === "-" ? NaN : Number(nilai);
  const ada = Number.isInteger(n);
  const sesudah = !ada ? row.qty : mode === "set" ? n : row.qty + n;
  const delta = sesudah - row.qty;
  const galat = !ada ? "" : sesudah < 0 ? "Penyesuaian membuat stok negatif." : delta === 0 ? "Tidak ada perubahan stok." : "";
  const valid = ada && !galat;

  function gantiMode(m: Mode) {
    setMode(m);
    setNilai("");
  }

  async function kirim(e: FormEvent) {
    e.preventDefault();
    if (!valid || simpan) return;
    setSimpan(true);
    try {
      const dto = await adjustStock({
        itemJenis: row.itemJenis,
        itemId: row.itemId,
        locationId: lokasiId,
        mode,
        value: n,
        alasan,
        catatan: catatan.trim() || undefined,
      });
      toast.success("Stok disesuaikan", `${row.nama}: ${angka(dto.qtyBefore)} → ${angka(dto.qtyAfter)} (${dto.delta > 0 ? `+${angka(dto.delta)}` : `−${angka(-dto.delta)}`})`);
      onSaved(dto.qtyAfter);
    } catch (err) {
      toast.error("Gagal menyesuaikan stok", err instanceof ApiError ? err.message : undefined);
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
              <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
                <Scale className="size-4" />
              </span>
              <div className="min-w-0">
                <DialogTitle className="text-sm font-semibold">Penyesuaian stok</DialogTitle>
                <DialogDescription className="truncate text-xs">
                  {row.nama} · {lokasiNama}
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="flex flex-col gap-4 px-5 py-4">
            <p className="rounded-xl bg-amber-50 p-3 text-xs/relaxed text-amber-900">
              Koreksi cepat satu barang tanpa opname penuh — tercatat sebagai pergerakan <span className="font-semibold">penyesuaian</span> di ledger. Barang
              masuk dari rekanan dicatat lewat <span className="font-semibold">Penerimaan</span>, bukan di sini.
            </p>

            <fieldset className="flex flex-col gap-1.5">
              <legend className="mb-1.5 text-[11px] font-medium text-muted-foreground">Cara penyesuaian</legend>
              <RadioGroup value={mode} onValueChange={(v) => gantiMode(v as Mode)} className="grid grid-cols-2 gap-2">
                {MODE.map((m) => (
                  <Label
                    key={m.value}
                    htmlFor={`${id}-mode-${m.value}`}
                    className={cn(
                      "flex cursor-pointer items-start gap-2 rounded-xl bg-slate-50 p-3 font-normal transition-colors hover:bg-slate-100",
                      "has-data-[state=checked]:bg-emerald-50 has-data-[state=checked]:ring-1 has-data-[state=checked]:ring-emerald-200",
                    )}
                  >
                    <RadioGroupItem id={`${id}-mode-${m.value}`} value={m.value} className={cn("mt-0.5 bg-white", RADIO)} />
                    <span className="flex flex-col gap-0.5">
                      <span className="text-xs font-semibold">{m.label}</span>
                      <span className="text-[11px] text-muted-foreground">{m.ket}</span>
                    </span>
                  </Label>
                ))}
              </RadioGroup>
            </fieldset>

            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`${id}-nilai`} className="text-[11px] font-medium text-muted-foreground">
                  {mode === "set" ? "Jumlah fisik" : "Selisih (− untuk mengurangi)"} · {row.satuan}
                </Label>
                <InputAngka
                  id={`${id}-nilai`}
                  label={mode === "set" ? "jumlah fisik" : "selisih"}
                  value={nilai}
                  onChange={setNilai}
                  bolehNegatif={mode === "delta"}
                  min={mode === "set" ? 0 : undefined}
                  placeholder={mode === "set" ? "mis. 120" : "mis. -5"}
                  aria-invalid={Boolean(galat)}
                  aria-describedby={galat ? galatId : undefined}
                />
              </div>
              <p className="flex h-8 items-center gap-1.5 rounded-lg bg-slate-50 px-2.5 text-xs tabular-nums" aria-live="polite">
                <span className="sr-only">Stok </span>
                <span className="text-muted-foreground">{angka(row.qty)}</span>
                <ArrowRight aria-hidden="true" className="size-3 text-muted-foreground" />
                <span className="sr-only"> menjadi </span>
                <span className={cn("font-semibold", sesudah < 0 && "text-rose-700")}>{ada ? angka(sesudah) : "—"}</span>
                {ada && delta !== 0 && (
                  <span className={cn("text-[11px]", delta > 0 ? "text-emerald-700" : "text-rose-700")}>
                    ({delta > 0 ? `+${angka(delta)}` : `−${angka(-delta)}`})
                  </span>
                )}
              </p>
            </div>
            {galat && (
              <p id={galatId} className="-mt-2 text-[11px] text-rose-700">
                <span className="font-semibold">Galat: </span>
                {galat}
              </p>
            )}

            <fieldset className="flex flex-col gap-1.5">
              <legend className="mb-1.5 text-[11px] font-medium text-muted-foreground">Alasan</legend>
              <RadioGroup value={alasan} onValueChange={setAlasan} className="grid grid-cols-2 gap-1 sm:grid-cols-3">
                {ALASAN.map((a, i) => (
                  <Label
                    key={a}
                    htmlFor={`${id}-alasan-${i}`}
                    className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-normal hover:bg-slate-50 has-data-[state=checked]:bg-emerald-50/70"
                  >
                    <RadioGroupItem id={`${id}-alasan-${i}`} value={a} className={RADIO} />
                    {a}
                  </Label>
                ))}
              </RadioGroup>
            </fieldset>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor={`${id}-catatan`} className="text-[11px] font-medium text-muted-foreground">
                Catatan <span className="font-normal">(opsional)</span>
              </Label>
              <Textarea
                id={`${id}-catatan`}
                value={catatan}
                maxLength={MAKS_CATATAN}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="mis. ditemukan 2 ampul pecah saat penataan rak"
                aria-describedby={`${id}-bantu`}
                className={cn(MEDAN_INPUT, "h-auto min-h-16 resize-none rounded-xl py-2")}
              />
              <p id={`${id}-bantu`} className="text-[11px] text-muted-foreground tabular-nums">
                Tercatat di ledger bersama nama Anda · {catatan.length}/{MAKS_CATATAN}
              </p>
            </div>
          </div>

          <DialogFooter className="px-5 pb-5">
            <Button type="button" size="xs" variant="secondary" onClick={onClose} disabled={simpan}>
              Batal
            </Button>
            <Button type="submit" size="xs" aria-disabled={!valid || simpan} className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50">
              {simpan && <Spinner aria-hidden="true" className="size-3" />}
              {simpan ? "Menyimpan…" : "Simpan penyesuaian"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
