"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Check, Info, Link2, PenLine } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { RadioGroup } from "@/components/ui/radio-group";
import { Skeleton } from "@/components/ui/skeleton";
import { BadgeNada, KARTU } from "@/components/bpjs/shared/vclaimUi";
import { hariIniISO, selisihHari } from "@/components/bpjs/shared/tanggal";
import { LanjutanDraf } from "@/components/shared/draf/LanjutanDraf";
import { GalatSederhana, pesanGalat } from "@/components/shared/GalatMuat";
import { SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import { useIsianDraf } from "@/hooks/useIsianDraf";
import { getDiagnosaUtama, listKunjungan } from "@/lib/api/kunjungan";
import { pertahankanIsian } from "@/lib/draf/gabungIsian";
import { localYmd } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import type { KunjunganRecord } from "@/lib/data";
import {
  DRAF_KONTROL, JUDUL_BUANG_RUJUKAN, KONTROL_KOSONG, PILIHAN_MANUAL, RANAP_DEMO, bacaKontrol, daftarRanap, galatKontrol,
  pilihanOtomatis, type Ranap,
} from "./isianRujukan";
import { PilihDiagnosa, type SaranDiagnosa } from "./PilihDiagnosa";
import { fmtDate, type IcdOption } from "./rujukanTypes";
import type { DxRef, RujukanLinkPayload } from "./useRujukanLink";

const BATAS_HARI = 30;

type Data = { status: "memuat" } | { status: "ok"; list: Ranap[] } | { status: "galat"; pesan: string };

const hariSejak = (iso: string | null) => (iso ? selisihHari(localYmd(iso), hariIniISO()) : null);

export function KontrolPascaRanapPanel({
  kunjungan,
  patientId,
  primaryDx,
  terpilih,
  terkunci,
  onAjukan,
}: {
  kunjungan: KunjunganRecord;
  patientId: string | null;
  primaryDx: DxRef;
  terpilih: string | null;
  terkunci: string | null;
  onAjukan: (payload: RujukanLinkPayload, baris: [string, string][], sesudah: () => void) => void;
}) {
  const id = useId();
  const [muat, setMuat] = useState(0);
  const [data, setData] = useState<Data>(() => (patientId ? { status: "memuat" } : { status: "ok", list: [RANAP_DEMO] }));
  const [dxUtama, setDxUtama] = useState<Record<string, IcdOption | null>>({});
  const [galat, setGalat] = useState<{ sep?: string; dx?: string }>({});
  const grupRef = useRef<HTMLDivElement>(null);
  const manualRef = useRef<HTMLInputElement>(null);
  const { isian, ubah, lanjutan, tandaiTersimpan, mulaiDari } = useIsianDraf(
    DRAF_KONTROL, kunjungan.id, KONTROL_KOSONG, { terkunci: terkunci !== null, pasang: pertahankanIsian },
  );

  const list = data.status === "ok" ? data.list : [];
  const otomatis = data.status === "ok" ? pilihanOtomatis(list, terpilih) : "";
  const terbaca = bacaKontrol(isian, list, otomatis, terpilih, dxUtama);
  const { pilihan, ranap, manual, noSep, diagnosa } = terbaca;
  const idRanap = ranap?.id;
  const perluDxUtama = patientId !== null && idRanap !== undefined && !(idRanap in dxUtama);

  useEffect(() => {
    if (!patientId) return;
    const ac = new AbortController();
    listKunjungan({ patientId, unit: "RawatInap", limit: 20 }, ac.signal)
      .then(({ items }) => setData({ status: "ok", list: daftarRanap(items, kunjungan.id) }))
      .catch((e: unknown) => {
        if (!ac.signal.aborted) setData({ status: "galat", pesan: pesanGalat(e) });
      });
    return () => ac.abort();
  }, [patientId, kunjungan.id, muat]);

  useEffect(() => {
    if (!perluDxUtama || !idRanap) return;
    const ac = new AbortController();
    const catat = (dx: IcdOption | null) => {
      if (!ac.signal.aborted) setDxUtama((kini) => ({ ...kini, [idRanap]: dx }));
    };
    getDiagnosaUtama(idRanap, ac.signal)
      .then((dx) => catat(dx.kode ? { code: dx.kode, name: dx.nama ?? dx.kode } : null))
      .catch(() => catat(null));
    return () => ac.abort();
  }, [perluDxUtama, idRanap]);

  const dxRanap = ranap && dxUtama[ranap.id];
  const saran: SaranDiagnosa[] = [
    ...(dxRanap ? [{ opsi: dxRanap, sumber: "diagnosa utama ranap" }] : []),
    ...(ranap?.dxMasuk ? [{ opsi: ranap.dxMasuk, sumber: "diagnosa masuk ranap" }] : []),
    ...(primaryDx.kode ? [{ opsi: { code: primaryDx.kode, name: primaryDx.nama ?? primaryDx.kode }, sumber: "kunjungan ini" }] : []),
  ];

  function mulaiUlang() {
    mulaiDari(KONTROL_KOSONG);
    setGalat({});
  }

  function ajukan() {
    const g = galatKontrol(terbaca);
    setGalat(g);
    if (g.sep) {
      if (pilihan === PILIHAN_MANUAL) manualRef.current?.focus();
      else grupRef.current?.querySelector<HTMLElement>('[role="radio"]:not([disabled])')?.focus();
      return;
    }
    if (g.dx || !diagnosa) {
      document.getElementById(`${id}-dx`)?.focus();
      return;
    }
    const tglPulang = ranap?.pulang ? localYmd(ranap.pulang) : undefined;
    onAjukan(
      {
        sumber: "KontrolPascaRanap",
        asalRujukan: "Faskes2",
        noRujukan: noSep,
        tglRujukan: tglPulang,
        diagnosaKode: diagnosa.code,
        diagnosaNama: diagnosa.name,
        poliTujuan: kunjungan.poli || undefined,
        noSepAsal: noSep,
      },
      [
        ["SEP rawat inap", noSep],
        ["Tanggal pulang", ranap?.pulang ? fmtDate(ranap.pulang) : "—"],
        ["Diagnosa kontrol", `${diagnosa.code} · ${diagnosa.name}`],
        ["Poli tujuan", kunjungan.poli || "—"],
      ],
      () => tandaiTersimpan(isian),
    );
  }

  return (
    <Card className={cn(KARTU, "gap-4 p-4")}>
      {lanjutan && (
        <LanjutanDraf pada={lanjutan.pada} judulBuang={JUDUL_BUANG_RUJUKAN} isian={[DRAF_KONTROL.nama]} onUlang={mulaiUlang} />
      )}
      <p className="flex items-start gap-2 rounded-xl bg-slate-50 px-3 py-2 text-[11.5px]/relaxed text-slate-700">
        <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-slate-500" />
        No. SEP rawat inap dipakai sebagai No. rujukan kontrol. Surat kontrol (SKDP) tetap dicantumkan saat SEP diterbitkan.
      </p>

      <fieldset className="flex min-w-0 flex-col gap-1.5">
        <legend id={`${id}-sep-legend`} className="mb-1 text-[11px] font-medium text-slate-600">
          SEP rawat inap<span aria-hidden="true" className="ml-0.5 text-rose-600">*</span>
        </legend>
        {data.status === "memuat" ? (
          <div className="flex flex-col gap-1.5" aria-hidden="true">
            <Skeleton className="h-14 rounded-xl" />
            <Skeleton className="h-14 rounded-xl" />
          </div>
        ) : data.status === "galat" ? (
          <GalatSederhana
            judul="Riwayat rawat inap gagal dimuat"
            pesan={data.pesan}
            onUlang={() => {
              setData({ status: "memuat" });
              setMuat((n) => n + 1);
            }}
          />
        ) : (
          <RadioGroup
            ref={grupRef}
            value={pilihan}
            onValueChange={(v) => {
              ubah({ pilihan: v === otomatis ? null : v });
              setGalat((g) => ({ ...g, sep: undefined }));
            }}
            aria-labelledby={`${id}-sep-legend`}
            aria-describedby={galat.sep ? `${id}-sep-err` : undefined}
            aria-invalid={galat.sep ? true : undefined}
            className="flex flex-col gap-1.5"
          >
            {list.length === 0 && (
              <p className="rounded-xl bg-amber-50 px-3 py-2 text-[11.5px] text-amber-950">
                Belum ada kunjungan rawat inap ber-SEP untuk pasien ini. Ketik No. SEP rawat inap di bawah.
              </p>
            )}
            {list.map((r) => {
              const hari = hariSejak(r.pulang);
              const lewat = hari !== null && hari > BATAS_HARI;
              return (
                <RadioGroupPrimitive.Item
                  key={r.id}
                  value={r.id}
                  disabled={r.dirawat}
                  className={cn(
                    "group/opsi relative flex w-full items-start gap-3 rounded-xl bg-slate-50 px-3 py-2.5 text-left outline-none transition-colors",
                    "hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1",
                    "data-[state=checked]:bg-emerald-50 data-[state=checked]:ring-1 data-[state=checked]:ring-emerald-300",
                    "disabled:cursor-not-allowed disabled:opacity-60",
                  )}
                >
                  <span
                    aria-hidden="true"
                    className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full bg-white ring-1 ring-slate-300 group-data-[state=checked]/opsi:bg-emerald-600 group-data-[state=checked]/opsi:ring-emerald-600"
                  >
                    <Check className="hidden size-2.5 text-white group-data-[state=checked]/opsi:block" />
                  </span>
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-xs font-semibold tracking-wide tabular-nums">{r.noSep}</span>
                      {r.noSep === terpilih && <BadgeNada tone="emerald">Tertaut</BadgeNada>}
                      {r.dirawat ? (
                        <BadgeNada tone="slate">Masih dirawat</BadgeNada>
                      ) : hari !== null ? (
                        <BadgeNada tone={lewat ? "amber" : "emerald"} titik>
                          {lewat ? `Pulang ${hari} hari lalu · lewat ${BATAS_HARI} hari` : hari === 0 ? "Pulang hari ini" : `Pulang ${hari} hari lalu`}
                        </BadgeNada>
                      ) : null}
                    </span>
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      Masuk {fmtDate(r.masuk)}
                      {r.pulang ? ` · pulang ${fmtDate(r.pulang)}` : ""}
                      {r.kelas ? ` · ${r.kelas}` : ""}
                    </span>
                    {r.dxMasuk && (
                      <span className="truncate text-[11px] text-slate-700">
                        <span className="font-semibold tabular-nums">{r.dxMasuk.code}</span> · {r.dxMasuk.name}
                      </span>
                    )}
                  </span>
                </RadioGroupPrimitive.Item>
              );
            })}
            <RadioGroupPrimitive.Item
              value={PILIHAN_MANUAL}
              className={cn(
                "group/opsi flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-xs outline-none transition-colors",
                "text-slate-700 hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1",
                "data-[state=checked]:bg-emerald-50 data-[state=checked]:ring-1 data-[state=checked]:ring-emerald-300",
              )}
            >
              <span
                aria-hidden="true"
                className="flex size-4 shrink-0 items-center justify-center rounded-full bg-white ring-1 ring-slate-300 group-data-[state=checked]/opsi:bg-emerald-600 group-data-[state=checked]/opsi:ring-emerald-600"
              >
                <Check className="hidden size-2.5 text-white group-data-[state=checked]/opsi:block" />
              </span>
              <PenLine aria-hidden="true" className="size-3.5 text-muted-foreground" />
              Ketik No. SEP rawat inap lain
            </RadioGroupPrimitive.Item>
          </RadioGroup>
        )}
        {pilihan === PILIHAN_MANUAL && (
          <div className="flex flex-col gap-1 pl-1">
            <label htmlFor={`${id}-manual`} className="sr-only">
              No. SEP rawat inap
            </label>
            <Input
              ref={manualRef}
              id={`${id}-manual`}
              value={manual}
              onChange={(e) => {
                ubah({ manual: e.target.value.replace(/\s+/g, "").toUpperCase() });
                if (galat.sep) setGalat((g) => ({ ...g, sep: undefined }));
              }}
              placeholder="mis. 0301R0010126V000123"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="characters"
              spellCheck={false}
              maxLength={30}
              aria-invalid={galat.sep ? true : undefined}
              aria-describedby={galat.sep ? `${id}-sep-err` : undefined}
              className="h-9 rounded-lg border-0 bg-slate-100 text-base tracking-wide shadow-none tabular-nums focus-visible:bg-white md:text-sm aria-invalid:bg-rose-50 aria-invalid:ring-1 aria-invalid:ring-rose-300"
            />
          </div>
        )}
        {galat.sep && (
          <p id={`${id}-sep-err`} className="text-[11px] text-rose-700">
            {galat.sep}
          </p>
        )}
      </fieldset>

      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_12rem]">
        <div className="flex min-w-0 flex-col gap-1">
          <label htmlFor={`${id}-dx`} className="text-[11px] font-medium text-slate-600">
            Diagnosa kontrol<span aria-hidden="true" className="ml-0.5 text-rose-600">*</span>
          </label>
          <PilihDiagnosa
            id={`${id}-dx`}
            value={diagnosa}
            onChange={(v) => {
              ubah({ diagnosa: v });
              if (v) setGalat((g) => ({ ...g, dx: undefined }));
            }}
            saran={saran}
            invalid={!!galat.dx}
            describedBy={galat.dx ? `${id}-dx-err` : undefined}
          />
          {galat.dx && (
            <p id={`${id}-dx-err`} className="text-[11px] text-rose-700">
              {galat.dx}
            </p>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-[11px] font-medium text-slate-600">Poli tujuan</span>
          <p className="flex h-9 items-center truncate rounded-lg bg-slate-50 px-2.5 text-xs font-medium">{kunjungan.poli || "—"}</p>
          <p className="text-[11px] text-muted-foreground">Dari data kunjungan</p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2 border-t border-slate-100 pt-3">
        {terkunci && <p className="mr-auto text-[11px] text-muted-foreground">{terkunci}</p>}
        <Button type="button" size="xs" onClick={ajukan} disabled={!!terkunci || data.status !== "ok"} className={SENTUH}>
          <Link2 aria-hidden="true" />
          {terpilih ? "Perbarui tautan ke SEP" : "Tautkan ke SEP kunjungan"}
        </Button>
      </div>
    </Card>
  );
}
