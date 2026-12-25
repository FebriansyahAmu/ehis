import { useState, type ReactNode } from "react";
import { waktuDraf } from "@/lib/draf/waktuDraf";
import { CatatanDraf } from "./CatatanDraf";
import { KonfirmasiBuang } from "./KonfirmasiBuang";

export function LanjutanDraf({
  pada, dasarBerubah = false, namaData = "Data", judulBuang, isian, onUlang, className, children,
}: {
  pada: number;
  dasarBerubah?: boolean;
  namaData?: string;
  judulBuang: string;
  isian: readonly string[];
  onUlang: () => void;
  className?: string;
  children?: ReactNode;
}) {
  const [tanya, setTanya] = useState(false);

  return (
    <>
      <CatatanDraf aksi="Mulai dari awal" onAksi={() => setTanya(true)} className={className}>
        Melanjutkan isian terakhir, {waktuDraf(pada)}.
        {dasarBerubah && ` ${namaData} sudah berubah sejak itu. Perubahan Anda dipasang di atas data terbaru, periksa lagi sebelum menyimpan.`}
        {children}
      </CatatanDraf>
      {tanya && (
        <KonfirmasiBuang
          judul={judulBuang}
          isian={isian}
          onBatal={() => setTanya(false)}
          onBuang={() => {
            setTanya(false);
            onUlang();
          }}
        />
      )}
    </>
  );
}
