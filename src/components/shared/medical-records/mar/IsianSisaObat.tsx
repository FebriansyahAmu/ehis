import { Medan } from "@/components/shared/Medan";
import { PilihanIsian } from "@/components/shared/PilihanIsian";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CARA_BUANG, LABEL_BUANG } from "@/lib/mar/sisaObat";
import { satuanSisa, type GalatBuang, type IsianSisa, type JenisSisa } from "./isianSisa";

const OPSI_CARA = CARA_BUANG.map((nilai) => ({ nilai, label: LABEL_BUANG[nilai] }));

const opsiSisa = (diberikan: boolean): { nilai: JenisSisa; label: string }[] => [
  { nilai: "Habis", label: diberikan ? "Habis terpakai" : "Tidak ada yang dibuang" },
  { nilai: "Dibuang", label: diberikan ? "Ada sisa yang dibuang" : "Terlanjur disiapkan, lalu dibuang" },
];

export function IsianSisaObat({ id, nilai, onUbah, diberikan, satuanObat, galatJenis, galat }: {
  id: string;
  nilai: IsianSisa;
  onUbah: (nilai: IsianSisa) => void;
  diberikan: boolean;
  satuanObat: string;
  galatJenis: string | null;
  galat: GalatBuang;
}) {
  return (
    <>
      <div id={`${id}-sisa`}>
        <PilihanIsian
          judul="Isi kemasan yang dibuka"
          opsi={opsiSisa(diberikan)}
          nilai={nilai.jenis}
          onUbah={(jenis) => onUbah({ ...nilai, jenis })}
          galat={galatJenis}
          kolom="grid-cols-1 sm:grid-cols-2"
        />
      </div>
      {nilai.jenis === "Dibuang" && (
        <>
          <Medan id={`${id}-buang`} label="Jumlah yang dibuang" galat={galat.jumlah}>
            {(atribut) => (
              <span className="flex gap-1.5">
                <Input
                  {...atribut}
                  inputMode="decimal"
                  autoComplete="off"
                  maxLength={8}
                  value={nilai.jumlah}
                  onChange={(e) => onUbah({ ...nilai, jumlah: e.target.value.replace(/[^\d.,]/g, "") })}
                  className="h-8 w-28 text-xs tabular-nums md:text-xs"
                />
                <Select value={nilai.satuan} onValueChange={(satuan) => onUbah({ ...nilai, satuan })}>
                  <SelectTrigger size="sm" aria-label="Satuan yang dibuang" className="w-28 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {satuanSisa(satuanObat).map((s) => <SelectItem key={s} value={s} className="text-xs">{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </span>
            )}
          </Medan>
          <div id={`${id}-cara`}>
            <PilihanIsian
              judul="Cara membuang"
              opsi={OPSI_CARA}
              nilai={nilai.cara}
              onUbah={(cara) => onUbah({ ...nilai, cara })}
              galat={galat.cara}
              ket="Petugas kedua melihat sendiri obatnya dibuang"
              kolom="grid-cols-1 sm:grid-cols-3"
            />
          </div>
        </>
      )}
    </>
  );
}
