import { useId, useState } from "react";
import { DialogIsian, type HasilSimpan } from "@/components/shared/DialogIsian";
import { PilihanIsian } from "@/components/shared/PilihanIsian";
import type { PilihanGanda } from "@/lib/resep/obatGanda";
import { waktuSingkat } from "@/lib/time/localTime";
import { fokusIsian } from "@/lib/ui/fokusIsian";
import type { ObatGanda, PilihanObatGanda } from "./useObatGanda";

const OPSI: { nilai: PilihanGanda; label: string }[] = [
  { nilai: "Ganti", label: "Ganti yang lama" },
  { nilai: "Keduanya", label: "Pakai keduanya" },
];

const AKIBAT: Record<PilihanGanda, string> = {
  Ganti: "Obat yang lama dihentikan sekarang dan tidak diminta lagi di MAR",
  Keduanya: "Dua jadwal pemberian berjalan bersama di MAR",
};

export function DialogObatGanda({ ganda: { daftar, dipilih }, onKirim, onTutup }: {
  ganda: ObatGanda;
  onKirim: (pilihan: PilihanObatGanda[]) => void;
  onTutup: () => void;
}) {
  const uid = useId();
  const [pilihan, setPilihan] = useState<Record<string, PilihanGanda>>({});
  const [diperiksa, setDiperiksa] = useState(false);

  function simpan(): HasilSimpan {
    setDiperiksa(true);
    const kosong = daftar.find(({ itemId }) => !pilihan[itemId]);
    if (kosong) {
      fokusIsian(`${uid}-${kosong.itemId}`);
      return null;
    }
    onTutup();
    onKirim([...dipilih, ...daftar.map(({ itemId }) => ({ itemId, pilihan: pilihan[itemId] }))]);
    return null;
  }

  return (
    <DialogIsian
      buka
      onBuka={(buka) => { if (!buka) onTutup(); }}
      judul="Obat ini masih berjalan"
      deskripsi="Pasien sudah mendapat obat yang sama dari resep sebelumnya. Pilih untuk tiap obat, lalu kirim resepnya."
      simpan="Kirim resep"
      onSimpan={simpan}
    >
      <ul className="space-y-4">
        {daftar.map(({ itemId, namaObat, dosis, signa, penulis, dipesan }) => (
          <li key={itemId} id={`${uid}-${itemId}`} className="space-y-1.5">
            <p className="text-[11px] text-slate-600 tabular-nums">
              Sedang berjalan: {[dosis, signa].filter(Boolean).join(", ") || "aturan pakai tidak ditulis"}. Ditulis {penulis}, {waktuSingkat(dipesan)}
            </p>
            <PilihanIsian
              judul={namaObat}
              opsi={OPSI}
              nilai={pilihan[itemId] ?? null}
              onUbah={(nilai) => setPilihan((k) => ({ ...k, [itemId]: nilai }))}
              galat={diperiksa && !pilihan[itemId] ? "Pilih salah satu" : null}
              ket={pilihan[itemId] && AKIBAT[pilihan[itemId]]}
            />
          </li>
        ))}
      </ul>
    </DialogIsian>
  );
}
