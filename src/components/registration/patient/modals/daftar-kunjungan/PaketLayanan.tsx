"use client";

// Paket layanan (rawat jalan, opsional) — sakelar "Sertakan paket", lalu kartu radio paket aktif
// (nama · kategori · jumlah item · harga umum). Tarif final mengikuti penjamin di Billing.

import { Package } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { listPaketLayananTersedia } from "@/lib/api/master/paketLayanan";
import { BarisSakelar } from "@/components/registration/kunjungan/Tabs/updateSep/SepIsian";
import { Catatan } from "@/components/registration/kunjungan/Tabs/kecelakaan/kecelakaanShared";
import { GagalMuat, GrupKartu, KartuOpsi, TandaPilih, useMuat } from "./daftarShared";

const rupiah = (n: number) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(n);

export function PaketLayanan({
  id, aktif, onAktif, value, onChange,
}: {
  id: string;
  aktif: boolean;
  onAktif: (v: boolean) => void;
  value: string;
  onChange: (id: string, nama: string) => void;
}) {
  const paket = useMuat(aktif ? "paket" : null, (s) => listPaketLayananTersedia(s));

  return (
    <div className="flex flex-col gap-2.5">
      <BarisSakelar
        id={`${id}-aktif`}
        label="Sertakan paket layanan"
        ket="Paket bundel (MCU, dll.) ditagihkan sebagai satu paket."
        checked={aktif}
        onChange={onAktif}
      />
      {aktif &&
        (paket.memuat ? (
          <div aria-busy="true" aria-label="Memuat paket layanan" className="grid gap-2 @md:grid-cols-2">
            {[0, 1].map((i) => <Skeleton key={i} className="h-14 rounded-lg" />)}
          </div>
        ) : paket.galat ? (
          <GagalMuat pesan="Paket layanan gagal dimuat." onUlang={paket.ulang} />
        ) : !paket.data || paket.data.length === 0 ? (
          <Catatan nada="slate" ikon={Package}>Belum ada paket aktif. Atur di Master › Paket Layanan.</Catatan>
        ) : (
          <GrupKartu
            id={`${id}-pilih`}
            label="Paket"
            hint="Harga umum ditampilkan; tarif final mengikuti penjamin dan muncul otomatis di tagihan."
            value={value}
            onChange={(v) => onChange(v, paket.data?.find((p) => p.id === v)?.nama ?? "")}
            className="@md:grid-cols-2"
          >
            {paket.data.map((p) => (
              <KartuOpsi key={p.id} value={p.id}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-medium text-slate-900">{p.nama}</span>
                  <span className="mt-0.5 block text-[11px] text-muted-foreground tabular-nums">
                    {p.kategori} · {p.items.length} item
                  </span>
                </span>
                <span className="shrink-0 text-xs font-semibold text-slate-900 tabular-nums">{rupiah(p.hargaUmum)}</span>
                <TandaPilih />
              </KartuOpsi>
            ))}
          </GrupKartu>
        ))}
    </div>
  );
}
