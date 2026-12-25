import { useState, type ReactNode } from "react";
import { waktuDraf } from "@/lib/draf/waktuDraf";
import { CatatanDraf } from "./CatatanDraf";
import { KonfirmasiBuang } from "./KonfirmasiBuang";

export function LanjutanDraf({
  pada, judulBuang, isian, onUlang, className, children,
}: {
  pada: number;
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
        Melanjutkan isian terakhir, {waktuDraf(pada)}.{children}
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
