"use client";

// ANT6 — Kapasitas per poli (kuota JKN & non-JKN) pada satu hari atau sepekan, diturunkan dari Master
// Jadwal Dokter: hanya dokter Aktif yang dihitung. Panjang bilah sebanding dengan poli terbesar.

import { useId, useState } from "react";
import Link from "next/link";
import { CalendarOff, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { KepalaKartu, KosongData, UbinAngka } from "@/components/bpjs/shared/daftarUi";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { Segmen } from "@/components/shared/landing/Segmen";
import { kapasitasPoli } from "@/lib/antrean/kapasitas";
import { HARI_ALL, hariFromTanggal, useJadwalDokter, type Hari } from "@/lib/master/jadwalDokterStore";

export function MobileJknTab() {
  const id = useId();
  const jadwal = useJadwalDokter();
  const hariIni = hariFromTanggal(new Date());
  const [hari, setHari] = useState<Hari | "pekan">(hariIni);

  const semua = kapasitasPoli(jadwal, hari === "pekan" ? null : hari);
  const buka = semua.filter((p) => p.sesi > 0);
  const tutup = semua.filter((p) => p.sesi === 0);
  const jkn = buka.reduce((n, p) => n + p.kuotaJKN, 0);
  const non = buka.reduce((n, p) => n + p.kuotaNonJKN, 0);
  const maks = Math.max(1, ...buka.map((p) => p.kuotaJKN + p.kuotaNonJKN));
  const lingkup = hari === "pekan" ? "sepekan" : hari === hariIni ? "hari ini" : `hari ${hari}`;
  const lebar = (n: number) => `${(n / maks) * 100}%`;

  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="@container flex flex-col gap-3 py-4">
        <KepalaKartu judulId={`${id}-judul`} judul="Kapasitas per poli" deskripsi="Kuota yang ditawarkan ke pasien, dihitung dari dokter yang aktif praktik">
          <Button asChild variant="secondary" size="xs">
            <Link href="/ehis-master/jadwal-dokter">
              Atur kuota di Master
              <ExternalLink aria-hidden="true" />
            </Link>
          </Button>
        </KepalaKartu>
        <div className="px-4">
          <Segmen<Hari | "pekan">
            label="Pilih hari"
            value={hari}
            onChange={setHari}
            opsi={[...HARI_ALL.map((h) => ({ value: h, label: h === hariIni ? `${h} (hari ini)` : h })), { value: "pekan", label: "Sepekan" }]}
          />
        </div>
        <dl className="grid grid-cols-2 gap-2 px-4 lg:grid-cols-4" aria-live="polite">
          <UbinAngka label="Poli buka" nilai={buka.length} ket={`dari ${semua.length} poli`} nada={buka.length === 0 ? "amber" : undefined} />
          <UbinAngka label={`Kuota JKN ${lingkup}`} nilai={jkn} />
          <UbinAngka label={`Kuota non-JKN ${lingkup}`} nilai={non} />
          <UbinAngka label="Porsi JKN" nilai={jkn + non === 0 ? "0%" : `${Math.round((jkn / (jkn + non)) * 100)}%`} ket="dari seluruh kuota" />
        </dl>

        {buka.length === 0 ? (
          <KosongData ikon={CalendarOff} judul={`Tidak ada poli yang buka ${lingkup}`} deskripsi="Pilih hari lain, atau tambahkan jadwal di Master Jadwal Dokter." />
        ) : (
          <>
            <p aria-hidden="true" className="flex gap-4 px-4 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-emerald-600" />
                JKN
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2.5 rounded-sm bg-sky-400" />
                Non-JKN
              </span>
            </p>
            <ul className="flex flex-col px-4">
              {buka.map((p) => (
                <li key={p.poliKode} className="grid grid-cols-1 gap-x-4 gap-y-1.5 border-b border-slate-100 py-2.5 text-xs last:border-0 @2xl:grid-cols-[13rem_minmax(0,1fr)_11rem] @2xl:items-center">
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{p.poliNama}</span>
                    <span className="block text-[11px] text-muted-foreground tabular-nums">
                      {p.dokter} dokter, {hari === "pekan" ? `${p.sesi} sesi` : `${p.jamMulai}–${p.jamSelesai}`}
                    </span>
                  </span>
                  <span aria-hidden="true" className="flex h-2.5 gap-0.5">
                    <span className="rounded-sm bg-emerald-600 transition-[width] duration-300 motion-reduce:transition-none" style={{ width: lebar(p.kuotaJKN) }} />
                    <span className="rounded-sm bg-sky-400 transition-[width] duration-300 motion-reduce:transition-none" style={{ width: lebar(p.kuotaNonJKN) }} />
                  </span>
                  <span className="tabular-nums @2xl:text-right">
                    <span className="font-semibold">{p.kuotaJKN}</span> JKN, <span className="font-semibold">{p.kuotaNonJKN}</span> non-JKN
                  </span>
                </li>
              ))}
            </ul>
            {tutup.length > 0 && (
              <p className="px-4 text-xs/relaxed text-muted-foreground">
                Tidak buka {lingkup}: {tutup.map((p) => p.poliNama).join(", ")}.
              </p>
            )}
          </>
        )}
      </section>
    </Card>
  );
}
