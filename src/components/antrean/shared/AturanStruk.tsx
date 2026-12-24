import { useId } from "react";
import { Field, FieldContent, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { LEBAR_KERTAS, ubahAturanApm, useAturanApm } from "@/lib/antrean/apm/aturApmStore";
import { PilihanMesin, type UkuranAturan } from "./PilihanMesin";

const PILIHAN_KERTAS = LEBAR_KERTAS.map((nilai) => ({ nilai, label: `${nilai} mm` }));

const TEKS = {
  kiosk: { label: "text-base", ket: "text-sm" },
  meja: { label: "text-xs", ket: "text-xs" },
} as const;

export function AturanStruk({ ukuran }: { ukuran: UkuranAturan }) {
  const id = useId();
  const { cetakOtomatis, lebar } = useAturanApm();
  const teks = TEKS[ukuran];
  return (
    <>
      <Field orientation="horizontal">
        <FieldContent>
          <FieldLabel htmlFor={`${id}-cetak`} className={teks.label}>
            Cetak struk otomatis
          </FieldLabel>
          <FieldDescription id={`${id}-ket`} className={teks.ket}>
            Struk langsung dicetak saat nomor terbit. Agar tanpa kotak dialog cetak, jalankan Chrome dengan opsi
            --kiosk-printing.
          </FieldDescription>
        </FieldContent>
        <Switch
          id={`${id}-cetak`}
          aria-describedby={`${id}-ket`}
          checked={cetakOtomatis}
          onCheckedChange={(nyala) => ubahAturanApm({ cetakOtomatis: nyala })}
        />
      </Field>
      <PilihanMesin
        ukuran={ukuran}
        judul="Lebar kertas printer"
        nilai={lebar}
        pilihan={PILIHAN_KERTAS}
        onUbah={(baru) => ubahAturanApm({ lebar: baru })}
      />
    </>
  );
}
