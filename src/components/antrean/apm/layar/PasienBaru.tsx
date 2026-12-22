import { useState } from "react";
import { DoorClosed, ShieldCheck, Wallet } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { FieldLabel } from "@/components/ui/field";
import type { KesiapanAnjunganDTO } from "@/lib/schemas/antrean/anjungan";
import type { CaraBayar } from "@/lib/schemas/antrean/nilai";
import { KartuPilihan } from "../KartuPilihan";
import { Layar } from "../Layar";
import { Pemberitahuan } from "../Pemberitahuan";

interface Props {
  kesiapan: KesiapanAnjunganDTO;
  onAmbil: (caraBayar: CaraBayar, prioritas: boolean) => void;
  onKembali: () => void;
}

export function LayarPasienBaru({ kesiapan, onAmbil, onKembali }: Props) {
  const [prioritas, setPrioritas] = useState(false);

  if (!kesiapan.menerimaNomor) {
    return (
      <Layar judul="Loket admisi sedang tutup" onKembali={onKembali}>
        <Pemberitahuan ikon={DoorClosed} judul="Nomor belum bisa diambil">
          Tanyakan jam buka loket ke petugas informasi.
        </Pemberitahuan>
      </Layar>
    );
  }

  return (
    <Layar
      judul="Ambil nomor loket admisi"
      ket="Petugas yang mengisi data Anda. Sentuh cara membayar, nomornya langsung terbit."
      onKembali={onKembali}
    >
      {kesiapan.loketPrioritas && (
        <FieldLabel
          htmlFor="prioritas"
          className="mb-4 min-h-17 w-full items-center gap-4 rounded-2xl border border-border bg-background px-5 py-3 text-base font-normal shadow-xs transition-colors has-data-[state=checked]:ring-1 has-data-[state=checked]:ring-primary"
        >
          <Checkbox
            id="prioritas"
            checked={prioritas}
            onCheckedChange={(v) => setPrioritas(v === true)}
            className="size-7 rounded-md bg-background [&_svg]:size-5"
          />
          <span className="min-w-0 flex-1">
            <span className="block text-lg leading-snug font-semibold text-pretty">
              Lansia, penyandang disabilitas, atau ibu hamil
            </span>
            <span className="block leading-snug text-muted-foreground">
              Centang bila sesuai, nomornya masuk ke loket prioritas
            </span>
          </span>
        </FieldLabel>
      )}
      <div className="grid gap-4 @3xl:grid-cols-2">
        <KartuPilihan
          besar
          judul="BPJS Kesehatan"
          ket="Siapkan KTP, kartu BPJS, dan surat rujukan"
          ikon={ShieldCheck}
          onClick={() => onAmbil("BPJS", prioritas)}
        />
        <KartuPilihan
          besar
          judul="Umum"
          ket="Siapkan KTP. Biaya dibayar di kasir"
          ikon={Wallet}
          onClick={() => onAmbil("Umum", prioritas)}
        />
      </div>
    </Layar>
  );
}
