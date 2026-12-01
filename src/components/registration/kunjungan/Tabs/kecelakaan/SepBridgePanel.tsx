"use client";

// Jembatan Data Kecelakaan → SEP (peserta BPJS Kesehatan, KLL / kecelakaan kerja). Menyalin data
// TERSIMPAN ke blok jaminan SEP aktif: jenis kasus (lakaLantas), badan penjamin, No. LP, tanggal
// kejadian, kronologi, suplesi (POST /kunjungan/:id/kecelakaan/sync-sep). Sekarang lewat dialog
// konfirmasi (menimpa data SEP) dan hanya bila tak ada perubahan yang belum disimpan.
// Kode wilayah kejadian (lokasiLaka) belum dikirim — referensi wilayah BPJS ≠ Kemendagri.

import { useEffect, useId, useState } from "react";
import { ArrowRight, Link2, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { BadgeNada, KARTU } from "@/components/bpjs/shared/vclaimUi";
import { MEDAN_INPUT, PilihanRadio, SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import { listSuplesiKandidat, syncKecelakaanToSep, type SepJaminanSyncDTO, type SuplesiKandidatDTO } from "@/lib/api/kecelakaan";
import { toast } from "@/lib/ui/toastStore";
import { KonfirmasiRujukan, type PermintaanKonfirmasi } from "../rujukan/KonfirmasiRujukan";
import { LAKA_LABEL, MAKS, PENJAMIN_LABEL, deriveLaka, type KecelakaanDraft, type SetDraft } from "./kecelakaanTypes";
import { fmtTanggalPanjang } from "./kecelakaanWaktu";

export function SepBridgePanel({
  kunjunganId, noSep, draft, setDraft, terkunci, alasanNonaktif, onBukaUpdateSep,
}: {
  kunjunganId: string;
  noSep: string | null;
  draft: KecelakaanDraft;
  setDraft: SetDraft;
  /** Kunjungan dibatalkan / tanpa izin → isian suplesi hanya-baca. */
  terkunci: boolean;
  /** Alasan tombol sinkron dinonaktifkan (belum disimpan, ada perubahan, terkunci). */
  alasanNonaktif: string | null;
  onBukaUpdateSep?: () => void;
}) {
  const id = useId();
  const [kandidat, setKandidat] = useState<SuplesiKandidatDTO[]>([]);
  const [hasil, setHasil] = useState<SepJaminanSyncDTO | null>(null);
  const [minta, setMinta] = useState<PermintaanKonfirmasi | null>(null);

  // Kandidat No. SEP suplesi = SEP kecelakaan terbit milik pasien (lintas kunjungan).
  useEffect(() => {
    const ac = new AbortController();
    listSuplesiKandidat(kunjunganId, ac.signal)
      .then(setKandidat)
      .catch(() => {
        /* isian manual tetap tersedia */
      });
    return () => ac.abort();
  }, [kunjunganId]);

  const kk = draft.jenis === "kerja";
  const laka = deriveLaka(draft.jenis, draft.lingkupKerja, draft.kendaraan.length);
  const penjamin = laka.penjamin ? PENJAMIN_LABEL[laka.penjamin] : "—";

  const ajukan = () =>
    setMinta({
      judul: kk ? "Sinkronkan penetapan penjaminan ke SEP?" : "Sinkronkan jaminan kecelakaan ke SEP?",
      deskripsi: "Data jaminan kecelakaan pada SEP diganti dengan data tersimpan di tab ini.",
      baris: [
        ["SEP", noSep ?? "SEP aktif kunjungan"],
        ["Jenis kasus", LAKA_LABEL[laka.lakaLantas]],
        ["Badan penjamin", penjamin],
        ["No. LP", draft.noLapPol || "—"],
        ["Tanggal kejadian", draft.tanggal ? fmtTanggalPanjang(draft.tanggal) : "—"],
        ["Suplesi", draft.suplesi ? draft.noSepSuplesi || "ya" : "tidak"],
      ],
      dampak: "Isian jaminan sebelumnya di SEP ditimpa. Kode wilayah kejadian belum dikirim (menunggu referensi wilayah BPJS).",
      nada: "amber",
      labelAksi: "Sinkronkan",
      ikonAksi: ShieldCheck,
      labelSibuk: "Menyinkronkan…",
      jalankan: async () => {
        const { data } = await syncKecelakaanToSep(kunjunganId);
        setHasil(data);
      },
      sesudah: () => toast.success("Jaminan kecelakaan tersinkron ke SEP", noSep ?? undefined),
    });

  return (
    <Card className={`${KARTU} gap-3 rounded-xl p-4 shadow-xs`}>
      <div className="flex flex-wrap items-center gap-2">
        <Link2 aria-hidden="true" className="size-3.5 text-slate-500" />
        <h3 className="text-sm font-semibold text-slate-900">Jaminan di SEP</h3>
        <BadgeNada tone={noSep ? "emerald" : "slate"} className="ml-auto tabular-nums">
          {noSep ?? "SEP belum terbit"}
        </BadgeNada>
      </div>

      {kk && (
        <p className="text-[11px] leading-relaxed text-slate-600">
          Pada kecelakaan kerja SEP hanya <span className="font-semibold">jejak penetapan penjamin</span> (PMK 141/2018) —
          penjamin biaya tetap BPJS TK lewat e-PLKK; bila ditolak, SEP JKN menjadi pengaman.
        </p>
      )}

      <fieldset disabled={terkunci} className="m-0 flex min-w-0 flex-col gap-2 rounded-lg border-0 bg-slate-50 p-3 ring-1 ring-slate-200/70 ring-inset">
        <legend className="sr-only">Suplesi</legend>
        <div className="flex items-start gap-2.5">
          <Switch
            id={`${id}-suplesi`}
            checked={draft.suplesi}
            onCheckedChange={(v) => setDraft((d) => ({ ...d, suplesi: v }))}
            aria-describedby={`${id}-suplesi-ket`}
            className="mt-0.5 focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-1 data-[state=unchecked]:bg-slate-500"
          />
          <div className="min-w-0">
            <label htmlFor={`${id}-suplesi`} className="text-xs font-medium text-slate-900">Perawatan lanjutan (suplesi)</label>
            <p id={`${id}-suplesi-ket`} className="text-[11px] text-muted-foreground">
              Kelanjutan perawatan kecelakaan yang sama — tautkan ke SEP awal.
            </p>
          </div>
        </div>
        {draft.suplesi && (
          <div className="flex flex-col gap-2 pt-1">
            {kandidat.length > 0 && (
              <PilihanRadio
                id={`${id}-kandidat`}
                label="SEP kecelakaan sebelumnya"
                opsi={kandidat.map((k) => ({ value: k.noSep, label: k.noSep, ket: fmtTanggalPanjang(k.tglSep.slice(0, 10)) }))}
                value={draft.noSepSuplesi}
                onChange={(v) => setDraft((d) => ({ ...d, noSepSuplesi: v }))}
                varian="ikon"
              />
            )}
            <div className="flex min-w-0 flex-col gap-1">
              <label htmlFor={`${id}-nosep`} className="text-[11px] font-medium text-slate-600">
                {kandidat.length ? "Atau ketik No. SEP awal" : "No. SEP awal"}
              </label>
              <Input
                id={`${id}-nosep`}
                value={draft.noSepSuplesi}
                onChange={(e) => setDraft((d) => ({ ...d, noSepSuplesi: e.target.value.trim().toUpperCase() }))}
                placeholder="mis. 0301R0011226V000123"
                maxLength={MAKS.noSepSuplesi}
                autoComplete="off"
                spellCheck={false}
                className={`${MEDAN_INPUT} bg-white tabular-nums`}
              />
            </div>
          </div>
        )}
      </fieldset>

      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-[11px]">
        <dt className="text-muted-foreground">Jenis kasus</dt>
        <dd className="text-slate-800">{LAKA_LABEL[laka.lakaLantas]}</dd>
        <dt className="text-muted-foreground">Penjamin</dt>
        <dd className="text-slate-800">
          {penjamin} <span className="text-muted-foreground tabular-nums">(kode {laka.penjamin ?? "—"})</span>
        </dd>
      </dl>

      {hasil && (
        <div role="status" className="flex flex-col gap-1 rounded-lg bg-emerald-50 px-3 py-2 text-[11px] text-emerald-900 ring-1 ring-emerald-200 ring-inset">
          <p className="flex items-center gap-1.5 font-semibold">
            <ShieldCheck aria-hidden="true" className="size-3.5" />
            Tersinkron ke SEP <span className="tabular-nums">{hasil.noSep ?? "aktif"}</span>
          </p>
          <p>
            {LAKA_LABEL[hasil.lakaLantas]}
            {hasil.penjamin && ` · ${PENJAMIN_LABEL[hasil.penjamin] ?? hasil.penjamin}`}
            {hasil.suplesi && ` · suplesi ${hasil.noSepSuplesi || ""}`}
          </p>
          {onBukaUpdateSep && (
            <Button type="button" variant="link" size="xs" onClick={onBukaUpdateSep} className="h-6 w-fit px-0 text-emerald-800">
              Buka Update SEP
              <ArrowRight aria-hidden="true" />
            </Button>
          )}
        </div>
      )}

      <div className="flex flex-col gap-1">
        <Button
          type="button"
          variant="outline"
          size="xs"
          onClick={ajukan}
          disabled={!!alasanNonaktif}
          aria-describedby={alasanNonaktif ? `${id}-alasan` : undefined}
          className={`${SENTUH} w-fit`}
        >
          <ShieldCheck aria-hidden="true" />
          {kk ? "Sinkronkan penjaminan ke SEP" : "Sinkronkan ke SEP"}
        </Button>
        {alasanNonaktif && (
          <p id={`${id}-alasan`} className="text-[11px] text-muted-foreground">{alasanNonaktif}</p>
        )}
      </div>

      <KonfirmasiRujukan permintaan={minta} onTutup={() => setMinta(null)} />
    </Card>
  );
}
