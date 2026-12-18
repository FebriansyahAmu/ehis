"use client";

// Lembar cetak SURAT RENCANA KONTROL (pasca rawat inap). Bagian atas meniru format cetak V-Claim
// (logo BPJS · No. surat · Kepada Yth · data peserta · rencana kontrol · Mengetahui DPJP); pasien
// non-BPJS memakai KOP RS dari master (useRsProfil) dan nomor surat internal. Bagian bawah
// (dipisah garis potong) = petunjuk untuk pasien + catatan dokter. Monokrom — ramah printer.

import KopSuratEklaim from "@/components/eklaim/berkas/KopSuratEklaim";

export interface SuratKontrolCetak {
  bpjs: boolean;
  /** No. surat kontrol BPJS (noSuratKontrol) — atau nomor internal JK-… untuk non-BPJS. */
  noSurat: string;
  nomorInternal: string;
  tglRencana: string;     // YYYY-MM-DD
  tglEntri: string;       // ISO
  dokterTujuan: string;
  poliTujuan: string;
  peserta: { nama: string; kelamin: "L" | "P"; tglLahir: string | null; noKartu: string | null; noRm: string };
  noSep: string | null;
  diagnosa: string;
  dpjp: string;
  ruangan: string;
  tglPulang: string | null;
  catatan: string;
  rsNama: string;
}

const tglPanjang = (ymd: string | null, hari = false) => {
  if (!ymd) return "—";
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("id-ID", {
    ...(hari ? { weekday: "long" as const } : {}), day: "numeric", month: "long", year: "numeric",
  });
};
const tglAngka = (d: Date) =>
  `${String(d.getDate()).padStart(2, "0")}-${String(d.getMonth() + 1).padStart(2, "0")}-${d.getFullYear()}`;
const jam = (d: Date) => d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

function Baris({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <tr>
      <td className="w-[118px] py-[2px] align-top text-[11px] whitespace-nowrap">{label}</td>
      <td className="w-3 py-[2px] align-top text-[11px]">:</td>
      <td className="py-[2px] align-top text-[11px]">{children}</td>
    </tr>
  );
}

export function SuratRencanaKontrolSheet({ data, dicetak }: { data: SuratKontrolCetak; dicetak: Date }) {
  const entri = new Date(data.tglEntri);
  return (
    <div className="w-full bg-white px-9 pt-6 pb-6 font-sans text-black">
      {/* ── Kepala ── */}
      {data.bpjs ? (
        <header className="flex items-start gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo/bpjskesehatan.svg" alt="BPJS Kesehatan" className="h-[32px] w-auto shrink-0" />
          <div className="flex-1 leading-tight">
            <p className="text-[14px] tracking-tight">SURAT RENCANA KONTROL</p>
            <p className="text-[14px] tracking-tight">{data.rsNama}</p>
          </div>
          <p className="pt-0.5 text-[12px] whitespace-nowrap">No. <span className="font-semibold tabular-nums">{data.noSurat}</span></p>
        </header>
      ) : (
        <>
          <KopSuratEklaim variant="compact" />
          <div className="mt-3 text-center leading-tight">
            <p className="text-[14px] font-semibold tracking-wide underline underline-offset-2">SURAT RENCANA KONTROL</p>
            <p className="text-[11px] tabular-nums">No. {data.noSurat}</p>
          </div>
        </>
      )}

      {/* ── Isi ── */}
      <div className="mt-4">
        <table className="w-full" style={{ borderCollapse: "collapse" }}>
          <tbody>
            <Baris label="Kepada Yth">
              <span className="font-semibold">{data.dokterTujuan}</span>
              <br />Sp./Sub. {data.poliTujuan || "—"}
            </Baris>
          </tbody>
        </table>

        <p className="mt-2.5 mb-1 text-[11px]">Mohon pemeriksaan dan penanganan lebih lanjut :</p>
        <table className="w-full" style={{ borderCollapse: "collapse" }}>
          <tbody>
            {data.bpjs && <Baris label="No. Kartu"><span className="tabular-nums">{data.peserta.noKartu ?? "—"}</span></Baris>}
            <Baris label="Nama Peserta">
              {data.peserta.nama} ({data.peserta.kelamin === "L" ? "Laki-laki" : "Perempuan"})
            </Baris>
            <Baris label="Tgl. Lahir">{tglPanjang(data.peserta.tglLahir)}</Baris>
            <Baris label="No. RM"><span className="tabular-nums">{data.peserta.noRm}</span></Baris>
            <Baris label="Diagnosa">{data.diagnosa || "—"}</Baris>
            <Baris label="Rencana Kontrol"><span className="font-semibold">{tglPanjang(data.tglRencana, true)}</span></Baris>
          </tbody>
        </table>

        <p className="mt-3 text-[11px]">Demikian atas bantuannya, diucapkan banyak terima kasih.</p>
      </div>

      {/* ── Tanda tangan ── */}
      <div className="mt-3 flex items-end justify-between gap-6">
        <div className="text-[9.5px] leading-snug">
          {data.bpjs && data.noSep && <p>No. SEP asal: <span className="tabular-nums">{data.noSep}</span></p>}
          <p>Pulang rawat inap: {data.ruangan || "—"} · {tglPanjang(data.tglPulang)}</p>
          <p className="tabular-nums">Tgl. Entri: {tglAngka(entri)} | Tgl. Cetak: {tglAngka(dicetak)} {jam(dicetak)}</p>
          {data.bpjs && <p className="tabular-nums">No. internal: {data.nomorInternal}</p>}
        </div>
        <div className="w-[200px] text-center text-[11px]">
          <p>Mengetahui DPJP,</p>
          <div className="h-[54px]" />
          <p className="border-t border-black pt-0.5 font-semibold">{data.dpjp || "(..............................)"}</p>
        </div>
      </div>

      {/* ── Untuk pasien (garis potong) ── */}
      <div className="mt-5 border-t border-dashed border-black pt-1">
        <p className="text-center text-[8.5px] tracking-[0.2em]">✂ potong di sini — bagian untuk pasien</p>
        <div className="mt-2 grid grid-cols-[1fr_170px] gap-5">
          <div>
            <p className="text-[11px] font-semibold">Petunjuk kontrol</p>
            <ol className="mt-1 list-decimal space-y-0.5 pl-4 text-[10.5px] leading-snug">
              <li>Datang ke poliklinik <span className="font-semibold">{data.poliTujuan || "tujuan"}</span> pada tanggal di samping, sesuai jam praktik dokter.</li>
              <li>Bawa surat ini, {data.bpjs ? "kartu BPJS Kesehatan/KTP" : "kartu identitas"}, serta obat dan hasil pemeriksaan yang dimiliki.</li>
              <li>Surat hanya berlaku untuk tanggal dan poliklinik yang tertulis. Hubungi rumah sakit bila perlu mengubah jadwal.</li>
              <li>Segera ke IGD bila keluhan memberat sebelum tanggal kontrol.</li>
            </ol>
            {data.catatan && (
              <p className="mt-1.5 text-[10.5px] leading-snug"><span className="font-semibold">Catatan dokter:</span> {data.catatan}</p>
            )}
          </div>
          <div className="self-start border border-black px-2 py-2 text-center">
            <p className="text-[9.5px]">Jadwal kontrol</p>
            <p className="mt-0.5 text-[13px] leading-tight font-semibold">{tglPanjang(data.tglRencana, true)}</p>
            <p className="mt-1 text-[10px] leading-tight">{data.poliTujuan}</p>
            <p className="text-[10px] leading-tight">{data.dokterTujuan}</p>
            <p className="mt-1 text-[9px] tabular-nums">No. {data.noSurat}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
