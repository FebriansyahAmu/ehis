import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Segmen, SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { galatRujukan } from "@/lib/lab/rujukanUmur";
import { emptyLabRujukan, SATUAN_USIA, type LabParameterRow, type LabRujukanRow, type SatuanUsia } from "@/lib/master/labTestCatalog";
import { cn } from "@/lib/ui/utils";

const KELAMIN: { value: LabRujukanRow["gender"]; label: string }[] = [
  { value: "LP", label: "Semua" },
  { value: "L", label: "L" },
  { value: "P", label: "P" },
];

const KOLOM = ["Jenis kelamin", "Umur (dari – sampai)", "Rujukan (bawah – atas)", "Kritis (bawah – atas)", "Keterangan"];

const bacaAngka = (isi: string): number | undefined => (isi.trim() ? Number(isi.replace(",", ".")) : undefined);

const tulisAngka = (nilai: number | undefined): string => (nilai === undefined || Number.isNaN(nilai) ? "" : String(nilai));

function Angka({ label, nilai, contoh = "—", onUbah }: {
  label: string; nilai: number | undefined; contoh?: string; onUbah: (nilai: number | undefined) => void;
}) {
  const [ketikan, setKetikan] = useState("");
  return (
    <Input
      inputMode="decimal" autoComplete="off" aria-label={label} placeholder={contoh}
      value={Object.is(bacaAngka(ketikan), nilai) ? ketikan : tulisAngka(nilai)}
      onChange={(e) => {
        setKetikan(e.target.value);
        onUbah(bacaAngka(e.target.value));
      }}
      className="h-7 w-16 bg-white px-2 text-xs tabular-nums md:text-xs"
    />
  );
}

function Baris({ nomor, baris, umum, onUbah, onHapus }: {
  nomor: number;
  baris: LabRujukanRow;
  umum: Pick<LabParameterRow, "criticalLow" | "criticalHigh">;
  onUbah: (perubahan: Partial<LabRujukanRow>) => void;
  onHapus: () => void;
}) {
  const galat = galatRujukan(baris);
  const sebut = (isi: string) => `${isi}, rentang ${nomor}`;
  return (
    <>
      <tr className={cn("align-middle", galat && "bg-rose-50/60")}>
        <td className="py-1.5 pr-2 pl-3">
          <Segmen label={sebut("Jenis kelamin")} value={baris.gender} opsi={KELAMIN} onChange={(gender) => onUbah({ gender })} />
        </td>
        <td className="px-2 py-1.5">
          <span className="flex items-center gap-1">
            <Angka label={sebut("Umur dari")} nilai={baris.usiaMin} onUbah={(usiaMin) => onUbah({ usiaMin })} />
            <Angka label={sebut("Umur sampai")} nilai={baris.usiaMax} onUbah={(usiaMax) => onUbah({ usiaMax })} />
            <Select value={baris.satuanUsia ?? "tahun"} onValueChange={(satuan: SatuanUsia) => onUbah({ satuanUsia: satuan })}>
              <SelectTrigger size="sm" aria-label={sebut("Satuan umur")} className="bg-white px-2 text-xs data-[size=sm]:h-7"><SelectValue /></SelectTrigger>
              <SelectContent data-accent="sky" position="popper">
                {SATUAN_USIA.map((s) => <SelectItem key={s} value={s} className="text-xs">{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </span>
        </td>
        <td className="px-2 py-1.5">
          <span className="flex items-center gap-1">
            <Angka label={sebut("Batas bawah rujukan")} nilai={baris.low} onUbah={(low = NaN) => onUbah({ low })} />
            <Angka label={sebut("Batas atas rujukan")} nilai={baris.high} onUbah={(high = NaN) => onUbah({ high })} />
          </span>
        </td>
        <td className="px-2 py-1.5">
          <span className="flex items-center gap-1">
            <Angka label={sebut("Batas kritis bawah")} nilai={baris.criticalLow} contoh={umum.criticalLow?.toString()} onUbah={(criticalLow) => onUbah({ criticalLow })} />
            <Angka label={sebut("Batas kritis atas")} nilai={baris.criticalHigh} contoh={umum.criticalHigh?.toString()} onUbah={(criticalHigh) => onUbah({ criticalHigh })} />
          </span>
        </td>
        <td className="px-2 py-1.5">
          <Input
            aria-label={sebut("Keterangan")} value={baris.keterangan ?? ""} placeholder="Opsional"
            onChange={(e) => onUbah({ keterangan: e.target.value || undefined })}
            className="h-7 min-w-28 bg-white px-2 text-xs md:text-xs"
          />
        </td>
        <td className="py-1.5 pr-2 pl-1 text-right">
          <Button type="button" variant="ghost" size="icon-xs" aria-label={`Hapus rentang ${nomor}`} onClick={onHapus} className={cn(SENTUH, "text-slate-500 hover:bg-rose-50 hover:text-rose-700")}>
            <Trash2 aria-hidden="true" />
          </Button>
        </td>
      </tr>
      {galat && (
        <tr className="bg-rose-50/60">
          <td colSpan={KOLOM.length + 1} role="alert" className="px-3 pb-1.5 text-[11px] font-medium text-rose-800">{galat}</td>
        </tr>
      )}
    </>
  );
}

export function RentangRujukan({ param, onUbah }: { param: LabParameterRow; onUbah: (rujukan: LabRujukanRow[]) => void }) {
  const { rujukan } = param;
  return (
    <div data-accent="sky" className="flex flex-col gap-2">
      <div
        role="region" aria-label={`Rentang rujukan ${param.nama}`} tabIndex={0}
        className="relative overflow-x-auto rounded-lg ring-1 ring-slate-200 focus-visible:outline-2 focus-visible:outline-sky-600"
      >
        <table className="w-full text-xs">
          <thead>
            <tr className="bg-slate-50 text-left text-[11px] whitespace-nowrap text-slate-600">
              {KOLOM.map((k) => <th key={k} scope="col" className="px-2 py-1.5 font-medium first:pl-3">{k}</th>)}
              <th scope="col" className="w-8"><span className="sr-only">Hapus</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rujukan.length === 0 && (
              <tr><td colSpan={KOLOM.length + 1} className="px-3 py-3 text-center text-[11px] text-muted-foreground">Belum ada rentang rujukan.</td></tr>
            )}
            {rujukan.map((baris, i) => (
              <Baris
                key={baris.id} nomor={i + 1} baris={baris} umum={param}
                onUbah={(perubahan) => onUbah(rujukan.map((r) => (r.id === baris.id ? { ...r, ...perubahan } : r)))}
                onHapus={() => onUbah(rujukan.filter((r) => r.id !== baris.id))}
              />
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-start gap-x-3 gap-y-1.5">
        <Button type="button" variant="outline" size="xs" onClick={() => onUbah([...rujukan, emptyLabRujukan()])} className={cn(SENTUH, "bg-white")}>
          <Plus aria-hidden="true" />Tambah rentang
        </Button>
        <p className="min-w-0 flex-1 text-[11px]/relaxed text-muted-foreground">
          Rentang tanpa umur dianggap rujukan dewasa. Bila dipakai untuk pasien di bawah 18 tahun, hasilnya bertanda (dewasa).
          Rentang umur yang bertumpuk: yang paling sempit dipakai. Batas kritis yang kosong mengikuti batas kritis parameter.
        </p>
      </div>
    </div>
  );
}
