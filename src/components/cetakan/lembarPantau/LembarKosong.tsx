import type { ReactNode } from "react";
import { kelompokPantau } from "@/lib/intensif/pantau/baca";
import { susunJam } from "@/lib/intensif/pantau/lembar";
import type { LembarPantauDTO } from "@/lib/schemas/intensif/pantau";
import { SHIFT } from "@/lib/shift/jamShift";
import { jamLokal } from "@/lib/time/localTime";
import { KerangkaLembar, type PasienLembar } from "./KerangkaLembar";

type Lembar = Pick<LembarPantauDTO, "mulaiAt" | "akhirAt" | "acuan" | "ruangan">;

const SEL = "h-[5.6mm] border border-neutral-500 px-1";
const DIHITUNG_SISTEM = ["news2"];
const CAIRAN = ["Infus", "Obat lewat infus", "Minum atau NGT", "Transfusi", "Jumlah masuk", "Urine", "Drain", "Feses, muntah, darah", "Jumlah keluar"];
const PARAF = "Paraf petugas";
const BARIS_OBAT = 9;
const TEMPAT_KOSONG = "................................";

function kelompokTangan({ acuan }: Lembar) {
  const pengukuran = kelompokPantau(acuan).map(({ judul, parameter }) => ({
    judul,
    baris: parameter.filter(({ kunci, ventilasi }) => ventilasi !== "osilasi" && !DIHITUNG_SISTEM.includes(kunci)).map(({ label, satuan }) => `${label} ${satuan}`.trim()),
  }));
  return [...pengukuran, { judul: "Lainnya", baris: ["", "", PARAF] }];
}

function TabelJam({ jam, kelompok }: { jam: readonly string[]; kelompok: readonly { judul: string; baris: readonly string[] }[] }) {
  return (
    <table className="w-full table-fixed border-collapse">
      <colgroup><col className="w-[33mm]" />{jam.map((pukul) => <col key={pukul} />)}</colgroup>
      <thead>
        <tr>
          <th scope="col" className={`${SEL} text-left`}>Jam</th>
          {jam.map((pukul) => <th key={pukul} scope="col" className={`${SEL} text-center`}>{pukul}</th>)}
        </tr>
      </thead>
      {kelompok.map(({ judul, baris }) => (
        <tbody key={judul}>
          <tr><th scope="rowgroup" colSpan={jam.length + 1} className="border border-neutral-500 bg-neutral-100 px-1 text-left font-bold">{judul}</th></tr>
          {baris.map((label, i) => (
            <tr key={`${judul}-${i}`} className="page-break-avoid">
              <th scope="row" className={`${SEL} text-left font-normal whitespace-nowrap`}>{label}</th>
              {jam.map((pukul) => <td key={pukul} className={SEL} />)}
            </tr>
          ))}
        </tbody>
      ))}
    </table>
  );
}

function TabelObat() {
  return (
    <table className="w-full table-fixed border-collapse">
      <colgroup><col className="w-[14mm]" /><col /><col className="w-[34mm]" /><col className="w-[20mm]" /></colgroup>
      <thead><tr>{["Jam", "Obat atau tindakan", "Dosis dan kecepatan", "Petugas"].map((judul) => <th key={judul} scope="col" className={`${SEL} text-left`}>{judul}</th>)}</tr></thead>
      <tbody>{Array.from({ length: BARIS_OBAT }, (_, i) => <tr key={i}>{Array.from({ length: 4 }, (_, k) => <td key={k} className={SEL} />)}</tr>)}</tbody>
    </table>
  );
}

function TandaTangan({ children }: { children: ReactNode }) {
  return <div className="text-center"><p>{children}</p><p className="mt-[13mm] border-t border-black pt-0.5">Nama dan jam</p></div>;
}

export function LembarKosong({ pasien, lembar }: { pasien: PasienLembar; lembar: Lembar }) {
  const jam = susunJam([], lembar).map(({ mulaiAt }) => jamLokal(mulaiAt));
  return (
    <KerangkaLembar pasien={pasien} judul="Lembar Pantau Intensif" ket={`isian tangan. Tanggal ${TEMPAT_KOSONG}${lembar.ruangan ? `, ${lembar.ruangan}` : ""}`}>
      <p className="mb-1">Dipakai saat sistem tidak bisa dibuka. Sesudah sistem pulih, salin ke Lembar Pantau dengan jam pengukuran yang sebenarnya, lalu simpan kertas ini di rekam medis pasien.</p>
      <TabelJam jam={jam} kelompok={kelompokTangan(lembar)} />
      <div className="break-before-page space-y-2">
        <TabelJam jam={jam} kelompok={[{ judul: "Cairan, mL", baris: [...CAIRAN, PARAF] }]} />
        <div className="grid grid-cols-2 items-stretch gap-4">
          <TabelObat />
          <div className="border border-neutral-500 px-1 py-0.5"><p className="font-bold">Perkembangan dan instruksi dokter</p></div>
        </div>
        <div className="page-break-avoid grid grid-cols-4 gap-6 pt-1">
          {SHIFT.map((shift) => <TandaTangan key={shift}>Perawat shift {shift}</TandaTangan>)}
          <TandaTangan>Dokter yang memeriksa</TandaTangan>
        </div>
      </div>
    </KerangkaLembar>
  );
}
