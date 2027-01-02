import { useId, useState, type ReactNode } from "react";
import { BagianKartu } from "@/components/shared/BagianKartu";
import { DialogAlasan } from "@/components/shared/DialogAlasan";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { useSession } from "@/contexts/SessionContext";
import { useSaat } from "@/hooks/useSaat";
import { useAdaDraf } from "@/lib/draf/simpananDraf";
import { skalaDewasa } from "@/lib/intensif/pantau/nilai";
import { ventilatorPada } from "@/lib/intensif/pantau/ventilator";
import { jedaLebihSering, tulisJeda } from "@/lib/intensif/rencana/jeda";
import type { LembarPantauDTO } from "@/lib/schemas/intensif/pantau";
import { MAKS_CATATAN_RENCANA, type KeadaanRencanaDTO } from "@/lib/schemas/intensif/rencanaPantau";
import { toast } from "@/lib/ui/toastStore";
import { BagianJadwal } from "./BagianJadwal";
import { BagianPenilaian } from "./BagianPenilaian";
import { BagianSasaran } from "./BagianSasaran";
import { DialogPercepat } from "./DialogPercepat";
import { DialogRencana } from "./DialogRencana";
import { DRAF_RENCANA } from "./isianRencana";
import { RiwayatRencana } from "./RiwayatRencana";
import { jedaDokter } from "./teksRencana";
import { useSimpanRencana } from "./useSimpanRencana";

interface Props {
  kunjunganId: string;
  rencana: KeadaanRencanaDTO;
  lembar: LembarPantauDTO;
  muat: () => unknown;
}

function Bagian({ judul, children }: { judul: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="min-w-0 border-t border-slate-100 pt-2.5 first:border-0 first:pt-0 @3xl:border-0 @3xl:pt-0">
      <h4 id={id} className="mb-1 text-[11px] font-medium text-slate-600">{judul}</h4>
      {children}
    </section>
  );
}

export function KartuRencana({ kunjunganId, rencana, lembar: { jadwal, penilaian, acuan, ventilator }, muat }: Props) {
  const { can } = useSession();
  const kini = new Date(useSaat()).toISOString();
  const [dialog, setDialog] = useState<"rencana" | "percepat" | "kembalikan" | null>(null);
  const adaDraf = useAdaDraf(DRAF_RENCANA, kunjunganId);
  const simpan = useSimpanRencana(kunjunganId, muat);
  const { berlaku, riwayat, dokterSendiri, bisaMempercepat } = rencana;
  const jedaDokterMenit = jedaDokter(rencana);
  const jedaKiniMenit = berlaku?.jedaPerawatMenit ?? jedaDokterMenit;
  const dipercepat = berlaku?.jedaPerawatMenit != null ? berlaku : null;
  const bolehUbah = can("clinical.intensif", "create");
  const konteks = { dewasa: skalaDewasa(acuan.kelompok), berventilator: ventilatorPada(ventilator.episode, kini) !== null };
  const tutup = () => setDialog(null);

  async function kembalikan(menggantikan: string, alasan: string) {
    await simpan({ aksi: "Kembalikan", menggantikan, alasan });
    toast.success("Jeda dikembalikan", `Diukur tiap ${tulisJeda(jedaDokterMenit)}`);
    void muat();
  }

  return (
    <BagianKartu
      judul="Rencana pantau"
      aksi={bolehUbah && (
        <div className="flex flex-wrap justify-end gap-1.5">
          {dipercepat && bisaMempercepat && (
            <Button type="button" variant="ghost" size="xs" className={SENTUH} onClick={() => setDialog("kembalikan")}>Kembali tiap {tulisJeda(jedaDokterMenit)}</Button>
          )}
          {bisaMempercepat && !dokterSendiri && jedaLebihSering(jedaKiniMenit).length > 0 && (
            <Button type="button" variant="outline" size="xs" className={SENTUH} onClick={() => setDialog("percepat")}>Ukur lebih sering</Button>
          )}
          {dokterSendiri && (
            <Button type="button" variant="outline" size="xs" className={SENTUH} onClick={() => setDialog("rencana")}>
              {adaDraf ? "Lanjutkan isian" : berlaku ? "Ubah rencana" : "Tetapkan rencana"}
            </Button>
          )}
        </div>
      )}
    >
      <div className="grid gap-x-6 gap-y-2.5 text-xs tabular-nums @3xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.2fr)]">
        {jadwal && <Bagian judul="Jadwal pengukuran"><BagianJadwal jadwal={jadwal} rencana={rencana} /></Bagian>}
        <Bagian judul="Sasaran"><BagianSasaran rencana={rencana} {...konteks} /></Bagian>
        {penilaian.length > 0 && <Bagian judul="Penilaian 24 jam terakhir"><BagianPenilaian penilaian={penilaian} /></Bagian>}
      </div>
      {berlaku?.catatan && <p className="mt-2.5 rounded-lg bg-slate-50 px-3 py-2 text-xs/relaxed break-words whitespace-pre-line text-slate-700">{berlaku.catatan}</p>}
      <RiwayatRencana riwayat={riwayat} />
      {dialog === "rencana" && dokterSendiri && (
        <DialogRencana
          key={berlaku?.id ?? "baru"}
          kunjunganId={kunjunganId}
          rencana={rencana}
          dokter={dokterSendiri}
          acuan={acuan}
          {...konteks}
          onSimpan={simpan}
          onTersimpan={() => {
            tutup();
            void muat();
          }}
          onTutup={tutup}
        />
      )}
      {dialog === "percepat" && (
        <DialogPercepat jedaKiniMenit={jedaKiniMenit} menggantikan={berlaku?.id ?? null} onSimpan={simpan} onTersimpan={() => void muat()} onTutup={tutup} />
      )}
      {dialog === "kembalikan" && dipercepat && (
        <DialogAlasan
          judul={`Kembali tiap ${tulisJeda(jedaDokterMenit)}`}
          deskripsi={`Sekarang tiap ${tulisJeda(jedaKiniMenit)}, dipercepat ${dipercepat.petugas}. ${dipercepat.alasan ?? ""}`.trim()}
          simpan="Kembalikan jeda"
          maks={MAKS_CATATAN_RENCANA}
          onKirim={(alasan) => kembalikan(dipercepat.id, alasan)}
          onTutup={tutup}
        />
      )}
    </BagianKartu>
  );
}
