import { useState } from "react";
import { PencilLine } from "lucide-react";
import { Catatan } from "@/components/antrean/shared/antreanUi";
import { useSession } from "@/contexts/SessionContext";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { IsiLembar } from "@/components/shared/medical-records/mutasi/IsiLembar";
import { LembarTransferForm } from "@/components/shared/medical-records/mutasi/LembarTransferForm";
import { Button } from "@/components/ui/button";
import { useAksi } from "@/hooks/useAksi";
import { simpanLembarTransfer, type LembarTransferInput, type MutasiDTO } from "@/lib/api/mutasi";
import type { KeluarIntensifDTO } from "@/lib/schemas/intensif/keluar";
import { MAKS_OBAT_LEMBAR } from "@/lib/schemas/mutasi";
import { toast } from "@/lib/ui/toastStore";
import { tulisTerapi } from "./isianKeluar";

interface Props {
  kunjunganId: string;
  pindah: MutasiDTO;
  terapi: Pick<KeluarIntensifDTO, "obat" | "alat">;
  terkini: boolean;
  onTersimpan: () => Promise<void>;
  onTutup: () => void;
}

export function LangkahLembar({ kunjunganId, pindah, terapi, terkini, onTersimpan, onTutup }: Props) {
  const { session } = useSession();
  const { memproses, galat, jalankan } = useAksi();
  const [ubah, setUbah] = useState(false);
  const { lembarTransfer } = pindah;

  async function simpan(input: LembarTransferInput) {
    await simpanLembarTransfer(kunjunganId, pindah.id, input);
    toast.success("Lembar transfer disimpan");
    setUbah(false);
    await onTersimpan();
  }

  if (lembarTransfer && terkini && !ubah) {
    return (
      <div className="flex flex-col items-start gap-3 p-4">
        <IsiLembar lembar={lembarTransfer} />
        <Button type="button" variant="outline" size="xs" onClick={() => setUbah(true)} className={SENTUH}><PencilLine aria-hidden="true" /> Ubah isinya</Button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 bg-slate-50/70 p-3 sm:p-4">
      <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-xs/relaxed text-rose-900 empty:hidden">{galat}</p>
      {lembarTransfer && !terkini && (
        <Catatan nada="amber">Obat dan infusnya diputuskan sesudah lembar ini diisi. Cocokkan bagian Alat dan terapi dengan langkah 3, lalu simpan lagi.</Catatan>
      )}
      <LembarTransferForm
        m={pindah}
        kunjunganId={kunjunganId}
        penulis={session?.namaTampil ?? null}
        awal={{
          obatCairan: tulisTerapi(terapi, MAKS_OBAT_LEMBAR),
          alatTerpasang: terapi.alat.some(({ jenis }) => jenis === "Ventilator") ? ["Ventilator"] : [],
        }}
        busy={memproses}
        onSave={(input) => void jalankan(() => simpan(input))}
        onClose={() => (ubah ? setUbah(false) : onTutup())}
      />
    </div>
  );
}
