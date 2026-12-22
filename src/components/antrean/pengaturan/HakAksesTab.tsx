"use client";

// ANT3.3 — Hak akses antrean. Yang BERLAKU: satu gerbang modul `registration.loket` (RBAC server,
// diatur di Mapping Hub). Matriks peran × izin di bawahnya masih rancangan dan belum ditegakkan —
// ditulis terang agar tidak dikira sudah membatasi petugas. TODO(RBAC): resource `antrean.*`.

import { useId, useState } from "react";
import Link from "next/link";
import { ExternalLink, RotateCcw, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { KepalaKartu } from "@/components/bpjs/shared/daftarUi";
import { BadgeNada, KARTU } from "@/components/bpjs/shared/vclaimUi";
import { IZIN_ANTREAN, PERAN_ANTREAN, jumlahUbahan, resetRancangan, toggleIzin, useRancanganAkses } from "@/lib/antrean/aksesStore";
import { toast } from "@/lib/ui/toastStore";
import { Catatan, DialogKonfirmasi, SENTUH } from "../shared/antreanUi";

export function HakAksesTab() {
  const id = useId();
  const akses = useRancanganAkses();
  const [reset, setReset] = useState(false);
  const ubahan = jumlahUbahan(akses);

  return (
    <div className="flex flex-col gap-4">
      <Card className={KARTU}>
        <section aria-labelledby={`${id}-berlaku`} className="flex flex-wrap items-start gap-3 p-4">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-700" aria-hidden="true" />
          <div className="flex min-w-0 flex-1 basis-64 flex-col gap-1">
            <h2 id={`${id}-berlaku`} className="flex flex-wrap items-center gap-2 text-sm font-semibold">
              Akses modul Antrean
              <BadgeNada tone="emerald">Berlaku sekarang</BadgeNada>
            </h2>
            <p className="max-w-prose text-xs/relaxed text-muted-foreground">
              Peran yang punya izin baca Loket pendaftaran bisa membuka seluruh modul Antrean, termasuk halaman Pengaturan ini. Bawaannya: Registrasi dan Admin.
            </p>
          </div>
          <Button asChild variant="secondary" size="xs">
            <Link href="/ehis-master/mapping?sub=rbac">
              Atur peran di Mapping Hub
              <ExternalLink aria-hidden="true" />
            </Link>
          </Button>
        </section>
      </Card>

      <Card className={KARTU}>
        <section aria-labelledby={`${id}-rancang`} className="flex flex-col gap-3 py-4">
          <KepalaKartu judulId={`${id}-rancang`} judul="Pembagian izin per peran" deskripsi="Bahan untuk memecah izin modul Antrean menurut tugas">
            <BadgeNada tone="amber">Rancangan</BadgeNada>
            {ubahan > 0 && (
              <Button variant="ghost" size="xs" className={SENTUH} onClick={() => setReset(true)}>
                <RotateCcw aria-hidden="true" />
                Batalkan {ubahan} ubahan
              </Button>
            )}
          </KepalaKartu>
          <div className="px-4">
            <Catatan nada="amber">Centang di sini belum membatasi siapa pun dan hanya tersimpan di peramban ini.</Catatan>
          </div>
          <div role="region" tabIndex={0} aria-labelledby={`${id}-rancang`} className="@container relative overflow-x-auto outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
            <table className="w-full border-collapse text-left text-xs @max-2xl:block">
              <thead className="@max-2xl:sr-only">
                <tr className="border-b border-slate-200 text-[11px] text-muted-foreground">
                  <th scope="col" className="px-4 py-2 font-medium">
                    Peran
                  </th>
                  {IZIN_ANTREAN.map((i) => (
                    <th key={i.kode} scope="col" className="px-3 py-2 font-medium whitespace-nowrap">
                      {i.nama}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="@max-2xl:block">
                {PERAN_ANTREAN.map((p) => (
                  <tr key={p.kode} className="border-b border-slate-100 last:border-0 hover:bg-slate-50 @max-2xl:block @max-2xl:px-4 @max-2xl:py-3">
                    <th scope="row" className="px-4 py-2 font-medium @max-2xl:block @max-2xl:p-0 @max-2xl:pb-1">
                      {p.nama}
                      <span className="block text-[11px] font-normal text-muted-foreground">{p.ket}</span>
                    </th>
                    {IZIN_ANTREAN.map((i) => (
                      <td key={i.kode} className="p-0 @max-2xl:block">
                        <label className="flex min-h-10 cursor-pointer items-center gap-2 px-3 @max-2xl:min-h-8 @max-2xl:px-0">
                          <Checkbox checked={(akses[p.kode] ?? []).includes(i.kode)} onCheckedChange={() => toggleIzin(p.kode, i.kode)} aria-label={`${i.nama} untuk ${p.nama}`} />
                          <span aria-hidden="true" className="@2xl:hidden">
                            {i.nama}
                          </span>
                        </label>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </Card>

      <DialogKonfirmasi
        open={reset}
        onOpenChange={setReset}
        judul="Batalkan ubahan rancangan?"
        deskripsi={`${ubahan} centang kembali ke rancangan awal.`}
        aksi="Batalkan ubahan"
        bahaya
        onSetuju={() => {
          resetRancangan();
          toast.success("Rancangan kembali ke awal");
        }}
      />
    </div>
  );
}
