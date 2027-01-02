import type { ReactNode } from "react";
import { bertanda, mL } from "@/components/shared/medical-records/cairan/katalogCairan";
import { bagianCatatan } from "@/components/shared/medical-records/pantau/perkembangan/IsiCatatan";
import { kelompokLembar } from "@/lib/intensif/pantau/baca";
import { susunJam } from "@/lib/intensif/pantau/lembar";
import type { BalansHari } from "@/lib/cairan/balans";
import type { LembarPantauDTO } from "@/lib/schemas/intensif/pantau";
import type { PengesahanLembarDTO } from "@/lib/schemas/intensif/pengesahan";
import { SHIFT } from "@/lib/shift/jamShift";
import { tanggalKalender, tanggalWaktu, tanggalWaktuBerzona, waktuSingkat } from "@/lib/time/localTime";
import { KerangkaLembar, type PasienLembar } from "./KerangkaLembar";
import { bagiJam, jumlahPerKategori, nomorPetugas, sasaranBerlaku, type JumlahKategori } from "./susunCetak";
import { TabelCetak } from "./TabelCetak";

const SEL = "border border-neutral-500 px-1 py-px";
const ANGKA = `${SEL} text-right`;

function Bagian({ judul, children }: { judul: string; children: ReactNode }) {
  return (
    <section className="page-break-avoid">
      <h2 className="mb-0.5 font-bold">{judul}</h2>
      {children}
    </section>
  );
}

function CairanShift({ hari }: { hari: BalansHari }) {
  const baris = [...SHIFT.map((shift) => ({ nama: shift, ...hari.perShift[shift] })), { nama: "24 jam", masuk: hari.masuk, keluar: hari.keluar, iwl: hari.iwl, selisih: hari.selisih }];
  return (
    <table className="w-full border-collapse">
      <thead>
        <tr>{["Shift", "Masuk", "Keluar", "IWL", "Balans"].map((judul) => <th key={judul} scope="col" className={`${ANGKA} first:text-left`}>{judul}</th>)}</tr>
      </thead>
      <tbody>
        {baris.map(({ nama, masuk, keluar, iwl, selisih }) => (
          <tr key={nama} className="last:font-bold">
            <th scope="row" className={`${SEL} text-left font-normal`}>{nama}</th>
            <td className={ANGKA}>{mL(masuk)}</td>
            <td className={ANGKA}>{mL(keluar)}</td>
            <td className={ANGKA}>{iwl === null ? "belum dihitung" : mL(iwl)}</td>
            <td className={ANGKA}>{bertanda(selisih)} mL</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const tulisJumlah = (daftar: readonly JumlahKategori[]): string => daftar.map(({ label, volume }) => `${label} ${mL(volume)}`).join("; ") || "tidak ada";

function tulisPengesahanCetak({ keadaan, terakhir }: PengesahanLembarDTO): string {
  if (!terakhir) return "Belum disahkan dokter.";
  const oleh = `${terakhir.dokter}, ${terakhir.ruangan}, ${tanggalWaktuBerzona(terakhir.pada)}`;
  return keadaan === "Sah" ? `Disahkan ${oleh}.` : `Disahkan ${oleh}. Isinya berubah sesudah itu dan belum disahkan lagi.`;
}

export function LembarTerisi({ pasien, lembar, dicetakAt }: { pasien: PasienLembar; lembar: LembarPantauDTO; dicetakAt: string }) {
  const { mulaiAt, akhirAt, ruangan, acuan, cairan, perkembangan, pengesahan } = lembar;
  const berlaku = lembar.baris.filter(({ ditarik }) => !ditarik);
  const dikoreksi = lembar.baris.length - berlaku.length;
  const petugas = nomorPetugas(berlaku);
  const jam = susunJam(berlaku, lembar).map((satu, i) => ({ ...satu, cairan: cairan.jam[i] }));
  const entri = cairan.jam.flatMap((satu) => satu.entri);
  const sasaran = sasaranBerlaku(berlaku);
  const kelompok = kelompokLembar({ ...lembar, baris: berlaku });

  return (
    <KerangkaLembar
      kop
      pasien={pasien}
      judul="Lembar Pantau Intensif"
      ket={`${tanggalWaktu(mulaiAt)} sampai ${tanggalWaktu(akhirAt)}${ruangan ? `, ${ruangan}` : ""}`}
    >
      {bagiJam(jam).map((bagian) => <TabelCetak key={bagian[0].mulaiAt} jam={bagian} kelompok={kelompok} acuan={acuan} petugas={petugas} />)}
      <p>
        Tebal dengan latar abu-abu di luar batas atau sasaran. TN tidak dinilai, A dari jalur arteri, ± perkiraan.
        {petugas.size > 0 && ` Petugas: ${[...petugas].map(([nama, nomor]) => `${nomor} ${nama}`).join(", ")}.`}
        {dikoreksi > 0 && ` ${dikoreksi} pengukuran dikoreksi atau dibatalkan, rinciannya ada di rekam medis.`}
      </p>
      <div className="mt-2 grid grid-cols-2 items-start gap-x-6 gap-y-2">
        <Bagian judul="Cairan">
          <CairanShift hari={cairan.hari} />
          <p className="mt-1">Masuk: {tulisJumlah(jumlahPerKategori(entri, "intake"))}.</p>
          <p>Keluar: {tulisJumlah(jumlahPerKategori(entri, "output"))}.</p>
        </Bagian>
        <Bagian judul="Sasaran dokter">
          {sasaran.length > 0 ? sasaran.map(({ sejak, isi }) => <p key={sejak}>Mulai {waktuSingkat(sejak)}: {isi}</p>) : <p>Tidak ada sasaran yang ditetapkan.</p>}
        </Bagian>
      </div>
      {perkembangan && (
        <div className="mt-2">
          <h2 className="font-bold">Perkembangan pasien, catatan dokter</h2>
          {perkembangan.catatan.length === 0 && <p>Tidak ada catatan dokter.</p>}
          {perkembangan.catatan.toReversed().map((catatan) => (
            <div key={catatan.id} className="page-break-avoid mt-1 border-t border-neutral-400 pt-0.5">
              <p className="font-semibold">{tanggalKalender(catatan.tanggal)} {catatan.waktu}, {catatan.penulis}</p>
              {bagianCatatan(catatan).map(({ kunci, label, isi }) => <p key={kunci} className="whitespace-pre-line"><i>{label}:</i> {isi}</p>)}
            </div>
          ))}
        </div>
      )}
      <p className="page-break-avoid mt-3 border-t border-black pt-1"><b>{tulisPengesahanCetak(pengesahan)}</b> Dicetak {tanggalWaktuBerzona(dicetakAt)}.</p>
    </KerangkaLembar>
  );
}
