import { useState } from "react";
import { MessageSquareReply } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { lanjutanJenis, perluTindakLanjut } from "@/lib/farmasi/klinis/aturan";
import type { CatatanDTO, CatatanKlinisDTO, LanjutanDTO } from "@/lib/schemas/farmasi/klinis";
import { BarisData } from "../BarisData";
import { KartuKlinis, LencanaKlinis, type AlatKartu } from "../KartuKlinis";
import { DialogTanggapan } from "./DialogTanggapan";

function tampilTanggapan({ data }: LanjutanDTO) {
  if (data.jenis !== "Tanggapan") return null;
  return (
    <>
      <p className="font-medium text-slate-900">Rekomendasi {data.jawaban.toLowerCase()}. Masalah {data.hasil.toLowerCase()}.</p>
      {data.catatan && <p className="break-words whitespace-pre-line">{data.catatan}</p>}
    </>
  );
}

export function KartuMasalah({ catatan, alat }: { catatan: CatatanDTO<"Masalah">; alat: AlatKartu }) {
  const [menanggapi, setMenanggapi] = useState(false);
  const { isi, obat } = catatan;
  const terakhir = lanjutanJenis(catatan, "Tanggapan").at(-1)?.data;
  const menunggu = perluTindakLanjut(catatan as CatatanKlinisDTO);

  return (
    <KartuKlinis
      catatan={catatan}
      judul={isi.kategori}
      lencana={<LencanaKlinis nada={menunggu ? "perlu" : "selesai"}>{terakhir ? (menunggu ? "Hasil belum diketahui" : terakhir.hasil) : "Menunggu tanggapan dokter"}</LencanaKlinis>}
      alat={alat}
      tampilLanjutan={tampilTanggapan}
      peringatanHapus="Catatan CPPT-nya juga dihapus."
      aksi={(
        <Button type="button" variant="outline" size="xs" className={SENTUH} onClick={() => setMenanggapi(true)}>
          <MessageSquareReply aria-hidden="true" />
          Catat tanggapan
        </Button>
      )}
    >
      <BarisData
        butir={[
          obat.length > 0 && { label: "Obat", isi: obat.map((o) => o.nama).join(", ") },
          { label: "Masalah", isi: isi.uraian },
          { label: "Rekomendasi", isi: isi.rekomendasi },
          { label: "Diberitahukan", isi: isi.dokter },
        ]}
      />
      {menanggapi && <DialogTanggapan judul={isi.kategori} dokter={isi.dokter} onLanjut={alat.onLanjut} onTutup={() => setMenanggapi(false)} />}
    </KartuKlinis>
  );
}
