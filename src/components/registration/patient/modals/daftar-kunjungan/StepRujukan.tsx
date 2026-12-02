"use client";

// Langkah Rujukan (SEP rawat jalan BPJS) — dipakai dialog "Daftarkan kunjungan" dan dialog
// "Terbitkan SEP" (tab Ubah Penjamin). Dua sumber, dipilih lewat radio terlihat:
//   • Rujukan masuk — RujukanMasukPanel (V-Claim, dicari otomatis dari No. kartu); memilih rujukan
//     membawa No. rujukan + diagnosa + tanggal + PPK perujuk ke data SEP.
//   • Kontrol pasca rawat inap — kartu radio SEP rawat inap pasien (terbaru dulu, jarak hari sejak
//     pulang; > 30 hari disorot amber) atau ketik No. SEP lain; diagnosa dari episode ranap.
// Pilihan langsung tersimpan ke induk begitu lengkap (tanpa tombol "Gunakan" tambahan).

import { useEffect, useId, useState } from "react";
import { ArrowDownToLine, Building2, CircleCheck, FileText } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { RadioGroup } from "@/components/ui/radio-group";
import { MEDAN_INPUT, Medan, PilihanRadio } from "@/components/registration/pasien-baru/pasienBaruShared";
import { RujukanMasukPanel } from "@/components/registration/kunjungan/Tabs/rujukan/RujukanMasukPanel";
import { PilihDiagnosa } from "@/components/registration/kunjungan/Tabs/rujukan/PilihDiagnosa";
import { MOCK_SEP_RANAP, getIcdName, type IcdOption } from "@/components/registration/kunjungan/Tabs/rujukan/rujukanTypes";
import { Catatan } from "@/components/registration/kunjungan/Tabs/kecelakaan/kecelakaanShared";
import { fmtTanggalPanjang } from "@/components/registration/kunjungan/Tabs/kecelakaan/kecelakaanWaktu";
import type { RujukanRecord } from "@/lib/bpjs/bpjsShared";
import { listKunjungan, getDiagnosaUtama, type KunjunganListItemDTO } from "@/lib/api/kunjungan";
import { localYmd } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { KartuOpsi, TandaPilih } from "./daftarShared";
import type { RujukanPick } from "./config";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const SUMBER_OPTS = [
  { value: "masuk", label: "Rujukan masuk", ket: "dari FKTP / RS lain", ikon: ArrowDownToLine },
  { value: "kontrol", label: "Kontrol pasca rawat inap", ket: "No. SEP ranap", ikon: Building2 },
];

export function StepRujukan({
  patientId, noBpjs, rujukan, setRujukan,
}: {
  patientId: string;
  noBpjs: string;
  rujukan: RujukanPick;
  setRujukan: React.Dispatch<React.SetStateAction<RujukanPick>>;
}) {
  const b = useId();
  const lengkap = rujukan.noRujukan.length > 0 && rujukan.diagnosa !== null;

  const gantiSumber = (v: string) => setRujukan({ source: v as RujukanPick["source"], noRujukan: "", diagnosa: null });

  const pilihMasuk = (r: RujukanRecord) =>
    setRujukan({
      source: "masuk",
      noRujukan: r.noRujukan,
      diagnosa: { code: r.diagnosa.kode, name: r.diagnosa.nama },
      tglRujukan: r.tglRujukan?.slice(0, 10) || undefined,
      ppkRujukan: r.ppkAsal?.kode || undefined,
      asalRujukan: r.asalRujukan === "FKRTL" ? "2" : "1",
    });

  return (
    <div className="flex flex-col gap-3">
      <PilihanRadio id={`${b}-sumber`} label="Dasar rujukan" opsi={SUMBER_OPTS} value={rujukan.source} onChange={gantiSumber} varian="ikon" />

      {lengkap && (
        <Catatan nada="emerald" ikon={CircleCheck} peran="status" judul="Rujukan dipakai untuk SEP">
          <span className="tabular-nums">{rujukan.noRujukan}</span>
          {rujukan.diagnosa && <> · {rujukan.diagnosa.code} {rujukan.diagnosa.name !== rujukan.diagnosa.code ? rujukan.diagnosa.name : ""}</>}
        </Catatan>
      )}

      {rujukan.source === "masuk" ? (
        <RujukanMasukPanel
          noKartu={noBpjs}
          terpilih={rujukan.noRujukan || null}
          labelPilih="Pakai untuk SEP"
          labelTerpilih="Dipakai"
          onPick={pilihMasuk}
        />
      ) : (
        <KontrolPascaRanap b={b} patientId={patientId} rujukan={rujukan} setRujukan={setRujukan} />
      )}
    </div>
  );
}

// ── Kontrol pasca rawat inap ─────────────────────────────────────────────────

interface Ranap {
  id: string;
  noSep: string;
  pulang: string | null;
  kelas: string;
}

const LAIN = "__lain";

function daftarRanap(items: KunjunganListItemDTO[]): Ranap[] {
  return items
    .filter((k) => k.unit === "RawatInap" && k.sep?.noSep)
    .sort((a, b) => (b.selesaiAt ?? b.waktuKunjungan).localeCompare(a.selesaiAt ?? a.waktuKunjungan))
    .map((k) => ({
      id: k.id,
      noSep: k.sep!.noSep!,
      pulang: k.selesaiAt ? localYmd(new Date(k.selesaiAt)) : null,
      kelas: k.kelas ? k.kelas.replace(/_/g, " ") : "—",
    }));
}

const DEMO: Ranap[] = [{ id: "demo", noSep: MOCK_SEP_RANAP.noSEP, pulang: null, kelas: MOCK_SEP_RANAP.kelas }];

function hariSejak(ymd: string): number {
  const [y, m, d] = ymd.split("-").map(Number);
  const [y2, m2, d2] = localYmd(new Date()).split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y, m - 1, d)) / 86_400_000);
}

function KontrolPascaRanap({
  b, patientId, rujukan, setRujukan,
}: {
  b: string;
  patientId: string;
  rujukan: RujukanPick;
  setRujukan: React.Dispatch<React.SetStateAction<RujukanPick>>;
}) {
  const demo = !UUID_RE.test(patientId);
  const [daftar, setDaftar] = useState<Ranap[] | null>(demo ? DEMO : null);
  const [gagal, setGagal] = useState(false);
  const [pilih, setPilih] = useState<string>(rujukan.source === "kontrol" && rujukan.noRujukan ? rujukan.noRujukan : "");
  const [lain, setLain] = useState("");
  const [diag, setDiag] = useState<IcdOption | null>(rujukan.source === "kontrol" ? rujukan.diagnosa : null);
  const [saran, setSaran] = useState<IcdOption | null>(
    demo ? { code: MOCK_SEP_RANAP.diagnosa, name: getIcdName(MOCK_SEP_RANAP.diagnosa) } : null,
  );

  useEffect(() => {
    if (demo) return;
    const ac = new AbortController();
    listKunjungan({ patientId, limit: 50 }, ac.signal)
      .then(({ items }) => setDaftar(daftarRanap(items)))
      .catch((e) => { if (!(e instanceof DOMException && e.name === "AbortError")) setGagal(true); });
    return () => ac.abort();
  }, [patientId, demo]);

  // Simpan ke induk bila lengkap; tidak lengkap → kosongkan agar validasi langkah menangkapnya.
  const terapkan = (noSep: string, dx: IcdOption | null) =>
    setRujukan({ source: "kontrol", noRujukan: noSep.trim().length >= 10 && dx ? noSep.trim() : "", diagnosa: dx });

  const pilihSep = async (v: string) => {
    setPilih(v);
    const noSep = v === LAIN ? lain : v;
    terapkan(noSep, diag);
    const r = daftar?.find((x) => x.noSep === v);
    if (!r || r.id === "demo") {
      if (r && saran && !diag) { setDiag(saran); terapkan(noSep, saran); }
      return;
    }
    // Diagnosa utama episode ranap → saran + isi bila diagnosa masih kosong.
    const dx = await getDiagnosaUtama(r.id).catch(() => null);
    if (!dx?.kode) return;
    const opsi = { code: dx.kode, name: dx.nama ?? dx.kode };
    setSaran(opsi);
    if (!diag) {
      setDiag(opsi);
      terapkan(noSep, opsi);
    }
  };

  const noSepAktif = pilih === LAIN ? lain : pilih;

  return (
    <div className="flex flex-col gap-3 rounded-xl bg-white p-3 ring-1 ring-slate-200/70 ring-inset">
      <fieldset id={`${b}-sep`} className="flex min-w-0 flex-col gap-1.5">
        <legend id={`${b}-sep-legend`} className="mb-1 text-[11px] font-medium text-slate-600">
          SEP rawat inap <span className="font-normal text-muted-foreground">— menjadi No. rujukan kontrol</span>
        </legend>
        {daftar === null && !gagal ? (
          <div aria-busy="true" aria-label="Memuat SEP rawat inap" className="grid gap-2 @md:grid-cols-2">
            <Skeleton className="h-14 rounded-lg" />
            <Skeleton className="h-14 rounded-lg" />
          </div>
        ) : (
          <RadioGroup value={pilih} onValueChange={pilihSep} aria-labelledby={`${b}-sep-legend`} className="grid gap-2 @md:grid-cols-2">
            {(daftar ?? []).map((r) => {
              const hari = r.pulang ? hariSejak(r.pulang) : null;
              const lama = hari !== null && hari > 30;
              return (
                <KartuOpsi key={r.id} value={r.noSep}>
                  <FileText aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-slate-400 group-data-[state=checked]/opsi:text-emerald-700" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-medium text-slate-900 tabular-nums">{r.noSep}</span>
                    <span className="mt-0.5 block text-[11px] text-muted-foreground">
                      {r.kelas}
                      {r.pulang ? ` · pulang ${fmtTanggalPanjang(r.pulang)}` : r.id === "demo" ? " · contoh" : ""}
                    </span>
                    {hari !== null && (
                      <span className={cn("mt-0.5 block text-[11px] tabular-nums", lama ? "font-medium text-amber-800" : "text-emerald-800")}>
                        {hari} hari sejak pulang{lama ? " — lewat 30 hari, periksa ketentuan kontrol" : ""}
                      </span>
                    )}
                  </span>
                  <TandaPilih />
                </KartuOpsi>
              );
            })}
            <KartuOpsi value={LAIN}>
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-medium text-slate-900">No. SEP lain</span>
                <span className="mt-0.5 block text-[11px] text-muted-foreground">Ketik nomor SEP rawat inap secara manual</span>
              </span>
              <TandaPilih />
            </KartuOpsi>
          </RadioGroup>
        )}
        {gagal && <p className="text-[11px] text-rose-700">Riwayat rawat inap gagal dimuat — ketik No. SEP manual.</p>}
        {daftar !== null && daftar.length === 0 && (
          <p className="text-[11px] text-muted-foreground">Pasien belum punya SEP rawat inap di sistem — ketik No. SEP manual.</p>
        )}
      </fieldset>

      {pilih === LAIN && (
        <Medan id={`${b}-lain`} label="No. SEP rawat inap" hint="19 karakter, mis. 0107R0011225V000123." className="@lg:max-w-xs">
          {(desc) => (
            <Input
              id={`${b}-lain`}
              value={lain}
              onChange={(e) => {
                const v = e.target.value.trim().toUpperCase();
                setLain(v);
                terapkan(v, diag);
              }}
              maxLength={19}
              autoComplete="off"
              spellCheck={false}
              aria-describedby={desc}
              className={cn(MEDAN_INPUT, "tabular-nums")}
            />
          )}
        </Medan>
      )}

      <div className="flex min-w-0 flex-col gap-1">
        <label htmlFor={`${b}-dx`} className="text-[11px] font-medium text-slate-600">
          Diagnosa (ICD-10)<span aria-hidden="true" className="ml-0.5 text-rose-600">*</span>
        </label>
        <PilihDiagnosa
          id={`${b}-dx`}
          value={diag}
          onChange={(v) => {
            setDiag(v);
            terapkan(noSepAktif, v);
          }}
          saran={saran ? [{ opsi: saran, sumber: "rawat inap" }] : []}
        />
      </div>
    </div>
  );
}
