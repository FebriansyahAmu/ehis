import Link from "next/link";
import { ArrowUpRight, MapPinOff } from "lucide-react";
import { WilayahCascade } from "@/components/shared/inputs/WilayahCascade";
import { Medan } from "@/components/shared/Medan";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { alamatTerisi } from "@/lib/master/ruangan/alamat";
import type { GalatIsian } from "@/lib/schemas/galatIsian";
import type { AlamatDTO } from "@/lib/schemas/ruangan";
import { kunciMedan } from "@/lib/ui/fokusMedan";
import { RincianAlamat } from "./RincianAlamat";

export interface SumberAlamat {
  label: string;
  ket: string;
  kosong: string;
  alamat: AlamatDTO | null;
  tautan?: { href: string; label: string };
}

export interface PilihanAlamat {
  ikut: boolean;
  alamat: AlamatDTO;
}

const WILAYAH = ["kodeWilayah", "provinsi", "kota", "kecamatan", "kelurahan"] as const;

function TautanSumber({ tautan }: { tautan: NonNullable<SumberAlamat["tautan"]> }) {
  return (
    <Link
      href={tautan.href}
      className="inline-flex items-center gap-0.5 rounded font-medium text-teal-800 underline underline-offset-2 hover:text-teal-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
    >
      {tautan.label}
      <ArrowUpRight aria-hidden="true" className="size-3" />
    </Link>
  );
}

export function BagianAlamat({
  id,
  medan,
  sumber,
  nilai,
  galat,
  onUbah,
}: {
  id: string;
  medan: string;
  sumber: SumberAlamat;
  nilai: PilihanAlamat;
  galat: GalatIsian;
  onUbah: (nilai: PilihanAlamat) => void;
}) {
  const { ikut, alamat } = nilai;
  const kunci = (nama?: keyof AlamatDTO) => kunciMedan(id, nama ? `${medan}.${nama}` : medan);
  const ubah = (patch: Partial<AlamatDTO>) => onUbah({ ikut, alamat: { ...alamat, ...patch } });
  const wilayahSalah = WILAYAH.find((nama) => galat[`${medan}.${nama}`]);
  const idIkut = `${id}-ikut-alamat`;

  return (
    <div data-accent="teal" className="flex flex-col gap-3">
      <div className="flex items-start gap-2.5">
        <Switch
          id={idIkut}
          checked={ikut}
          onCheckedChange={(nyala) => onUbah({ ikut: nyala, alamat })}
          aria-describedby={`${idIkut}-ket`}
        />
        <div className="flex min-w-0 flex-col gap-1">
          <Label htmlFor={idIkut} className="text-xs font-semibold text-slate-900">
            {sumber.label}
          </Label>
          <p id={`${idIkut}-ket`} className="text-[11px] text-pretty text-slate-600">
            {sumber.ket} {sumber.tautan && <TautanSumber tautan={sumber.tautan} />}
          </p>
        </div>
      </div>

      {ikut ? (
        sumber.alamat && alamatTerisi(sumber.alamat) ? (
          <RincianAlamat alamat={sumber.alamat} />
        ) : (
          <Alert className="border-amber-200 bg-amber-50 text-amber-950">
            <MapPinOff aria-hidden="true" />
            <AlertTitle className="text-xs">Alamat belum ada</AlertTitle>
            <AlertDescription className="text-[11px] text-amber-900">{sumber.kosong}</AlertDescription>
          </Alert>
        )
      ) : (
        <div data-medan={kunci()} className="flex flex-col gap-3">
          {galat[medan] && (
            <p role="alert" className="text-[11px] text-rose-700">
              {galat[medan]}
            </p>
          )}
          <div data-medan={kunci("jalan")}>
            <Medan id={kunci("jalan")} label="Jalan / nomor" galat={galat[`${medan}.jalan`]}>
              {(atribut) => (
                <Input
                  {...atribut}
                  value={alamat.jalan}
                  onChange={(e) => ubah({ jalan: e.target.value })}
                  placeholder="Jl. Harapan Sehat No. 1"
                  maxLength={300}
                  autoComplete="off"
                  className="h-8 md:text-xs"
                />
              )}
            </Medan>
          </div>
          <div data-medan={wilayahSalah && kunci(wilayahSalah)} className="flex flex-col gap-1.5">
            <WilayahCascade value={alamat} onChange={ubah} />
            {wilayahSalah && (
              <p role="alert" className="text-[11px] text-rose-700">
                {galat[`${medan}.${wilayahSalah}`]}
              </p>
            )}
          </div>
          <div data-medan={kunci("kodePos")}>
            <Medan id={kunci("kodePos")} label="Kode pos" galat={galat[`${medan}.kodePos`]} className="max-w-32">
              {(atribut) => (
                <Input
                  {...atribut}
                  value={alamat.kodePos}
                  onChange={(e) => ubah({ kodePos: e.target.value.replace(/\D/g, "") })}
                  inputMode="numeric"
                  maxLength={5}
                  autoComplete="off"
                  className="h-8 tabular-nums md:text-xs"
                />
              )}
            </Medan>
          </div>
        </div>
      )}
    </div>
  );
}
