import { useCallback, useId } from "react";
import { KepalaKartu, KerangkaDaftar } from "@/components/bpjs/shared/daftarUi";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { KolomCari } from "@/components/shared/daftar/KolomCari";
import { Card } from "@/components/ui/card";
import { useKataCari } from "@/hooks/useKataCari";
import { useMuat } from "@/hooks/useMuat";
import { useNilaiIngat } from "@/hooks/useNilaiIngat";
import { cariBatch, type BatchDitemukanDTO } from "@/lib/api/farmasi/lacakBatch";
import { makeIngatan } from "@/lib/ingatan/ingatan";
import { MAKS_BATCH, MAKS_NOMOR, MIN_NOMOR } from "@/lib/schemas/farmasi/lacakBatch";
import { cn } from "@/lib/ui/utils";
import { DaftarBatch } from "./DaftarBatch";
import { PenerimaBatch } from "./PenerimaBatch";
import { kunciBatch } from "./petaLacak";

interface Layar {
  kata: string;
  terpilih: BatchDitemukanDTO | null;
}

interface HasilCari {
  q: string;
  daftar: BatchDitemukanDTO[];
}

const BATAS = { min: MIN_NOMOR, maks: MAKS_NOMOR };
const LAYAR_AWAL: Layar = { kata: "", terpilih: null };
const INGATAN = makeIngatan<Layar>({ maks: 1 });

export default function LacakBatchPane() {
  const id = useId();
  const [{ kata, terpilih }, setLayar] = useNilaiIngat(INGATAN, "batch", LAYAR_AWAL);
  const { q, cariSekarang, kurang } = useKataCari(kata, BATAS);
  const ambil = useCallback(async (signal: AbortSignal): Promise<HasilCari> => ({ q, daftar: q ? await cariBatch(q, signal) : [] }), [q]);
  const { data, galat, memuat, muat } = useMuat(ambil);
  const sesuai = data?.q === q;
  const daftar = data?.daftar ?? [];
  const status = q && sesuai ? (daftar.length > 0 ? `${daftar.length} batch cocok` : `Tidak ada batch bernomor ${q}`) : "";

  return (
    <div className="flex flex-col gap-3">
      <Card className={KARTU}>
        <section aria-labelledby={id} className="flex flex-col gap-3 py-4">
          <KepalaKartu judulId={id} judul="Lacak batch" deskripsi="Cari pasien yang menerima satu batch obat atau BMHP, misalnya saat batch itu ditarik BPOM" />
          <div className="flex flex-col gap-2 px-4">
            <KolomCari
              label="Nomor batch"
              placeholder="Nomor batch di kemasan"
              petunjuk={kurang ? `Tulis paling sedikit ${MIN_NOMOR} huruf atau angka` : "Boleh sebagian nomornya. Huruf besar dan kecil dianggap sama"}
              perhatian={kurang}
              nilai={kata}
              onUbah={(baru) => setLayar((lama) => ({ ...lama, kata: baru }))}
              onCari={cariSekarang}
              mencari={q !== "" && memuat}
            />
            <GalatMuatan sebutan="Hasil pencarian" adaData={false} galat={q ? galat : null} onUlang={() => void muat()} />
            <p role="status" className={cn("text-xs text-muted-foreground", daftar.length > 0 && "sr-only")}>{status}</p>
            {q && !sesuai && !galat && daftar.length === 0 && <KerangkaDaftar baris={2} tinggi="h-11" />}
            {q && daftar.length > 0 && (
              <div className={cn("transition-opacity", !sesuai && "opacity-60")}>
                <DaftarBatch daftar={daftar} terpilih={terpilih && kunciBatch(terpilih)} onPilih={(batch) => setLayar((lama) => ({ ...lama, terpilih: batch }))} />
              </div>
            )}
            {daftar.length >= MAKS_BATCH && <p className="text-[11px] text-muted-foreground">Tampil {MAKS_BATCH} teratas. Tulis nomornya lebih lengkap bila batchnya belum terlihat.</p>}
          </div>
        </section>
      </Card>
      {terpilih && <PenerimaBatch key={kunciBatch(terpilih)} batch={terpilih} />}
    </div>
  );
}
