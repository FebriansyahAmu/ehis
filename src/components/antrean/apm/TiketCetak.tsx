"use client";

import { Fragment } from "react";
import { createPortal } from "react-dom";
import { useRsProfil } from "@/lib/master/rsProfilClient";
import type { LebarKertas } from "@/lib/antrean/apm/aturApmStore";
import type { TempatLoket } from "@/lib/antrean/loketAntrean";
import type { AntreanRecord } from "@/lib/antrean/types";
import { fmtJam } from "../board/boardShared";
import { labelNomor, rincianAntrean } from "./RincianAntrean";

/**
 * Tiket kertas termal: nomor, tujuan, dan data singkat. Petunjuk yang perlu disiapkan dan jumlah orang di depan
 * cukup di layar anjungan; di kertas jumlah itu cepat basi. Di luar pohon anjungan supaya layar
 * (`print:hidden`) tidak ikut tercetak.
 */
export function TiketCetak({ rec, tempat, tujuan, perkiraan, lebar }: {
  rec: AntreanRecord;
  tempat: TempatLoket | null;
  /** Ke mana pasien pergi sesudah ini, mis. "Tunggu dipanggil di Loket 1". */
  tujuan: string;
  perkiraan: number | null;
  lebar: LebarKertas;
}) {
  const rs = useRsProfil();
  const baris = [...rincianAntrean(rec, tempat), ["Kode booking", rec.kodebooking]];
  if (perkiraan !== null) baris.push(["Perkiraan dilayani", fmtJam(perkiraan)]);
  const kecil = lebar === 58;

  return createPortal(
    <div className="print-area hidden print:block" aria-hidden>
      <style>{`@page { size: ${lebar}mm 150mm; margin: 0; }`}</style>
      <div style={{ width: `${lebar}mm`, padding: "4mm", fontSize: kecil ? "7pt" : "8pt", lineHeight: 1.35 }}>
        <p style={{ textAlign: "center", fontWeight: 700, fontSize: "1.15em" }}>{rs.nama}</p>
        <p style={{ textAlign: "center" }}>Antrean rawat jalan</p>
        <div style={{ margin: "2.5mm 0", padding: "2mm 0", borderBlock: "1px dashed #000", textAlign: "center" }}>
          <p>{labelNomor(rec, tempat)}</p>
          <p style={{ fontSize: kecil ? "24pt" : "30pt", fontWeight: 700, lineHeight: 1.1 }}>{rec.nomorAntrean}</p>
        </div>
        <dl style={{ display: "grid", gridTemplateColumns: "auto 1fr", columnGap: "3mm", rowGap: "0.6mm" }}>
          {baris.map(([label, nilai]) => (
            <Fragment key={label}><dt>{label}</dt><dd style={{ fontWeight: 600, overflowWrap: "anywhere" }}>{nilai}</dd></Fragment>
          ))}
        </dl>
        <div style={{ marginTop: "2.5mm", paddingTop: "2mm", borderTop: "1px dashed #000", textAlign: "center" }}>
          <p style={{ fontWeight: 700, fontSize: "1.1em" }}>{tujuan}</p>
          <p style={{ marginTop: "1.5mm" }}>Terima kasih atas kunjungan Anda.<br />Semoga lekas sembuh.</p>
        </div>
      </div>
    </div>,
    document.body,
  );
}
