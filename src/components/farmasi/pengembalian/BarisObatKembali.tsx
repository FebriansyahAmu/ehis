import { InputAngka } from "@/components/inventory/barang/InputAngka";
import { Medan } from "@/components/shared/Medan";
import { PilihanIsian } from "@/components/shared/PilihanIsian";
import { Checkbox } from "@/components/ui/checkbox";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ALASAN_KEMBALI, KONDISI_OBAT, type AlasanKembali, type ObatBisaKembaliDTO } from "@/lib/schemas/pengembalian/pengembalian";
import { waktuSingkat } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { TandaObat } from "../TandaObat";
import { LABEL_ALASAN, LABEL_KONDISI, type BarisKembali, type GalatKembali, type MedanKembali } from "./isianKembali";

const OPSI_KONDISI = KONDISI_OBAT.map((nilai) => ({ nilai, label: LABEL_KONDISI[nilai] }));

export const idKembali = (prefix: string, obatId: string, medan: MedanKembali) => `${prefix}-${obatId}-${medan}`;

export function BarisObatKembali({ prefix, obat, isi, galat, onPilih, onUbah }: {
  prefix: string;
  obat: ObatBisaKembaliDTO;
  isi: BarisKembali | undefined;
  galat: readonly GalatKembali[];
  onPilih: (dipilih: boolean) => void;
  onUbah: (perubahan: Partial<BarisKembali>) => void;
}) {
  const { resepItemId, namaObat, satuan, maks, jumlahDiserahkan, sudahKembali } = obat;
  const idPilih = `${prefix}-${resepItemId}`;
  const idAsal = `${idPilih}-asal`;
  const pesan = (medan: MedanKembali) => galat.find((g) => g.obatId === resepItemId && g.medan === medan)?.pesan ?? null;

  return (
    <li className={cn("px-4 py-2.5", isi && "bg-emerald-50/40")}>
      <div className="flex items-start gap-2.5">
        <Checkbox
          id={idPilih}
          checked={!!isi}
          disabled={maks === 0}
          aria-describedby={idAsal}
          onCheckedChange={(v) => onPilih(v === true)}
          className="mt-0.5 bg-white data-[state=checked]:border-emerald-600 data-[state=checked]:bg-emerald-600"
        />
        <div className="min-w-0 flex-1">
          <label htmlFor={idPilih} className={cn("flex flex-wrap items-center gap-1.5 text-xs font-medium text-slate-900", maks > 0 && "cursor-pointer")}>
            {namaObat}<TandaObat {...obat} />
          </label>
          <p id={idAsal} className="text-[11px] text-slate-600 tabular-nums">
            {jumlahDiserahkan === 0
              ? "Semua obatnya dipakai dari troli, tidak ada yang bisa dikembalikan"
              : `Diserahkan ${jumlahDiserahkan} ${satuan} pada ${waktuSingkat(obat.diserahkan)}`}
            {sudahKembali > 0 && `, sudah dikembalikan ${sudahKembali}`}
          </p>
        </div>
      </div>
      {isi && (
        <div className="mt-2.5 grid gap-3 pl-6.5 @xl:grid-cols-[9rem_minmax(0,1fr)]">
          <Medan id={idKembali(prefix, resepItemId, "jumlah")} label={`Jumlah (${satuan})`} galat={pesan("jumlah")} ket={`Paling banyak ${maks}`}>
            {(atribut) => <InputAngka {...atribut} label={`jumlah ${namaObat}`} min={1} value={isi.jumlah} onChange={(jumlah) => onUbah({ jumlah })} />}
          </Medan>
          <Medan id={idKembali(prefix, resepItemId, "alasan")} label="Alasan" galat={pesan("alasan") ?? pesan("catatan")}>
            {(atribut) => (
              <Select value={isi.alasan} onValueChange={(alasan) => onUbah({ alasan: alasan as AlasanKembali })}>
                <SelectTrigger {...atribut} size="sm" className="w-full bg-white text-xs"><SelectValue placeholder="Pilih alasan" /></SelectTrigger>
                <SelectContent>
                  {ALASAN_KEMBALI.map((a) => <SelectItem key={a} value={a} className="text-xs">{LABEL_ALASAN[a]}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
          </Medan>
          <div className="@xl:col-span-2">
            <PilihanIsian judul="Kondisi" opsi={OPSI_KONDISI} nilai={isi.kondisi} onUbah={(kondisi) => onUbah({ kondisi })} kolom="grid-cols-1 @md:grid-cols-3" />
          </div>
        </div>
      )}
    </li>
  );
}
