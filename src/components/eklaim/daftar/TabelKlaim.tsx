"use client";

// Tabel worklist klaim (C-A02). Dua dimensi status ditampilkan terpisah (C-SM): kolom Tahap (pipeline
// E-Klaim, + 7 ruas kemajuan alur) dan kolom Status BPJS (hasil verifikasi). Hasil grouping iDRG & INA-CBG
// tampil berdampingan — keduanya resmi dari E-Klaim; tarif yang dibayar saat ini = INA-CBG (PMK 3/2023).
// • Nama pasien = tombol pembuka ringkasan klaim (row header). Klik area baris lain juga membuka
//   (peningkat mouse); klik pada tombol/tautan/menu di baris diabaikan.
// • Kolom Pelayanan, Tarif RS · selisih, dan Diperbarui bisa diurutkan: <button> di dalam <th>,
//   aria-sort hanya di kolom aktif, label tombol tetap nama kolom (arah dibaca dari aria-sort). Wadah
//   sempit (kartu, kepala tabel tersembunyi) → grup tombol "Urutkan" pengganti.
// • Tanda perlu tindakan (data berubah, galat, tak bisa di-grouping, Pending) = badge teks di bawah nama.
// • Status antrean kirim (EG-33): "Di antrean kirim" / "Antrean kirim ditahan" di bawah kemajuan tahap.
// • Baris yang baru diubah disorot sebentar dan digulir ke pandangan.
// Komponen shadcn: Badge · Button · DropdownMenu (MenuAksiKlaim).

import { useEffect, useId, useRef, type MouseEvent, type ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cn } from "@/lib/ui/utils";
import type { KlaimListItemDTO } from "@/lib/schemas/eklaim/klaim";
import { ALASAN_TINDAKAN, TAHAP_INFO, alasanTindakan, rpRingkas, waktuRelatif } from "../shared/klaimLabel";
import { BadgeNada, JenisRawatBadge, ProgresTahap, SegmenFilter, StatusBpjsBadge, TahapBadge } from "../shared/klaimUi";
import { MenuAksiKlaim, type IzinAksi, type JenisAksi } from "./AksiKlaim";
import { BARIS, Pelayanan, SEL, TH } from "./TabelKandidat";

export type KolomUrut = "pulang" | "selisih" | "diperbarui";
export interface Urutan {
  kolom: KolomUrut;
  arah: "naik" | "turun";
}

export const LABEL_URUT: Record<KolomUrut, string> = {
  pulang: "Tanggal pulang",
  selisih: "Selisih tarif",
  diperbarui: "Diperbarui",
};

function Hasil({ k }: { k: KlaimListItemDTO }) {
  if (!k.idrg && !k.inacbg) return <span className="text-[11px] text-muted-foreground">Belum di-grouping</span>;
  return (
    <span className="flex flex-col gap-0.5 tabular-nums">
      {k.idrg && (
        <span className={cn("text-[11px]", !k.idrg.valid && "text-rose-800")}>
          <span className="text-muted-foreground">iDRG </span>
          <span className="font-medium">{k.idrg.kode}</span>
          {k.idrg.final && <span className="sr-only"> (final)</span>}
        </span>
      )}
      {k.inacbg && (
        <span className={cn("text-[11px]", !k.inacbg.valid && "text-rose-800")}>
          <span className="text-muted-foreground">INA-CBG </span>
          <span className="font-medium">{k.inacbg.kode}</span>
          <span className="text-muted-foreground"> · {rpRingkas(k.inacbg.tarif)}</span>
        </span>
      )}
    </span>
  );
}

function TarifSelisih({ k }: { k: KlaimListItemDTO }) {
  const selisih = k.inacbg?.valid ? k.inacbg.tarif - k.tarifRsBruto : null;
  return (
    <span className="flex flex-col items-end gap-0.5 tabular-nums @max-3xl:items-start">
      <span>{rpRingkas(k.tarifRsBruto)}</span>
      {selisih !== null && (
        <span className={cn("text-[11px] font-medium", selisih < 0 ? "text-rose-800" : "text-emerald-800")}>
          {selisih < 0 ? "−" : "+"}
          {rpRingkas(Math.abs(selisih))}
          <span className="sr-only"> selisih terhadap tarif INA-CBG</span>
        </span>
      )}
    </span>
  );
}

function ThUrut({
  kolom,
  label,
  urut,
  onUrut,
  kanan = false,
  children,
}: {
  kolom: KolomUrut;
  label: string;
  urut: Urutan;
  onUrut: (k: KolomUrut) => void;
  kanan?: boolean;
  children?: ReactNode;
}) {
  const aktif = urut.kolom === kolom;
  const Ikon = !aktif ? ArrowUpDown : urut.arah === "naik" ? ArrowUp : ArrowDown;
  return (
    <th scope="col" aria-sort={aktif ? (urut.arah === "naik" ? "ascending" : "descending") : undefined} className={cn(TH, "px-1.5 py-1", kanan && "text-right")}>
      <button
        type="button"
        onClick={() => onUrut(kolom)}
        aria-description="Dapat diurutkan"
        className={cn(
          "inline-flex min-h-6 w-full items-center gap-1 rounded-md px-1.5 py-1 font-medium outline-none hover:bg-slate-50 hover:text-foreground focus-visible:ring-2 focus-visible:ring-teal-600",
          kanan && "justify-end",
          aktif && "text-teal-800",
        )}
      >
        {label}
        {children}
        <Ikon aria-hidden="true" className={cn("size-3 shrink-0", !aktif && "opacity-40")} />
      </button>
    </th>
  );
}

export default function TabelKlaim({
  rows,
  caption,
  sekarang,
  urut,
  onUrut,
  izin,
  sibuk,
  sorot,
  onLihat,
  onAksi,
}: {
  rows: KlaimListItemDTO[];
  caption: string;
  sekarang: number;
  urut: Urutan;
  onUrut: (k: KolomUrut) => void;
  izin: IzinAksi;
  /** Aksi langsung yang sedang berjalan: id klaim + jenis. */
  sibuk: { id: string; aksi: JenisAksi } | null;
  /** Klaim yang baru diubah — disorot & digulir ke pandangan. */
  sorot: string | null;
  onLihat: (k: KlaimListItemDTO) => void;
  onAksi: (aksi: JenisAksi, k: KlaimListItemDTO) => void;
}) {
  const id = useId();
  const tbodyRef = useRef<HTMLTableSectionElement>(null);

  useEffect(() => {
    if (!sorot) return;
    const tr = tbodyRef.current?.querySelector<HTMLElement>(`[data-klaim="${CSS.escape(sorot)}"]`);
    tr?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [sorot]);

  const klikBaris = (e: MouseEvent<HTMLTableRowElement>, k: KlaimListItemDTO) => {
    if ((e.target as HTMLElement).closest("button, a, input, [role='menu']")) return;
    onLihat(k);
  };

  return (
    <div className="@container flex flex-col gap-2">
      <div className="px-2 @3xl:hidden">
        <SegmenFilter
          label="Urutkan klaim"
          value={urut.kolom}
          onChange={onUrut}
          opsi={(Object.keys(LABEL_URUT) as KolomUrut[]).map((k) => ({ value: k, label: LABEL_URUT[k] }))}
        />
      </div>
      <div
        role="region"
        tabIndex={0}
        aria-labelledby={`${id}-caption`}
        className="relative max-h-[min(44rem,72dvh)] overflow-auto rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
      >
        <table className="w-full border-separate border-spacing-0 text-left text-xs @max-3xl:block">
          <caption id={`${id}-caption`} className="sr-only">
            {caption}
          </caption>
          <thead className="@max-3xl:hidden">
            <tr>
              <th scope="col" className={TH}>Pasien</th>
              <ThUrut kolom="pulang" label="Pelayanan" urut={urut} onUrut={onUrut} />
              <th scope="col" className={TH}>Tahap</th>
              <th scope="col" className={TH}>Hasil grouping</th>
              <ThUrut kolom="selisih" label="Tarif RS" urut={urut} onUrut={onUrut} kanan>
                <span className="font-normal">· selisih</span>
              </ThUrut>
              <th scope="col" className={TH}>Status BPJS</th>
              <ThUrut kolom="diperbarui" label="Diperbarui" urut={urut} onUrut={onUrut} />
              <th scope="col" className={cn(TH, "w-10")}>
                <span className="sr-only">Aksi</span>
              </th>
            </tr>
          </thead>
          <tbody ref={tbodyRef} className="@max-3xl:flex @max-3xl:flex-col @max-3xl:gap-2">
            {rows.map((k) => {
              const alasan = alasanTindakan(k);
              const masalah = alasan.includes("ungroupable");
              const disorot = sorot === k.id;
              return (
                <tr
                  key={k.id}
                  data-klaim={k.id}
                  onClick={(e) => klikBaris(e, k)}
                  className={cn(
                    BARIS,
                    "cursor-pointer @max-3xl:relative",
                    disorot && "bg-teal-50/80 hover:bg-teal-50 @max-3xl:bg-teal-50 @max-3xl:ring-2 @max-3xl:ring-teal-500/60",
                  )}
                >
                  <th scope="row" className={cn(SEL, "font-normal @max-3xl:col-span-2 @max-3xl:pr-9 @max-3xl:before:hidden")}>
                    <span className="flex flex-col gap-0.5">
                      <button
                        type="button"
                        onClick={() => onLihat(k)}
                        className="w-fit text-left text-xs font-semibold outline-none hover:text-teal-800 hover:underline focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-600"
                      >
                        {k.pasien.nama}
                      </button>
                      <span className="text-[11px] text-muted-foreground tabular-nums">
                        RM {k.pasien.noRm} · SEP {k.noSep}
                      </span>
                      <span className="flex flex-wrap items-center gap-1">
                        <JenisRawatBadge jenis={k.jenisRawat} />
                        {alasan.map((a) => (
                          <BadgeNada key={a} tone={ALASAN_TINDAKAN[a].tone}>
                            {a === "galat" && k.galat ? `Galat ${k.galat.kode}` : ALASAN_TINDAKAN[a].label}
                          </BadgeNada>
                        ))}
                      </span>
                    </span>
                  </th>
                  <td data-label="Pelayanan" className={SEL}>
                    <Pelayanan masukAt={k.masukAt} pulangAt={k.pulangAt} dpjp={k.dpjp} />
                  </td>
                  <td data-label="Tahap" className={SEL}>
                    <span className="flex flex-col gap-1">
                      <TahapBadge tahap={k.tahap} className="w-fit" />
                      <ProgresTahap tahap={k.tahap} masalah={masalah} />
                      {(k.kirim.status === "antre" || k.kirim.status === "ditahan") && (
                        <BadgeNada tone={k.kirim.status === "antre" ? "amber" : "rose"} className="w-fit">
                          {k.kirim.status === "antre" ? "Di antrean kirim" : "Antrean kirim ditahan"}
                        </BadgeNada>
                      )}
                      {k.tahap !== "Terkirim" && (
                        <span className="text-[11px] text-muted-foreground">Berikutnya: {TAHAP_INFO[k.tahap].berikutnya}</span>
                      )}
                    </span>
                  </td>
                  <td data-label="Hasil grouping" className={SEL}>
                    <Hasil k={k} />
                  </td>
                  <td data-label="Tarif RS · selisih" className={cn(SEL, "text-right whitespace-nowrap @max-3xl:text-left")}>
                    <TarifSelisih k={k} />
                  </td>
                  <td data-label="Status BPJS" className={SEL}>
                    <StatusBpjsBadge status={k.statusBpjs} />
                  </td>
                  <td data-label="Diperbarui" className={cn(SEL, "whitespace-nowrap text-muted-foreground tabular-nums")}>
                    <time dateTime={k.updatedAt}>{waktuRelatif(k.updatedAt, sekarang)}</time>
                    {k.koder && <span className="block text-[11px]">{k.koder}</span>}
                  </td>
                  <td className={cn(SEL, "w-10 text-right @max-3xl:absolute @max-3xl:top-2.5 @max-3xl:right-2.5 @max-3xl:before:hidden")}>
                    <MenuAksiKlaim
                      klaim={k}
                      izin={izin}
                      sibuk={sibuk?.id === k.id}
                      onLihat={() => onLihat(k)}
                      onAksi={(a) => onAksi(a, k)}
                    />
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
