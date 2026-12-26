import { useCallback, useId, useState } from "react";
import { Info, Users } from "lucide-react";
import { KepalaKartu, KerangkaDaftar, KosongData, TombolUnduh, UbinAngka, useStatusAksi } from "@/components/bpjs/shared/daftarUi";
import { KARTU } from "@/components/bpjs/shared/vclaimUi";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useMuat } from "@/hooks/useMuat";
import { getPenerimaBatch, type BatchDitemukanDTO, type LacakBatchDTO } from "@/lib/api/farmasi/lacakBatch";
import { cn } from "@/lib/ui/utils";
import { ringkasPenerima, unduhPenerima } from "./petaLacak";
import { TabelPenerima } from "./TabelPenerima";

const PER_TAMPIL = 50;
const ANGKA = new Intl.NumberFormat("id-ID");

function SisaStok({ sisa, satuan }: { sisa: LacakBatchDTO["sisa"]; satuan: string }) {
  if (sisa.length === 0) return <p className="text-xs text-muted-foreground">Batch ini sudah tidak ada di stok.</p>;
  return (
    <div className="flex flex-col gap-1.5">
      <h3 className="text-xs font-semibold">Sisa stok yang perlu dipisahkan</h3>
      <ul className="flex flex-wrap gap-1.5">
        {sisa.map(({ lokasi, jumlah }) => (
          <li key={lokasi} className="rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs tabular-nums">
            {lokasi} <span className="font-semibold">{ANGKA.format(jumlah)} {satuan}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Isi({ batch, data }: { batch: BatchDitemukanDTO; data: LacakBatchDTO }) {
  const [batas, setBatas] = useState(PER_TAMPIL);
  const { penerima, total, sisa } = data;
  const { pasien, dilayani, tanpaTelepon, adaPerkiraan } = ringkasPenerima(penerima);
  const tersisa = penerima.length - batas;
  return (
    <>
      <div className="flex flex-col gap-3 px-4">
        <dl className="grid grid-cols-1 gap-2 sm:grid-cols-3">
          <UbinAngka label="Pasien" nilai={ANGKA.format(pasien)} ket={`${ANGKA.format(total)} kunjungan`} />
          <UbinAngka label="Masih dilayani" nilai={ANGKA.format(dilayani)} nada={dilayani > 0 ? "amber" : undefined} />
          <UbinAngka label="Tanpa nomor telepon" nilai={ANGKA.format(tanpaTelepon)} nada={tanpaTelepon > 0 ? "amber" : undefined} />
        </dl>
        <SisaStok sisa={sisa} satuan={batch.satuan} />
        {adaPerkiraan && (
          <p className="flex items-start gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-xs/relaxed text-amber-900">
            <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
            Sebagian batch hanya perkiraan. Nomornya tidak ditulis saat diserahkan, jadi diambil dari stok yang paling dekat kedaluwarsa. Periksa juga pasien
            lain yang menerima barang ini di tanggal yang sama.
          </p>
        )}
        {total > penerima.length && (
          <p className="text-xs text-amber-800">Yang tampil dan diunduh hanya {ANGKA.format(penerima.length)} kunjungan terbaru dari {ANGKA.format(total)}.</p>
        )}
      </div>
      {penerima.length === 0 ? (
        <KosongData ikon={Users} judul="Belum ada pasien yang tercatat" deskripsi="Batch ini belum pernah diserahkan ke pasien." />
      ) : (
        <div className="flex flex-col gap-3 px-1">
          <TabelPenerima baris={penerima.slice(0, batas)} satuan={batch.satuan} judul={`Pasien yang menerima ${batch.nama} batch ${batch.batchNo}`} />
          {tersisa > 0 && (
            <Button type="button" variant="secondary" size="xs" onClick={() => setBatas((n) => n + PER_TAMPIL)} className={cn(SENTUH, "self-center")}>
              Tampilkan {Math.min(tersisa, PER_TAMPIL)} lagi
            </Button>
          )}
        </div>
      )}
    </>
  );
}

export function PenerimaBatch({ batch }: { batch: BatchDitemukanDTO }) {
  const id = useId();
  const { teks, umumkan } = useStatusAksi();
  const ambil = useCallback((signal: AbortSignal) => getPenerimaBatch(batch, signal), [batch]);
  const { data, galat, muat } = useMuat(ambil);
  const jumlah = data?.penerima.length ?? 0;

  function unduh() {
    if (!data) return;
    unduhPenerima(batch, data.penerima);
    umumkan(`${jumlah} baris diunduh`);
  }

  return (
    <Card className={KARTU}>
      <section aria-labelledby={id} aria-busy={!data && !galat} className="flex flex-col gap-3 py-4">
        <KepalaKartu judulId={id} judul={`${batch.nama}, batch ${batch.batchNo}`} deskripsi="Pasien yang masih dilayani di atas, lalu yang terakhir menerima">
          <TombolUnduh onClick={unduh} jumlah={jumlah} />
          <span role="status" className="sr-only">{teks || (data ? `${data.total} kunjungan menerima batch ini` : "")}</span>
        </KepalaKartu>
        {galat && <div className="px-4"><GalatMuatan sebutan="Daftar pasien" adaData={data !== null} galat={galat} onUlang={() => void muat()} /></div>}
        {data ? <Isi batch={batch} data={data} /> : !galat && <KerangkaDaftar baris={5} tinggi="h-12" />}
      </section>
    </Card>
  );
}
