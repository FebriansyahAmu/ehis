"use client";

// Pilihan rekanan (PBF / distributor / manufaktur) aktif sebagai daftar radio yang bisa dicari —
// bukan dropdown. Rekanan terpilih selalu tampil walau tidak cocok dengan pencarian. `onMuat`
// menerima daftar rekanan aktif setelah dimuat (mis. memeriksa rekanan pra-pilih dari URL).
// Komponen shadcn: RadioGroup · Label · Input · Skeleton · Alert (GalatSederhana).

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { Building2, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { KerangkaDaftar } from "@/components/bpjs/shared/daftarUi";
import { GalatSederhana, pesanGalat } from "@/components/shared/GalatMuat";
import { fetchAllVendors, type VendorDTO } from "@/lib/api/inventory/vendor";
import { cn } from "@/lib/ui/utils";

const RADIO = "bg-white text-emerald-600 data-[state=checked]:border-emerald-600 [&_svg]:fill-emerald-600";

export default function PilihRekanan({
  id,
  value,
  onChange,
  galat,
  onMuat,
}: {
  /** id fieldset — dipakai pemanggil untuk memindah fokus saat validasi gagal. */
  id: string;
  value: string;
  onChange: (id: string, nama: string) => void;
  galat?: string | null;
  onMuat?: (aktif: VendorDTO[]) => void;
}) {
  const uid = useId();
  const onMuatRef = useRef(onMuat);
  useEffect(() => {
    onMuatRef.current = onMuat;
  });
  const [coba, setCoba] = useState(0);
  const [hasil, setHasil] = useState<{ ok: true; list: VendorDTO[] } | { ok: false; pesan: string } | null>(null);
  const [q, setQ] = useState("");

  useEffect(() => {
    const ac = new AbortController();
    fetchAllVendors(ac.signal)
      .then((list) => {
        if (ac.signal.aborted) return;
        const aktif = list.filter((v) => v.status === "Aktif");
        setHasil({ ok: true, list: aktif });
        onMuatRef.current?.(aktif);
      })
      .catch((e: unknown) => {
        if (!ac.signal.aborted) setHasil({ ok: false, pesan: pesanGalat(e) });
      });
    return () => ac.abort();
  }, [coba]);

  const semua = hasil?.ok ? hasil.list : [];
  const t = q.trim().toLowerCase();
  const tampil = semua.filter((v) => v.id === value || !t || v.nama.toLowerCase().includes(t) || v.kode.toLowerCase().includes(t));

  return (
    <fieldset id={id} className="flex min-w-0 flex-col gap-1.5">
      <legend className="mb-1.5 text-[11px] font-medium text-muted-foreground">
        Rekanan <span aria-hidden="true">*</span>
      </legend>
      {!hasil ? (
        <KerangkaDaftar baris={3} tinggi="h-11" />
      ) : !hasil.ok ? (
        <GalatSederhana judul="Daftar rekanan gagal dimuat" pesan={hasil.pesan} onUlang={() => setCoba((n) => n + 1)} />
      ) : semua.length === 0 ? (
        <p className="flex items-center gap-2 rounded-xl bg-slate-50 p-3 text-xs text-muted-foreground">
          <Building2 aria-hidden="true" className="size-4 shrink-0" />
          <span>
            Belum ada rekanan aktif.{" "}
            <Link href="/ehis-inventory/rekanan?rekanan=baru" className="font-medium text-emerald-800 underline-offset-2 hover:underline">
              Tambahkan di menu Rekanan
            </Link>
            .
          </span>
        </p>
      ) : (
        <>
          {semua.length > 5 && (
            <div className="relative">
              <label htmlFor={`${uid}-cari`} className="sr-only">
                Cari rekanan
              </label>
              <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
              <Input
                id={`${uid}-cari`}
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Cari nama atau kode rekanan…"
                autoComplete="off"
                spellCheck={false}
                className="h-8 rounded-lg border-0 bg-slate-100 pl-8 text-xs shadow-none placeholder:text-muted-foreground/70 focus-visible:bg-white focus-visible:ring-ring/40 md:text-xs"
              />
            </div>
          )}
          <RadioGroup
            value={value}
            onValueChange={(v) => onChange(v, semua.find((x) => x.id === v)?.nama ?? "")}
            required
            aria-invalid={galat ? true : undefined}
            aria-describedby={galat ? `${id}-galat` : undefined}
            className="relative grid max-h-56 gap-1.5 overflow-y-auto p-0.5 sm:grid-cols-2"
          >
            {tampil.map((v) => (
              <Label
                key={v.id}
                htmlFor={`${id}-${v.id}`}
                className={cn(
                  "flex cursor-pointer items-center gap-2.5 rounded-xl bg-slate-50 px-3 py-2.5 font-normal transition-colors hover:bg-slate-100",
                  "has-data-[state=checked]:bg-emerald-50 has-data-[state=checked]:ring-1 has-data-[state=checked]:ring-emerald-200",
                )}
              >
                <RadioGroupItem id={`${id}-${v.id}`} value={v.id} className={RADIO} />
                <span className="flex min-w-0 flex-col">
                  <span className="truncate text-xs font-semibold">{v.nama}</span>
                  <span className="truncate text-[11px] text-muted-foreground tabular-nums">
                    {v.jenis}
                    {v.leadTimeHari > 0 ? ` · waktu kirim ± ${v.leadTimeHari} hari` : ""}
                  </span>
                </span>
              </Label>
            ))}
          </RadioGroup>
          {tampil.length === 0 && <p className="text-[11px] text-muted-foreground">Tidak ada rekanan yang cocok.</p>}
        </>
      )}
      {galat && (
        <p id={`${id}-galat`} className="text-[11px] text-rose-700">
          {galat}
        </p>
      )}
    </fieldset>
  );
}
