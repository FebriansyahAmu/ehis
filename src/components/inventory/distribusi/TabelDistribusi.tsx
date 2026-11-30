"use client";

// Tabel permintaan Distribusi. Nomor = tombol pembuka panel detail (klik area baris lain juga
// membuka — peningkat mouse, keyboard memakai tombolnya). Permintaan yang masih menunggu diberi
// titik amber + umur ("3 hari lalu") agar petugas gudang tahu mana yang sudah lama menunggu.
// Wadah sempit (container query @max-3xl): header disembunyikan, baris jadi kartu berlabel.
// Komponen shadcn: Badge (BadgeNada).

import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import type { DistribusiDTO } from "@/lib/schemas/inventory/distribusi";
import { cn } from "@/lib/ui/utils";
import { angka, fmtTanggal } from "../beranda/berandaShared";
import { BARIS, Kerangka, NoDokumen, SEL, klikBaris } from "../pengiriman/TabelDokumen";
import { hariIniYmd, masihDraf, selisihHari } from "../pengiriman/pengirimanShared";
import { STATUS_DST, labelUmur, ringkasMinta } from "./distribusiShared";

const KOLOM = [
  { label: "No. permintaan" },
  { label: "Tanggal" },
  { label: "Unit peminta" },
  { label: "Diminta dari" },
  { label: "Barang" },
  { label: "Pemohon" },
  { label: "Status" },
] as const;

export default function TabelDistribusi({ rows, caption, onBuka }: { rows: readonly DistribusiDTO[]; caption: string; onBuka: (id: string) => void }) {
  const hariIni = hariIniYmd();
  return (
    <Kerangka caption={caption} kolom={KOLOM}>
      {rows.map((d) => {
        const st = STATUS_DST[d.status];
        const r = ringkasMinta(d.lines);
        const menunggu = masihDraf(d.status);
        const umur = selisihHari(hariIni, d.tanggal);
        return (
          <tr key={d.id} onClick={klikBaris(() => onBuka(d.id))} className={BARIS}>
            <th scope="row" className={cn(SEL, "font-normal @max-3xl:col-span-2 @max-3xl:before:hidden")}>
              <NoDokumen no={d.noDokumen} status={d.status} onBuka={() => onBuka(d.id)} />
            </th>
            <td data-label="Tanggal" className={cn(SEL, "whitespace-nowrap tabular-nums")}>
              <span className="flex flex-col">
                <time dateTime={d.tanggal}>{fmtTanggal(d.tanggal)}</time>
                {menunggu && umur > 0 && <span className={cn("text-[11px]", umur >= 2 ? "text-amber-800" : "text-muted-foreground")}>menunggu sejak {labelUmur(umur)}</span>}
              </span>
            </td>
            <td data-label="Unit peminta" className={SEL}>
              <span className="font-medium">{d.toLocationNama}</span>
            </td>
            <td data-label="Diminta dari" className={cn(SEL, "text-muted-foreground")}>
              {d.fromLocationNama}
            </td>
            <td data-label="Barang" className={cn(SEL, "whitespace-nowrap tabular-nums")}>
              {angka(r.baris)} barang <span className="text-muted-foreground">· {angka(r.minta)} unit</span>
            </td>
            <td data-label="Pemohon" className={cn(SEL, "text-muted-foreground")}>
              <span className="line-clamp-2">{d.pemohon}</span>
            </td>
            <td data-label="Status" className={SEL}>
              <BadgeNada tone={st.tone} titik>
                {st.label}
              </BadgeNada>
            </td>
          </tr>
        );
      })}
    </Kerangka>
  );
}
