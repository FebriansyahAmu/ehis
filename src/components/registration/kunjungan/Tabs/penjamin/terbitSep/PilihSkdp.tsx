"use client";

// Pilih No. surat kontrol (SKDP) / SPRI untuk SEP — tampil LANGSUNG di dialog (bukan modal kedua:
// portal kustom di luar Dialog Radix tidak bisa diklik/difokus selama dialog terbuka).
//   • Rawat inap  → SPRI pasien (aktif + yang sudah dipakai kunjungan ini; yang dipakai kunjungan ini
//                   dipilih otomatis).
//   • Rawat jalan → surat kontrol BPJS pasien (ber-No. referensi), terbaru dulu, "Hari ini" disorot.
// Kandidat = kartu radio (shadcn RadioGroup); di bawahnya isian manual untuk nomor yang belum tercatat.
// Kotak gulir diberi `relative` — radio tersembunyi Radix di dalam <form> tak boleh lolos dari kotaknya.

import { useEffect, useState } from "react";
import { BedDouble, CalendarCheck, Check, Inbox } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { Input } from "@/components/ui/input";
import { RadioGroup } from "@/components/ui/radio-group";
import { Skeleton } from "@/components/ui/skeleton";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { MEDAN_INPUT } from "@/components/registration/pasien-baru/pasienBaruShared";
import type { SkdpPick } from "@/components/registration/patient/modals/daftar-kunjungan/sep/SkdpPickerModal";
import { listSpri, type SpriDTO } from "@/lib/api/spri/spri";
import { listJadwalKontrolByPatient, type JadwalKontrolDTO } from "@/lib/api/jadwalKontrol/jadwalKontrol";
import { cn } from "@/lib/ui/utils";
import { fmtTanggalPanjang, sekarang } from "../../kecelakaan/kecelakaanWaktu";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const digit = (s: string) => s.replace(/\D/g, "");

interface Kandidat {
  ref: string;
  judul: string;
  ket: string;
  lencana?: string;
  pick: SkdpPick;
}

function dariSpri(s: SpriDTO, kunjunganId: string): Kandidat | null {
  if (!s.noReferensi) return null;
  return {
    ref: s.noReferensi,
    judul: s.dpjpNama || "DPJP belum tercatat",
    ket: `Rencana rawat ${fmtTanggalPanjang(s.tglRencanaRawat)} · ${s.jenisPerawatan}`,
    lencana: s.riKunjunganId === kunjunganId ? "Kunjungan ini" : undefined,
    pick: {
      noReferensi: s.noReferensi,
      source: "spri",
      dokterNama: s.dpjpNama,
      tglLabel: fmtTanggalPanjang(s.tglRencanaRawat),
      info: s.jenisPerawatan,
      diagAwalKode: s.diagAwalKode,
      diagAwalNama: s.diagAwalNama,
    },
  };
}

function dariKontrol(r: JadwalKontrolDTO, hariIni: string): Kandidat | null {
  if (!r.noReferensi) return null;
  return {
    ref: r.noReferensi,
    judul: r.dokterNama || "Dokter belum tercatat",
    ket: `${fmtTanggalPanjang(r.tanggal)} · ${r.poliNama}`,
    lencana: r.tanggal === hariIni ? "Hari ini" : undefined,
    pick: {
      noReferensi: r.noReferensi,
      source: "kontrol",
      dokterNama: r.dokterNama,
      kodeDokter: r.kodeDokter || undefined,
      tglLabel: fmtTanggalPanjang(r.tanggal),
      info: r.poliNama,
    },
  };
}

type Muat = { status: "memuat" } | { status: "galat" } | { status: "siap"; daftar: Kandidat[] };

export function PilihSkdp({
  id, jenis, patientId, noRM, noKartu, kunjunganId, value, onPick, onKetik, galat,
}: {
  id: string;
  jenis: "spri" | "kontrol";
  patientId: string;
  noRM: string;
  noKartu: string;
  kunjunganId: string;
  /** No. surat terpilih (skdpNoSurat). */
  value: string;
  onPick: (p: SkdpPick | null) => void;
  /** Nomor diketik manual. */
  onKetik: (v: string) => void;
  galat?: string;
}) {
  const spri = jenis === "spri";
  const bisaMuat = spri ? !!(noRM || digit(noKartu)) : UUID_RE.test(patientId);
  const [muat, setMuat] = useState<Muat>(bisaMuat ? { status: "memuat" } : { status: "siap", daftar: [] });

  useEffect(() => {
    if (!bisaMuat) return;
    const ac = new AbortController();
    const milik = (s: SpriDTO) => (noRM && s.noRM === noRM) || (digit(noKartu).length > 0 && digit(s.noKartu) === digit(noKartu));
    const tugas: Promise<Kandidat[]> = spri
      ? Promise.all([listSpri({}, ac.signal), listSpri({ status: "Dikonsumsi" }, ac.signal)]).then(([aktif, dipakai]) =>
          [...dipakai.filter((s) => s.riKunjunganId === kunjunganId), ...aktif.filter(milik)]
            .map((s) => dariSpri(s, kunjunganId))
            .filter((k): k is Kandidat => k !== null),
        )
      : listJadwalKontrolByPatient(patientId, ac.signal).then((rows) => {
          const hariIni = sekarang().ymd;
          return [...rows]
            .sort((a, b) => b.tanggal.localeCompare(a.tanggal))
            .map((r) => dariKontrol(r, hariIni))
            .filter((k): k is Kandidat => k !== null);
        });
    tugas
      .then((daftar) => {
        setMuat({ status: "siap", daftar });
        // RI: SPRI yang dipakai kunjungan ini dipilih otomatis (bila belum ada pilihan).
        const milikKunjungan = daftar.find((k) => k.lencana === "Kunjungan ini");
        if (spri && milikKunjungan && !value) onPick(milikKunjungan.pick);
      })
      .catch((e) => {
        if (!(e instanceof DOMException && e.name === "AbortError")) setMuat({ status: "galat" });
      });
    return () => ac.abort();
    // Muat sekali per pasien/kunjungan — `value`/`onPick` sengaja tak memicu muat ulang.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spri, bisaMuat, patientId, noRM, noKartu, kunjunganId]);

  const daftar = muat.status === "siap" ? muat.daftar : [];
  const terpilih = daftar.some((k) => k.ref === value) ? value : "";
  const Ikon = spri ? BedDouble : CalendarCheck;
  const idLegend = `${id}-legend`;
  const idManual = `${id}-manual`;
  const idGalat = `${id}-galat`;

  return (
    <fieldset id={id} className="flex min-w-0 flex-col gap-2">
      <legend id={idLegend} className="mb-1 text-[11px] font-medium text-slate-600">
        {spri ? "SPRI" : "Surat kontrol"}
        {spri && <span aria-hidden="true" className="ml-0.5 text-rose-600">*</span>}
      </legend>

      {muat.status === "memuat" ? (
        <div aria-busy="true" aria-label="Memuat daftar surat" className="flex flex-col gap-1.5">
          <Skeleton className="h-12 rounded-lg" />
          <Skeleton className="h-12 rounded-lg" />
        </div>
      ) : muat.status === "galat" ? (
        <p className="text-[11px] text-rose-700">Daftar surat gagal dimuat — ketik nomornya di bawah.</p>
      ) : daftar.length === 0 ? (
        <p className="flex items-center gap-1.5 rounded-lg border border-dashed border-slate-300 px-3 py-2 text-[11px] text-muted-foreground">
          <Inbox aria-hidden="true" className="size-3.5 shrink-0" />
          {spri ? "Belum ada SPRI ber-No. referensi untuk pasien ini." : "Belum ada surat kontrol BPJS untuk pasien ini."}
        </p>
      ) : (
        <RadioGroup
          value={terpilih}
          onValueChange={(v) => onPick(daftar.find((k) => k.ref === v)?.pick ?? null)}
          aria-labelledby={idLegend}
          aria-describedby={galat ? idGalat : undefined}
          className="relative flex max-h-56 flex-col gap-1.5 overflow-y-auto overscroll-contain p-0.5"
        >
          {daftar.map((k) => (
            <RadioGroupPrimitive.Item
              key={k.ref}
              value={k.ref}
              className={cn(
                "group/skdp flex min-w-0 items-start gap-2.5 rounded-lg bg-slate-50 p-2.5 text-left ring-1 ring-slate-200 ring-inset transition-colors",
                "hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600",
                "data-[state=checked]:bg-emerald-50/70 data-[state=checked]:ring-2 data-[state=checked]:ring-emerald-500",
              )}
            >
              <Ikon aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-slate-500" />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-semibold text-slate-900 tabular-nums">{k.ref}</span>
                  {k.lencana && <BadgeNada tone={k.lencana === "Hari ini" ? "emerald" : "sky"}>{k.lencana}</BadgeNada>}
                </span>
                <span className="block text-[11px] text-slate-700">{k.judul}</span>
                <span className="block text-[11px] text-muted-foreground">{k.ket}</span>
              </span>
              <Check aria-hidden="true" className="mt-0.5 hidden size-3.5 shrink-0 text-emerald-700 group-data-[state=checked]/skdp:block" />
            </RadioGroupPrimitive.Item>
          ))}
        </RadioGroup>
      )}

      <div className="flex min-w-0 flex-col gap-1">
        <label htmlFor={idManual} className="text-[11px] text-muted-foreground">
          {daftar.length ? "Atau ketik nomor surat" : "No. surat"}
        </label>
        <Input
          id={idManual}
          value={value}
          onChange={(e) => onKetik(e.target.value.trim().toUpperCase())}
          maxLength={30}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          aria-invalid={galat ? true : undefined}
          aria-describedby={galat ? idGalat : undefined}
          className={cn(MEDAN_INPUT, "tabular-nums @lg:max-w-xs")}
        />
      </div>
      {galat && <p id={idGalat} className="text-[11px] text-rose-700">{galat}</p>}
    </fieldset>
  );
}
