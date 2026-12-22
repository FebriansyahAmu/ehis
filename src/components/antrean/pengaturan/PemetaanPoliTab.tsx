"use client";

// ANT3.1 — Pemetaan poli × pos dalam satu matriks centang: langsung terlihat poli mana yang belum
// dilayani pos mana pun. Centang di kepala kolom = semua poli untuk pos itu. Wadah sempit → kartu.

import { useId, useState } from "react";
import { MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { KepalaKartu, KosongData, SaringKosong } from "@/components/bpjs/shared/daftarUi";
import { BadgeNada, KARTU, KolomSaring, SegmenFilter } from "@/components/bpjs/shared/vclaimUi";
import { POLI_ONSITE } from "@/lib/antrean/onsiteMock";
import { setPoliPos, togglePoli, usePosStore } from "@/lib/antrean/posStore";
import { Catatan } from "../shared/antreanUi";

type Saring = "semua" | "belum";

export function PemetaanPoliTab({ onTambahPos }: { onTambahPos: () => void }) {
  const id = useId();
  const pos = usePosStore();
  const [q, setQ] = useState("");
  const [saring, setSaring] = useState<Saring>("semua");

  const jumlahPos = (kode: string) => pos.filter((p) => p.poli.includes(kode)).length;
  const belum = POLI_ONSITE.filter((p) => jumlahPos(p.kode) === 0).length;
  const kata = q.trim().toLowerCase();
  const rows = POLI_ONSITE.filter((p) => (saring === "semua" || jumlahPos(p.kode) === 0) && (!kata || `${p.nama} ${p.kode}`.toLowerCase().includes(kata)));

  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="flex flex-col gap-3 py-4">
        <KepalaKartu judulId={`${id}-judul`} judul="Poli yang dilayani tiap pos" deskripsi="Perubahan langsung tersimpan" />
        <div className="px-4">
          <Catatan>Kiosk APM dan Antrean list belum memakai pemetaan ini: pasien masih bisa mengambil nomor untuk semua poli.</Catatan>
        </div>
        {pos.length === 0 ? (
          <KosongData ikon={MapPin} judul="Belum ada pos antrean" deskripsi="Tambahkan pos dahulu, lalu tentukan poli yang dilayaninya.">
            <Button size="xs" variant="secondary" onClick={onTambahPos}>
              Buka pos dan loket
            </Button>
          </KosongData>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2 px-4">
              <SegmenFilter<Saring>
                label="Saring poli"
                value={saring}
                onChange={setSaring}
                opsi={[
                  { value: "semua", label: "Semua", jumlah: POLI_ONSITE.length },
                  { value: "belum", label: "Belum dilayani", jumlah: belum },
                ]}
              />
              <KolomSaring id={`${id}-cari`} value={q} onChange={setQ} label="Cari poli" placeholder="Nama atau kode poli" />
            </div>
            {rows.length === 0 ? (
              <SaringKosong
                pesan={saring === "belum" && !kata ? "Semua poli sudah dilayani minimal satu pos." : "Tidak ada poli yang cocok."}
                onReset={() => {
                  setSaring("semua");
                  setQ("");
                }}
              />
            ) : (
              <div role="region" tabIndex={0} aria-labelledby={`${id}-judul`} className="@container relative overflow-x-auto outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                <table className="w-full border-collapse text-left text-xs @max-2xl:block">
                  <thead className="@max-2xl:block">
                    <tr className="border-b border-slate-200 text-[11px] text-muted-foreground @max-2xl:flex @max-2xl:flex-col @max-2xl:gap-2 @max-2xl:px-4 @max-2xl:pb-3">
                      <th scope="col" className="sticky left-0 z-10 bg-card px-4 py-2 font-medium @max-2xl:hidden">
                        Poli
                      </th>
                      {pos.map((p) => {
                        const n = POLI_ONSITE.filter((x) => p.poli.includes(x.kode)).length;
                        return (
                          <th key={p.kode} scope="col" className="min-w-32 px-3 py-2 align-bottom font-medium @max-2xl:p-0">
                            <label className="flex items-center gap-2 text-foreground">
                              <Checkbox
                                checked={n === 0 ? false : n === POLI_ONSITE.length ? true : "indeterminate"}
                                onCheckedChange={() => setPoliPos(p.kode, n === POLI_ONSITE.length ? [] : POLI_ONSITE.map((x) => x.kode))}
                                aria-label={`Semua poli untuk ${p.nama}`}
                              />
                              <span className="min-w-0">
                                <span className="block">{p.nama}</span>
                                <span className="block font-normal text-muted-foreground tabular-nums">
                                  {n} dari {POLI_ONSITE.length} poli
                                </span>
                              </span>
                            </label>
                          </th>
                        );
                      })}
                      <th scope="col" className="px-4 py-2 text-right font-medium @max-2xl:hidden">
                        Dilayani
                      </th>
                    </tr>
                  </thead>
                  <tbody className="@max-2xl:block">
                    {rows.map((poli) => {
                      const n = jumlahPos(poli.kode);
                      return (
                        <tr key={poli.kode} className="group border-b border-slate-100 last:border-0 hover:bg-slate-50 @max-2xl:relative @max-2xl:flex @max-2xl:flex-col @max-2xl:gap-1 @max-2xl:px-4 @max-2xl:py-3">
                          <th scope="row" className="sticky left-0 z-10 bg-card px-4 py-1.5 font-medium group-hover:bg-slate-50 @max-2xl:static @max-2xl:pr-28 @max-2xl:pl-0">
                            {poli.nama}
                            <span className="ml-1.5 font-normal text-muted-foreground">{poli.kode}</span>
                          </th>
                          {pos.map((p) => (
                            <td key={p.kode} className="p-0">
                              {/* Seluruh sel bisa ditekan, bukan hanya kotak 16 px. */}
                              <label className="flex min-h-9 cursor-pointer items-center gap-2 px-3 @max-2xl:min-h-8 @max-2xl:px-0">
                                <Checkbox
                                  checked={p.poli.includes(poli.kode)}
                                  onCheckedChange={() => togglePoli(p.kode, poli.kode)}
                                  aria-label={`${poli.nama} dilayani ${p.nama}`}
                                />
                                <span aria-hidden="true" className="@2xl:hidden">
                                  {p.nama}
                                </span>
                              </label>
                            </td>
                          ))}
                          <td className="px-4 py-1.5 text-right whitespace-nowrap @max-2xl:absolute @max-2xl:top-2.5 @max-2xl:right-4 @max-2xl:p-0">
                            {n === 0 ? <BadgeNada tone="amber">Belum dilayani</BadgeNada> : <span className="text-muted-foreground tabular-nums">{n} pos</span>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>
    </Card>
  );
}
