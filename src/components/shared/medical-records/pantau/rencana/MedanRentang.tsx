import type { ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ARTI_RASS, RASS_TERENDAH, RASS_TERTINGGI, tulisRass } from "@/lib/intensif/pantau/isi";
import { SIFAT_SASARAN, type UkuranSasaran } from "@/lib/intensif/rencana/sasaran";
import { enterLanjut } from "@/lib/ui/enterLanjut";
import { kunciMedan } from "@/lib/ui/fokusMedan";
import { cn } from "@/lib/ui/utils";
import type { IsianRentang } from "./isianRencana";

interface Props {
  awalan: string;
  ukuran: UkuranSasaran;
  rentang: IsianRentang;
  galat?: string;
  ket?: string;
  aksi?: ReactNode;
  onUbah: (rentang: IsianRentang) => void;
}

interface PropsBatas {
  id: string;
  label: string;
  nilai: string;
  ketId: string | undefined;
  salah: boolean;
  onUbah: (nilai: string) => void;
}

const RASS = Array.from({ length: RASS_TERTINGGI - RASS_TERENDAH + 1 }, (_, i) => RASS_TERTINGGI - i);

function BatasAngka({ id, label, nilai, ketId, salah, satuan, onUbah }: PropsBatas & { satuan: string }) {
  return (
    <div className="min-w-0">
      <Label htmlFor={id} className="mb-1 text-[11px] font-normal text-slate-600">{label}</Label>
      <div className="relative">
        <Input
          id={id}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          maxLength={3}
          value={nilai}
          onChange={(e) => onUbah(e.target.value)}
          onKeyDown={enterLanjut}
          aria-invalid={salah || undefined}
          aria-describedby={ketId}
          className="h-8 bg-white pr-12 tabular-nums"
        />
        <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-[11px] text-slate-500">{satuan}</span>
      </div>
    </div>
  );
}

function BatasRass({ id, label, nilai, ketId, salah, onUbah }: PropsBatas) {
  return (
    <div className="min-w-0">
      <Label htmlFor={id} className="mb-1 text-[11px] font-normal text-slate-600">{label}</Label>
      <Select value={nilai} onValueChange={onUbah}>
        <SelectTrigger id={id} size="sm" aria-invalid={salah || undefined} aria-describedby={ketId} className="w-full bg-white text-xs tabular-nums">
          <SelectValue placeholder="Pilih" />
        </SelectTrigger>
        <SelectContent position="popper" className="max-w-[calc(100vw-2rem)]">
          {RASS.map((skala) => (
            <SelectItem key={skala} value={String(skala)} className="text-xs tabular-nums">
              <span className="w-5 font-semibold">{tulisRass(skala)}</span><span className="text-slate-600">{ARTI_RASS[skala]}</span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function MedanRentang({ awalan, ukuran, rentang, galat, ket, aksi, onUbah }: Props) {
  const id = kunciMedan(awalan, ukuran);
  const { nama, satuan, wajib, hanyaMaks } = SIFAT_SASARAN[ukuran];
  const keterangan = galat || ket;
  const batas = { ketId: keterangan ? `${id}-ket` : undefined, salah: !!galat };
  const min = { ...batas, id: `${id}-min`, nilai: rentang.min, onUbah: (nilai: string) => onUbah({ ...rentang, min: nilai }) };
  const maks = { ...batas, id: `${id}-maks`, nilai: rentang.maks, onUbah: (nilai: string) => onUbah({ ...rentang, maks: nilai }) };
  return (
    <div data-medan={id} role="group" aria-labelledby={`${id}-judul`} className="min-w-0">
      <div className="mb-1 flex min-h-6 items-center justify-between gap-2">
        <span id={`${id}-judul`} className="text-xs font-medium text-slate-800">{nama}</span>
        {aksi}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {ukuran === "rass" ? (
          <><BatasRass {...min} label="Paling dalam" /><BatasRass {...maks} label="Paling sadar" /></>
        ) : (
          <>
            {!hanyaMaks && <BatasAngka {...min} label={wajib === "min" ? "Minimal" : "Minimal, boleh kosong"} satuan={satuan} />}
            <BatasAngka {...maks} label={wajib === "maks" ? "Maksimal" : "Maksimal, boleh kosong"} satuan={satuan} />
          </>
        )}
      </div>
      {keterangan && <p id={`${id}-ket`} className={cn("mt-1 text-[11px]/relaxed", galat ? "text-rose-700" : "text-slate-600")}>{keterangan}</p>}
    </div>
  );
}
