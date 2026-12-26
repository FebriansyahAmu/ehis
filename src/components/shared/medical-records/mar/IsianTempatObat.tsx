import InputTanggal from "@/components/inventory/pengiriman/InputTanggal";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { Medan } from "@/components/shared/Medan";
import { PeringatanBatch } from "@/components/shared/batch/PeringatanBatch";
import { PilihanIsian } from "@/components/shared/PilihanIsian";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { bedaTanggal } from "@/lib/inventory/bagiBatch";
import type { MarEntryDTO } from "@/lib/schemas/mar/mar";
import { BATCH_LAIN, opsiBatch, TIDAK_TERDAFTAR, type GalatTempat, type IsianTempat, type PilihanTempat } from "./isianTempat";

const kapital = (teks: string): string => teks.toUpperCase();

export function IsianTempatObat({ id, isian, pilihan, onUbah, dijaga, satuan, tanggal, asal, galat, memuat, galatMuat, onUlang }: {
  id: string;
  isian: IsianTempat;
  pilihan: PilihanTempat;
  onUbah: (isian: IsianTempat) => void;
  dijaga: boolean;
  satuan: string;
  tanggal: string;
  asal?: MarEntryDTO["batch"];
  galat: GalatTempat & { batch: string | null };
  memuat: boolean;
  galatMuat: string | null;
  onUlang: () => void;
}) {
  const { daftar, terpilih, nilai, batch } = pilihan;
  if (memuat) {
    return (
      <p id={`${id}-tempat`} tabIndex={-1} role="status" className="flex items-center gap-2 rounded-sm text-xs text-slate-600 outline-none focus-visible:ring-2 focus-visible:ring-emerald-600">
        <Spinner aria-hidden="true" className="size-3.5" />{galat.tempat ?? "Memuat troli di ruangan ini"}
      </p>
    );
  }
  if (galatMuat) {
    const akibat = terpilih ? `${terpilih.nama} dan batch yang tercatat tidak berubah` : "Catatan tetap bisa disimpan tanpa nomor batch";
    return <GalatSederhana judul={`Daftar troli belum bisa dimuat. ${akibat}`} pesan={galatMuat} onUlang={onUlang} />;
  }
  if (daftar.length === 0) return null;

  return (
    <>
      <div id={`${id}-tempat`}>
        <PilihanIsian
          judul="Tempatnya"
          opsi={[...daftar.map((t) => ({ nilai: t.id, label: t.nama })), { nilai: TIDAK_TERDAFTAR, label: "Tidak ada di daftar" }]}
          nilai={nilai}
          onUbah={(tempat) => onUbah({ ...isian, tempat, batch: null })}
          galat={galat.tempat}
          kolom="grid-cols-1 sm:grid-cols-2"
        />
      </div>
      {terpilih && (
        <div id={`${id}-batch`}>
          <PilihanIsian
            judul="Nomor batch di kemasannya"
            opsi={opsiBatch(terpilih, { asal, dijaga, tanggal, satuan })}
            nilai={batch}
            onUbah={(b) => onUbah({ ...isian, tempat: terpilih.id, batch: b })}
            galat={galat.batch}
            ket="Cocokkan dengan tulisan LOT atau BATCH sebelum kemasannya dibuang"
            kolom="grid-cols-1"
          />
        </div>
      )}
      {terpilih && batch === BATCH_LAIN && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Medan id={`${id}-batchLain`} label="Nomor batch" galat={galat.batchLain}>
            {(atribut) => (
              <Input
                {...atribut} value={isian.batchLain} maxLength={60} autoComplete="off" spellCheck={false}
                onChange={(e) => onUbah({ ...isian, batchLain: kapital(e.target.value) })} className="h-8 text-xs tabular-nums md:text-xs"
              />
            )}
          </Medan>
          <InputTanggal
            id={`${id}-kedaluwarsa`} label="Kedaluwarsa (opsional)" petunjuk="06/2027 atau 30/06/2027" bolehBulan
            value={isian.kedaluwarsaLain} onChange={(kedaluwarsaLain) => onUbah({ ...isian, kedaluwarsaLain })}
          />
          <PeringatanBatch beda={bedaTanggal(terpilih.batch, { batchNo: isian.batchLain, kedaluwarsa: isian.kedaluwarsaLain })} className="sm:col-span-2" />
        </div>
      )}
    </>
  );
}
