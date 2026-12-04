"use client";

// Kartu koding INA-CBG (C-A10): kiri = acuan koding iDRG final (hanya-baca) dengan peta ke baris INA-CBG,
// kanan = daftar kode INA-CBG terurut (ICD-10 2010 · ICD-9-CM 2010) hasil import iDRG.
// • Kode IM yang tidak dikenal INA-CBG (E2101) disorot rose dan membawa saran pengganti di barisnya
//   (SaranGantiIm). Mengganti mempertahankan posisi, jumlah, dan kode iDRG asal.
// • Simpan boleh menyisakan kode IM (pekerjaan bisa dicicil); "Simpan & grouping" ditahan sampai habis.
// • Draf dipegang orkestrator; perubahan diumumkan lewat SATU `role="status"` tersembunyi.
// • Koding terkunci (INA-CBG final / tanpa izin) → daftar hanya-baca + alasan.
// Komponen shadcn: Card + BilahSimpan · NotasiKirim (Collapsible) · CariKode (Popover · Command).

import { useEffect, useId, useState } from "react";
import { AlertTriangle, ArrowRight, Code2, Lock } from "lucide-react";
import { Card } from "@/components/ui/card";
import type { KlaimDetailDTO, KodingItemDTO, ReferensiKodeDTO } from "@/lib/schemas/eklaim/klaim";
import { cn } from "@/lib/ui/utils";
import { angka, rp } from "../shared/klaimLabel";
import { BadgeNada, KARTU } from "../shared/klaimUi";
import BilahSimpan, { type ProsesKoding } from "./BilahSimpan";
import CariKode from "./CariKode";
import DaftarKode from "./DaftarKode";
import { LABEL_JENIS, barisDariReferensi, type BarisKode, type DraftKoding, type JenisKode } from "./kodingDraft";
import NotasiKirim from "./NotasiKirim";
import SaranGantiIm from "./SaranGantiIm";

const TANPA_TEMUAN = new Map<string, string[]>();

/** Nasib satu kode iDRG di koding INA-CBG. */
function petaIdrg(i: KodingItemDTO, draft: DraftKoding) {
  const t = draft[i.jenis].find((b) => b.sumberKlinis === i.kode);
  if (!t) return { nada: "slate" as const, teks: "Tidak dipakai" };
  if (t.kode !== i.kode) return { nada: "emerald" as const, teks: t.kode };
  if (t.tidakBerlakuInacbg) return { nada: "rose" as const, teks: "Perlu diganti" };
  return { nada: "sky" as const, teks: "Sama" };
}

function AcuanIdrg({ klaim, draft }: { klaim: KlaimDetailDTO; draft: DraftKoding }) {
  const id = useId();
  const kelompok = (jenis: JenisKode) => klaim.koding.filter((i) => i.sistem === "idrg" && i.jenis === jenis).sort((a, b) => a.urutan - b.urutan);
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <div className="flex flex-col gap-0.5">
        <h3 id={id} className="text-xs font-semibold">
          Acuan iDRG final
        </h3>
        <p className="text-[11px] text-muted-foreground tabular-nums">
          {klaim.idrg ? (
            <>
              {klaim.idrg.kode} · {rp(klaim.idrg.tarif)} — hanya-baca; ubah lewat re-edit iDRG
            </>
          ) : (
            "Belum ada hasil iDRG"
          )}
        </p>
      </div>
      {(["dx", "px"] as const).map((jenis) => {
        const item = kelompok(jenis);
        if (item.length === 0) return null;
        return (
          <div key={jenis} className="flex flex-col gap-1">
            <h4 className="text-[11px] font-medium text-muted-foreground">
              {LABEL_JENIS.idrg[jenis].jamak} · {LABEL_JENIS.idrg[jenis].sistem}
            </h4>
            <ul className="flex flex-col gap-1">
              {item.map((i) => {
                const p = petaIdrg(i, draft);
                return (
                  <li key={i.id} className="flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-md bg-white px-2.5 py-1.5 text-[11px] ring-1 ring-slate-100">
                    <span className="font-semibold text-slate-800 tabular-nums">{i.kode}</span>
                    <span className="min-w-0 flex-1 basis-32 truncate text-muted-foreground" title={i.deskripsi}>
                      {i.deskripsi}
                    </span>
                    <span className="flex shrink-0 items-center gap-1">
                      <ArrowRight aria-hidden="true" className="size-3 text-slate-400" />
                      <span className="sr-only">di INA-CBG: </span>
                      <BadgeNada tone={p.nada} className="tabular-nums">
                        {p.teks}
                      </BadgeNada>
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </section>
  );
}

export default function KodingInacbg({
  klaim,
  draft,
  dirty,
  bolehUbah,
  alasanKunci,
  proses,
  onDraft,
  onSimpan,
  onSimpanGrouping,
  onBatalkan,
}: {
  klaim: KlaimDetailDTO;
  draft: DraftKoding;
  dirty: boolean;
  bolehUbah: boolean;
  alasanKunci: string | null;
  proses: ProsesKoding;
  onDraft: (next: DraftKoding) => void;
  onSimpan: () => void;
  /** Absen = grouping lewat bilah simpan tidak tersedia (tanpa izin grouping). */
  onSimpanGrouping?: () => void;
  onBatalkan: () => void;
}) {
  const id = useId();
  const [pesan, setPesan] = useState("");
  const [baru, setBaru] = useState<string | null>(null);

  useEffect(() => {
    if (!baru) return;
    const t = window.setTimeout(() => setBaru(null), 2500);
    return () => window.clearTimeout(t);
  }, [baru]);

  const umumkan = (teks: string) => setPesan((p) => (p === teks ? `${teks} ` : teks));
  const sibuk = proses !== null;
  const nDx = draft.dx.length;
  const nPx = draft.px.length;
  const sisaIm = [...draft.dx, ...draft.px].filter((b) => b.tidakBerlakuInacbg).length;

  const tambah = (r: ReferensiKodeDTO) => {
    if (r.jenis === "dx" && draft.dx.some((x) => x.kode === r.kode)) {
      umumkan(`${r.kode} sudah ada di diagnosa`);
      return;
    }
    const b = barisDariReferensi(r, null);
    const next = [...draft[r.jenis], b];
    onDraft({ ...draft, [r.jenis]: next });
    setBaru(b.kunci);
    const utama = r.jenis === "dx" && next.length === 1;
    umumkan(`${r.kode} ditambahkan ke ${LABEL_JENIS.inacbg[r.jenis].tunggal}${utama ? " sebagai diagnosa utama" : `, urutan ${next.length}`}`);
  };

  const ganti = (lama: BarisKode, r: ReferensiKodeDTO) => {
    const jenis = lama.jenis;
    const pengganti: BarisKode = { ...barisDariReferensi(r, lama.sumberKlinis ?? lama.kode), kunci: lama.kunci, jumlah: lama.jumlah };
    const next = draft[jenis].map((b) => (b.kunci === lama.kunci ? pengganti : b));
    onDraft({ ...draft, [jenis]: next });
    setBaru(lama.kunci);
    const sisa = [...(jenis === "dx" ? next : draft.dx), ...(jenis === "px" ? next : draft.px)].filter((b) => b.tidakBerlakuInacbg).length;
    umumkan(`${lama.kode} diganti ${r.kode}${sisa > 0 ? `; ${sisa} kode IM tersisa` : "; semua kode IM sudah diganti"}`);
    // Saran pengganti hilang dari baris → fokus ke kontrol baris yang tetap ada.
    window.requestAnimationFrame(() => document.getElementById(`${id}-${jenis}-${lama.kunci}-hapus`)?.focus());
  };

  const kolomKode = (jenis: JenisKode) => {
    const label = LABEL_JENIS.inacbg[jenis];
    const idCari = `${id}-cari-${jenis}`;
    return (
      <section aria-labelledby={`${id}-${jenis}`} className="flex flex-col gap-2">
        <div className="flex items-baseline justify-between gap-2">
          <h4 id={`${id}-${jenis}`} className="text-xs font-semibold">
            {label.jamak} <span className="font-normal text-muted-foreground">· {label.sistem}</span>
          </h4>
          <span className="text-[11px] text-muted-foreground tabular-nums">{angka(draft[jenis].length)} kode</span>
        </div>
        {bolehUbah && <CariKode id={idCari} sistem="inacbg" jenis={jenis} daftar={draft[jenis]} nonaktif={sibuk} onPilih={tambah} />}
        <DaftarKode
          idBase={`${id}-${jenis}`}
          idCari={idCari}
          sistem="inacbg"
          jenis={jenis}
          baris={draft[jenis]}
          bolehUbah={bolehUbah && !sibuk}
          temuan={TANPA_TEMUAN}
          baru={baru}
          tambahan={
            bolehUbah
              ? (b) =>
                  b.tidakBerlakuInacbg ? (
                    <SaranGantiIm
                      id={`${id}-ganti-${b.kunci}`}
                      baris={b}
                      daftar={draft[jenis].filter((x) => x.kunci !== b.kunci)}
                      nonaktif={sibuk}
                      onGanti={(r) => ganti(b, r)}
                    />
                  ) : null
              : undefined
          }
          onUbah={(next, teks) => {
            onDraft({ ...draft, [jenis]: next });
            umumkan(teks);
          }}
        />
      </section>
    );
  };

  const penghalang = nDx === 0 ? "Grouping butuh minimal satu diagnosa." : sisaIm > 0 ? `Ganti ${angka(sisaIm)} kode IM dulu (E2101) sebelum grouping.` : null;

  return (
    <Card className={cn(KARTU, "relative")}>
      <section aria-labelledby={`${id}-judul`} className="flex flex-col">
        <header className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 pt-3.5 pb-3">
          <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-sky-100 text-sky-700">
            <Code2 className="size-3.5" />
          </span>
          <div className="min-w-0 flex-1 basis-56">
            <h2 id={`${id}-judul`} className="text-sm font-semibold">
              Koding INA-CBG
            </h2>
            <p className="text-[11px] text-muted-foreground tabular-nums">
              {angka(nDx)} diagnosa · {angka(nPx)} prosedur · hasil import iDRG final
            </p>
          </div>
          {sisaIm > 0 ? (
            <BadgeNada tone="rose" titik className="tabular-nums">
              {angka(sisaIm)} kode IM perlu diganti
            </BadgeNada>
          ) : (
            nDx > 0 && (
              <BadgeNada tone="emerald" titik>
                Semua kode berlaku INA-CBG
              </BadgeNada>
            )
          )}
        </header>

        {alasanKunci ? (
          <p className="mx-4 mb-3 flex items-start gap-2 rounded-lg bg-slate-50 px-3 py-2 text-[11px] text-slate-700">
            <Lock aria-hidden="true" className="mt-px size-3.5 shrink-0 text-slate-500" />
            {alasanKunci}
          </p>
        ) : (
          sisaIm > 0 && (
            <p className="mx-4 mb-3 flex items-start gap-2 rounded-lg bg-rose-50 px-3 py-2 text-[11px] text-rose-950">
              <AlertTriangle aria-hidden="true" className="mt-px size-3.5 shrink-0 text-rose-600" />
              <span>
                Kode ICD-10-IM / ICD-9-CM-IM tertentu tidak dikenal INA-CBG (E2101). Ganti di barisnya dengan kode ICD-10 2010 /
                ICD-9-CM 2010 — kode iDRG asal tetap tercatat. Simpan boleh dicicil; grouping menunggu semua diganti.
              </span>
            </p>
          )
        )}

        <div className="@container border-t border-slate-100">
          <div className="grid @3xl:grid-cols-[minmax(0,4fr)_minmax(0,7fr)]">
            <div className="border-b border-slate-100 bg-slate-50/60 px-4 py-3.5 @3xl:border-r @3xl:border-b-0">
              <AcuanIdrg klaim={klaim} draft={draft} />
            </div>
            <div className="flex flex-col gap-5 px-4 py-3.5">
              {kolomKode("dx")}
              {kolomKode("px")}
              <NotasiKirim draft={draft} />
            </div>
          </div>
        </div>

        <p role="status" className="sr-only">
          {pesan}
        </p>

        {bolehUbah && (
          <BilahSimpan
            dirty={dirty}
            proses={proses}
            labelTersimpan="Koding INA-CBG tersimpan di E-Klaim"
            penghalangGrouping={penghalang}
            onBatalkan={onBatalkan}
            onSimpan={onSimpan}
            onSimpanGrouping={onSimpanGrouping}
          />
        )}
      </section>
    </Card>
  );
}
