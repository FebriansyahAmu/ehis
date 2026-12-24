import { Stethoscope } from "lucide-react";
import { sebutPoli } from "@/lib/antrean/apm/tiket";
import type { KunjunganFarmasiDTO } from "@/lib/schemas/antrean/anjunganFarmasi";
import { KartuPilihan } from "../KartuPilihan";
import { Layar } from "../Layar";

interface Props {
  kunjungan: readonly KunjunganFarmasiDTO[];
  onPilih: (kodebooking: string) => void;
  onKembali: () => void;
}

const SATU = { judul: "Apakah ini kunjungan Anda?", ket: "Tekan kartunya bila nama dan polinya benar." };
const BEBERAPA = { judul: "Pilih kunjungan Anda", ket: "Ada beberapa kunjungan yang cocok hari ini." };

export function PilihKunjungan({ kunjungan, onPilih, onKembali }: Props) {
  return (
    <Layar {...(kunjungan.length === 1 ? SATU : BEBERAPA)} onKembali={onKembali}>
      <ul className="grid gap-3 @3xl:grid-cols-2">
        {kunjungan.map((k) => (
          <li key={k.kodebooking}>
            <KartuPilihan
              ikon={Stethoscope}
              judul={k.nama ?? "Pasien"}
              ket={[k.poli && sebutPoli(k.poli), k.dokter].filter(Boolean).join(", ")}
              onClick={() => onPilih(k.kodebooking)}
            />
          </li>
        ))}
      </ul>
    </Layar>
  );
}
