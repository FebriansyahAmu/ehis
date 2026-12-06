"use client";

// Kepala ruang kerja koding: jejak kembali ke worklist, identitas pasien + SEP, tahap, ringkasan episode,
// dan Encounter SATUSEHAT per kunjungan episode (wajib tampil — dirujuk berkas RME klaim, SEB 30 Jul 2026).
// • Encounter terkirim → ID + salin + waktu kirim (emerald); belum → amber + tautan ke modul SATUSEHAT.
//   Sebelum bulan layanan Juni 2027 masih peringatan (gerbang final klaim, bukan koding).
// • Meta = <dl> dalam container query: 2 kolom di wadah sempit, sampai 6 kolom di wadah lebar.
// • Klaim Final/Terkirim → Unduh PDF klaim (C-A17, CetakKlaimTombol) di samping Muat ulang.
// Komponen shadcn: Button · Badge (BadgeNada) · CopyValueButton.

import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight, Cloud, CloudOff, FileCode2, RotateCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import CopyValueButton from "@/components/shared/CopyValueButton";
import type { EpisodeKunjunganDTO, KlaimDetailDTO } from "@/lib/schemas/eklaim/klaim";
import { cn } from "@/lib/ui/utils";
import { fmtJam, lamaRawat, tglPendek, waktu } from "../shared/klaimLabel";
import { BadgeNada, EpisodeRangkai, JenisRawatBadge, TahapBadge, Tenggat } from "../shared/klaimUi";
import CetakKlaimTombol from "./CetakKlaimTombol";

const UNIT: Record<EpisodeKunjunganDTO["unit"], string> = { IGD: "IGD", RawatJalan: "Rawat jalan", RawatInap: "Rawat inap" };

function Meta({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="min-w-0 text-xs font-medium tabular-nums">{children}</dd>
    </div>
  );
}

function Encounter({ e }: { e: EpisodeKunjunganDTO }) {
  const ok = e.encounter.status === "terkirim" && e.encounter.id;
  return (
    <li
      className={cn(
        "flex min-w-0 flex-1 basis-72 items-center gap-2.5 rounded-lg px-2.5 py-2",
        ok ? "bg-emerald-50/70 ring-1 ring-emerald-100" : "bg-amber-50 ring-1 ring-amber-200",
      )}
    >
      <span
        aria-hidden="true"
        className={cn("flex size-7 shrink-0 items-center justify-center rounded-md", ok ? "bg-white text-emerald-700" : "bg-white text-amber-700")}
      >
        {ok ? <Cloud className="size-3.5" /> : <CloudOff className="size-3.5" />}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
          Encounter · {UNIT[e.unit]}
          {e.peran === "pra_admisi" && <BadgeNada tone="slate">Pra-admisi</BadgeNada>}
        </span>
        {ok ? (
          <>
            <span className="flex min-w-0 items-center gap-0.5">
              <span className="min-w-0 truncate text-xs font-semibold text-emerald-950 tabular-nums" title={e.encounter.id ?? undefined}>
                {e.encounter.id}
              </span>
              <CopyValueButton value={e.encounter.id ?? ""} label={`Encounter SATUSEHAT ${UNIT[e.unit]}`} />
            </span>
            {e.encounter.terkirimAt && (
              <span className="text-[11px] text-emerald-900/80 tabular-nums">
                Terkirim <time dateTime={e.encounter.terkirimAt}>{waktu(e.encounter.terkirimAt)}</time>
              </span>
            )}
          </>
        ) : (
          <span className="text-xs font-semibold text-amber-950">Belum terkirim ke SATUSEHAT</span>
        )}
      </span>
      {!ok && (
        <Button asChild variant="ghost" size="xs" className="shrink-0 text-amber-950 hover:bg-amber-100">
          <Link href="/ehis-fhir/kunjungan">
            Kirim<span className="sr-only"> Encounter {UNIT[e.unit]} di modul SATUSEHAT</span>
          </Link>
        </Button>
      )}
    </li>
  );
}

export default function KepalaRuangKerja({
  klaim,
  waktuMuat,
  memuat,
  onMuatUlang,
  umumkan,
}: {
  klaim: KlaimDetailDTO;
  waktuMuat: number;
  memuat: boolean;
  onMuatUlang: () => void;
  umumkan: (teks: string) => void;
}) {
  const p = klaim.pasien;
  const lama = lamaRawat(klaim.masukAt, klaim.pulangAt);
  const belumEnc = klaim.episode.filter((e) => e.encounter.status !== "terkirim").length;

  return (
    <header className="flex flex-col gap-3">
      <nav aria-label="Jejak halaman" className="flex items-center gap-1 text-[11px] text-muted-foreground">
        <Link href={`/ehis-eklaim/klaim?tab=klaim&bulan=${klaim.tenggat.bulanLayanan}&klaim=${encodeURIComponent(klaim.id)}`} className="rounded hover:text-teal-800 hover:underline focus-visible:outline-2 focus-visible:outline-teal-600">
          Klaim JKN
        </Link>
        <ChevronRight aria-hidden="true" className="size-3" />
        <span aria-current="page" className="text-foreground">
          Ruang kerja koding
        </span>
      </nav>

      <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
        <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-teal-100 text-teal-700">
          <FileCode2 className="size-4" />
        </span>
        <div className="flex min-w-0 flex-1 basis-64 flex-col gap-1">
          <h1 className="text-base leading-tight font-semibold">{p.nama}</h1>
          <div className="flex flex-wrap items-center gap-x-1 gap-y-1 text-xs text-muted-foreground tabular-nums">
            <span>RM {p.noRm}</span>
            <span aria-hidden="true">·</span>
            <span>SEP {klaim.noSep}</span>
            <CopyValueButton value={klaim.noSep} label={`No. SEP ${p.nama}`} />
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <JenisRawatBadge jenis={klaim.jenisRawat} />
            <TahapBadge tahap={klaim.tahap} />
            <EpisodeRangkai episode={klaim.episode} />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span role="status" className="text-[11px] text-muted-foreground tabular-nums">
            {waktuMuat > 0 && (
              <>
                Dimuat <time dateTime={new Date(waktuMuat).toISOString()}>{fmtJam(new Date(waktuMuat))}</time>
              </>
            )}
          </span>
          <Button
            variant="secondary"
            size="xs"
            onClick={() => !memuat && onMuatUlang()}
            aria-disabled={memuat || undefined}
            className="bg-white shadow-xs aria-disabled:cursor-wait aria-disabled:opacity-60"
          >
            <RotateCw aria-hidden="true" className={cn(memuat && "animate-spin motion-reduce:animate-none")} />
            Muat ulang<span className="sr-only"> klaim</span>
          </Button>
          <CetakKlaimTombol klaim={klaim} umumkan={umumkan} onMuatUlang={onMuatUlang} />
        </div>
      </div>

      <div className="@container rounded-xl bg-white px-4 py-3 shadow-xs ring-1 ring-slate-200/70">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 @2xl:grid-cols-3 @5xl:grid-cols-6">
          <Meta label="Pasien">
            {p.gender === "L" ? "Laki-laki" : "Perempuan"}
            {p.umurTahun !== null && ` · ${p.umurTahun} th`}
          </Meta>
          <Meta label="No. kartu">{p.noKartuMasked}</Meta>
          <Meta label="DPJP">
            <span className="block truncate" title={klaim.dpjp}>
              {klaim.dpjp}
            </span>
          </Meta>
          <Meta label={klaim.jenisRawat === "RI" ? "Masuk – pulang" : "Tanggal layanan"}>
            {tglPendek(klaim.masukAt)}
            {klaim.pulangAt && klaim.jenisRawat === "RI" && ` – ${tglPendek(klaim.pulangAt)}`}
            {lama !== null && klaim.jenisRawat === "RI" && <span className="font-normal text-muted-foreground"> · {lama} hari</span>}
          </Meta>
          <Meta label="Kelas hak">{klaim.jenisRawat === "RI" ? `Kelas ${klaim.kelasHak}` : "Rawat jalan"}</Meta>
          <div className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-[11px] text-muted-foreground">Tenggat</dt>
            <dd>
              <Tenggat tenggat={klaim.tenggat} ringkas />
            </dd>
          </div>
        </dl>

        <div className="mt-3 flex flex-col gap-2 border-t border-slate-100 pt-3">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
            <span className="font-semibold text-foreground">Encounter SATUSEHAT</span>
            <span className="text-muted-foreground">
              {belumEnc === 0
                ? "semua kunjungan episode sudah terkirim"
                : `${belumEnc} kunjungan belum terkirim — koding tetap bisa jalan, final klaim butuh Encounter mulai bulan layanan Juni 2027`}
            </span>
          </p>
          <ul className="flex flex-wrap gap-2">
            {klaim.episode.map((e) => (
              <Encounter key={e.kunjunganId} e={e} />
            ))}
          </ul>
        </div>
      </div>
    </header>
  );
}
