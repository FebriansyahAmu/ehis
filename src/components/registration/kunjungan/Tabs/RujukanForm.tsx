"use client";

// Tab Surat Rujukan (detail kunjungan registrasi) — rujukan yang menjadi dasar SEP kunjungan.
// • Status Rujukan ⇄ SEP di atas (rujukan tertaut · diagnosa awal SEP · diagnosa klinis); beda
//   diagnosa disorot + "Samakan diagnosa SEP".
// • Sub-tab (shadcn Tabs, aktivasi MANUAL karena panel memuat data; panel dipertahankan setelah
//   dibuka agar hasil cari tak hilang saat berpindah): Rujukan masuk (V-Claim, kartu pasien
//   dicari otomatis) · Kontrol pasca ranap (SEP rawat inap nyata pasien) · Rujukan internal
//   (simulasi, diberi label).
// • Semua penulisan lewat SATU dialog konfirmasi (KonfirmasiRujukan) yang menyebut dampaknya ke
//   SEP — dulu "Pilih" langsung menulis tanpa konfirmasi, dan form kontrol menampilkan nomor
//   rujukan buatan yang tak pernah disimpan.
// • Non-BPJS → keterangan + tombol ke Ubah Penjamin. Kunjungan dibatalkan / tanpa izin → aksi
//   dinonaktifkan dengan alasan. Pasien demo (id non-UUID) → tautan hanya lokal.
// Tombol ukuran xs; aksen emerald. Komponen shadcn: Card · Tabs · Button · Badge · Dialog · Empty.

import { useState } from "react";
import { ArrowDownToLine, ArrowRight, BedDouble, ShieldOff, Waypoints, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCan } from "@/components/auth/Can";
import { KosongData } from "@/components/bpjs/shared/daftarUi";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { TandaDraf } from "@/components/shared/draf/TandaDraf";
import type { RujukanRecord } from "@/lib/bpjs/bpjsShared";
import type { KunjunganRecord, PatientMaster } from "@/lib/data";
import { daftarDraf, useDaftarDraf } from "@/lib/draf/simpananDraf";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import type { KunjunganTabId } from "../KunjunganTabs";
import { DRAF_INTERNAL, DRAF_KONTROL } from "./rujukan/isianRujukan";
import { KonfirmasiRujukan, type PermintaanKonfirmasi } from "./rujukan/KonfirmasiRujukan";
import { KontrolPascaRanapPanel } from "./rujukan/KontrolPascaRanapPanel";
import { RujukanInternalPanel } from "./rujukan/RujukanInternalPanel";
import { RujukanMasukPanel } from "./rujukan/RujukanMasukPanel";
import { SUMBER_LABEL, StatusRujukanSep } from "./rujukan/StatusRujukanSep";
import { fmtDate } from "./rujukan/rujukanTypes";
import { useRujukanLink, type RujukanLinkPayload } from "./rujukan/useRujukanLink";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const isBpjs = (penjamin?: string) => (penjamin ?? "").toLowerCase().includes("bpjs");

type Sub = "masuk" | "kontrol" | "internal";

const SUB: readonly {
  v: Sub; label: string; ikon: LucideIcon; ket: string; sumber?: string; kunciDraf?: (kunjunganId: string) => string;
}[] = [
  { v: "masuk", label: "Rujukan masuk", ikon: ArrowDownToLine, ket: "Rujukan dari FKTP (puskesmas/klinik) atau rumah sakit lain ke RS ini.", sumber: "RujukanMasuk" },
  { v: "kontrol", label: "Kontrol pasca ranap", ikon: BedDouble, ket: "Kontrol sesudah pulang rawat inap — No. SEP rawat inap jadi No. rujukan.", sumber: "KontrolPascaRanap", kunciDraf: DRAF_KONTROL.kunci },
  { v: "internal", label: "Rujukan internal", ikon: Waypoints, ket: "Rujuk ke poli lain di rumah sakit ini, tertaut pada SEP aktif.", kunciDraf: DRAF_INTERNAL.kunci },
];

function subAwal(kunjunganId: string): Sub {
  const kunci = daftarDraf().map((d) => d.kunci);
  return SUB.find((t) => t.kunciDraf && kunci.includes(t.kunciDraf(kunjunganId)))?.v ?? "masuk";
}

// Garis bawah tab = border pseudo-elemen (tetap tampil di forced-colors), bukan warna saja.
const TRIGGER = cn(
  "h-8 flex-none gap-1.5 rounded-md px-2.5 text-xs text-slate-600 hover:bg-slate-100 hover:text-slate-900",
  "data-[state=active]:text-emerald-800 after:border-b-2 after:border-emerald-600 after:bg-transparent",
  "focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1",
);

type Tautan = { sumber: string; noRujukan: string } | null;

export function RujukanForm({
  kunjungan,
  patient,
  onNavigate,
}: {
  kunjungan: KunjunganRecord;
  patient: PatientMaster;
  onNavigate?: (id: KunjunganTabId) => void;
}) {
  const bpjs = isBpjs(kunjungan.penjamin);
  const db = UUID_RE.test(kunjungan.id);
  const persist = bpjs && db;
  const state = useRujukanLink(kunjungan.id, persist);
  const bolehIzin = useCan()("registration.kunjungan", "update");
  const [sub, setSub] = useState<Sub>(() => subAwal(kunjungan.id));
  const [dibuka, setDibuka] = useState<ReadonlySet<Sub>>(() => new Set([sub]));
  const kunciDraf = useDaftarDraf().map((d) => d.kunci);
  const [minta, setMinta] = useState<PermintaanKonfirmasi | null>(null);
  const [demoTautan, setDemoTautan] = useState<Tautan>(null); // pasien demo: tautan lokal saja

  const tautan: Tautan = persist ? (state.rujukan ? { sumber: state.rujukan.sumber, noRujukan: state.rujukan.noRujukan } : null) : demoTautan;
  const noKartu = state.sep?.noKartu ?? kunjungan.noPenjamin ?? "";
  const noSep = state.sep?.noSep ?? kunjungan.noSEP ?? null;
  const terkunci =
    kunjungan.status === "Dibatalkan"
      ? "Kunjungan dibatalkan — rujukan tidak dapat diubah."
      : db && !bolehIzin
        ? "Anda tidak punya izin mengubah kunjungan ini."
        : null;

  function ajukanTautan(payload: RujukanLinkPayload, baris: [string, string][], sesudah?: () => void) {
    const sep = persist ? state.sep : null;
    const ganti = tautan && tautan.noRujukan !== payload.noRujukan ? tautan : null;
    const gantiDx = !!sep && (sep.diagAwal ?? "") !== (payload.diagnosaKode ?? "");
    setMinta({
      judul: payload.sumber === "KontrolPascaRanap" ? "Tautkan kontrol pasca ranap ke SEP?" : "Pakai rujukan ini untuk SEP?",
      deskripsi: `Rujukan disimpan pada kunjungan ${kunjungan.noKunjungan} dan menjadi dasar SEP-nya.`,
      baris,
      dampak: (
        <ul className="flex list-disc flex-col gap-0.5 pl-4">
          {ganti && (
            <li>
              Menggantikan rujukan <span className="font-semibold tabular-nums">{ganti.noRujukan}</span> ({(SUMBER_LABEL[ganti.sumber] ?? ganti.sumber).toLowerCase()}).
            </li>
          )}
          {!persist ? (
            <li>Pasien demo — tautan hanya di layar ini, tidak disimpan.</li>
          ) : !sep ? (
            <li>SEP belum terbit — rujukan ini dipakai saat SEP diterbitkan.</li>
          ) : gantiDx ? (
            <li>
              Diagnosa awal SEP <span className="tabular-nums">{sep.noSep ?? "(draf)"}</span> diubah dari{" "}
              <span className="font-semibold tabular-nums">{sep.diagAwal ?? "kosong"}</span> menjadi{" "}
              <span className="font-semibold tabular-nums">{payload.diagnosaKode}</span>.
            </li>
          ) : (
            <li>Diagnosa awal SEP sudah sama ({payload.diagnosaKode}) — tidak berubah.</li>
          )}
        </ul>
      ),
      nada: ganti || gantiDx ? "amber" : "emerald",
      labelAksi: "Tautkan",
      jalankan: persist
        ? () => state.link(payload)
        : async () => setDemoTautan({ sumber: payload.sumber, noRujukan: payload.noRujukan }),
      sesudah: () => {
        sesudah?.();
        toast.success(persist ? "Rujukan tertaut ke SEP" : "Rujukan dipilih (data demo)", payload.noRujukan);
      },
    });
  }

  function pakaiRujukanMasuk(r: RujukanRecord) {
    ajukanTautan(
      {
        sumber: "RujukanMasuk",
        asalRujukan: r.asalRujukan === "FKTP" ? "Faskes1" : "Faskes2",
        noRujukan: r.noRujukan,
        tglRujukan: r.tglRujukan,
        ppkRujukan: r.ppkAsal.kode,
        diagnosaKode: r.diagnosa.kode,
        diagnosaNama: r.diagnosa.nama,
        poliTujuan: kunjungan.poli || undefined,
      },
      [
        ["No. rujukan", r.noRujukan],
        ["Perujuk", `${r.ppkAsal.nama} · ${r.asalRujukan}`],
        ["Diagnosa", `${r.diagnosa.kode} · ${r.diagnosa.nama}`],
        ["Berlaku sampai", fmtDate(r.masaBerlaku.to)],
      ],
    );
  }

  function samakanDiagnosa() {
    const r = state.rujukan;
    const sep = state.sep;
    if (!r || !sep) return;
    setMinta({
      judul: "Samakan diagnosa SEP dengan rujukan?",
      deskripsi: "Diagnosa awal SEP diganti mengikuti diagnosa pada rujukan tertaut.",
      baris: [
        ["Rujukan", r.noRujukan],
        ["Diagnosa rujukan", `${r.diagnosaKode ?? "—"} · ${r.diagnosaNama ?? "—"}`],
        ["SEP", sep.noSep ?? "(draf)"],
        ["Diagnosa SEP kini", sep.diagAwal ?? "kosong"],
      ],
      dampak: (
        <>
          Diagnosa awal SEP menjadi <span className="font-semibold tabular-nums">{r.diagnosaKode ?? "kosong"}</span>. Rujukan tidak berubah.
        </>
      ),
      nada: "amber",
      labelAksi: "Samakan",
      jalankan: () =>
        state.link({
          sumber: r.sumber as RujukanLinkPayload["sumber"],
          asalRujukan: r.asalRujukan === "Faskes2" ? "Faskes2" : "Faskes1",
          noRujukan: r.noRujukan,
          tglRujukan: r.tglRujukan ?? undefined,
          ppkRujukan: r.ppkRujukan ?? undefined,
          diagnosaKode: r.diagnosaKode ?? undefined,
          diagnosaNama: r.diagnosaNama ?? undefined,
          poliTujuan: r.poliTujuan ?? undefined,
          noSepAsal: r.noSepAsal ?? undefined,
        }),
      sesudah: () => toast.success("Diagnosa SEP disamakan", `${sep.noSep ?? "SEP"} → ${r.diagnosaKode ?? "—"}`),
    });
  }

  const aktif = SUB.find((t) => t.v === sub) ?? SUB[0];

  return (
    <div data-accent="emerald" className="flex w-full flex-col gap-4 text-foreground">
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900">Surat Rujukan</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Rujukan yang menjadi dasar SEP kunjungan <span className="font-medium text-slate-700 tabular-nums">{kunjungan.noKunjungan}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <BadgeNada tone={bpjs ? "teal" : "slate"}>{kunjungan.penjamin || "Umum"}</BadgeNada>
          {bpjs && noKartu && <span className="text-[11px] text-muted-foreground tabular-nums">Kartu {noKartu}</span>}
        </div>
      </header>

      {!bpjs ? (
        <div className="rounded-xl bg-white shadow-xs">
          <KosongData
            ikon={ShieldOff}
            judul="Surat rujukan BPJS tidak diperlukan"
            deskripsi={
              <>
                Rujukan hanya dipakai untuk peserta BPJS Kesehatan. Kunjungan ini memakai penjamin{" "}
                <span className="font-medium text-slate-700">{kunjungan.penjamin || "Umum"}</span>.
              </>
            }
          >
            {onNavigate && (
              <Button type="button" variant="secondary" size="xs" onClick={() => onNavigate("penjamin")} className="bg-slate-100">
                Ubah penjamin
                <ArrowRight aria-hidden="true" />
              </Button>
            )}
          </KosongData>
        </div>
      ) : (
        <>
          {persist ? (
            <StatusRujukanSep
              state={state}
              onSamakan={samakanDiagnosa}
              onBukaPenjamin={onNavigate ? () => onNavigate("penjamin") : undefined}
              bolehUbah={!terkunci}
            />
          ) : (
            <p role="note" className="rounded-xl bg-sky-50 px-3 py-2 text-[11.5px] text-sky-950">
              Data demo — pilihan rujukan hanya tampil di layar ini dan tidak disimpan.
              {demoTautan && (
                <>
                  {" "}
                  Dipilih: <span className="font-semibold tabular-nums">{demoTautan.noRujukan}</span>.
                </>
              )}
            </p>
          )}

          <Tabs
            value={sub}
            onValueChange={(v) => {
              const x = v as Sub;
              setSub(x);
              setDibuka((s) => (s.has(x) ? s : new Set([...s, x])));
            }}
            activationMode="manual"
            className="gap-2"
          >
            <div className="flex flex-col gap-1">
              {/* Tab tetap satu baris; sempit → geser horizontal (bukan membungkus). */}
              <div className="-mx-1 overflow-x-auto px-1 [scrollbar-width:none]">
                <TabsList variant="line" aria-label="Jenis rujukan" className="h-auto w-max gap-1 p-0 pb-1.5">
                  {SUB.map((t) => {
                    const tertaut = !!t.sumber && tautan?.sumber === t.sumber;
                    return (
                      <TabsTrigger key={t.v} value={t.v} className={TRIGGER}>
                        <t.ikon aria-hidden="true" className="size-3.5" />
                        {t.label}
                        {tertaut && (
                          <>
                            <span aria-hidden="true" className="size-1.5 rounded-full bg-emerald-500" />
                            <span className="sr-only"> (tertaut)</span>
                          </>
                        )}
                        {t.kunciDraf && kunciDraf.includes(t.kunciDraf(kunjungan.id)) && <TandaDraf />}
                      </TabsTrigger>
                    );
                  })}
                </TabsList>
              </div>
              <p className="text-[11px] text-muted-foreground">{aktif.ket}</p>
            </div>

            {SUB.map((t) => (
              <TabsContent key={t.v} value={t.v} forceMount className="data-[state=inactive]:hidden">
                {dibuka.has(t.v) &&
                  (t.v === "masuk" ? (
                    <RujukanMasukPanel
                      noKartu={noKartu}
                      terpilih={tautan?.sumber === "RujukanMasuk" ? tautan.noRujukan : null}
                      labelPilih="Pakai untuk SEP"
                      labelTerpilih="Tertaut ke kunjungan ini"
                      onPick={pakaiRujukanMasuk}
                      terkunci={terkunci}
                    />
                  ) : t.v === "kontrol" ? (
                    <KontrolPascaRanapPanel
                      kunjungan={kunjungan}
                      patientId={db && UUID_RE.test(patient.id) ? patient.id : null}
                      primaryDx={state.primaryDx}
                      terpilih={tautan?.sumber === "KontrolPascaRanap" ? tautan.noRujukan : null}
                      terkunci={terkunci}
                      onAjukan={ajukanTautan}
                    />
                  ) : (
                    <RujukanInternalPanel kunjungan={kunjungan} noSep={noSep} primaryDx={state.primaryDx} terkunci={terkunci} onMinta={setMinta} />
                  ))}
              </TabsContent>
            ))}
          </Tabs>
        </>
      )}

      <KonfirmasiRujukan permintaan={minta} onTutup={() => setMinta(null)} />
    </div>
  );
}
