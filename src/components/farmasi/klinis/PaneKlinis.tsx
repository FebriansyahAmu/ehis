import { useState, type ReactNode } from "react";
import { Plus } from "lucide-react";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useSession } from "@/contexts/SessionContext";
import { perluTindakLanjut } from "@/lib/farmasi/klinis/aturan";
import type { JenisCatatan } from "@/lib/farmasi/klinis/katalog";
import type { AcuanDraf } from "@/lib/draf/simpananDraf";
import type { BodyUntuk, CatatanDTO, CatatanKlinisBody, FarmasiKlinisDTO } from "@/lib/schemas/farmasi/klinis";
import { toast } from "@/lib/ui/toastStore";
import type { AlatKartu } from "./KartuKlinis";
import { useFarmasiKlinis } from "./useFarmasiKlinis";

export interface AlatForm<J extends JenisCatatan> {
  data: FarmasiKlinisDTO;
  onSimpan: (isi: BodyUntuk<J>) => Promise<void>;
  onTutup: () => void;
}

interface Props<J extends JenisCatatan> {
  resepId: string;
  jenis: J;
  judul: string;
  keterangan: string;
  tombol: string;
  kosong: string;
  tersimpan: string;
  draf: AcuanDraf;
  form: (alat: AlatForm<J>) => ReactNode;
  kartu: (catatan: CatatanDTO<J>, alat: AlatKartu) => ReactNode;
  tambahan?: (data: FarmasiKlinisDTO) => ReactNode;
}

export function PaneKlinis<J extends JenisCatatan>({ resepId, jenis, judul, keterangan, tombol, kosong, tersimpan, draf, form, kartu, tambahan }: Props<J>) {
  const { can } = useSession();
  const { data, galat, muat, buat, lanjutkan, hapus, hapusLanjutan } = useFarmasiKlinis(resepId);
  const [dibuka, setDibuka] = useState<boolean | null>(null);

  const berizin = can("ancillary.farmasi.telaah", "update");
  const halangan = data?.halangan[jenis] ?? null;
  const boleh = berizin && !halangan;
  const mencatat = !!data && boleh && (dibuka ?? draf.baca(data.kunjunganId) !== null);
  const milik = (data?.catatan ?? []).filter((c) => c.jenis === jenis);
  const daftar = [...milik.filter(perluTindakLanjut), ...milik.filter((c) => !perluTindakLanjut(c))] as CatatanDTO<J>[];

  async function simpan(isi: BodyUntuk<J>) {
    await buat(isi as CatatanKlinisBody);
    setDibuka(false);
    toast.success(tersimpan);
  }

  const alatKartu = (id: string): AlatKartu => ({
    bolehTulis: boleh || (berizin && jenis === "Masalah"),
    bolehHapus: boleh,
    onLanjut: async (isi) => {
      await lanjutkan(id, isi);
      toast.success("Tindak lanjut tersimpan");
    },
    onHapus: (alasan) => hapus(id, alasan),
    onHapusLanjutan: (lanjutanId, alasan) => hapusLanjutan(id, lanjutanId, alasan),
  });

  return (
    <section data-accent="emerald" aria-labelledby={`judul-${jenis}`} className="@container mx-auto max-w-4xl space-y-4">
      <div className="flex flex-wrap items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 id={`judul-${jenis}`} className="text-base font-semibold text-slate-900">{judul}</h3>
          <p className="max-w-[65ch] text-xs/relaxed text-slate-600">{keterangan}</p>
        </div>
        {data && boleh && !mencatat && (
          <Button type="button" size="xs" className={SENTUH} onClick={() => setDibuka(true)}>
            <Plus aria-hidden="true" />
            {tombol}
          </Button>
        )}
      </div>
      <GalatMuatan sebutan={judul} adaData={!!data} galat={galat} onUlang={() => void muat()} />
      {!data && !galat && (
        <div className="space-y-3" aria-label="Memuat catatan">
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      )}
      {halangan && berizin && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 ring-1 ring-amber-200 ring-inset">{halangan}</p>}
      {data && mencatat && form({ data, onSimpan: simpan, onTutup: () => setDibuka(false) })}
      {data && daftar.length === 0 && !mencatat && <p className="rounded-xl bg-white px-4 py-8 text-center text-xs text-slate-600 ring-1 ring-slate-200">{kosong}</p>}
      {daftar.length > 0 && <ul className="space-y-3">{daftar.map((c) => kartu(c, alatKartu(c.id)))}</ul>}
      {data && tambahan?.(data)}
    </section>
  );
}
