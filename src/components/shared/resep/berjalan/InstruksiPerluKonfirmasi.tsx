import { PhoneCall } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useSession } from "@/contexts/SessionContext";
import { useAksi } from "@/hooks/useAksi";
import { useSaat } from "@/hooks/useSaat";
import { konfirmasiInstruksi } from "@/lib/api/resep/resep";
import { lewatKonfirmasi } from "@/lib/resep/instruksi";
import type { InstruksiObatDTO } from "@/lib/schemas/resep/resep";
import { waktuSingkat } from "@/lib/time/localTime";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import type { ResepKunjungan } from "../useResepKunjungan";
import { instruksiMenunggu, susunBerjalan, type InstruksiMenunggu } from "./susunBerjalan";

const isiInstruksi = ({ jenis, berlakuSampai }: InstruksiObatDTO): string =>
  jenis === "Henti" ? "dihentikan" : `dilanjutkan sampai ${berlakuSampai ? waktuSingkat(berlakuSampai) : "waktu yang tidak tercatat"}`;

export function InstruksiPerluKonfirmasi({ kunjunganId, resep: { data, muat }, className }: {
  kunjunganId: string;
  resep: ResepKunjungan;
  className?: string;
}) {
  const { session } = useSession();
  const { memproses, galat, jalankan } = useAksi();
  const saat = useSaat();
  const { berjalan, dihentikan } = susunBerjalan(data ?? [], saat);
  const daftar = instruksiMenunggu([...berjalan, ...dihentikan], session?.pegawaiId);
  if (daftar.length === 0) return null;

  async function konfirmasi({ obat, instruksi }: InstruksiMenunggu) {
    await konfirmasiInstruksi(kunjunganId, instruksi.id);
    toast.success("Instruksi dikonfirmasi", obat.item.namaObat);
    await muat();
  }

  return (
    <div className={cn("bg-amber-50/70 px-4 py-3", className)}>
      <h4 className="flex items-center gap-2 text-xs font-semibold text-amber-950">
        <PhoneCall aria-hidden="true" className="size-3.5 shrink-0" />
        {daftar.length} instruksi Anda menunggu konfirmasi
      </h4>
      <ul className="mt-1.5 space-y-2">
        {daftar.map(({ obat, instruksi }) => (
          <li key={instruksi.id} className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <p className="min-w-0 flex-1 text-xs/relaxed text-slate-900">
              <span className="font-medium">{obat.item.namaObat}</span> {isiInstruksi(instruksi)}
              <span className="block text-[11px] text-slate-700 tabular-nums">
                {instruksi.sumber}, {waktuSingkat(instruksi.pada)}, ditulis {instruksi.pencatat}
                {lewatKonfirmasi(instruksi, saat) && <span className="font-semibold text-rose-800">. Sudah lewat 24 jam</span>}
              </span>
            </p>
            <Button
              type="button" variant="outline" size="xs" aria-disabled={memproses}
              onClick={() => void jalankan(() => konfirmasi({ obat, instruksi }))}
              aria-label={`Konfirmasi instruksi ${obat.item.namaObat} ${isiInstruksi(instruksi)}`}
              className={cn(SENTUH, "shrink-0 bg-white")}
            >
              {memproses && <Spinner aria-hidden="true" />}Benar, konfirmasi
            </Button>
          </li>
        ))}
      </ul>
      <p role="alert" className="mt-1.5 text-[11px] text-rose-800 empty:hidden">{galat}</p>
    </div>
  );
}
