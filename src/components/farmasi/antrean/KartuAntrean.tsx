import { BellRing, Clock, MapPin, PhoneCall, Stethoscope, UserX, type LucideIcon } from "lucide-react";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import type { BadgeTone } from "@/components/bpjs/shared/badge";
import { TombolAksi } from "@/components/antrean/board/TombolAksi";
import { NADA_TUNGGU, fmtDurasi, fmtJam, nadaTunggu } from "@/components/antrean/board/boardShared";
import { CetakNomorFarmasi } from "@/components/cetakan/strukAntrean/CetakNomorFarmasi";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { lamaDiFarmasi, type AntreanFarmasi, type TahapFarmasi } from "@/lib/antrean/farmasi/antreanFarmasi";
import { nomorTampil } from "@/lib/antrean/nomorAntrean";
import { namaDokter, namaPasien, namaPoli } from "@/lib/antrean/papan/papan";
import type { AntreanDTO } from "@/lib/schemas/antrean/antrean";
import { cn } from "@/lib/ui/utils";
import { AksiTombol, type AksiResep } from "../landing/KartuResep";
import { TAHAP, type ResepItem } from "../landing/farmasiLanding";

export const TAHAP_ANTREAN: Record<TahapFarmasi, { label: string; tone: BadgeTone; dot: string }> = {
  dipanggil: { label: "Dipanggil", tone: "blue", dot: "bg-blue-500" },
  siap: { label: "Siap dipanggil", tone: "teal", dot: "bg-teal-500" },
  telaah: { label: "Menunggu telaah", tone: "amber", dot: "bg-amber-500" },
  selesai: { label: "Selesai", tone: "emerald", dot: "bg-emerald-500" },
};

const PANGGIL: Record<Exclude<TahapFarmasi, "selesai">, { label: string; ikon: LucideIcon; utama: boolean }> = {
  dipanggil: { label: "Panggil ulang", ikon: BellRing, utama: false },
  siap: { label: "Panggil", ikon: PhoneCall, utama: true },
  telaah: { label: "Panggil lebih awal", ikon: PhoneCall, utama: false },
};

interface Props {
  item: AntreanFarmasi;
  resep: readonly ResepItem[];
  obatDi: string | null;
  aksiResep: AksiResep;
  sekarang: number;
  sibuk: string | null;
  bolehMemanggil: boolean;
  onPanggil: (a: AntreanDTO) => void;
  onLewati?: (a: AntreanDTO) => void;
}

export function KartuAntrean({
  item,
  resep,
  obatDi,
  aksiResep,
  sekarang,
  sibuk,
  bolehMemanggil,
  onPanggil,
  onLewati,
}: Props) {
  const { antrean: a, tahap } = item;
  const nomor = nomorTampil(a);
  const lama = lamaDiFarmasi(item, sekarang);
  const tampil = TAHAP_ANTREAN[tahap];
  const panggil = tahap === "selesai" ? null : PANGGIL[tahap];

  return (
    <article
      className={cn(
        "flex h-full flex-col gap-2.5 rounded-xl bg-white p-3 shadow-xs ring-1 ring-slate-200",
        tahap === "dipanggil" && "ring-blue-200",
        tahap === "selesai" && "bg-slate-50/60",
      )}
    >
      <div className="flex items-start gap-2.5">
        <p className="flex h-10 min-w-14 shrink-0 items-center justify-center rounded-lg bg-emerald-50 px-2 text-sm font-semibold whitespace-nowrap text-emerald-900 tabular-nums">
          <span className="sr-only">Nomor </span>
          {nomor}
        </p>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-[13px] leading-tight font-semibold">{namaPasien(a)}</h3>
          <p className="mt-0.5 truncate text-[11px] text-muted-foreground tabular-nums">
            {[a.pasien?.noRm, a.caraBayar].filter(Boolean).join(" · ")}
          </p>
        </div>
        <BadgeNada tone={tampil.tone} titik>
          {tampil.label}
        </BadgeNada>
      </div>

      <p className="flex min-w-0 items-center gap-1 text-[11px] text-slate-600">
        <Stethoscope aria-hidden="true" className="size-3 shrink-0 text-slate-400" />
        <span className="truncate">
          {namaPoli(a)}, {namaDokter(a)}
        </span>
      </p>

      {resep.length > 0 && (
        <ul aria-label="Resep pasien" className="flex flex-col gap-1">
          {resep.map((r) => (
            <li key={r.id} className="flex items-center gap-2 rounded-lg bg-slate-50 py-1 pr-1 pl-2">
              <span className="min-w-0 flex-1 truncate text-[11px] text-slate-600">
                {r.items.length} obat, {TAHAP[r.tahap].label.toLowerCase()}
              </span>
              <AksiTombol it={r} aksi={aksiResep} biasa={tahap === "siap"} />
            </li>
          ))}
        </ul>
      )}

      <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground tabular-nums">
        {lama === null ? (
          <span>Obat diserahkan {fmtJam(a.statusAt)}</span>
        ) : (
          <span className={cn("inline-flex items-center gap-1 font-medium", NADA_TUNGGU[nadaTunggu(lama)])}>
            <Clock aria-hidden="true" className="size-3" />
            {fmtDurasi(lama)} sejak selesai poli
          </span>
        )}
        {tahap === "dipanggil" && a.loketPemanggil && <span>{a.loketPemanggil.nama}</span>}
        {tahap === "dipanggil" && a.panggilanKe > 1 && <span>{a.panggilanKe}× dipanggil</span>}
        {a.dilewatiAt && <span className="text-amber-800">Dilewati {fmtJam(a.dilewatiAt)}</span>}
      </div>

      {panggil && (
        <div className="flex flex-wrap items-center justify-end gap-1.5 border-t border-slate-100 pt-2">
          {a.nomorFarmasi && a.pasien && (
            <CetakNomorFarmasi
              variant="ghost"
              className={cn(SENTUH, "mr-auto -ml-2 text-muted-foreground")}
              nomor={a.nomorFarmasi}
              nama={a.pasien.nama}
              noRm={a.pasien.noRm}
              poli={namaPoli(a)}
            >
              Cetak nomor<span className="sr-only"> {nomor}</span>
            </CetakNomorFarmasi>
          )}
          {onLewati && tahap === "dipanggil" && (
            <TombolAksi
              variant="ghost"
              ikon={UserX}
              berjalan={sibuk === `lewati:${a.id}`}
              terkunci={sibuk !== null}
              onClick={() => onLewati(a)}
              className={SENTUH}
            >
              Lewati<span className="sr-only"> {nomor}, pasien belum datang</span>
            </TombolAksi>
          )}
          {obatDi && (
            <p className="inline-flex items-center gap-1 text-[11px] text-slate-600">
              <MapPin aria-hidden="true" className="size-3 shrink-0 text-slate-400" />
              Dipanggil dari {obatDi}
            </p>
          )}
          {bolehMemanggil && !obatDi && (
            <TombolAksi
              gaya={panggil.utama ? "utama" : "biasa"}
              variant={panggil.utama ? "default" : "outline"}
              ikon={panggil.ikon}
              berjalan={sibuk === `panggil:${a.id}`}
              terkunci={sibuk !== null}
              onClick={() => onPanggil(a)}
              className={SENTUH}
            >
              {panggil.label}
              <span className="sr-only"> {nomor}</span>
            </TombolAksi>
          )}
        </div>
      )}
    </article>
  );
}
