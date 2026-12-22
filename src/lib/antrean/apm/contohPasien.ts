// Data contoh untuk anjungan. Kelak kepesertaan & rujukan datang dari V-Claim dan surat kontrol dari
// rekam medis: cukup berkas ini yang diganti, layar anjungan hanya membaca `PasienAnjungan`.

import type { PatientMaster } from "@/lib/data";
import { isoHari, tanggalDariData } from "./isian";
import { dasarBerlaku, type Dasar, type PasienAnjungan } from "./rencana";

/** `hari` = selisih dari hari ini, supaya contohnya tidak basi. */
type ContohDasar = Omit<Dasar, "tanggal"> & { hari: number };

const CONTOH: Record<string, { bpjsTidakAktif?: true; dasar?: ContohDasar[] }> = {
  // Kontrol hari ini: poli dan dokter terisi.
  "RM-2025-003": { dasar: [{ jenis: "kontrol", nomor: "SKDP/0012/1226", poliKode: "JAN", kodeDokter: "D-JAN-1", hari: 0 }] },
  // Satu rujukan berlaku, satu sudah lewat.
  "RM-2025-007": {
    dasar: [
      { jenis: "rujukan", nomor: "RJKT/0031/1226", poliKode: "PAR", asal: "Puskesmas Motoboi Kecil", hari: 41 },
      { jenis: "rujukan", nomor: "RJKT/0009/0826", poliKode: "INT", asal: "Puskesmas Motoboi Kecil", hari: -12 },
    ],
  },
  // Dua rujukan berlaku: pasien memilih.
  "RM-2025-009": {
    dasar: [
      { jenis: "rujukan", nomor: "RJKT/0033/1226", poliKode: "INT", asal: "Puskesmas Gogagoman", hari: 63 },
      { jenis: "rujukan", nomor: "RJKT/0034/1226", poliKode: "SAR", asal: "Klinik Pratama Sehat", hari: 20 },
    ],
  },
  "RM-2025-018": { bpjsTidakAktif: true },
};

export function pasienAnjungan(p: PatientMaster, kini: Date): PasienAnjungan {
  const contoh = CONTOH[p.noRM];
  const { tipe, nama, nomor } = p.penjamin;
  const bpjs = tipe === "BPJS_Non_PBI" || tipe === "BPJS_PBI";
  const tanggal = (hari: number) => isoHari(new Date(kini.getFullYear(), kini.getMonth(), kini.getDate() + hari));
  return {
    noRM: p.noRM, nik: p.nik, nama: p.name, kontak: p.noHp,
    tglLahir: tanggalDariData(p.tanggalLahir) ?? p.tanggalLahir,
    bpjs: bpjs && nomor ? { noKartu: nomor, aktif: !contoh?.bpjsTidakAktif } : null,
    penjaminLain: bpjs || tipe === "Umum" ? undefined : nama,
    dasar: dasarBerlaku((contoh?.dasar ?? []).map(({ hari, ...d }) => ({ ...d, tanggal: tanggal(hari) })), isoHari(kini)),
  };
}
