import KopSuratEklaim from "@/components/eklaim/berkas/KopSuratEklaim";
import { ARTI_DASAR, diputuskanPasien, INFORMASI } from "@/lib/batas-terapi/dasar";
import { ARTI_STATUS } from "@/lib/batas-terapi/status";
import { tulisDibatasi } from "@/lib/batas-terapi/terapi";
import type { DokterTercatat, KeputusanBatasDTO } from "@/lib/schemas/batasTerapi/batasTerapi";
import { jamLokal, tanggalInstan, tanggalKalender } from "@/lib/time/localTime";
import { labelPerangkat } from "@/lib/time/labelZona";

export interface PasienFormulir {
  nama: string;
  noRM: string;
  tanggalLahir: string;
  gender: "L" | "P";
}

export interface FormulirBatasTerapi {
  pasien: PasienFormulir;
  keputusan: KeputusanBatasDTO;
  tinjauan: KeputusanBatasDTO | null;
}

type Baris = readonly [judul: string, isi: string | null | undefined];

const namaDokter = (dokter: readonly DokterTercatat[]): string => dokter.map(({ nama }) => nama).join(", ");

const tulisWaktu = (iso: string): string => `${tanggalInstan(iso)}, ${jamLokal(iso)} ${labelPerangkat(new Date(iso))}`;

const identitas = ({ nama, noRM, tanggalLahir, gender }: PasienFormulir, { tempat, pada }: KeputusanBatasDTO): Baris[] => [
  ["Nama pasien", nama],
  ["No. RM", noRM],
  ["Tanggal lahir", tanggalLahir],
  ["Jenis kelamin", gender === "L" ? "Laki-laki" : "Perempuan"],
  ["Ruangan", tempat],
  ["Ditetapkan", tulisWaktu(pada)],
];

const isiKeputusan = ({ keputusan: k, tinjauan: t }: FormulirBatasTerapi): Baris[] => [
  ["Keputusan", `${ARTI_STATUS[k.status].label}. ${ARTI_STATUS[k.status].arti}`],
  ["Dasar keputusan", k.dasar && ARTI_DASAR[k.dasar].label],
  ["Dasar medis", k.alasan],
  ["Perawatan yang tetap diberikan", k.perawatan],
  ["Terapi yang dibatasi", tulisDibatasi(k.terapi)],
  ["Yang sudah dijelaskan", k.informasi.map((kode) => INFORMASI[kode]).join("; ")],
  ["Dokter yang ikut memutuskan", namaDokter(k.tim)],
  ["Tim konsultasi", [namaDokter(k.konsultan), k.konsultasiPada && tanggalKalender(k.konsultasiPada)].filter(Boolean).join(", ")],
  ["Keputusan Direktur", k.nomorSk],
  ["Catatan", k.catatan],
  ["Ditinjau ulang", t && [`${t.dokter}, ${tulisWaktu(t.pada)}, ${t.tempat}`, t.catatan].filter(Boolean).join("\n")],
];

const penandaTangan = (pasien: PasienFormulir, k: KeputusanBatasDTO): Baris[] => [
  diputuskanPasien(k.dasar) ? ["Pasien", pasien.nama] : [`Keluarga atau wali${k.waliHubungan ? ` (${k.waliHubungan})` : ""}`, k.waliNama],
  ["Dokter yang menetapkan", k.dokter],
  ["Saksi", k.saksi],
];

export function LembarBatasTerapi(formulir: FormulirBatasTerapi) {
  const { pasien, keputusan } = formulir;
  const memutuskan = diputuskanPasien(keputusan.dasar) ? "Saya" : "Saya, mewakili pasien di atas,";
  return (
    <div className="w-full bg-white px-10 pt-6 pb-8 font-sans text-[11px]/relaxed text-black">
      <KopSuratEklaim />
      <h1 className="mt-3 text-center text-[13px] font-bold tracking-tight">Keputusan Status Resusitasi dan Batas Terapi</h1>
      <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 border-y border-black py-2">
        {identitas(pasien, keputusan).map(([judul, isi]) => (
          <div key={judul} className="grid grid-cols-[6.25rem_minmax(0,1fr)] gap-1">
            <dt>{judul}</dt>
            <dd className="font-semibold tabular-nums">: {isi}</dd>
          </div>
        ))}
      </dl>
      <table className="mt-3 w-full border-collapse">
        <tbody>
          {isiKeputusan(formulir).filter(([, isi]) => isi).map(([judul, isi]) => (
            <tr key={judul} className="page-break-avoid">
              <th scope="row" className="w-44 border border-black px-2 py-1 text-left align-top font-semibold">{judul}</th>
              <td className="border border-black px-2 py-1 whitespace-pre-line tabular-nums">{isi}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-4">
        {memutuskan} menyatakan sudah menerima dan memahami penjelasan dokter tentang keputusan ini beserta akibatnya. Keputusan ini
        bisa diubah atau dibatalkan kapan saja dengan memberi tahu dokter atau perawat.
      </p>
      <div className="page-break-avoid mt-8 grid grid-cols-3 gap-6 text-center">
        {penandaTangan(pasien, keputusan).map(([peran, nama]) => (
          <div key={peran} className="flex flex-col justify-between">
            <p>{peran}</p>
            <p className="mt-14 border-t border-black pt-0.5 font-semibold">{nama || "\u00a0"}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
