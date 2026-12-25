"use client";

// Lembar cetak HASIL PEMERIKSAAN RADIOLOGI (A4 tegak): identitas pasien, pemeriksaan + No. ACSN, isi
// laporan, temuan kritis yang dilaporkan, dan tanda tangan elektronik dokter radiologi. KOP + identitas
// RS dari master (useRsProfil). Monokrom — ramah printer. Bagian kosong tidak dicetak.

import KopSuratEklaim from "@/components/eklaim/berkas/KopSuratEklaim";
import TteQr, { tteSerial } from "@/components/shared/TteQr";
import { useRsProfil } from "@/lib/master/rsProfilClient";
import { namaPengirim } from "@/lib/order/namaPengirim";
import type { RadOrderWorklistDTO } from "@/lib/schemas/rad/radOrder";
import type { RadResultDTO } from "@/lib/schemas/rad/radResult";
import { hitungUsia, kodeModalitas, labelModalitas } from "@/components/rad/landing/radLanding";
import { fmtTglLahir, fmtWaktu } from "@/components/rad/detail/radDetail";

export function HasilRadiologiSheet({ order, hasil }: { order: RadOrderWorklistDTO; hasil: RadResultDTO }) {
  const rs = useRsProfil();
  const usia = hitungUsia(order.tanggalLahir, Date.parse(order.createdAt));
  const dokter = hasil.validator || hasil.radiolog;
  const serial = tteSerial(`${order.id}|${hasil.validatedAt ?? ""}`, "TTE-RAD");
  const radiografer = order.akuisisi?.radiografer.join(", ");
  const identitas: [string, string][] = [
    ["Nama pasien", order.namaPasien],
    ["No. order", order.noOrder],
    ["No. RM", order.noRM],
    ["Tanggal order", fmtWaktu(order.createdAt)],
    ["Tanggal lahir", `${fmtTglLahir(order.tanggalLahir)}${usia !== null ? ` (${usia} th)` : ""}`],
    ["Dirilis", fmtWaktu(hasil.validatedAt)],
    ["Jenis kelamin", order.gender === "L" ? "Laki-laki" : "Perempuan"],
    ["Pengirim", `${namaPengirim(order)} · ${order.unit}`],
  ];
  const isi: [string, string][] = [
    ["Indikasi klinis", hasil.indikasiKlinis], ["Teknik pemeriksaan", hasil.teknik], ["Temuan", hasil.temuan],
  ];
  return (
    <div className="w-full bg-white px-10 pt-6 pb-8 font-sans text-[11px] text-black">
      <KopSuratEklaim />
      <h1 className="mt-3 text-center text-[13px] font-bold tracking-tight">HASIL PEMERIKSAAN RADIOLOGI</h1>

      <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-1 border-y border-black py-2">
        {identitas.map(([k, v]) => (
          <div key={k} className="grid grid-cols-[6.25rem_minmax(0,1fr)] gap-1">
            <dt>{k}</dt><dd className="font-semibold tabular-nums">: {v}</dd>
          </div>
        ))}
      </dl>

      <table className="mt-3 w-full border-collapse">
        <thead>
          <tr>{["Pemeriksaan", "Modalitas", "No. ACSN"].map((h) => <th key={h} scope="col" className="border border-black px-2 py-1 text-left text-[10px] font-semibold">{h}</th>)}</tr>
        </thead>
        <tbody>
          {order.items.map((i) => (
            <tr key={i.id}>
              <td className="border border-black px-2 py-1 font-semibold">{i.nama}</td>
              <td className="border border-black px-2 py-1">{labelModalitas(kodeModalitas(i.modalitas))}</td>
              <td className="border border-black px-2 py-1 tabular-nums">{i.acsn ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {isi.filter(([, v]) => v.trim()).map(([k, v]) => <Bagian key={k} judul={k} isi={v} />)}
      <div className="page-break-avoid mt-3 border border-black px-3 py-2">
        <h2 className="text-[11px] font-bold">Kesan</h2>
        <p className="mt-0.5 leading-relaxed font-semibold whitespace-pre-wrap">{hasil.kesan}</p>
      </div>
      {hasil.saran?.trim() && <Bagian judul="Saran" isi={hasil.saran} />}

      {hasil.criticalFindings.length > 0 && (
        <section className="page-break-avoid mt-3">
          <h2 className="text-[11px] font-bold">Temuan kritis</h2>
          <ul className="mt-0.5 list-disc pl-4 leading-relaxed">
            {hasil.criticalFindings.map((f) => (
              <li key={f.id}>
                {f.kategori}{f.confirmed && f.namaDokter && ` — dilaporkan kepada ${f.namaDokter}${f.metode ? ` (${f.metode})` : ""}${f.jamLapor ? ` pukul ${f.jamLapor}` : ""}`}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="page-break-avoid mt-6 flex items-end justify-between gap-6">
        <p className="max-w-64 text-[10px] leading-snug">{radiografer && <>Radiografer pelaksana:<br /><span className="font-semibold">{radiografer}</span></>}</p>
        <div className="w-64 text-center">
          <p>{rs.alamat.kota}, {hasil.validatedAt ? new Date(hasil.validatedAt).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) : "—"}</p>
          <p>Dokter Spesialis Radiologi</p>
          <div className="my-1.5 flex justify-center">
            <TteQr value={`EHIS-RAD|${order.noOrder}|${dokter}|${hasil.validatedAt ?? ""}|${serial}`} size={76} />
          </div>
          <p className="border-t border-black pt-0.5 font-semibold">{dokter}</p>
          {hasil.radiologSip && <p className="text-[10px]">SIP {hasil.radiologSip}</p>}
          <p className="text-[9px] tabular-nums">Ditandatangani elektronik · {serial}</p>
        </div>
      </div>
    </div>
  );
}

function Bagian({ judul, isi }: { judul: string; isi: string }) {
  return (
    <section className="mt-3">
      <h2 className="text-[11px] font-bold">{judul}</h2>
      <p className="mt-0.5 leading-relaxed whitespace-pre-wrap">{isi}</p>
    </section>
  );
}
