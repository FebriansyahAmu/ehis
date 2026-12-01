"use client";

// Kecelakaan lain (jatuh, luka bakar, kekerasan, …) — tak ada penjamin kecelakaan khusus;
// biaya mengikuti penjamin kunjungan (BPJS Kesehatan / umum / asuransi). Dulu ada pilihan
// "Penjamin" di sini yang tidak tersimpan ke mana pun — dihapus, diganti keterangan.

import { Route } from "lucide-react";
import { PilihanRadio } from "@/components/registration/pasien-baru/pasienBaruShared";
import { Bagian, Catatan } from "./kecelakaanShared";
import { KATEGORI_LAINNYA, type KecelakaanDraft, type SetDraft } from "./kecelakaanTypes";

export function LainnyaPanel({
  idDasar: id, draft, setDraft, penjamin,
}: {
  idDasar: string;
  draft: KecelakaanDraft;
  setDraft: SetDraft;
  penjamin: string;
}) {
  return (
    <div className="flex flex-col gap-4">
      <Catatan>
        Tidak ada penjamin kecelakaan khusus — biaya mengikuti penjamin kunjungan
        (<span className="font-semibold">{penjamin || "Umum"}</span>). Ubah lewat tab Ubah Penjamin bila perlu.
      </Catatan>
      <Bagian id={`${id}-kategori`} ikon={Route} judul="Kategori kecelakaan">
        <PilihanRadio
          id={`${id}-kategori-pilih`}
          label="Jenis kejadian"
          opsi={KATEGORI_LAINNYA}
          value={draft.mekanismeTrauma}
          onChange={(v) => setDraft((d) => ({ ...d, mekanismeTrauma: v }))}
          bolehKosong
        />
      </Bagian>
    </div>
  );
}
