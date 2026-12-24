"use client";

import { Fragment } from "react";
import { createPortal } from "react-dom";
import { QRCodeSVG } from "qrcode.react";
import type { LebarKertas } from "@/lib/antrean/apm/aturApmStore";
import { useRsProfil } from "@/lib/master/rsProfilClient";
import type { IsiStruk } from "./isiStruk";

const SISI_QR = "24mm";

export function StrukAntrean({
  label,
  nomor,
  rincian,
  tujuan,
  kodebooking,
  lebar,
}: IsiStruk & { lebar: LebarKertas }) {
  const rs = useRsProfil();
  const kecil = lebar === 58;

  return createPortal(
    <div className="print-area struk-antrean hidden print:block" aria-hidden>
      <style>{`
        @page { size: ${lebar}mm 150mm; margin: 0; }
        @media print { body > *:not(.struk-antrean) { display: none !important; } }
      `}</style>
      <div style={{ width: `${lebar}mm`, padding: "4mm", fontSize: kecil ? "7pt" : "8pt", lineHeight: 1.35 }}>
        <p style={{ textAlign: "center", fontWeight: 700, fontSize: "1.15em" }}>{rs.nama}</p>
        <p style={{ textAlign: "center" }}>Antrean rawat jalan</p>
        <div style={{ margin: "2.5mm 0", padding: "2mm 0", borderBlock: "1px dashed #000", textAlign: "center" }}>
          <p>{label}</p>
          <p style={{ fontSize: kecil ? "24pt" : "30pt", fontWeight: 700, lineHeight: 1.1 }}>{nomor}</p>
        </div>
        <dl style={{ display: "grid", gridTemplateColumns: "auto 1fr", columnGap: "3mm", rowGap: "0.6mm" }}>
          {rincian.map(([nama, nilai]) => (
            <Fragment key={nama}>
              <dt>{nama}</dt>
              <dd style={{ fontWeight: 600, overflowWrap: "anywhere" }}>{nilai}</dd>
            </Fragment>
          ))}
        </dl>
        {kodebooking && (
          <div style={{ marginTop: "3mm", textAlign: "center" }}>
            <QRCodeSVG
              value={kodebooking}
              level="M"
              style={{ display: "block", width: SISI_QR, height: SISI_QR, margin: "0 auto 1.5mm" }}
            />
            <p>Pindai di anjungan farmasi untuk mengambil nomor obat</p>
          </div>
        )}
        <div style={{ marginTop: "2.5mm", paddingTop: "2mm", borderTop: "1px dashed #000", textAlign: "center" }}>
          <p style={{ fontWeight: 700, fontSize: "1.1em" }}>{tujuan}</p>
          <p style={{ marginTop: "1.5mm" }}>
            Terima kasih atas kunjungan Anda.
            <br />
            Semoga lekas sembuh.
          </p>
        </div>
      </div>
    </div>,
    document.body,
  );
}
