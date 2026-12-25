import { useState } from "react";
import { useDaftarDraf, type AcuanDraf } from "@/lib/draf/simpananDraf";
import { CatatanDraf } from "./CatatanDraf";
import { KonfirmasiBuang } from "./KonfirmasiBuang";

export function DrafTerkunci({
  draf, subjek, alasan = "Isian ini baru bisa disimpan sesudah kunjungan dibuka kembali.", onDibuang, className,
}: {
  draf: readonly AcuanDraf[];
  subjek: string;
  alasan?: string;
  onDibuang?: () => void;
  className?: string;
}) {
  const daftar = useDaftarDraf();
  const [tanya, setTanya] = useState(false);
  const tertahan = daftar.filter((d) => draf.some((jenis) => jenis.kunci(subjek) === d.kunci)).map((d) => d.nama);
  if (tertahan.length === 0) return null;

  return (
    <>
      <CatatanDraf aksi="Buang isian" onAksi={() => setTanya(true)} className={className}>
        Isian yang belum disimpan: {tertahan.join(", ")}. {alasan}
      </CatatanDraf>
      {tanya && (
        <KonfirmasiBuang
          judul="Buang isian yang belum disimpan?"
          isian={tertahan}
          onBatal={() => setTanya(false)}
          onBuang={() => {
            draf.forEach((jenis) => jenis.buang(subjek));
            setTanya(false);
            onDibuang?.();
          }}
        />
      )}
    </>
  );
}
