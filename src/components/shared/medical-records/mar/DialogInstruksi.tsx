import { useId, useState } from "react";
import { DialogIsian, type HasilSimpan } from "@/components/shared/DialogIsian";
import { PilihDokter } from "@/components/shared/dokter/PilihDokter";
import { useDokterKunjungan } from "@/components/shared/dokter/useDokterKunjungan";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { Medan } from "@/components/shared/Medan";
import { PilihanIsian } from "@/components/shared/PilihanIsian";
import { galatHari, IsianHari } from "@/components/shared/resep/berjalan/IsianHari";
import { IsianHenti, useAlasanHenti } from "@/components/shared/resep/berjalan/IsianHenti";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import type { MarObatDTO } from "@/lib/api/mar/mar";
import type { InstruksiObatInput } from "@/lib/schemas/resep/resep";
import { fokusIsian } from "@/lib/ui/fokusIsian";
import { cn } from "@/lib/ui/utils";

const OPSI_JENIS = [{ nilai: "Henti", label: "Hentikan obat" }, { nilai: "Lanjut", label: "Lanjutkan obat" }] as const;
const OPSI_SUMBER = [{ nilai: "Telepon", label: "Telepon" }, { nilai: "Lisan", label: "Lisan, dokter di tempat" }] as const;

type Jenis = InstruksiObatInput["jenis"];

export function DialogInstruksi({ kunjunganId, obat, onCatat, onTutup }: {
  kunjunganId: string;
  obat: MarObatDTO;
  onCatat: (isian: InstruksiObatInput) => Promise<void>;
  onTutup: () => void;
}) {
  const uid = useId();
  const daftar = useDokterKunjungan(kunjunganId);
  const henti = useAlasanHenti();
  const [jenis, setJenis] = useState<Jenis>(obat.akhir ? "Lanjut" : "Henti");
  const [sumber, setSumber] = useState<InstruksiObatInput["sumber"]>("Telepon");
  const [dokter, setDokter] = useState({ pegawaiId: "", nama: "" });
  const [hari, setHari] = useState("3");
  const [dibacaUlang, setDibacaUlang] = useState(false);
  const [diperiksa, setDiperiksa] = useState(false);

  const kurangHari = jenis === "Lanjut" ? galatHari(hari) : null;

  function simpan(): HasilSimpan {
    setDiperiksa(true);
    const kurang = [[!dokter.pegawaiId, "dokter"], [kurangHari, "hari"], [!dibacaUlang, "ulang"]].find(([salah]) => salah);
    if (kurang) {
      fokusIsian(`${uid}-${kurang[1]}`);
      return null;
    }
    const pemberi = { resepItemId: obat.id, sumber, dokterId: dokter.pegawaiId, dibacaUlang: true as const };
    if (jenis === "Lanjut") return onCatat({ ...pemberi, jenis, hari: Number(hari) }).then(() => null, pesanGalat);
    const alasan = henti.susun();
    return "galat" in alasan ? Promise.resolve(alasan.galat) : onCatat({ ...pemberi, jenis, ...alasan.isi }).then(() => null, pesanGalat);
  }

  return (
    <DialogIsian
      buka
      onBuka={(buka) => { if (!buka) onTutup(); }}
      judul={`Instruksi dokter untuk ${obat.namaObat}`}
      deskripsi="Untuk instruksi lisan atau telepon. Dokternya diminta mengonfirmasi dari akunnya dalam 24 jam."
      simpan="Catat instruksi"
      onSimpan={simpan}
    >
      <PilihanIsian judul="Isi instruksi" opsi={OPSI_JENIS} nilai={jenis} onUbah={setJenis} />
      <Medan id={`${uid}-dokter`} label="Dokter yang memberi instruksi" galat={diperiksa && !dokter.pegawaiId ? "Pilih dokternya" : null}>
        {(atribut) => (
          <PilihDokter
            id={atribut.id}
            daftar={daftar}
            pegawaiId={dokter.pegawaiId}
            nama={dokter.nama}
            onPilih={setDokter}
            salah={atribut["aria-invalid"]}
            describedBy={atribut["aria-describedby"]}
          />
        )}
      </Medan>
      <PilihanIsian judul="Diterima lewat" opsi={OPSI_SUMBER} nilai={sumber} onUbah={setSumber} />
      {jenis === "Henti"
        ? <IsianHenti henti={henti} />
        : <IsianHari id={`${uid}-hari`} hari={hari} onUbah={setHari} galat={diperiksa ? kurangHari : null} />}
      <Label
        htmlFor={`${uid}-ulang`}
        className={cn(
          "flex cursor-pointer items-start gap-2.5 rounded-lg px-3 py-2 text-xs/relaxed font-normal ring-1 ring-inset",
          diperiksa && !dibacaUlang ? "bg-rose-50 ring-rose-300" : "bg-slate-50 ring-slate-200",
        )}
      >
        <Checkbox
          id={`${uid}-ulang`}
          checked={dibacaUlang}
          aria-invalid={diperiksa && !dibacaUlang ? true : undefined}
          onCheckedChange={(v) => setDibacaUlang(v === true)}
          className="mt-0.5 bg-white"
        />
        Instruksi sudah saya tulis, bacakan ulang, dan dibenarkan dokternya
      </Label>
    </DialogIsian>
  );
}
