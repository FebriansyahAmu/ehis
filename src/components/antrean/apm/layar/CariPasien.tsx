import { useState, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { FieldGroup } from "@/components/ui/field";
import { hanyaAngka, lahirDariKetikan, maskTanggal } from "@/lib/antrean/apm/isian";
import { identitasDari } from "@/lib/antrean/apm/rencana";
import type { IdentitasPasienInput } from "@/lib/schemas/antrean/anjungan";
import { Layar } from "../Layar";
import { fokusGalat, IsianKiosk } from "../papan/IsianKiosk";

const ANGKA_TERPANJANG = 16;

export interface IsianIdentitas {
  kunci: string;
  lahir: string;
}

interface Props {
  isian: IsianIdentitas;
  utama: string;
  onIsi: (isian: Partial<IsianIdentitas>) => void;
  onCari: (identitas: IdentitasPasienInput) => void;
  onKembali: () => void;
  children?: ReactNode;
}

export function CariPasien({ isian, utama, onIsi, onCari, onKembali, children }: Props) {
  const [galat, setGalat] = useState<Partial<IsianIdentitas>>({});

  const cari = () => {
    const lahir = lahirDariKetikan(isian.lahir, new Date());
    const identitas = identitasDari(isian.kunci, lahir ?? "");
    if (lahir && identitas) return onCari(identitas);
    const g = {
      kunci: identitas ? undefined : "Masukkan nomor rekam medis, 16 angka NIK, atau 13 angka kartu BPJS.",
      lahir: lahir ? undefined : "Masukkan tanggal lahir lengkap, contoh 17/08/1965.",
    };
    setGalat(g);
    fokusGalat(g, ["kunci", "lahir"]);
  };

  const isi = (medan: keyof IsianIdentitas, nilai: string) => {
    onIsi({ [medan]: nilai });
    setGalat((g) => ({ ...g, [medan]: undefined }));
  };

  return (
    <Layar
      judul="Cari data Anda"
      ket="Dua data ini dicocokkan agar data Anda tidak terbuka oleh orang lain."
      papan="samping"
      onKembali={onKembali}
      onKirim={cari}
      utama={{ label: utama, ikon: <ArrowRight aria-hidden /> }}
    >
      <FieldGroup className="gap-5">
        <IsianKiosk
          id="kunci"
          label="Nomor rekam medis, NIK, atau kartu BPJS"
          tata="angka"
          pertama
          nilai={isian.kunci}
          onUbah={(v) => isi("kunci", hanyaAngka(v).slice(0, ANGKA_TERPANJANG))}
          ket="Pakai salah satu saja, cukup angkanya."
          galat={galat.kunci}
        />
        <IsianKiosk
          id="lahir"
          label="Tanggal lahir"
          tata="angka"
          contoh="HH/BB/TTTT"
          nilai={isian.lahir}
          onUbah={(v) => isi("lahir", maskTanggal(v))}
          ket="Hari, bulan, lalu tahun. Garis miring muncul sendiri."
          galat={galat.lahir}
        />
        {children}
      </FieldGroup>
    </Layar>
  );
}
