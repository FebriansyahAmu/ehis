"use client";

// Tabel Rekanan.
// • Nama = tombol pembuka panel detail (aria-haspopup="dialog"); klik area baris lain juga membuka
//   (peningkat mouse). Telepon = tautan `tel:` (langsung menelepon dari ponsel).
// • Urut nama / waktu kirim / penerimaan terakhir: tombol DI DALAM th, aria-sort hanya pada kolom
//   aktif; pengumuman hasil lewat role="status" milik halaman.
// • Wadah sempit (@max-3xl): header disembunyikan, baris jadi kartu berlabel; bilah tombol urut
//   tampil sebagai gantinya.
// Komponen shadcn: Button · Badge (BadgeNada).

import { useId } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import type { VendorDTO } from "@/lib/api/inventory/vendor";
import { cn } from "@/lib/ui/utils";
import { angka, fmtTanggal } from "../beranda/berandaShared";
import { BARIS, SEL, TH, klikBaris } from "../pengiriman/TabelDokumen";
import { hariIniYmd, selisihHari } from "../pengiriman/pengirimanShared";
import { JENIS, LABEL_KOLOM, STATUS_REKANAN, hrefTel, labelWaktuKirim, tanpaIzin, type KolomUrut, type Urutan } from "./rekananShared";

const KOLOM_URUT: readonly KolomUrut[] = ["nama", "waktuKirim", "terakhir"];

function IkonUrut({ aktif, arah }: { aktif: boolean; arah: Urutan["arah"] }) {
  const Ikon = !aktif ? ArrowUpDown : arah === "ascending" ? ArrowUp : ArrowDown;
  return <Ikon aria-hidden="true" className={cn("size-3", !aktif && "opacity-40")} />;
}

function KepalaUrut({ kolom, urutan, onUrut }: { kolom: KolomUrut; urutan: Urutan; onUrut: (k: KolomUrut) => void }) {
  const aktif = urutan.kolom === kolom;
  return (
    <th scope="col" aria-sort={aktif ? urutan.arah : undefined} className={cn(TH, "p-0")}>
      <button
        type="button"
        onClick={() => onUrut(kolom)}
        className={cn(
          "inline-flex min-h-8 w-full items-center gap-1 px-3 py-2 outline-none hover:text-foreground focus-visible:rounded-md focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-emerald-600",
          aktif && "text-foreground",
        )}
      >
        {LABEL_KOLOM[kolom]}
        <IkonUrut aktif={aktif} arah={urutan.arah} />
      </button>
    </th>
  );
}

export default function TabelRekanan({
  rows,
  caption,
  urutan,
  onUrut,
  onBuka,
}: {
  rows: readonly VendorDTO[];
  caption: string;
  urutan: Urutan;
  onUrut: (k: KolomUrut) => void;
  onBuka: (id: string) => void;
}) {
  const id = useId();
  const hariIni = hariIniYmd();

  return (
    <div className="@container flex flex-col gap-2">
      <div role="group" aria-label="Urutkan daftar rekanan" className="flex flex-wrap items-center gap-1 px-1 @3xl:hidden">
        <span className="mr-1 text-[11px] text-muted-foreground">Urutkan:</span>
        {KOLOM_URUT.map((k) => {
          const aktif = urutan.kolom === k;
          return (
            <Button
              key={k}
              type="button"
              variant="ghost"
              size="xs"
              aria-pressed={aktif}
              onClick={() => onUrut(k)}
              className="h-7 text-[11px] text-muted-foreground aria-pressed:bg-emerald-50 aria-pressed:text-emerald-800"
            >
              {LABEL_KOLOM[k]}
              {aktif && <span className="sr-only">{urutan.arah === "ascending" ? ", naik" : ", turun"}</span>}
              <IkonUrut aktif={aktif} arah={urutan.arah} />
            </Button>
          );
        })}
      </div>

      <div
        role="region"
        tabIndex={0}
        aria-labelledby={`${id}-caption`}
        className="relative max-h-[min(40rem,70dvh)] overflow-auto rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
      >
        <table className="w-full border-separate border-spacing-0 text-left text-xs @max-3xl:block">
          <caption id={`${id}-caption`} className="sr-only">
            {caption}
          </caption>
          <thead className="sticky top-0 z-10 bg-white @max-3xl:hidden">
            <tr>
              <KepalaUrut kolom="nama" urutan={urutan} onUrut={onUrut} />
              <th scope="col" className={TH}>
                Jenis
              </th>
              <th scope="col" className={TH}>
                Kontak
              </th>
              <KepalaUrut kolom="waktuKirim" urutan={urutan} onUrut={onUrut} />
              <KepalaUrut kolom="terakhir" urutan={urutan} onUrut={onUrut} />
              <th scope="col" className={TH}>
                Status
              </th>
            </tr>
          </thead>
          <tbody className="@max-3xl:flex @max-3xl:flex-col @max-3xl:gap-2">
            {rows.map((v) => {
              const st = STATUS_REKANAN[v.status];
              const p = v.penerimaan;
              const nonaktif = v.status !== "Aktif";
              return (
                <tr key={v.id} onClick={klikBaris(() => onBuka(v.id))} className={cn(BARIS, nonaktif && "text-muted-foreground")}>
                  <th scope="row" className={cn(SEL, "font-normal @max-3xl:col-span-2 @max-3xl:before:hidden")}>
                    <span className="flex min-w-0 flex-col gap-0.5">
                      <button
                        type="button"
                        onClick={() => onBuka(v.id)}
                        aria-haspopup="dialog"
                        className="w-fit rounded-sm text-left text-xs font-semibold outline-none hover:text-emerald-800 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
                      >
                        {v.nama}
                      </button>
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        {v.kode}
                        {v.izinPbf ? ` · ${v.izinPbf}` : ""}
                      </span>
                      {tanpaIzin(v) && <span className="text-[11px] text-amber-800">No. izin PBF belum dicatat</span>}
                    </span>
                  </th>
                  <td data-label="Jenis" className={SEL}>
                    {JENIS[v.jenis].label}
                  </td>
                  <td data-label="Kontak" className={SEL}>
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate">{v.kontakNama}</span>
                      <a
                        href={hrefTel(v.telp)}
                        className="w-fit rounded-sm text-[11px] text-muted-foreground tabular-nums outline-none hover:text-emerald-800 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
                      >
                        {v.telp}
                        <span className="sr-only">, telepon {v.kontakNama}</span>
                      </a>
                    </span>
                  </td>
                  <td data-label="Waktu kirim" className={cn(SEL, "whitespace-nowrap tabular-nums", v.leadTimeHari === 0 && "text-muted-foreground")}>
                    {labelWaktuKirim(v.leadTimeHari)}
                  </td>
                  <td data-label="Penerimaan terakhir" className={cn(SEL, "whitespace-nowrap tabular-nums")}>
                    {p?.terakhir ? (
                      <span className="flex flex-col">
                        <time dateTime={p.terakhir}>{fmtTanggal(p.terakhir)}</time>
                        <span className="text-[11px] text-muted-foreground">
                          {selisihHari(hariIni, p.terakhir) <= 0 ? "hari ini" : `${angka(selisihHari(hariIni, p.terakhir))} hari lalu`} · {angka(p.diposting)}× diterima
                        </span>
                      </span>
                    ) : (
                      <span className="text-muted-foreground">Belum pernah</span>
                    )}
                  </td>
                  <td data-label="Status" className={SEL}>
                    <BadgeNada tone={st.tone} titik>
                      {st.label}
                    </BadgeNada>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
