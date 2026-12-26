"use client";

// Dialog "Mulai stok opname": pilih lokasi (kartu radio — bukan dropdown) → POST /inventory/opname
// men-snapshot saldo sistem semua barang di lokasi itu. Lokasi yang SUDAH punya sesi berjalan tidak
// bisa dipilih; ditawarkan tautan "Lanjutkan" ke sesinya (server belum menolak sesi ganda — dua sesi
// untuk lokasi yang sama akan menulis penyesuaian dari snapshot yang berbeda).
// Komponen shadcn: Dialog · RadioGroup · Label · Button · Badge (BadgeNada) · Skeleton · Spinner · Alert.

import { useEffect, useId, useState, type FormEvent } from "react";
import Link from "next/link";
import { ArrowUpRight, ClipboardCheck, Warehouse } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { GalatSederhana, pesanGalat } from "@/components/shared/GalatMuat";
import { createOpname, type OpnameDTO } from "@/lib/api/inventory/opname";
import { listInvLocations, type InvLocationDTO } from "@/lib/api/inventory/stock";
import { ApiError } from "@/lib/api/client";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { STATUS_OPNAME, hrefSesi } from "./opnameShared";

const TIPE: Record<InvLocationDTO["tipe"], string> = { Gudang: "Gudang", Depo: "Depo farmasi", Unit: "Persediaan ruangan" };
const RADIO = "text-emerald-600 data-[state=checked]:border-emerald-600 [&_svg]:fill-emerald-600";

type Muat = { ok: true; list: InvLocationDTO[] } | { ok: false; pesan: string };

export default function MulaiOpnameDialog({
  open,
  onOpenChange,
  sesiAktif,
  onDibuat,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  /** Sesi yang masih bisa diubah, per lokasi. */
  sesiAktif: ReadonlyMap<string, OpnameDTO>;
  onDibuat: (s: OpnameDTO) => void;
}) {
  const id = useId();
  const [muat, setMuat] = useState<Muat | null>(null);
  const [coba, setCoba] = useState(0);
  const [pilih, setPilih] = useState("");
  const [simpan, setSimpan] = useState(false);

  useEffect(() => {
    if (!open) return;
    const ac = new AbortController();
    listInvLocations(ac.signal)
      .then((list) => {
        if (!ac.signal.aborted) setMuat({ ok: true, list });
      })
      .catch((e: unknown) => {
        if (!ac.signal.aborted) setMuat({ ok: false, pesan: pesanGalat(e) });
      });
    return () => ac.abort();
  }, [open, coba]);

  const lokasi = muat?.ok ? muat.list : [];
  const bebas = lokasi.filter((l) => !sesiAktif.has(l.id));
  const terpakai = lokasi.filter((l) => sesiAktif.has(l.id));
  const pilihValid = bebas.some((l) => l.id === pilih);

  async function kirim(e: FormEvent) {
    e.preventDefault();
    if (!pilihValid || simpan) return;
    setSimpan(true);
    try {
      const s = await createOpname({ locationId: pilih });
      toast.success("Sesi opname dimulai", `${s.noDokumen} — ${s.lines.length} barang di-snapshot`);
      setPilih("");
      onDibuat(s);
    } catch (err) {
      toast.error("Gagal memulai opname", err instanceof ApiError ? err.message : undefined);
    } finally {
      setSimpan(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !simpan && onOpenChange(o)}>
      <DialogContent data-accent="emerald" className="gap-0 border-0 p-0 text-foreground sm:max-w-md">
        <form onSubmit={kirim} noValidate>
          <DialogHeader className="px-5 pt-5 text-left">
            <div className="flex items-center gap-3 pr-6">
              <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <ClipboardCheck className="size-4" />
              </span>
              <div className="min-w-0">
                <DialogTitle className="text-sm font-semibold">Mulai stok opname</DialogTitle>
                <DialogDescription className="text-xs">Snapshot saldo sistem di lokasi terpilih</DialogDescription>
              </div>
            </div>
          </DialogHeader>

          <div className="flex flex-col gap-4 px-5 py-4">
            <p className="rounded-xl bg-slate-50 p-3 text-xs/relaxed text-muted-foreground">
              Semua barang bersaldo di lokasi dicatat sebagai angka <span className="font-semibold text-foreground">sistem</span>. Masukkan hasil hitung fisik,
              lalu posting — selisihnya ditulis sebagai penyesuaian opname di ledger stok.
            </p>

            {!muat ? (
              <div className="flex flex-col gap-2" aria-hidden="true">
                {[0, 1, 2].map((i) => (
                  <Skeleton key={i} className="h-12 rounded-xl" />
                ))}
              </div>
            ) : !muat.ok ? (
              <GalatSederhana judul="Daftar lokasi gagal dimuat" pesan={muat.pesan} onUlang={() => setCoba((n) => n + 1)} />
            ) : lokasi.length === 0 ? (
              <p className="flex items-center gap-2 rounded-xl bg-slate-50 p-3 text-xs text-muted-foreground">
                <Warehouse aria-hidden="true" className="size-4" />
                Belum ada lokasi farmasi. Tambahkan ruangan bertipe Farmasi/Gudang Farmasi di Master Unit & Ruangan.
              </p>
            ) : (
              <>
                {bebas.length > 0 && (
                  <fieldset className="flex flex-col gap-1.5">
                    <legend className="mb-1.5 text-[11px] font-medium text-muted-foreground">Lokasi</legend>
                    <RadioGroup value={pilih} onValueChange={setPilih} className="gap-1.5">
                      {bebas.map((l) => (
                        <Label
                          key={l.id}
                          htmlFor={`${id}-${l.id}`}
                          className={cn(
                            "flex cursor-pointer items-center gap-2.5 rounded-xl bg-slate-50 px-3 py-2.5 font-normal transition-colors hover:bg-slate-100",
                            "has-data-[state=checked]:bg-emerald-50 has-data-[state=checked]:ring-1 has-data-[state=checked]:ring-emerald-200",
                          )}
                        >
                          <RadioGroupItem id={`${id}-${l.id}`} value={l.id} className={cn("bg-white", RADIO)} />
                          <span className="flex min-w-0 flex-col">
                            <span className="truncate text-xs font-semibold">{l.nama}</span>
                            <span className="text-[11px] text-muted-foreground">{TIPE[l.tipe]}</span>
                          </span>
                        </Label>
                      ))}
                    </RadioGroup>
                  </fieldset>
                )}

                {terpakai.length > 0 && (
                  <div className="flex flex-col gap-1.5">
                    <h3 className="text-[11px] font-medium text-muted-foreground">Sedang berjalan — lanjutkan, jangan buat sesi baru</h3>
                    <ul className="flex flex-col gap-1.5">
                      {terpakai.map((l) => {
                        const s = sesiAktif.get(l.id);
                        if (!s) return null;
                        const st = STATUS_OPNAME[s.status];
                        return (
                          <li key={l.id} className="flex items-center gap-2.5 rounded-xl bg-amber-50/60 px-3 py-2.5">
                            <span className="flex min-w-0 flex-1 flex-col">
                              <span className="truncate text-xs font-semibold">{l.nama}</span>
                              <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground tabular-nums">
                                {s.noDokumen}
                                <BadgeNada tone={st.tone}>{st.label}</BadgeNada>
                              </span>
                            </span>
                            <Button asChild size="xs" variant="secondary" className="bg-white shadow-xs">
                              <Link href={hrefSesi(s.id)}>
                                Lanjutkan
                                <ArrowUpRight aria-hidden="true" />
                              </Link>
                            </Button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </>
            )}
          </div>

          <DialogFooter className="px-5 pb-5">
            <Button type="button" size="xs" variant="secondary" onClick={() => onOpenChange(false)} disabled={simpan}>
              Batal
            </Button>
            <Button type="submit" size="xs" aria-disabled={!pilihValid || simpan} className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50">
              {simpan && <Spinner aria-hidden="true" className="size-3" />}
              {simpan ? "Menyiapkan…" : "Mulai hitung"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
