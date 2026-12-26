import { useState } from "react";
import { Activity, Send } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { kausalitasTerakhir, lanjutanJenis } from "@/lib/farmasi/klinis/aturan";
import { KAUSALITAS, type Kausalitas } from "@/lib/farmasi/klinis/katalog";
import { hitungNaranjo } from "@/lib/farmasi/klinis/naranjo";
import type { CatatanDTO, LanjutanDTO } from "@/lib/schemas/farmasi/klinis";
import { waktuSingkat } from "@/lib/time/localTime";
import { BarisData } from "../BarisData";
import { KartuKlinis, LencanaKlinis, type AlatKartu } from "../KartuKlinis";
import { DialogPelaporan } from "./DialogPelaporan";
import { DialogPerkembangan } from "./DialogPerkembangan";

const sebutKausalitas = (nilai: Kausalitas): string => KAUSALITAS.find((k) => k.nilai === nilai)?.label ?? nilai;

function tampilLanjutan({ data }: LanjutanDTO) {
  if (data.jenis === "Pelaporan") return <p>Dilaporkan lewat {data.jalur}{data.nomor && `, nomor ${data.nomor}`}</p>;
  if (data.jenis !== "Perkembangan") return null;
  return (
    <>
      <p>Pasien {data.kesudahan.toLowerCase()}{data.kausalitas && `. Kausalitas ${sebutKausalitas(data.kausalitas).toLowerCase()}`}</p>
      {data.catatan && <p className="break-words whitespace-pre-line">{data.catatan}</p>}
    </>
  );
}

export function KartuEfekSamping({ catatan, alat, kunjungan }: { catatan: CatatanDTO<"EfekSamping">; alat: AlatKartu; kunjungan?: string }) {
  const [dialog, setDialog] = useState<"perkembangan" | "pelaporan" | null>(null);
  const { isi, obat } = catatan;
  const judul = isi.gejala.join(", ");
  const perkembangan = lanjutanJenis(catatan, "Perkembangan");
  const dilaporkan = lanjutanJenis(catatan, "Pelaporan").length > 0;
  const kausalitas = kausalitasTerakhir(catatan);
  const naranjo = hitungNaranjo(isi.naranjo);
  const tutup = () => setDialog(null);

  return (
    <KartuKlinis
      catatan={catatan}
      judul={judul}
      lencana={(
        <>
          {isi.serius.length > 0 && <LencanaKlinis nada="bahaya">Serius</LencanaKlinis>}
          <LencanaKlinis nada={dilaporkan ? "selesai" : "perlu"}>{dilaporkan ? "Sudah dilaporkan" : "Belum dilaporkan"}</LencanaKlinis>
        </>
      )}
      alat={alat}
      tampilLanjutan={tampilLanjutan}
      peringatanHapus={isi.alergi ? "Catatan CPPT dan alergi yang dibuatnya juga dihapus." : "Catatan CPPT-nya juga dihapus."}
      aksi={(
        <>
          <Button type="button" variant="outline" size="xs" className={SENTUH} onClick={() => setDialog("perkembangan")}>
            <Activity aria-hidden="true" />
            Catat perkembangan
          </Button>
          <Button type="button" variant={dilaporkan ? "outline" : "default"} size="xs" className={SENTUH} onClick={() => setDialog("pelaporan")}>
            <Send aria-hidden="true" />
            Catat pelaporan
          </Button>
        </>
      )}
    >
      <BarisData
        butir={[
          !!kunjungan && { label: "Kunjungan", isi: kunjungan },
          { label: "Obat dicurigai", isi: obat.map((o) => o.nama).join(", ") },
          { label: "Mulai muncul", isi: waktuSingkat(isi.waktu) },
          isi.serius.length > 0 && { label: "Akibat serius", isi: isi.serius.join(", ") },
          { label: "Tindakan", isi: `Obat ${isi.tindakan.toLowerCase()}` },
          { label: "Keadaan pasien", isi: perkembangan.at(-1)?.data.kesudahan ?? isi.kesudahan },
          kausalitas && { label: "Kausalitas", isi: sebutKausalitas(kausalitas) },
          naranjo && { label: "Skala Naranjo", isi: `Skor ${naranjo.skor}, ${naranjo.tafsir.toLowerCase()}` },
          isi.alergi && { label: "Alergi", isi: `Dicatat sebagai alergi derajat ${isi.alergi.toLowerCase()}` },
          !!isi.uraian && { label: "Kronologi", isi: isi.uraian },
        ]}
      />
      {dialog === "perkembangan" && <DialogPerkembangan judul={judul} kausalitas={kausalitas} onLanjut={alat.onLanjut} onTutup={tutup} />}
      {dialog === "pelaporan" && <DialogPelaporan judul={judul} onLanjut={alat.onLanjut} onTutup={tutup} />}
    </KartuKlinis>
  );
}
