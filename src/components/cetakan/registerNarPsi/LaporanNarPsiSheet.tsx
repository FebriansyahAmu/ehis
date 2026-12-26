"use client";

// Lembar cetak LAPORAN PEMAKAIAN NARKOTIKA / PSIKOTROPIKA bulanan (format kolom SIPNAP): stok awal ·
// pemasukan · pengeluaran (resep / lainnya) · penyesuaian · stok akhir per obat, dikelompokkan per
// kategori. KOP + identitas RS dari master (useRsProfil). Monokrom — ramah printer.

import KopSuratEklaim from "@/components/eklaim/berkas/KopSuratEklaim";
import { useRsProfil } from "@/lib/master/rsProfilClient";
import type { NarPsiKategori, RegisterNarPsiDTO, RegisterNpObatDTO } from "@/lib/schemas/farmasi/registerNarPsi";

const angka = (n: number) => n.toLocaleString("id-ID");
const tglPanjang = (d: Date) => d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
const labelBulan = (b: string) => {
  const [y, m] = b.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("id-ID", { month: "long", year: "numeric" });
};

const th = "border border-black px-1.5 py-1 text-[10px] font-semibold";
const td = "border border-black px-1.5 py-[3px] text-[10px] align-top";

function Tabel({ judul, obat }: { judul: string; obat: RegisterNpObatDTO[] }) {
  const total = obat.reduce(
    (s, o) => ({ masuk: s.masuk + o.masuk, resep: s.resep + o.keluarResep, lain: s.lain + (o.keluar - o.keluarResep) }),
    { masuk: 0, resep: 0, lain: 0 },
  );
  return (
    <section className="mt-4 break-inside-avoid-page">
      <h2 className="mb-1 text-[11px] font-bold">{judul}</h2>
      <table className="w-full border-collapse tabular-nums">
        <thead>
          <tr>
            <th rowSpan={2} className={`${th} w-6`}>No</th>
            <th rowSpan={2} className={`${th} text-left`}>Nama obat · kekuatan · bentuk</th>
            <th rowSpan={2} className={th}>Gol.</th>
            <th rowSpan={2} className={th}>Satuan</th>
            <th rowSpan={2} className={th}>Stok awal</th>
            <th rowSpan={2} className={th}>Pemasukan</th>
            <th colSpan={2} className={th}>Pengeluaran</th>
            <th rowSpan={2} className={th}>Penyesuaian</th>
            <th rowSpan={2} className={th}>Stok akhir</th>
          </tr>
          <tr>
            <th className={th}>Resep</th>
            <th className={th}>Lainnya</th>
          </tr>
        </thead>
        <tbody>
          {obat.length === 0 ? (
            <tr><td colSpan={10} className={`${td} text-center italic`}>Tidak ada obat golongan ini di katalog</td></tr>
          ) : obat.map((o, i) => (
            <tr key={o.obatId}>
              <td className={`${td} text-center`}>{i + 1}</td>
              <td className={td}>{o.nama}{[o.kekuatan, o.bentuk].filter(Boolean).length > 0 && <> · {[o.kekuatan, o.bentuk].filter(Boolean).join(" · ")}</>}</td>
              <td className={`${td} text-center`}>{o.golongan.replace("Narkotika_", "N-").replace("Psikotropika_", "P-")}</td>
              <td className={`${td} text-center`}>{o.satuan}</td>
              <td className={`${td} text-right`}>{angka(o.awal)}</td>
              <td className={`${td} text-right`}>{angka(o.masuk)}</td>
              <td className={`${td} text-right`}>{angka(o.keluarResep)}</td>
              <td className={`${td} text-right`}>{angka(o.keluar - o.keluarResep)}</td>
              <td className={`${td} text-right`}>{o.penyesuaian > 0 ? `+${angka(o.penyesuaian)}` : angka(o.penyesuaian)}</td>
              <td className={`${td} text-right font-semibold`}>{angka(o.akhir)}</td>
            </tr>
          ))}
        </tbody>
        {obat.length > 0 && (
          <tfoot>
            <tr>
              <td colSpan={5} className={`${td} text-right font-semibold`}>Jumlah</td>
              <td className={`${td} text-right font-semibold`}>{angka(total.masuk)}</td>
              <td className={`${td} text-right font-semibold`}>{angka(total.resep)}</td>
              <td className={`${td} text-right font-semibold`}>{angka(total.lain)}</td>
              <td colSpan={2} className={td} />
            </tr>
          </tfoot>
        )}
      </table>
    </section>
  );
}

export function LaporanNarPsiSheet({
  data, kategori, lokasiNama, dicetak,
}: {
  data: RegisterNarPsiDTO;
  kategori: NarPsiKategori[];
  lokasiNama: string;
  dicetak: Date;
}) {
  const rs = useRsProfil();
  return (
    <div className="w-full bg-white px-9 pt-6 pb-8 font-sans text-black">
      <KopSuratEklaim />
      <div className="mt-3 text-center">
        <h1 className="text-[13px] font-bold tracking-tight">
          LAPORAN PEMAKAIAN {kategori.map((k) => k.toUpperCase()).join(" DAN ")}
        </h1>
        <p className="text-[11px]">Periode {labelBulan(data.bulan)} · {lokasiNama}</p>
      </div>

      {kategori.map((k) => (
        <Tabel key={k} judul={k} obat={data.obat.filter((o) => o.kategori === k)} />
      ))}

      <p className="mt-3 text-[9.5px] leading-snug">
        Stok awal dihitung dari ledger Inventory per awal bulan (zona waktu RS); pengeluaran resep tercatat saat obat
        diserahkan. {data.berjalan && "Bulan masih berjalan — stok akhir = saldo saat laporan dibuat. "}
        Dasar: UU 35/2009 · UU 5/1997 · Permenkes 5/2023. Dilaporkan melalui SIPNAP paling lambat tanggal 10 bulan berikutnya.
      </p>

      <div className="mt-6 flex justify-end">
        <div className="w-64 text-center text-[11px]">
          <p>{rs.alamat.kota}, {tglPanjang(dicetak)}</p>
          <p>Apoteker Penanggung Jawab</p>
          <div className="h-16" />
          <p className="border-t border-black pt-0.5">Nama &amp; No. SIPA</p>
        </div>
      </div>
    </div>
  );
}
