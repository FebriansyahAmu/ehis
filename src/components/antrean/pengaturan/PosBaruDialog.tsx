import { useId, useState } from "react";
import { InputAngka, MEDAN_INPUT } from "@/components/inventory/barang/InputAngka";
import { DialogIsian } from "@/components/shared/DialogIsian";
import { Medan } from "@/components/shared/Medan";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Kirim } from "@/hooks/useKirim";
import { buatPos } from "@/lib/api/antrean/pengaturan";
import { setAnggota } from "@/lib/core/daftar";
import type { KelompokPasien } from "@/lib/schemas/antrean/nilai";
import { MAKS_LOKET_AWAL, type PoliAntreanDTO } from "@/lib/schemas/antrean/pengaturan";
import { toast } from "@/lib/ui/toastStore";
import { PilihKelompok } from "./PilihKelompok";
import type { DataPengaturan } from "./usePengaturan";

export function PosBaruDialog({
  buka,
  onBuka,
  poli,
  kirim,
}: {
  buka: boolean;
  onBuka: (buka: boolean) => void;
  poli: readonly PoliAntreanDTO[];
  kirim: Kirim<DataPengaturan>;
}) {
  const id = useId();
  const [nama, setNama] = useState("");
  const [loket, setLoket] = useState("1");
  const [semuaPoli, setSemuaPoli] = useState(true);
  const [kelompok, setKelompok] = useState<KelompokPasien[]>(["BPJS", "Umum"]);
  const [dikirim, setDikirim] = useState(false);

  const jumlahLoket = Number(loket);
  const galatNama = nama.trim() === "" ? "Isi nama pos" : null;
  const galatLoket =
    jumlahLoket < 1 || jumlahLoket > MAKS_LOKET_AWAL ? `Isi 1 sampai ${MAKS_LOKET_AWAL} loket` : null;

  function simpan() {
    setDikirim(true);
    if (galatNama || galatLoket) {
      document.getElementById(galatNama ? `${id}-nama` : `${id}-loket`)?.focus();
      return null;
    }
    return kirim(async () => {
      const pos = await buatPos({
        nama,
        jumlahLoket,
        kelompokPasienBaru: kelompok,
        poliIds: semuaPoli ? poli.map((p) => p.id) : [],
      });
      toast.success(`${pos.nama} ditambahkan`, `${pos.loket.length} loket siap dibuka dari Antrean list.`);
    });
  }

  return (
    <DialogIsian
      buka={buka}
      onBuka={onBuka}
      judul="Tambah pos antrean"
      deskripsi="Pos berisi satu atau beberapa loket. Tiap loket otomatis mendapat huruf nomor struk sendiri."
      simpan="Tambah pos"
      onSimpan={simpan}
    >
      <Medan id={`${id}-nama`} label="Nama pos" galat={dikirim ? galatNama : null}>
        {(atribut) => (
          <Input
            {...atribut}
            value={nama}
            maxLength={60}
            autoComplete="off"
            placeholder="Pendaftaran Eksekutif"
            onChange={(e) => setNama(e.target.value)}
            className={MEDAN_INPUT}
          />
        )}
      </Medan>
      <Medan id={`${id}-loket`} label="Jumlah loket" galat={dikirim ? galatLoket : null}>
        {(atribut) => (
          <InputAngka
            {...atribut}
            label="jumlah loket"
            value={loket}
            min={1}
            onChange={setLoket}
            className="max-w-16 text-center"
          />
        )}
      </Medan>
      <PilihKelompok nilai={kelompok} onGanti={(k, pakai) => setKelompok((lama) => setAnggota(lama, k, pakai))} />
      {poli.length > 0 && (
        <Label htmlFor={`${id}-poli`} className="items-start gap-2 text-xs font-normal">
          <Checkbox id={`${id}-poli`} checked={semuaPoli} onCheckedChange={(v) => setSemuaPoli(v === true)} />
          <span className="leading-4">Layani semua poli ({poli.length}). Bisa diubah di tab Poli.</span>
        </Label>
      )}
    </DialogIsian>
  );
}
