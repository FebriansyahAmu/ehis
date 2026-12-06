"use client";

// Panel "Kesiapan klaim" (kolom samping halaman Konfigurasi): daftar periksa dari konfigurasi TERSIMPAN — alamat
// ws.php · kunci · koneksi teruji · kode tarif (wajib) + kecocokan Profil RS · bulan wajib RME (info) — dengan meter
// syarat wajib. Tiap butir = tautan ke bagiannya (`href="#…"`, tetap berfungsi tanpa JS); klik menggulir halus ke
// isian lalu memindah fokus ke sana (onLompat). Butir yang sedang diubah ditandai "Diubah".
// Komponen shadcn: Card (+ Meter native <progress>).

import { ChevronRight, CircleAlert, CircleCheck, CircleX, Info, ListChecks } from "lucide-react";
import { useState } from "react";
import { Card } from "@/components/ui/card";
import { infoKodeTarif } from "@/lib/eklaim/kodeTarif";
import type { KonfigurasiEklaimDTO } from "@/lib/schemas/eklaim/klaimInput";
import { cn } from "@/lib/ui/utils";
import { BadgeNada, KARTU, Meter } from "../shared/klaimUi";
import { BAGIAN } from "./KepalaKartu";
import type { ProfilRsRingkas } from "./KodeTarifKartu";
import { cekKecocokan, indeksBulan, jarakBulan, labelBulan, type IsianKonfigurasi } from "./konfigurasiForm";
import { keadaanKoneksi } from "./StatusKoneksiKartu";

export type TujuanLompat = "koneksi" | "url" | "kunci" | "kodeTarif" | "bulan";

const HREF: Record<TujuanLompat, string> = {
  koneksi: BAGIAN.koneksi,
  url: BAGIAN.server,
  kunci: BAGIAN.server,
  kodeTarif: BAGIAN.kodeTarif,
  bulan: BAGIAN.bulan,
};

type Keadaan = "ok" | "perlu" | "galat" | "info";

const TAMPIL: Record<Keadaan, { ikon: typeof CircleCheck; warna: string; sr: string }> = {
  ok: { ikon: CircleCheck, warna: "text-emerald-600", sr: "Siap: " },
  perlu: { ikon: CircleAlert, warna: "text-amber-600", sr: "Perlu dicek: " },
  galat: { ikon: CircleX, warna: "text-rose-600", sr: "Belum siap: " },
  info: { ikon: Info, warna: "text-slate-400", sr: "Info: " },
};

interface Butir {
  tujuan: TujuanLompat;
  isian: IsianKonfigurasi | null;
  judul: string;
  ket: string;
  keadaan: Keadaan;
  wajib: boolean;
}

function hostDari(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

function daftarButir(d: KonfigurasiEklaimDTO, profil: ProfilRsRingkas | null, kini: number): Butir[] {
  const tiruan = d.mode === "mock";
  const koneksi = keadaanKoneksi(d);
  const kode = infoKodeTarif(d.kodeTarif);
  const cocok = cekKecocokan(d.kodeTarif, profil);
  const jarak = jarakBulan(d.bulanWajibRme, kini);
  return [
    {
      tujuan: "url",
      isian: "url",
      judul: "Alamat ws.php",
      ket: d.baseUrl ? hostDari(d.baseUrl) : tiruan ? "Tidak dipakai di mode tiruan" : "Belum diisi",
      keadaan: d.baseUrl || tiruan ? "ok" : "galat",
      wajib: true,
    },
    {
      tujuan: "kunci",
      isian: "kunci",
      judul: "Kunci enkripsi",
      ket:
        d.kunciSumber === "tiruan"
          ? "Kunci tiruan otomatis"
          : d.kunciSumber === "konfigurasi"
            ? "Tersimpan terenkripsi"
            : d.kunciSumber === "env"
              ? "Dari env server"
              : "Belum ada kunci",
      keadaan: d.kunciTersimpan || tiruan ? "ok" : "galat",
      wajib: true,
    },
    {
      tujuan: "koneksi",
      isian: null,
      judul: "Koneksi teruji",
      ket:
        koneksi === "tersambung"
          ? `Berhasil${d.koneksi.versiEklaim ? ` · E-Klaim ${d.koneksi.versiEklaim}` : ""}`
          : koneksi === "terputus"
            ? "Uji terakhir gagal"
            : koneksi === "belum_lengkap"
              ? "Lengkapi alamat & kunci dulu"
              : "Belum diuji",
      keadaan: koneksi === "tersambung" ? "ok" : koneksi === "belum_diuji" ? "perlu" : "galat",
      wajib: true,
    },
    {
      tujuan: "kodeTarif",
      isian: "kodeTarif",
      judul: "Kode tarif RS",
      ket: !d.kodeTarif ? "Belum diatur — grouping ditolak (E2014)" : kode ? `${kode.kode} · ${kode.label}` : `${d.kodeTarif} tidak dikenal`,
      keadaan: !d.koneksi.kodeTarifAda ? "galat" : kode ? "ok" : "perlu",
      wajib: true,
    },
    {
      tujuan: "kodeTarif",
      isian: null,
      judul: "Sesuai Profil RS",
      ket: cocok.status === "tak_bisa" ? cocok.alasan : cocok.status === "cocok" ? cocok.profil : `Profil RS: ${cocok.profil}`,
      keadaan: cocok.status === "cocok" ? "ok" : cocok.status === "tidak_cocok" ? "perlu" : "info",
      wajib: false,
    },
    {
      tujuan: "bulan",
      isian: "bulan",
      judul: "Bulan wajib RME",
      ket: `${labelBulan(d.bulanWajibRme)} · ${jarak.teks}`,
      keadaan: "info",
      wajib: false,
    },
  ];
}

export default function KesiapanPanel({
  data,
  profil,
  ubah,
  onLompat,
}: {
  data: KonfigurasiEklaimDTO;
  profil: ProfilRsRingkas | null;
  /** Isian yang sedang diubah (belum disimpan). */
  ubah: ReadonlySet<IsianKonfigurasi>;
  onLompat: (t: TujuanLompat) => void;
}) {
  const [kini] = useState(() => indeksBulan(new Date()));
  const butir = daftarButir(data, profil, kini);
  const wajib = butir.filter((b) => b.wajib);
  const siap = wajib.filter((b) => b.keadaan === "ok").length;
  const lengkap = siap === wajib.length;

  return (
    <Card className={KARTU}>
      <section aria-labelledby="kesiapan-judul" className="flex flex-col gap-3 px-4 py-4">
        <header className="flex flex-col gap-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <ListChecks aria-hidden="true" className="size-4 text-teal-700" />
            <h2 id="kesiapan-judul" className="text-sm font-semibold">
              Kesiapan klaim
            </h2>
            <BadgeNada tone={lengkap ? "emerald" : "amber"} titik className="ml-auto">
              {lengkap ? "Siap grouping" : `${siap}/${wajib.length} siap`}
            </BadgeNada>
          </div>
          <Meter value={siap} max={wajib.length} tone={lengkap ? "emerald" : "amber"} label={`${siap} dari ${wajib.length} syarat wajib siap`} />
          <p className="text-[11px] text-muted-foreground">Dihitung dari konfigurasi tersimpan. Pilih butir untuk menuju isiannya.</p>
        </header>

        <ul className="-mx-1.5 flex flex-col">
          {butir.map((b) => {
            const t = TAMPIL[b.keadaan];
            const Ikon = t.ikon;
            const diubah = b.isian !== null && ubah.has(b.isian);
            return (
              <li key={b.judul}>
                <a
                  href={`#${HREF[b.tujuan]}`}
                  onClick={(e) => {
                    e.preventDefault();
                    onLompat(b.tujuan);
                  }}
                  className="group/butir flex items-start gap-2.5 rounded-lg px-1.5 py-2 transition-colors hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                >
                  <Ikon aria-hidden="true" className={cn("mt-px size-4 shrink-0", t.warna)} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                      <span className="sr-only">{t.sr}</span>
                      <span className="text-xs font-medium text-slate-900">{b.judul}</span>
                      {!b.wajib && <span className="text-[10px] text-muted-foreground">pendukung</span>}
                      {diubah && <span className="rounded bg-amber-100 px-1 text-[10px] font-medium text-amber-900">Diubah</span>}
                    </span>
                    <span className="block truncate text-[11px] text-muted-foreground">{b.ket}</span>
                  </span>
                  <ChevronRight
                    aria-hidden="true"
                    className="mt-0.5 size-3.5 shrink-0 text-slate-300 transition-transform group-hover/butir:translate-x-0.5 group-hover/butir:text-slate-500 motion-reduce:transition-none"
                  />
                </a>
              </li>
            );
          })}
        </ul>
      </section>
    </Card>
  );
}
