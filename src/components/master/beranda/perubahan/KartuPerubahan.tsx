import { useId, useState } from "react";
import { History } from "lucide-react";
import { KepalaKartu, KosongData } from "@/components/bpjs/shared/daftarUi";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { Segmen } from "@/components/shared/landing/Segmen";
import { Card } from "@/components/ui/card";
import {
  barisPeriode, JUMLAH_BULAN, JUMLAH_HARI, periodeTerakhirBerisi, titikPerubahan, type PerubahanMaster,
} from "@/lib/master/beranda/perubahan";
import { cn } from "@/lib/ui/utils";
import { GrafikPerubahan } from "./GrafikPerubahan";
import { RincianPeriode } from "./RincianPeriode";
import { SERI } from "./seriPerubahan";

type Rentang = keyof PerubahanMaster;

export function KartuPerubahan({ perubahan }: { perubahan: PerubahanMaster }) {
  const id = useId();
  const [rentang, setRentang] = useState<Rentang>("bulanan");
  const [dipilih, setDipilih] = useState<string | null>(null);
  const deret = perubahan[rentang];
  const titik = titikPerubahan(deret);
  const periode = dipilih && deret.periode.includes(dipilih) ? dipilih : periodeTerakhirBerisi(titik);

  function gantiRentang(baru: Rentang) {
    setRentang(baru);
    setDipilih(null);
  }

  return (
    <Card className={KARTU}>
      <section aria-labelledby={`${id}-judul`} className="@container flex flex-col gap-3 py-4">
        <KepalaKartu judulId={`${id}-judul`} judul="Perubahan data" deskripsi="Menurut perubahan terakhir tiap data. Pilih batang untuk rinciannya">
          <Segmen
            label="Rentang waktu"
            value={rentang}
            onChange={gantiRentang}
            opsi={[
              { value: "bulanan", label: `${JUMLAH_BULAN} bulan` },
              { value: "harian", label: `${JUMLAH_HARI} hari` },
            ]}
          />
        </KepalaKartu>
        {deret.baris.length > 0 ? (
          <>
            <ul className="flex flex-wrap gap-x-4 gap-y-1 px-4 text-[11px] text-slate-700">
              {SERI.map(({ kunci, label, warna }) => (
                <li key={kunci} className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className={cn("size-2 rounded-[2px]", warna)} />
                  {label}
                </li>
              ))}
            </ul>
            <div className="px-4">
              <GrafikPerubahan titik={titik} terpilih={periode} onPilih={setDipilih} />
            </div>
            <RincianPeriode key={periode} periode={periode} baris={barisPeriode(deret, periode)} />
            <p className="px-4 text-[11px] text-muted-foreground">
              Tarif, jadwal, dan pemetaan yang sudah dihapus tidak ikut terhitung.
            </p>
          </>
        ) : (
          <KosongData ikon={History} judul="Belum ada perubahan" deskripsi="Data master tidak berubah dalam rentang ini." />
        )}
      </section>
    </Card>
  );
}
