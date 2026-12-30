import { KakiForm } from "@/components/shared/KakiForm";
import { TombolBatal } from "@/components/shared/draf/TombolBatal";
import type { GalatIsian } from "@/lib/schemas/galatIsian";

export interface KeadaanKaki {
  nama: string;
  baru: boolean;
  berubah: boolean;
  memproses: boolean;
  galat: GalatIsian;
  onBatal: () => void;
}

function keterangan({ baru, berubah, memproses }: KeadaanKaki): string {
  if (memproses) return "Menyimpan…";
  if (berubah) return "Perubahan belum disimpan";
  return baru ? "Belum tersimpan" : "Tidak ada perubahan";
}

export function KakiNode(keadaan: KeadaanKaki) {
  const { nama, baru, berubah, memproses, galat, onBatal } = keadaan;
  const salah = Object.values(galat).filter((pesan) => pesan !== undefined);

  return (
    <div data-accent="teal" className="border-t border-slate-100 pt-3">
      <KakiForm
        simpan={baru ? "Simpan" : "Simpan perubahan"}
        galat={salah.length > 1 ? `${salah.length} isian perlu diperbaiki` : salah[0] ?? null}
        memproses={memproses}
        terkunci={!baru && !berubah}
        batal={
          <>
            <p role="status" className="text-[11px] text-slate-600">
              {keterangan(keadaan)}
            </p>
            {(baru || berubah) && <TombolBatal berubah={berubah} isian={nama} disabled={memproses} onBatal={onBatal} />}
          </>
        }
      />
    </div>
  );
}
