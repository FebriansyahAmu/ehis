"use client";

// Kartu "Kode tarif RS" (EG-19) — satu RadioGroup berisi matriks kelas A–D × pemerintah/swasta + 4 kode RS rujukan
// nasional, semuanya terlihat (tanpa dropdown). Matriks berubah arah lewat container query: wadah sempit = baris
// kelas × kolom kepemilikan; wadah lebar (@2xl) = kolom kelas A–D × baris kepemilikan. Urutan DOM sama di kedua
// tata letak (AP, AS, BP, …) sehingga navigasi panah RadioGroup tetap runtut; tata letak lebar memakai penempatan
// grid eksplisit. Dibanding Profil RS: saran kode + status kecocokan + peringatan — kode yang keliru tidak ditolak
// E-Klaim, semua tarif INA-CBG ikut keliru tanpa galat.
// Komponen shadcn: Card · RadioGroup (Radix Item) · Button.

import { Fragment, type ReactNode } from "react";
import { Building2, Check, CircleCheck, Info, Landmark, TriangleAlert } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { RadioGroup } from "@/components/ui/radio-group";
import { infoKodeTarif, KELAS_TARIF, KODE_TARIF_KHUSUS, KODE_TARIF_UMUM, saranKodeTarif, type KodeTarifInfo } from "@/lib/eklaim/kodeTarif";
import type { KonfigurasiEklaimDTO } from "@/lib/schemas/eklaim/klaimInput";
import { cn } from "@/lib/ui/utils";
import { angka } from "../shared/klaimLabel";
import { BadgeNada, KARTU } from "../shared/klaimUi";
import { BAGIAN, KepalaKartu, SOROT } from "./KepalaKartu";
import { cekKecocokan } from "./konfigurasiForm";
import { LabelSumber } from "./LabelSumber";

export interface ProfilRsRingkas {
  nama: string;
  kelas: string;
  kepemilikan: string;
}

/** Penempatan kolom tata letak lebar (kelas A–D → kolom 2–5); kelas statis agar terbaca Tailwind. */
const KOLOM_LEBAR = ["@2xl:col-start-2", "@2xl:col-start-3", "@2xl:col-start-4", "@2xl:col-start-5"] as const;
const BARIS_LEBAR = { pemerintah: "@2xl:row-start-2", swasta: "@2xl:row-start-3" } as const;

export default function KodeTarifKartu({
  data,
  nilai,
  profil,
  hanyaBaca,
  sorot,
  onUbah,
}: {
  data: KonfigurasiEklaimDTO;
  nilai: string | null;
  /** null = Profil RS belum termuat / gagal dimuat → tanpa saran & tanpa cek kecocokan. */
  profil: ProfilRsRingkas | null;
  hanyaBaca: boolean;
  sorot: boolean;
  onUbah: (kode: string) => void;
}) {
  const idJudul = `${BAGIAN.kodeTarif}-judul`;
  const idKet = `${BAGIAN.kodeTarif}-ket`;
  const pilihan = infoKodeTarif(nilai);
  const kodeSaran = profil ? saranKodeTarif(profil).kode : null;
  const tersimpan = data.kodeTarif;
  const diganti = nilai !== tersimpan;
  const tidakDikenal = nilai !== null && pilihan === null;
  const cocok = cekKecocokan(nilai, profil);

  return (
    <Card className={cn(KARTU, "transition-shadow duration-300", sorot && SOROT)}>
      <section id={BAGIAN.kodeTarif} aria-labelledby={idJudul} className="@container flex flex-col gap-3.5 px-4 py-4">
        <KepalaKartu
          idJudul={idJudul}
          ikon={Landmark}
          nada="teal"
          judul="Kode tarif RS"
          lencana={
            nilai === null ? (
              <BadgeNada tone="amber" titik>
                Belum diatur
              </BadgeNada>
            ) : (
              <LabelSumber sumber={data.kodeTarifSumber} />
            )
          }
          ket={<span id={idKet}>Menentukan tabel tarif INA-CBG untuk semua klaim RS ini. Samakan dengan SK penetapan kelas RS.</span>}
        />

        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-lg bg-teal-50/60 px-3 py-2 ring-1 ring-teal-100 ring-inset">
          <Building2 aria-hidden="true" className="size-4 shrink-0 text-teal-700" />
          {profil ? (
            <p className="min-w-0 flex-1 basis-56 text-[11px] text-slate-700">
              <span className="font-medium text-slate-900">{profil.nama}</span>
              <span className="text-muted-foreground"> · Profil RS: </span>
              Kelas {profil.kelas} · {profil.kepemilikan}
              {kodeSaran ? (
                <>
                  <span className="text-muted-foreground"> → lazimnya </span>
                  <span className="font-semibold text-teal-800 tabular-nums">{kodeSaran}</span>
                </>
              ) : (
                <span className="text-muted-foreground"> — tidak bisa disarankan, tentukan dari SK</span>
              )}
            </p>
          ) : (
            <p className="min-w-0 flex-1 text-[11px] text-muted-foreground">Profil RS belum termuat — saran kode tidak tersedia.</p>
          )}
          {kodeSaran && nilai !== kodeSaran && !hanyaBaca && (
            <Button type="button" variant="outline" size="xs" onClick={() => onUbah(kodeSaran)} className="bg-white text-teal-800 hover:bg-teal-50">
              Pilih {kodeSaran}
            </Button>
          )}
        </div>

        <RadioGroup
          value={pilihan?.kode ?? ""}
          onValueChange={onUbah}
          disabled={hanyaBaca}
          aria-labelledby={idJudul}
          aria-describedby={idKet}
          className="gap-4"
        >
          <div className="grid grid-cols-[auto_minmax(0,1fr)_minmax(0,1fr)] gap-1.5 @2xl:grid-cols-[auto_repeat(4,minmax(0,1fr))] @2xl:gap-2">
            <span aria-hidden="true" className="@2xl:col-start-1 @2xl:row-start-1" />
            <KepalaMatriks className="@2xl:col-start-1 @2xl:row-start-2">Pemerintah</KepalaMatriks>
            <KepalaMatriks className="@2xl:col-start-1 @2xl:row-start-3">Swasta</KepalaMatriks>
            {KELAS_TARIF.map((kelas, i) => (
              <Fragment key={kelas}>
                <span
                  aria-hidden="true"
                  className={cn("self-center pr-1 text-xs font-medium text-slate-700 @2xl:row-start-1 @2xl:px-1 @2xl:pr-0", KOLOM_LEBAR[i])}
                >
                  Kelas {kelas}
                </span>
                {(["pemerintah", "swasta"] as const).map((milik) => {
                  const info = KODE_TARIF_UMUM.find((x) => x.kelas === kelas && x.milik === milik);
                  return info ? (
                    <Pilihan
                      key={info.kode}
                      info={info}
                      tersimpan={diganti && info.kode === tersimpan}
                      disarankan={info.kode === kodeSaran}
                      className={cn(KOLOM_LEBAR[i], BARIS_LEBAR[milik])}
                    />
                  ) : null;
                })}
              </Fragment>
            ))}
          </div>

          <div className="flex flex-col gap-1.5">
            <p aria-hidden="true" className="px-1 text-[11px] font-medium text-muted-foreground">
              RS rujukan nasional (tarif khusus)
            </p>
            <div className="grid grid-cols-1 gap-1.5 @md:grid-cols-2 @2xl:grid-cols-4 @2xl:gap-2">
              {KODE_TARIF_KHUSUS.map((i) => (
                <Pilihan key={i.kode} info={i} tersimpan={diganti && i.kode === tersimpan} disarankan={false} />
              ))}
            </div>
          </div>
        </RadioGroup>

        <div className="flex flex-wrap items-center gap-3 rounded-lg bg-slate-50 px-3 py-2.5">
          <span
            aria-hidden="true"
            className={cn(
              "flex h-9 min-w-12 items-center justify-center rounded-lg px-2 text-sm font-semibold tabular-nums",
              pilihan ? "bg-teal-700 text-white" : "bg-white text-slate-400 ring-1 ring-slate-200 ring-dashed",
            )}
          >
            {pilihan?.kode ?? "—"}
          </span>
          <div className="min-w-0 flex-1 basis-48">
            <p className="text-xs font-medium text-slate-900">{pilihan ? pilihan.label : "Belum ada kode tarif dipilih"}</p>
            <p className="text-[11px] text-muted-foreground">
              {diganti ? (
                <>
                  Belum disimpan · tersimpan sekarang <span className="font-medium text-slate-700 tabular-nums">{tersimpan ?? "kosong"}</span>
                </>
              ) : (
                "Sesuai konfigurasi tersimpan"
              )}
            </p>
          </div>
          <TandaKecocokan cocok={cocok} />
        </div>

        {nilai === null && <Catatan>Belum ada kode tarif — E-Klaim menolak grouping klaim (E2014) sampai kode tarif diatur.</Catatan>}
        {tidakDikenal && (
          <Catatan>
            Kode <span className="font-semibold">{nilai}</span> dari konfigurasi server tidak dikenal. Pilih kode yang benar lalu simpan.
          </Catatan>
        )}
        {cocok.status === "tidak_cocok" && pilihan && (
          <Catatan>
            <span className="font-semibold">{pilihan.kode}</span> = {pilihan.label.toLowerCase()}, sedangkan Profil RS mencatat{" "}
            {cocok.beda.join(" dan ")}. Pastikan sesuai SK — kode yang keliru tidak ditolak E-Klaim, semua tarif INA-CBG ikut keliru.
          </Catatan>
        )}
        {diganti && data.klaimTerdampak > 0 && (
          <Catatan>
            <span className="font-semibold tabular-nums">{angka(data.klaimTerdampak)} klaim</span> sudah mengirim data ke E-Klaim dengan
            kode {tersimpan ?? "kosong"}. Sesudah disimpan, klaim itu ditandai perlu kirim ulang data — grouping, final, dan kirim
            tertahan sampai data dikirim ulang.
          </Catatan>
        )}
      </section>
    </Card>
  );
}

function KepalaMatriks({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span aria-hidden="true" className={cn("self-end px-1 text-[11px] font-medium text-muted-foreground @2xl:self-center @2xl:pr-2", className)}>
      {children}
    </span>
  );
}

function TandaKecocokan({ cocok }: { cocok: ReturnType<typeof cekKecocokan> }) {
  if (cocok.status === "cocok") {
    return (
      <span className="flex items-center gap-1 text-[11px] font-medium text-emerald-800">
        <CircleCheck aria-hidden="true" className="size-3.5 text-emerald-600" />
        Sesuai Profil RS
      </span>
    );
  }
  if (cocok.status === "tidak_cocok") {
    return (
      <span className="flex items-center gap-1 text-[11px] font-medium text-amber-900">
        <TriangleAlert aria-hidden="true" className="size-3.5 text-amber-600" />
        Tidak sesuai Profil RS
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
      <Info aria-hidden="true" className="size-3.5" />
      {cocok.alasan}
    </span>
  );
}

function Pilihan({ info, tersimpan, disarankan, className }: { info: KodeTarifInfo; tersimpan: boolean; disarankan: boolean; className?: string }) {
  return (
    <RadioGroupPrimitive.Item
      value={info.kode}
      className={cn(
        "group/kode relative flex min-w-0 items-center gap-2 rounded-lg bg-white px-2.5 py-2 text-left ring-1 ring-slate-200 ring-inset transition-[background-color,box-shadow]",
        "hover:bg-slate-50 hover:ring-slate-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600",
        "disabled:cursor-not-allowed disabled:hover:bg-white",
        "data-[state=checked]:bg-teal-50 data-[state=checked]:ring-2 data-[state=checked]:ring-teal-600",
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "grid size-4 shrink-0 place-items-center rounded-full bg-white ring-1 ring-slate-300 ring-inset transition-colors",
          "group-data-[state=checked]/kode:bg-teal-600 group-data-[state=checked]/kode:ring-teal-600",
        )}
      >
        <Check className="hidden size-2.5 text-white group-data-[state=checked]/kode:block" strokeWidth={3.5} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
          <span className="text-xs font-semibold text-slate-900 tabular-nums">{info.kode}</span>
          {disarankan && (
            <span className="rounded bg-teal-100/70 px-1 text-[10px] font-medium text-teal-800">Profil RS</span>
          )}
          {tersimpan && <span className="rounded bg-slate-100 px-1 text-[10px] font-medium text-slate-600">Tersimpan</span>}
        </span>
        {/* Kode umum: kolom & baris matriks sudah menyebut kelas/kepemilikan → label penuh hanya untuk pembaca layar
            (accessible name tetap lengkap). Kode khusus: label tampil. */}
        <span className={cn("truncate text-[11px] text-muted-foreground", info.kelas ? "sr-only" : "block")}>{info.label}</span>
      </span>
    </RadioGroupPrimitive.Item>
  );
}

function Catatan({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-start gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-[11px] text-amber-950">
      <TriangleAlert aria-hidden="true" className="mt-px size-3.5 shrink-0 text-amber-700" />
      <span className="min-w-0">{children}</span>
    </p>
  );
}
