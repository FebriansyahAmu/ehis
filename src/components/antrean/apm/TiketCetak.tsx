"use client";

import { Fragment } from "react";
import { createPortal } from "react-dom";
import { useRsProfil } from "@/lib/master/rsProfilClient";
import type { Arahan } from "@/lib/antrean/apm/tiket";
import type { LebarKertas } from "@/lib/antrean/apm/aturApmStore";
import type { AntreanRecord } from "@/lib/antrean/types";
import { fmtJam } from "../board/boardShared";
import { labelNomor, rincianAntrean } from "./RincianAntrean";

/** Tiket kertas termal. Di luar pohon anjungan supaya layar (`print:hidden`) tidak ikut tercetak. */
export function TiketCetak({ rec, arahan, perkiraan, diDepan, lebar }: { rec: AntreanRecord; arahan: Arahan; perkiraan: number | null; diDepan?: number; lebar: LebarKertas }) {
  const rs = useRsProfil();
  const baris = [...rincianAntrean(rec), ["Kode booking", rec.kodebooking]];
  if (perkiraan !== null) baris.push(["Perkiraan dilayani", fmtJam(perkiraan)]);
  if (diDepan) baris.push(["Di depan Anda", `${diDepan} orang`]);
  const kecil = lebar === 58;

  return createPortal(
    <div className="print-area hidden print:block" aria-hidden>
      <style>{`@page { size: ${lebar}mm 150mm; margin: 0; }`}</style>
      <div style={{ width: `${lebar}mm`, padding: "4mm", fontSize: kecil ? "8pt" : "9.5pt", lineHeight: 1.35 }}>
        <p style={{ textAlign: "center", fontWeight: 700, fontSize: "1.15em" }}>{rs.nama}</p>
        <p style={{ textAlign: "center" }}>Antrean rawat jalan</p>
        <div style={{ margin: "3mm 0", padding: "2.5mm 0", borderBlock: "1px dashed #000", textAlign: "center" }}>
          <p>{labelNomor(rec)}</p>
          <p style={{ fontSize: kecil ? "30pt" : "40pt", fontWeight: 700, lineHeight: 1.1 }}>{rec.nomorAntrean}</p>
        </div>
        <dl style={{ display: "grid", gridTemplateColumns: "auto 1fr", columnGap: "3mm", rowGap: "0.8mm" }}>
          {baris.map(([label, nilai]) => (
            <Fragment key={label}><dt>{label}</dt><dd style={{ fontWeight: 600, overflowWrap: "anywhere" }}>{nilai}</dd></Fragment>
          ))}
        </dl>
        <div style={{ marginTop: "3mm", paddingTop: "2.5mm", borderTop: "1px dashed #000", textAlign: "center" }}>
          <p style={{ fontWeight: 700, fontSize: "1.1em" }}>{arahan.judul}</p>
          <p>{arahan.isi}</p>
        </div>
      </div>
    </div>,
    document.body,
  );
}
