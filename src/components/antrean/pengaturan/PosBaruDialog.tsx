import { useId, useState } from "react";
import { InputAngka, MEDAN_INPUT } from "@/components/inventory/barang/InputAngka";
import { DialogIsian } from "@/components/shared/DialogIsian";
import { Medan } from "@/components/shared/Medan";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import type { Kirim } from "@/hooks/useKirim";
import { buatPos } from "@/lib/api/antrean/pengaturan";
import { setAnggota } from "@/lib/core/daftar";
import type { KelompokPasien, LayananLoket } from "@/lib/schemas/antrean/nilai";
import { MAKS_LOKET_AWAL, type PoliAntreanDTO } from "@/lib/schemas/antrean/pengaturan";
import { toast } from "@/lib/ui/toastStore";
import { PilihKelompok } from "./PilihKelompok";
import type { DataPengaturan } from "./usePengaturan";

const LAYANAN: Record<LayananLoket, { label: string; ket: string; contoh: string; dibuka: string }> = {
  Admisi: {
    label: "Pendaftaran",
    ket: "Memanggil pasien dari anjungan dan Mobile JKN",
    contoh: "Pendaftaran Eksekutif",
    dibuka: "Antrean list",
  },
  Farmasi: {
    label: "Farmasi",
    ket: "Memanggil pasien rawat jalan untuk mengambil obat",
    contoh: "Farmasi Rawat Jalan",
    dibuka: "tab Antrean di Farmasi",
  },
};
const PILIHAN = Object.keys(LAYANAN) as LayananLoket[];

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
  const [layanan, setLayanan] = useState<LayananLoket>("Admisi");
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
        layanan,
        jumlahLoket,
        kelompokPasienBaru: kelompok,
        poliIds: layanan === "Admisi" && semuaPoli ? poli.map((p) => p.id) : [],
      });
      toast.success(`${pos.nama} ditambahkan`, `${pos.loket.length} loket siap dibuka dari ${LAYANAN[layanan].dibuka}.`);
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
      <RadioGroup
        value={layanan}
        onValueChange={(v) => setLayanan(v as LayananLoket)}
        aria-label="Layanan pos"
        className="grid grid-cols-1 gap-2 sm:grid-cols-2"
      >
        {PILIHAN.map((pilihan) => (
          <Label
            key={pilihan}
            htmlFor={`${id}-${pilihan}`}
            className="cursor-pointer items-start gap-2 rounded-lg bg-slate-50 p-2.5 text-xs has-data-[state=checked]:bg-emerald-50 has-data-[state=checked]:ring-1 has-data-[state=checked]:ring-emerald-600"
          >
            <RadioGroupItem id={`${id}-${pilihan}`} value={pilihan} className="bg-white" />
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="font-medium">{LAYANAN[pilihan].label}</span>
              <span className="text-[11px] font-normal text-muted-foreground">{LAYANAN[pilihan].ket}</span>
            </span>
          </Label>
        ))}
      </RadioGroup>
      <Medan id={`${id}-nama`} label="Nama pos" galat={dikirim ? galatNama : null}>
        {(atribut) => (
          <Input
            {...atribut}
            value={nama}
            maxLength={60}
            autoComplete="off"
            placeholder={LAYANAN[layanan].contoh}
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
      <PilihKelompok
        layanan={layanan}
        nilai={kelompok}
        onGanti={(k, pakai) => setKelompok((lama) => setAnggota(lama, k, pakai))}
      />
      {layanan === "Admisi" && poli.length > 0 && (
        <Label htmlFor={`${id}-poli`} className="items-start gap-2 text-xs font-normal">
          <Checkbox id={`${id}-poli`} checked={semuaPoli} onCheckedChange={(v) => setSemuaPoli(v === true)} />
          <span className="leading-4">Layani semua poli ({poli.length}). Bisa diubah di tab Poli.</span>
        </Label>
      )}
    </DialogIsian>
  );
}
