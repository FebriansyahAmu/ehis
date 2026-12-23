import { useId, useState } from "react";
import { CalendarOff } from "lucide-react";
import { KepalaKartu, KosongData, UbinAngka } from "@/components/bpjs/shared/daftarUi";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { useHariIni } from "@/components/shared/jadwal-dokter/useHariIni";
import { Segmen } from "@/components/shared/landing/Segmen";
import { Card } from "@/components/ui/card";
import { HARI, namaHari } from "@/lib/antrean/aturan/hari";
import { kapasitasPoli, type KapasitasPoli } from "@/lib/antrean/kapasitas";
import type { JadwalDokterDTO } from "@/lib/schemas/master/jadwalDokter";
import { KeJadwalMaster } from "../shared/KeJadwalMaster";

const PEKAN = "pekan";

function BarisKapasitas({ poli, maks, sepekan }: { poli: KapasitasPoli; maks: number; sepekan: boolean }) {
  const lebar = (kuota: number) => ({ width: `${(kuota / maks) * 100}%` });
  return (
    <li className="grid grid-cols-1 gap-x-4 gap-y-1.5 border-b border-slate-100 py-2.5 text-xs last:border-0 @2xl:grid-cols-[13rem_minmax(0,1fr)_11rem] @2xl:items-center">
      <span className="min-w-0">
        <span className="block truncate font-medium">{poli.nama}</span>
        <span className="block text-[11px] text-muted-foreground tabular-nums">
          {poli.dokter} dokter, {sepekan ? `${poli.sesi} sesi` : `${poli.jamMulai}–${poli.jamSelesai}`}
        </span>
      </span>
      <span aria-hidden="true" className="flex h-2.5 gap-0.5">
        <span
          className="rounded-sm bg-emerald-600 transition-[width] duration-300 motion-reduce:transition-none"
          style={lebar(poli.kuotaJkn)}
        />
        <span
          className="rounded-sm bg-sky-400 transition-[width] duration-300 motion-reduce:transition-none"
          style={lebar(poli.kuotaNonJkn)}
        />
      </span>
      <span className="tabular-nums @2xl:text-right">
        <span className="font-semibold">{poli.kuotaJkn}</span> JKN,{" "}
        <span className="font-semibold">{poli.kuotaNonJkn}</span> non-JKN
      </span>
    </li>
  );
}

function Legenda() {
  return (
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
  );
}

export function MobileJknTab({ jadwal }: { jadwal: readonly JadwalDokterDTO[] }) {
  const id = useId();
  const hariIni = useHariIni();
  const [dipilih, setDipilih] = useState<string | null>(null);
  const pilihan = dipilih ?? String(hariIni);
  const sepekan = pilihan === PEKAN;

  const semua = kapasitasPoli(jadwal, sepekan ? null : Number(pilihan));
  const buka = semua.filter((p) => p.sesi > 0);
  const tutup = semua.filter((p) => p.sesi === 0);
  const jkn = buka.reduce((n, p) => n + p.kuotaJkn, 0);
  const non = buka.reduce((n, p) => n + p.kuotaNonJkn, 0);
  const maks = Math.max(1, ...buka.map((p) => p.kuotaJkn + p.kuotaNonJkn));
  const lingkup = sepekan ? "sepekan" : pilihan === String(hariIni) ? "hari ini" : `hari ${namaHari(Number(pilihan))}`;

  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="@container flex flex-col gap-3 py-4">
        <KepalaKartu
          judulId={`${id}-judul`}
          judul="Kapasitas per poli"
          deskripsi="Kuota yang ditawarkan ke pasien, dihitung dari dokter yang aktif praktik"
        >
          <KeJadwalMaster label="Atur kuota di Master" />
        </KepalaKartu>
        <div className="px-4">
          <Segmen
            label="Pilih hari"
            value={pilihan}
            onChange={setDipilih}
            opsi={[
              ...HARI.map((nama, i) => ({
                value: String(i + 1),
                label: i + 1 === hariIni ? `${nama} (hari ini)` : nama,
              })),
              { value: PEKAN, label: "Sepekan" },
            ]}
          />
        </div>
        <dl className="grid grid-cols-2 gap-2 px-4 lg:grid-cols-4" aria-live="polite">
          <UbinAngka
            label="Poli buka"
            nilai={buka.length}
            ket={`dari ${semua.length} poli`}
            nada={buka.length === 0 ? "amber" : undefined}
          />
          <UbinAngka label={`Kuota JKN ${lingkup}`} nilai={jkn} />
          <UbinAngka label={`Kuota non-JKN ${lingkup}`} nilai={non} />
          <UbinAngka
            label="Porsi JKN"
            nilai={jkn + non === 0 ? "0%" : `${Math.round((jkn / (jkn + non)) * 100)}%`}
            ket="dari seluruh kuota"
          />
        </dl>

        {buka.length === 0 ? (
          <KosongData
            ikon={CalendarOff}
            judul={`Tidak ada poli yang buka ${lingkup}`}
            deskripsi="Pilih hari lain, atau tambahkan jadwal di Master Jadwal Dokter."
          />
        ) : (
          <>
            <Legenda />
            <ul className="flex flex-col px-4">
              {buka.map((p) => (
                <BarisKapasitas key={p.locationId} poli={p} maks={maks} sepekan={sepekan} />
              ))}
            </ul>
            {tutup.length > 0 && (
              <p className="px-4 text-xs/relaxed text-muted-foreground">
                Tidak buka {lingkup}: {tutup.map((p) => p.nama).join(", ")}.
              </p>
            )}
          </>
        )}
      </section>
    </Card>
  );
}
