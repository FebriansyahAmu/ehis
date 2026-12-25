"use client";

/**
 * Cetakan Persetujuan / Penolakan Tindakan Kedokteran (A4) — format lazim RS (manual KKI) yang
 * disesuaikan UU 17/2023 Ps. 293–294:
 *   I.  Pemberian informasi — tabel Jenis informasi · Isi informasi · Tanda (paraf penerima) +
 *       pernyataan pemberi & penerima informasi.
 *   II. Persetujuan ATAU Penolakan — identitas pemberi persetujuan, pernyataan, tempat/waktu,
 *       tanda tangan yang menyatakan · dokter · saksi tenaga kesehatan · saksi pihak pasien.
 * Monokrom (ramah fotokopi/arsip), KOP dari master Profil RS. Murni presentasional.
 */

import type { ReactNode } from "react";
import KopSuratEklaim from "@/components/eklaim/berkas/KopSuratEklaim";
import { useRsProfil } from "@/lib/master/rsProfilClient";
import { BUTIR_INFORMASI, HUBUNGAN_SENDIRI, type KodeButir } from "@/lib/informed-consent/aturanIc";
import type { ButirInformasiDTO, InformedConsentDetailDTO } from "@/lib/schemas/informedConsent/informedConsent";

// ── Format ───────────────────────────────────────────────

function fmtTanggal(v?: string | null): string {
  if (!v) return "";
  const ymd = /^(\d{4})-(\d{2})-(\d{2})/.exec(v);
  const d = ymd ? new Date(Number(ymd[1]), Number(ymd[2]) - 1, Number(ymd[3])) : new Date(v);
  if (Number.isNaN(d.getTime())) return v;
  return d.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
}
function fmtJam(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : `${String(d.getHours()).padStart(2, "0")}.${String(d.getMinutes()).padStart(2, "0")}`;
}
function umur(ymd?: string | null): string {
  const m = ymd && /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return "";
  const lahir = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const kini = new Date();
  let th = kini.getFullYear() - lahir.getFullYear();
  if (kini < new Date(kini.getFullYear(), lahir.getMonth(), lahir.getDate())) th -= 1;
  return th >= 0 ? `${th} tahun` : "";
}
const jk = (v?: string | null) => (v === "L" ? "Laki-laki" : v === "P" ? "Perempuan" : "");

/** Baris lama (format 1) → butir setara agar tabel tetap tersusun. */
function butirDariLama(d: InformedConsentDetailDTO): ButirInformasiDTO[] {
  const risiko = [...d.risiko, d.risikoLain].filter(Boolean).join("; ");
  const out: [KodeButir, string | null][] = [
    ["tindakan", d.tindakanNama], ["tujuan", [d.tujuan, d.manfaat].filter(Boolean).join(". ")],
    ["risiko", risiko], ["alternatif", d.alternatif], ["risiko_tanpa_tindakan", d.konsekuensiTolak],
  ];
  return out.filter(([, isi]) => isi).map(([kode, isi]) => ({ kode, isi: isi as string, dipahami: false }));
}

// ── Potongan ─────────────────────────────────────────────

function Baris({ label, children }: { label: string; children: ReactNode }) {
  return (
    <tr>
      <td className="w-[42mm] py-[1.5px] pr-2 align-top text-slate-600">{label}</td>
      <td className="w-3 py-[1.5px] align-top text-slate-500">:</td>
      <td className="py-[1.5px] align-top font-medium text-slate-900">{children || <span className="text-slate-400">………………………………</span>}</td>
    </tr>
  );
}

function Judul({ children }: { children: ReactNode }) {
  return <h3 className="mb-1.5 mt-4 border-b border-slate-800 pb-0.5 text-[9.5pt] font-bold uppercase tracking-wide text-slate-900">{children}</h3>;
}

function Ttd({ peran, nama, gambar, ket }: { peran: string; nama?: string | null; gambar?: string | null; ket?: string }) {
  return (
    <div className="flex flex-col items-center text-center" style={{ breakInside: "avoid" }}>
      <p className="text-[8pt] text-slate-700">{peran}</p>
      <div className="my-1 flex h-[17mm] w-full items-center justify-center">
        {gambar ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={gambar} alt={`Tanda tangan ${peran}`} className="max-h-full max-w-full object-contain" />
        ) : null}
      </div>
      <p className="w-full border-t border-slate-700 pt-0.5 text-[8.5pt] font-semibold text-slate-900">{nama || " "}</p>
      {ket && <p className="text-[7pt] text-slate-500">{ket}</p>}
    </div>
  );
}

// ── Utama ────────────────────────────────────────────────

export default function ICCetakTemplate({ detail }: { detail: InformedConsentDetailDTO }) {
  const rs = useRsProfil();
  const setuju = detail.keputusan === "setuju";
  const sendiri = detail.penandaHubungan === HUBUNGAN_SENDIRI;
  const p = detail.pasien;
  const pd = detail.penandaDetail;
  const pemberi = detail.pemberiInformasi || detail.namaDokter;
  const pemberiDokter = !detail.pemberiInformasi || detail.pemberiInformasi === detail.namaDokter;

  const peta = new Map((detail.format === 2 ? detail.informasi : butirDariLama(detail)).map((b) => [b.kode, b]));
  const butir = BUTIR_INFORMASI.filter((b) => b.wajib || peta.get(b.kode)?.isi);
  const penandaLabel = sendiri ? `${detail.penandaNama} (pasien sendiri)` : `${detail.penandaNama} (${detail.penandaHubungan.toLowerCase()} pasien)`;
  const judul = setuju ? "Persetujuan Tindakan Kedokteran" : "Penolakan Tindakan Kedokteran";

  return (
    <div className="w-full bg-white px-[12mm] py-[10mm] text-[8.5pt] leading-snug text-slate-900">
      <KopSuratEklaim variant="compact" />

      {/* ── Judul + identitas pasien ── */}
      <div className="mt-3 grid grid-cols-[1fr_72mm] items-start gap-4">
        <div>
          <h1 className="text-[13pt] font-bold uppercase leading-tight tracking-wide text-slate-900">{judul}</h1>
          <p className="text-[8.5pt] italic text-slate-600">{setuju ? "Informed consent" : "Informed refusal"}</p>
          <p className="mt-1.5 text-[8pt] text-slate-600">
            No. formulir <span className="font-semibold tabular-nums text-slate-900">{detail.noFormulir}</span>
          </p>
        </div>
        <table className="w-full border border-slate-800 text-[8pt]">
          <tbody>
            {[
              ["Nama pasien", p?.nama ?? ""],
              ["No. rekam medis", p?.noRm ?? ""],
              ["Tanggal lahir", [fmtTanggal(p?.tanggalLahir), umur(p?.tanggalLahir) && `(${umur(p?.tanggalLahir)})`].filter(Boolean).join(" ")],
              ["Jenis kelamin", jk(p?.jenisKelamin)],
            ].map(([l, v]) => (
              <tr key={l} className="border-b border-slate-300 last:border-0">
                <td className="w-[25mm] px-1.5 py-0.5 text-slate-600">{l}</td>
                <td className="px-1.5 py-0.5 font-semibold tabular-nums">{v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ── I. Pemberian informasi ── */}
      <Judul>I. Pemberian informasi</Judul>
      <table className="w-full text-[8.5pt]">
        <tbody>
          <Baris label="Dokter pelaksana tindakan">{detail.namaDokter}</Baris>
          <Baris label="Pemberi informasi">{pemberi}</Baris>
          <Baris label="Penerima informasi / pemberi persetujuan">{penandaLabel}</Baris>
          {detail.penerjemah && <Baris label="Penerjemah">{`${detail.penerjemah.nama} (bahasa ${detail.penerjemah.bahasa})`}</Baris>}
        </tbody>
      </table>

      <table className="mt-2 w-full border-collapse text-[8.5pt]">
        <thead>
          <tr className="bg-slate-100">
            <th className="w-[8mm] border border-slate-700 px-1 py-1 text-center font-semibold">No</th>
            <th className="w-[44mm] border border-slate-700 px-1.5 py-1 text-left font-semibold">Jenis informasi</th>
            <th className="border border-slate-700 px-1.5 py-1 text-left font-semibold">Isi informasi</th>
            <th className="w-[15mm] border border-slate-700 px-1 py-1 text-center font-semibold">Tanda (✓)</th>
          </tr>
        </thead>
        <tbody>
          {butir.map((b, i) => {
            const isi = peta.get(b.kode);
            return (
              <tr key={b.kode} style={{ breakInside: "avoid" }}>
                <td className="border border-slate-700 px-1 py-1 text-center align-top tabular-nums">{i + 1}</td>
                <td className="border border-slate-700 px-1.5 py-1 align-top">{b.label}</td>
                <td className="whitespace-pre-line border border-slate-700 px-1.5 py-1 align-top">{isi?.isi || ""}</td>
                <td className="border border-slate-700 px-1 py-1 text-center align-middle text-[10pt] font-bold">{isi?.dipahami ? "✓" : ""}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {detail.pertanyaanPasien && (
        <p className="mt-1.5 text-[8.5pt]">
          <span className="font-semibold">Pertanyaan pasien/keluarga dan jawaban: </span>
          <span className="whitespace-pre-line">{detail.pertanyaanPasien}</span>
        </p>
      )}

      <div className="mt-3 grid grid-cols-2 gap-6" style={{ breakInside: "avoid" }}>
        <div className="flex flex-col gap-1">
          <p className="text-justify text-[8pt]">
            Dengan ini menyatakan bahwa saya telah menerangkan hal-hal di atas secara benar dan jelas serta memberikan
            kesempatan untuk bertanya dan/atau berdiskusi.
          </p>
          <Ttd peran="Pemberi informasi" nama={pemberi} gambar={pemberiDokter ? detail.ttdDokter : null} />
        </div>
        <div className="flex flex-col gap-1">
          <p className="text-justify text-[8pt]">
            Dengan ini menyatakan bahwa saya telah menerima informasi sebagaimana di atas yang saya beri tanda pada kolom
            kanannya, dan telah memahaminya.
          </p>
          <Ttd peran="Penerima informasi" nama={detail.penandaNama} gambar={detail.signatureData} />
        </div>
      </div>
      <p className="mt-1 text-[7pt] italic text-slate-500">
        Bila pasien tidak cakap atau tidak bersedia menerima informasi, penerima informasi adalah keluarga terdekat atau wali yang mewakili.
      </p>

      {/* ── II. Persetujuan / Penolakan ── */}
      <section style={{ breakInside: "avoid" }}>
        <Judul>II. {judul}</Judul>
        <p>Yang bertanda tangan di bawah ini, saya:</p>
        <table className="mt-1 w-full text-[8.5pt]">
          <tbody>
            <Baris label="Nama">{detail.penandaNama}</Baris>
            <Baris label="Jenis kelamin">{jk(pd?.jenisKelamin)}</Baris>
            <Baris label="Tanggal lahir / umur">{[fmtTanggal(pd?.tglLahir), umur(pd?.tglLahir) && `(${umur(pd?.tglLahir)})`].filter(Boolean).join(" ")}</Baris>
            <Baris label="Alamat">{pd?.alamat}</Baris>
            {pd?.telepon && <Baris label="No. telepon"><span className="tabular-nums">{pd.telepon}</span></Baris>}
            <Baris label="Hubungan dengan pasien">{detail.penandaHubungan}</Baris>
          </tbody>
        </table>

        <p className="mt-2 text-justify">
          dengan ini menyatakan <strong className="font-bold uppercase underline underline-offset-2">{setuju ? "setuju" : "menolak"}</strong> untuk
          dilakukan tindakan kedokteran berupa <strong className="font-semibold">{detail.tindakanNama}</strong> terhadap{" "}
          {sendiri
            ? <strong className="font-semibold">diri saya sendiri</strong>
            : <><strong className="font-semibold">{detail.penandaHubungan.toLowerCase()} saya</strong> bernama <strong className="font-semibold">{p?.nama}</strong>, No. RM <span className="tabular-nums">{p?.noRm}</span></>}.
        </p>
        {setuju ? (
          <p className="mt-1.5 text-justify">
            Saya memahami perlunya dan manfaat tindakan tersebut sebagaimana telah dijelaskan di atas, termasuk risiko dan
            komplikasi yang mungkin timbul serta alternatif yang tersedia. Saya juga menyadari bahwa ilmu kedokteran bukanlah
            ilmu pasti, sehingga keberhasilan tindakan bukan merupakan kepastian, melainkan sangat bergantung kepada izin
            Tuhan Yang Maha Esa. Persetujuan ini saya berikan dengan sadar dan tanpa paksaan.
          </p>
        ) : (
          <>
            <p className="mt-1.5 text-justify">
              Saya telah menerima dan memahami penjelasan dokter mengenai tindakan tersebut, termasuk risiko dan akibat yang
              mungkin terjadi apabila tindakan tidak dilakukan. Segala akibat dari penolakan ini menjadi tanggung jawab saya
              sepenuhnya. Penolakan ini saya nyatakan dengan sadar dan tanpa paksaan, dan tidak memutus hubungan saya dengan
              dokter maupun rumah sakit.
            </p>
            {detail.alasanTolak && (
              <p className="mt-1.5"><span className="font-semibold">Alasan penolakan: </span><span className="whitespace-pre-line">{detail.alasanTolak}</span></p>
            )}
          </>
        )}

        <p className="mt-3 text-right">
          {rs.alamat.kota}, {fmtTanggal(detail.waktuPersetujuan)} pukul <span className="tabular-nums">{fmtJam(detail.waktuPersetujuan)}</span>
        </p>
        <div className="mt-1 grid grid-cols-4 gap-4">
          <Ttd peran="Yang menyatakan" nama={detail.penandaNama} gambar={detail.signatureData} />
          <Ttd peran="Dokter pelaksana" nama={detail.namaDokter} gambar={detail.ttdDokter} />
          <Ttd peran="Saksi tenaga kesehatan" nama={detail.saksi1} gambar={detail.ttdSaksi} />
          <Ttd peran="Saksi pihak pasien" nama={detail.saksi2} />
        </div>
      </section>

      {/* ── Kaki ── */}
      <div className="mt-5 flex items-end justify-between gap-4 border-t border-slate-300 pt-1.5 text-[6.5pt] text-slate-500">
        <p>
          Dasar: UU No. 17 Tahun 2023 tentang Kesehatan Pasal 293–294 · Permenkes No. 290/MENKES/PER/III/2008.
          <br />
          Rekam medis elektronik {rs.nama} · dicatat oleh {detail.petugas}.
        </p>
        <p className="shrink-0 text-right tabular-nums">
          {detail.noFormulir}
          {detail.sidik && <><br />Sidik isi {detail.sidik.slice(0, 16)}</>}
        </p>
      </div>
    </div>
  );
}
