"use client";

// Panel "Perubahan" (kolom samping halaman Konfigurasi): ringkasan langsung isian yang diubah — sebelum → sesudah,
// tombol Kembalikan per isian — plus dampak yang akan terjadi saat disimpan (klaim ditandai kirim ulang data, uji
// koneksi otomatis, klaim lama terikat server lama). Tanpa perubahan: jejak siapa & kapan terakhir mengubah.
// Simpan/Batalkan semua tetap di bilah lengket bawah (satu tempat).
// Komponen shadcn: Card · Button.

import { ArrowRight, History, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import type { KonfigurasiEklaimDTO } from "@/lib/schemas/eklaim/klaimInput";
import { angka, waktu } from "../shared/klaimLabel";
import { BadgeNada, KARTU } from "../shared/klaimUi";
import { labelBulan, labelHcu, teksKeBulan, type DrafKonfigurasi, type IsianKonfigurasi } from "./konfigurasiForm";

interface Baris {
  isian: IsianKonfigurasi;
  label: string;
  lama: string;
  baru: string;
}

function daftarBaris(d: KonfigurasiEklaimDTO, f: DrafKonfigurasi, ubah: ReadonlySet<IsianKonfigurasi>): Baris[] {
  const out: Baris[] = [];
  if (ubah.has("kodeTarif")) out.push({ isian: "kodeTarif", label: "Kode tarif RS", lama: d.kodeTarif ?? "kosong", baru: f.kodeTarif ?? "kosong" });
  if (ubah.has("url")) out.push({ isian: "url", label: "Alamat ws.php", lama: d.baseUrl ?? "kosong", baru: f.url.trim() || "kosong (pakai env)" });
  if (ubah.has("kunci")) {
    out.push({ isian: "kunci", label: "Kunci enkripsi", lama: d.kunciTersimpan ? "tersimpan" : "kosong", baru: `kunci baru · ${f.kunci.length}/64` });
  }
  if (ubah.has("bulan")) {
    const b = teksKeBulan(f.bulan);
    out.push({
      isian: "bulan",
      label: "Bulan wajib RME",
      lama: labelBulan(d.bulanWajibRme),
      baru: b ? (b === d.bulanWajibRme ? `${labelBulan(b)} (penulisan saja)` : labelBulan(b)) : f.bulan.trim() || "kosong",
    });
  }
  if (ubah.has("hcu")) out.push({ isian: "hcu", label: "Hari rawat HCU", lama: labelHcu(d.hcuDihitungIcu), baru: labelHcu(f.hcu) });
  return out;
}

export default function PerubahanPanel({
  data,
  draf,
  ubah,
  proses,
  onKembalikan,
}: {
  data: KonfigurasiEklaimDTO;
  draf: DrafKonfigurasi;
  ubah: ReadonlySet<IsianKonfigurasi>;
  proses: boolean;
  onKembalikan: (isian: IsianKonfigurasi) => void;
}) {
  const baris = daftarBaris(data, draf, ubah);
  const dampak: string[] = [];
  if (ubah.has("kodeTarif") && data.klaimTerdampak > 0) {
    dampak.push(`${angka(data.klaimTerdampak)} klaim yang datanya sudah dikirim ditandai perlu kirim ulang data.`);
  }
  if (ubah.has("hcu") && data.klaimTerdampak > 0) {
    dampak.push("Klaim yang pernah dirawat di HCU dan datanya sudah dikirim ditandai perlu kirim ulang data.");
  }
  if ((ubah.has("url") || ubah.has("kunci")) && data.mode !== "mock") dampak.push("Koneksi diuji otomatis sesudah tersimpan.");
  if (ubah.has("url") && data.baseUrl && data.mode !== "mock") dampak.push("Klaim lama tetap hanya dikenal server E-Klaim lama.");

  return (
    <Card className={KARTU}>
      <section aria-labelledby="perubahan-judul" className="flex flex-col gap-3 px-4 py-4">
        <header className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <History aria-hidden="true" className="size-4 text-sky-700" />
          <h2 id="perubahan-judul" className="text-sm font-semibold">
            Perubahan
          </h2>
          {baris.length > 0 ? (
            <BadgeNada tone="amber" titik className="ml-auto">
              {angka(baris.length)} belum disimpan
            </BadgeNada>
          ) : (
            <BadgeNada tone="emerald" titik className="ml-auto">
              Tersimpan
            </BadgeNada>
          )}
        </header>

        {baris.length === 0 ? (
          <p className="text-[11px] text-muted-foreground">Belum ada perubahan. Ringkasan isian yang diubah muncul di sini sebelum disimpan.</p>
        ) : (
          <ul className="flex flex-col divide-y divide-slate-100 rounded-lg bg-slate-50 px-3">
            {baris.map((b) => (
              <li key={b.isian} className="flex items-start gap-2 py-2">
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] text-muted-foreground">{b.label}</p>
                  <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs break-all">
                    <span className="text-slate-500 line-through decoration-slate-300">{b.lama}</span>
                    <ArrowRight aria-hidden="true" className="size-3 shrink-0 text-slate-400" />
                    <span className="sr-only">menjadi</span>
                    <span className="font-medium text-slate-900">{b.baru}</span>
                  </p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  onClick={() => !proses && onKembalikan(b.isian)}
                  aria-disabled={proses || undefined}
                  className="shrink-0 text-slate-600 hover:bg-white aria-disabled:opacity-50"
                >
                  <Undo2 aria-hidden="true" />
                  Kembalikan<span className="sr-only"> {b.label}</span>
                </Button>
              </li>
            ))}
          </ul>
        )}

        {dampak.length > 0 && (
          <ul className="flex list-disc flex-col gap-1 rounded-lg bg-amber-50 py-2 pr-3 pl-6 text-[11px] text-amber-950">
            {dampak.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        )}

        <p className="border-t border-slate-100 pt-2.5 text-[11px] text-muted-foreground">
          {data.updatedAt ? (
            <>
              Terakhir diubah <span className="font-medium text-slate-700">{data.diubahOleh ?? "—"}</span> · {waktu(data.updatedAt)}
            </>
          ) : (
            "Belum pernah diubah dari halaman ini — nilai awal dari env server."
          )}
        </p>
      </section>
    </Card>
  );
}
