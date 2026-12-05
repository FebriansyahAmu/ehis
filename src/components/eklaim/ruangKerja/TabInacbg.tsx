"use client";

// Tab "Koding INA-CBG" ruang kerja klaim (C-A09 import · C-A10 koding · C-A07 grouping · C-A11 final/re-edit).
// Keadaan tab mengikuti tahap klaim:
// • iDRG belum final → keadaan kosong + arah ke tab Koding iDRG (INA-CBG memakai koding iDRG final).
// • iDRG final → ajakan import (idrg_to_inacbg_import): kode yang akan disalin ditampilkan dulu.
// • Sesudah import → hasil grouping INA-CBG di atas + kartu koding (ganti kode IM E2101) + dialog special
//   CMG · final · re-edit INA-CBG.
// • Tarif INA-CBG = dasar pembayaran; toast hasil grouping menyebut selisih terhadap tarif RS.
// • Izin dipisah (pola TabIdrg): `izinUbah` = simpan koding (eklaim.koding) · `kunciGrouping` = import, grouping,
//   special CMG, final, re-edit (eklaim.grouping; null = boleh).
// Komponen shadcn: Card · Button · Empty · Spinner + kartu/dialog di folder ini.

import { useEffect, useId, useState } from "react";
import { ArrowDownToLine, Code2, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { Spinner } from "@/components/ui/spinner";
import { groupingKlaim, importInacbg, simpanKodingInacbg } from "@/lib/api/eklaim/klaim";
import type { KlaimDetailDTO } from "@/lib/schemas/eklaim/klaim";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import { angka, rp } from "../shared/klaimLabel";
import { KARTU, pesanGalat } from "../shared/klaimUi";
import FinalInacbgDialog from "./FinalInacbgDialog";
import HasilGrouping from "./HasilGrouping";
import { TAHAP_KODING, keInput, opsiMenunggu } from "./kodingDraft";
import KodingInacbg from "./KodingInacbg";
import PilihOpsiGroupingDialog from "./PilihOpsiGroupingDialog";
import ReeditDialog from "./ReeditDialog";
import { usePintasanSimpan, type DraftKodingState } from "./useDraftKoding";

type Proses = "simpan" | "simpan_grouping" | "grouping" | "import" | null;
type JenisDialog = "opsi" | "final" | "reedit" | null;
const SOROT_MS = 2_400;
const SEBELUM_IMPORT = ["Draft", "IdrgGrouped"] as const;

function selisihTeks(tarif: number, tarifRs: number) {
  const s = tarif - tarifRs;
  return `${s >= 0 ? "surplus" : "defisit"} ${rp(Math.abs(s))} terhadap tarif RS`;
}

function AjakanImport({
  klaim,
  kunciImport,
  proses,
  onImport,
}: {
  klaim: KlaimDetailDTO;
  /** Mengapa import tidak bisa dijalankan di sini (null = boleh). */
  kunciImport: string | null;
  proses: boolean;
  onImport: () => void;
}) {
  const id = useId();
  const kode = klaim.koding.filter((i) => i.sistem === "idrg").sort((a, b) => (a.jenis === b.jenis ? a.urutan - b.urutan : a.jenis === "dx" ? -1 : 1));
  return (
    <Card className={KARTU}>
      <section aria-labelledby={id} className="flex flex-col gap-3 px-4 py-4">
        <header className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-700">
            <ArrowDownToLine className="size-4" />
          </span>
          <div className="min-w-0 flex-1 basis-56">
            <h2 id={id} className="text-sm font-semibold">
              Import koding iDRG ke INA-CBG
            </h2>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              iDRG final {klaim.idrg?.kode} · {klaim.idrg ? rp(klaim.idrg.tarif) : "—"} — tarif yang dibayar ditentukan grouping INA-CBG
            </p>
          </div>
        </header>
        <p className="text-xs text-foreground/80">
          {angka(kode.length)} kode iDRG disalin apa adanya ke koding INA-CBG. Kode ICD-10-IM / ICD-9-CM-IM yang tidak dikenal
          INA-CBG ditandai <span className="font-medium text-rose-800">E2101</span> dan perlu diganti sebelum grouping — sisanya
          tinggal di-grouping.
        </p>
        <ul aria-label="Kode yang akan diimpor" className="flex flex-wrap gap-1.5">
          {kode.map((i) => (
            <li
              key={i.id}
              title={i.deskripsi}
              className={cn(
                "rounded-md px-2 py-0.5 text-[11px] font-medium tabular-nums ring-1",
                i.jenis === "dx" && i.urutan === 1 ? "bg-teal-50 text-teal-900 ring-teal-200" : "bg-slate-50 text-slate-700 ring-slate-200",
              )}
            >
              {i.kode}
              {i.jenis === "px" && i.jumlah > 1 && <span className="text-muted-foreground">+{i.jumlah}</span>}
              <span className="sr-only">
                {" "}
                {i.jenis === "dx" ? (i.urutan === 1 ? "diagnosa utama" : "diagnosa") : "prosedur"}
              </span>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-3">
          {kunciImport !== null && <span className="mr-auto text-[11px] text-muted-foreground">{kunciImport}</span>}
          {kunciImport === null && (
            <Button type="button" size="sm" onClick={() => !proses && onImport()} aria-disabled={proses || undefined} className="h-7 text-xs aria-disabled:cursor-wait">
              {proses ? <Spinner className="size-3" aria-hidden="true" /> : <ArrowDownToLine aria-hidden="true" className="size-3.5" />}
              {proses ? "Mengimpor…" : "Import ke INA-CBG"}
            </Button>
          )}
        </div>
      </section>
    </Card>
  );
}

export default function TabInacbg({
  klaim,
  draf,
  izinUbah,
  kunciGrouping,
  modeContoh,
  aktif,
  sibukLuar,
  onKlaim,
  onKeIdrg,
  umumkan,
}: {
  klaim: KlaimDetailDTO;
  draf: DraftKodingState;
  izinUbah: boolean;
  /** Mengapa import/grouping/final/re-edit tidak bisa dijalankan (null = boleh). */
  kunciGrouping: string | null;
  modeContoh: boolean;
  aktif: boolean;
  sibukLuar: boolean;
  onKlaim: (k: KlaimDetailDTO) => void;
  onKeIdrg: () => void;
  umumkan: (teks: string) => void;
}) {
  const idKoding = useId();
  const [proses, setProses] = useState<Proses>(null);
  const [dialog, setDialog] = useState<JenisDialog>(null);
  const [sorot, setSorot] = useState<{ jenis: "grouping" | "final"; ke: number } | null>(null);

  useEffect(() => {
    if (!sorot) return;
    const t = window.setTimeout(() => setSorot(null), SOROT_MS);
    return () => window.clearTimeout(t);
  }, [sorot]);

  const tahapKoding = TAHAP_KODING.inacbg.includes(klaim.tahap);
  const bolehUbah = izinUbah && tahapKoding;
  const izinGrouping = kunciGrouping === null;
  const sisaIm = [...draf.draft.dx, ...draf.draft.px].filter((b) => b.tidakBerlakuInacbg).length;
  const tandai = (jenis: "grouping" | "final") => setSorot((p) => ({ jenis, ke: (p?.ke ?? 0) + 1 }));

  const setelahGrouping = (k: KlaimDetailDTO) => {
    tandai("grouping");
    const h = k.inacbg;
    if (!h) return;
    if (!h.valid) {
      toast.error("Hasil INA-CBG tidak bisa di-grouping", `${h.kode} — perbaiki koding INA-CBG, lalu grouping ulang`);
      umumkan(`Grouping INA-CBG selesai: ${h.kode}, tidak bisa di-grouping`);
    } else if (opsiMenunggu(k, "inacbg")) {
      toast.info("Grouping selesai — ada opsi special CMG", `${h.kode} · ${rp(h.tarif)}. Putuskan special CMG sebelum final.`);
      umumkan(`Grouping INA-CBG selesai: ${h.kode}, ${rp(h.tarif)}. Ada opsi special CMG.`);
      setDialog("opsi");
    } else {
      toast.success("Grouping INA-CBG selesai", `${h.kode} · ${rp(h.tarif)} · ${selisihTeks(h.tarif, k.tarifRsBruto)}`);
      umumkan(`Grouping INA-CBG selesai: ${h.kode}, ${rp(h.tarif)}, ${selisihTeks(h.tarif, k.tarifRsBruto)}`);
    }
  };

  const impor = async () => {
    if (proses || sibukLuar || !izinGrouping) return;
    setProses("import");
    try {
      const k = await importInacbg(klaim.id, { expectedVersion: klaim.version });
      onKlaim(k);
      const im = k.koding.filter((i) => i.sistem === "inacbg" && i.imTidakBerlaku).map((i) => i.kode);
      if (im.length > 0) {
        toast.info(`Import selesai — ${angka(im.length)} kode IM perlu diganti`, `${im.join(", ")} tidak dikenal INA-CBG (E2101)`);
        umumkan(`Import selesai. ${im.length} kode IM perlu diganti: ${im.join(", ")}`);
      } else {
        toast.success("Import selesai", "Semua kode berlaku di INA-CBG — tinggal grouping");
        umumkan("Import selesai. Semua kode berlaku di INA-CBG.");
      }
      // Tombol import hilang → fokus ke kartu koding INA-CBG.
      window.requestAnimationFrame(() => document.getElementById(idKoding)?.focus());
    } catch (e) {
      toast.error("Import ke INA-CBG gagal", pesanGalat(e));
    } finally {
      setProses(null);
    }
  };

  const simpan = async (lanjutGrouping: boolean) => {
    if (proses || sibukLuar || !bolehUbah) return;
    if (lanjutGrouping && (!izinGrouping || draf.draft.dx.length === 0 || sisaIm > 0)) return;
    setProses(lanjutGrouping ? "simpan_grouping" : "simpan");
    try {
      let k = await simpanKodingInacbg(klaim.id, keInput(draf.draft, klaim.version));
      onKlaim(k);
      draf.selaras(k);
      if (lanjutGrouping) {
        k = await groupingKlaim(k.id, { sistem: "inacbg", stage: 1, pilihan: [], expectedVersion: k.version });
        onKlaim(k);
        setelahGrouping(k);
      } else {
        const gugur = klaim.tahap === "InacbgGrouped" && k.tahap === "InacbgKoding";
        const sisa = k.koding.filter((i) => i.sistem === "inacbg" && i.imTidakBerlaku).length;
        toast.success(
          "Koding INA-CBG disimpan",
          gugur
            ? "Koding berubah — hasil grouping INA-CBG sebelumnya gugur, jalankan grouping lagi"
            : sisa > 0
              ? `${angka(sisa)} kode IM masih perlu diganti sebelum grouping`
              : `${draf.draft.dx.length} diagnosa · ${draf.draft.px.length} prosedur`,
        );
        umumkan("Koding INA-CBG disimpan");
      }
    } catch (e) {
      toast.error(lanjutGrouping ? "Simpan & grouping gagal" : "Koding INA-CBG gagal disimpan", pesanGalat(e));
    } finally {
      setProses(null);
    }
  };

  const grouping = async () => {
    if (proses || sibukLuar || !izinGrouping) return;
    setProses("grouping");
    try {
      const k = await groupingKlaim(klaim.id, { sistem: "inacbg", stage: 1, pilihan: [], expectedVersion: klaim.version });
      onKlaim(k);
      setelahGrouping(k);
    } catch (e) {
      toast.error("Grouping INA-CBG gagal", pesanGalat(e));
    } finally {
      setProses(null);
    }
  };

  usePintasanSimpan(aktif, () => {
    if (draf.dirty) void simpan(false);
  });

  if ((SEBELUM_IMPORT as readonly string[]).includes(klaim.tahap)) {
    return (
      <Empty className="rounded-xl bg-white py-12 ring-1 ring-slate-200/70">
        <EmptyHeader>
          <EmptyMedia variant="icon">
            <Lock aria-hidden="true" />
          </EmptyMedia>
          <EmptyTitle className="text-sm">Koding INA-CBG terbuka sesudah final iDRG</EmptyTitle>
          <EmptyDescription className="text-xs">
            INA-CBG memakai koding iDRG final sebagai dasar (import). Selesaikan grouping dan final iDRG dulu.
          </EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button type="button" size="sm" variant="outline" onClick={onKeIdrg}>
            <Code2 aria-hidden="true" />
            Buka tab Koding iDRG
          </Button>
        </EmptyContent>
      </Empty>
    );
  }

  if (klaim.tahap === "IdrgFinal") {
    return <AjakanImport klaim={klaim} kunciImport={kunciGrouping} proses={proses === "import"} onImport={() => void impor()} />;
  }

  const alasanKunci = !izinUbah
    ? "Tanpa izin mengubah klaim — koding hanya bisa dilihat."
    : klaim.tahap === "InacbgFinal"
      ? "INA-CBG sudah final — koding terkunci. Re-edit INA-CBG (kartu di atas) untuk mengubah koding."
      : !tahapKoding
        ? "Klaim sudah final — koding terkunci. Buka final klaim (kartu di atas) untuk mengubahnya."
        : null;

  return (
    <div className="flex min-w-0 flex-col gap-4">
      <HasilGrouping
        sistem="inacbg"
        klaim={klaim}
        dirty={draf.dirty}
        temuan={[]}
        izinUbah={izinGrouping}
        catatanKunci={kunciGrouping}
        proses={proses === "import" ? null : (proses ?? (sibukLuar ? "kirim_ulang" : null))}
        sorot={sorot?.jenis ?? null}
        onGrouping={() => void grouping()}
        onOpsi={() => setDialog("opsi")}
        onFinal={() => setDialog("final")}
        onReedit={() => setDialog("reedit")}
      />
      <div id={idKoding} tabIndex={-1} aria-label="Koding INA-CBG" className="rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-teal-600">
        <KodingInacbg
          klaim={klaim}
          draft={draf.draft}
          dirty={draf.dirty}
          bolehUbah={bolehUbah}
          alasanKunci={alasanKunci}
          proses={proses === "simpan" || proses === "simpan_grouping" ? proses : null}
          onDraft={draf.ubah}
          onSimpan={() => void simpan(false)}
          onSimpanGrouping={izinGrouping ? () => void simpan(true) : undefined}
          onBatalkan={() => {
            draf.batalkan();
            umumkan("Perubahan koding INA-CBG dibatalkan");
          }}
        />
      </div>

      <PilihOpsiGroupingDialog
        sistem="inacbg"
        klaim={dialog === "opsi" ? klaim : null}
        modeContoh={modeContoh}
        onTutup={() => setDialog(null)}
        onBerhasil={(k, pilihan) => {
          setDialog(null);
          onKlaim(k);
          tandai("grouping");
          const t = k.inacbg ? rp(k.inacbg.tarif) : "";
          toast.success(pilihan.length ? "Special CMG disimpan" : "Semua special CMG ditolak", `Tarif INA-CBG kini ${t}`);
          umumkan(`Keputusan special CMG disimpan. Tarif INA-CBG ${t}`);
        }}
      />
      <FinalInacbgDialog
        klaim={dialog === "final" ? klaim : null}
        modeContoh={modeContoh}
        onTutup={() => setDialog(null)}
        onBerhasil={(k) => {
          setDialog(null);
          onKlaim(k);
          tandai("final");
          toast.success("INA-CBG final", `${k.inacbg?.kode ?? ""} · ${k.inacbg ? rp(k.inacbg.tarif) : ""} terkunci — lanjut final klaim`);
          umumkan("INA-CBG final, koding terkunci");
        }}
      />
      <ReeditDialog
        sistem="inacbg"
        klaim={dialog === "reedit" ? klaim : null}
        modeContoh={modeContoh}
        onTutup={() => setDialog(null)}
        onBerhasil={(k) => {
          setDialog(null);
          onKlaim(k);
          toast.info("INA-CBG dibuka kembali", "Koding & hasil tetap — ubah bila perlu, lalu final INA-CBG lagi");
          umumkan("INA-CBG dibuka kembali, koding bisa diubah");
        }}
      />
    </div>
  );
}
