import { KerangkaDaftar } from "@/components/bpjs/shared/daftarUi";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { JadwalPekan } from "@/components/shared/jadwal-dokter/JadwalPekan";
import { useMuat } from "@/hooks/useMuat";
import { listJadwalAntrean } from "@/lib/api/antrean/jadwal";
import { KeJadwalMaster } from "../shared/KeJadwalMaster";

export function JadwalDokterTab() {
  const { data, galat, muat } = useMuat(listJadwalAntrean);
  const keMaster = <KeJadwalMaster label="Ubah di Master" />;

  return (
    <div className="flex flex-col gap-3">
      {galat && <GalatSederhana judul="Jadwal dokter belum termuat" pesan={galat} onUlang={() => void muat()} />}
      {data && <JadwalPekan jadwal={data} tombol={data.length > 0 && keMaster} kosong={keMaster} />}
      {!data && !galat && <KerangkaDaftar baris={5} />}
    </div>
  );
}
