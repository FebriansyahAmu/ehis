"use client";

// ANT3.4 — Jadwal praktik sepekan (baca saja; sumber tunggal = Master Jadwal Dokter). Kolom hari ini
// disorot. Wadah sempit → tiap dokter jadi kartu yang hanya memuat hari praktiknya.

import { useId, useState } from "react";
import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { KepalaKartu, SaringKosong, UbinAngka } from "@/components/bpjs/shared/daftarUi";
import { BadgeNada, KARTU, KolomSaring, SegmenFilter } from "@/components/bpjs/shared/vclaimUi";
import { HARI_ALL, hariFromTanggal, useJadwalDokter, type JadwalDokter } from "@/lib/master/jadwalDokterStore";
import { kapasitasPoli } from "@/lib/antrean/kapasitas";
import { cn } from "@/lib/ui/utils";

type Saring = "semua" | "hariIni" | "libur";

export function JadwalDokterTab() {
  const id = useId();
  const jadwal = useJadwalDokter();
  const [q, setQ] = useState("");
  const [saring, setSaring] = useState<Saring>("semua");
  const hariIni = hariFromTanggal(new Date());

  const praktik = (d: JadwalDokter) => d.status === "Aktif" && d.slots.some((s) => s.hari === hariIni);
  const cocok: Record<Saring, (d: JadwalDokter) => boolean> = { semua: () => true, hariIni: praktik, libur: (d) => d.status !== "Aktif" };
  const kata = q.trim().toLowerCase();
  const rows = jadwal
    .filter((d) => cocok[saring](d) && (!kata || `${d.dokterNama} ${d.poliNama} ${d.poliKode}`.toLowerCase().includes(kata)))
    .toSorted((a, b) => a.poliNama.localeCompare(b.poliNama, "id") || a.dokterNama.localeCompare(b.dokterNama, "id"));
  const kapasitas = kapasitasPoli(jadwal, hariIni);
  const jumlah = (k: "kuotaJKN" | "kuotaNonJKN") => kapasitas.reduce((n, p) => n + p[k], 0);
  const praktikHariIni = jadwal.filter(praktik).length;

  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-3 py-4">
        <KepalaKartu judulId={`${id}-judul`} judul="Jadwal praktik sepekan" deskripsi="Dasar estimasi jam dan kuota antrean">
          <Button asChild variant="secondary" size="xs">
            <Link href="/ehis-master/jadwal-dokter">
              Ubah di Master
              <ExternalLink aria-hidden="true" />
            </Link>
          </Button>
        </KepalaKartu>
        <dl className="grid grid-cols-2 gap-2 px-4 lg:grid-cols-4">
          <UbinAngka label="Praktik hari ini" nilai={`${praktikHariIni} dokter`} ket={hariIni} nada={praktikHariIni === 0 ? "amber" : undefined} />
          <UbinAngka label="Poli buka hari ini" nilai={kapasitas.filter((p) => p.sesi > 0).length} ket={`dari ${kapasitas.length} poli`} />
          <UbinAngka label="Kuota JKN hari ini" nilai={jumlah("kuotaJKN")} />
          <UbinAngka label="Kuota non-JKN hari ini" nilai={jumlah("kuotaNonJKN")} />
        </dl>
        <div className="flex flex-wrap items-center gap-2 px-4">
          <SegmenFilter<Saring>
            label="Saring dokter"
            value={saring}
            onChange={setSaring}
            opsi={[
              { value: "semua", label: "Semua", jumlah: jadwal.length },
              { value: "hariIni", label: "Praktik hari ini", jumlah: praktikHariIni },
              { value: "libur", label: "Cuti atau nonaktif", jumlah: jadwal.filter(cocok.libur).length },
            ]}
          />
          <KolomSaring id={`${id}-cari`} value={q} onChange={setQ} label="Cari dokter atau poli" placeholder="Nama dokter atau poli" />
        </div>
        {rows.length === 0 ? (
          <SaringKosong
            pesan="Tidak ada dokter yang cocok."
            onReset={() => {
              setSaring("semua");
              setQ("");
            }}
          />
        ) : (
          <div role="region" tabIndex={0} aria-labelledby={`${id}-judul`} className="@container relative max-h-[70dvh] overflow-auto outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
            <table className="w-full border-collapse text-left text-xs @max-4xl:block">
              <thead className="sticky top-0 z-20 bg-card shadow-[inset_0_-1px_0_var(--color-slate-200)] @max-4xl:sr-only">
                <tr className="text-[11px] text-muted-foreground">
                  <th scope="col" className="px-4 py-2 font-medium">
                    Dokter
                  </th>
                  {HARI_ALL.map((h) => (
                    <th key={h} scope="col" className={cn("px-2 py-2 font-medium", h === hariIni && "bg-emerald-50 text-emerald-900")}>
                      {h}
                      {h === hariIni && <span className="block text-[10px] font-normal">Hari ini</span>}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="@max-4xl:block">
                {rows.map((d) => {
                  const libur = d.status !== "Aktif";
                  return (
                    <tr key={d.dokterKode} className="border-b border-slate-100 last:border-0 @max-4xl:flex @max-4xl:flex-wrap @max-4xl:gap-1.5 @max-4xl:px-4 @max-4xl:py-3">
                      <th scope="row" className="px-4 py-2 align-top font-medium @max-4xl:w-full @max-4xl:p-0">
                        <span className="flex flex-wrap items-center gap-1.5">
                          {d.dokterNama}
                          {libur && <BadgeNada tone={d.status === "Cuti" ? "amber" : "slate"}>{d.status}</BadgeNada>}
                          {d.sumber === "Manual" && <BadgeNada tone="sky">Diubah manual</BadgeNada>}
                        </span>
                        <span className="block text-[11px] font-normal text-muted-foreground">{d.poliNama}</span>
                      </th>
                      {HARI_ALL.map((h) => {
                        const s = d.slots.find((x) => x.hari === h);
                        const kini = h === hariIni;
                        return (
                          <td key={h} className={cn("px-2 py-2 align-top tabular-nums @max-4xl:rounded-lg @max-4xl:bg-slate-50 @max-4xl:px-2.5 @max-4xl:py-1.5", !s && "@max-4xl:hidden", kini && "bg-emerald-50/60 @max-4xl:bg-emerald-50")}>
                            {s ? (
                              <span className={cn("block", libur && "text-muted-foreground line-through")}>
                                <span className="font-medium @4xl:hidden">{h} </span>
                                <span className="font-medium whitespace-nowrap">
                                  {s.jamMulai}–{s.jamSelesai}
                                </span>
                                <span className="block text-[11px] whitespace-nowrap text-muted-foreground">
                                  {s.kuotaJKN} JKN, {s.kuotaNonJKN} non
                                </span>
                              </span>
                            ) : (
                              <span className="sr-only">Tidak praktik</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </Card>
  );
}
