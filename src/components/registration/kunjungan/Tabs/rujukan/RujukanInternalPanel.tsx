"use client";

// Rujukan internal — peserta dengan SEP aktif dirujuk ke poli lain di RS yang sama. SIMULASI:
// belum tersimpan ke server & tidak dikirim ke V-Claim (dulu tampil "berhasil" dengan nomor
// buatan tanpa keterangan) — kini diberi label jelas dan nomornya berawalan SIM. Poli tujuan =
// master Location Rawat_Jalan (cadangan: daftar SMF) sebagai chip radio + saring bila banyak,
// tanpa dropdown. Diagnosa = PilihDiagnosa (saran dari diagnosa klinis kunjungan).
// Komponen shadcn: Card · RadioGroup (PilihanRadio) · Input · Textarea · Button · Badge.

import { useEffect, useId, useMemo, useState } from "react";
import { ArrowRight, FlaskConical, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { BadgeNada, KARTU } from "@/components/bpjs/shared/vclaimUi";
import { PilihanRadio, SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import { listRuanganByType } from "@/lib/api/ruangan";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import type { KunjunganRecord } from "@/lib/data";
import type { PermintaanKonfirmasi } from "./KonfirmasiRujukan";
import { PilihDiagnosa } from "./PilihDiagnosa";
import { SMF_LIST, type IcdOption } from "./rujukanTypes";
import type { DxRef } from "./useRujukanLink";

const MAKS_CATATAN = 300;

interface Tercatat {
  no: string;
  tujuan: string;
  diagnosa: IcdOption;
  waktu: string;
}

function noSimulasi(urut: number): string {
  const d = new Date();
  const ymd = `${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  return `SIM-INT-${ymd}-${String(urut).padStart(3, "0")}`;
}

export function RujukanInternalPanel({
  kunjungan,
  noSep,
  primaryDx,
  terkunci,
  onMinta,
}: {
  kunjungan: KunjunganRecord;
  noSep: string | null;
  primaryDx: DxRef;
  terkunci: string | null;
  onMinta: (p: PermintaanKonfirmasi) => void;
}) {
  const id = useId();
  const poliAsal = kunjungan.poli || "—";
  const [poliMaster, setPoliMaster] = useState<string[] | null>(null);
  const [saring, setSaring] = useState("");
  const [tujuan, setTujuan] = useState("");
  const [diagnosa, setDiagnosa] = useState<IcdOption | null>(null);
  const [catatan, setCatatan] = useState("");
  const [galat, setGalat] = useState<{ tujuan?: string; dx?: string }>({});
  const [tercatat, setTercatat] = useState<Tercatat[]>([]);

  useEffect(() => {
    const ac = new AbortController();
    listRuanganByType("Rawat_Jalan", ac.signal)
      .then((rows) => setPoliMaster([...new Set(rows.map((r) => r.name))]))
      .catch(() => {
        if (!ac.signal.aborted) setPoliMaster([]);
      });
    return () => ac.abort();
  }, []);

  const semuaPoli = useMemo(() => {
    const sumber = poliMaster && poliMaster.length > 0 ? poliMaster : SMF_LIST;
    return sumber.filter((p) => p !== kunjungan.poli).sort((a, b) => a.localeCompare(b, "id"));
  }, [poliMaster, kunjungan.poli]);
  const s = saring.trim().toLowerCase();
  const poliTampil = s ? semuaPoli.filter((p) => p.toLowerCase().includes(s) || p === tujuan) : semuaPoli;

  const alasanKunci = terkunci ?? (!noSep ? "Terbitkan SEP kunjungan ini dulu — rujukan internal tertaut pada SEP aktif." : null);

  function ajukan() {
    const g: { tujuan?: string; dx?: string } = {};
    if (!tujuan) g.tujuan = "Pilih poli tujuan.";
    if (!diagnosa) g.dx = "Pilih diagnosa (ICD-10).";
    setGalat(g);
    if (g.tujuan) {
      document.getElementById(`${id}-tujuan`)?.querySelector<HTMLElement>('[role="radio"]')?.focus();
      return;
    }
    if (g.dx || !diagnosa) {
      document.getElementById(`${id}-dx`)?.focus();
      return;
    }
    const no = noSimulasi(tercatat.length + 1);
    const dx = diagnosa;
    onMinta({
      judul: "Catat rujukan internal?",
      deskripsi: "Pasien dirujuk ke poli lain di rumah sakit ini, tertaut pada SEP aktif.",
      baris: [
        ["SEP", noSep ?? "—"],
        ["Dari poli", poliAsal],
        ["Ke poli", tujuan],
        ["Diagnosa", `${dx.code} · ${dx.name}`],
        ...(catatan.trim() ? ([["Catatan", catatan.trim()]] as const) : []),
      ],
      dampak: (
        <>
          <span className="font-semibold">Mode simulasi.</span> Rujukan internal belum disimpan ke server dan tidak dikirim ke V-Claim; catatan hilang saat
          halaman dimuat ulang.
        </>
      ),
      nada: "amber",
      labelAksi: "Catat (simulasi)",
      jalankan: async () => {
        setTercatat((t) => [{ no, tujuan, diagnosa: dx, waktu: new Date().toISOString() }, ...t]);
        setTujuan("");
        setDiagnosa(null);
        setCatatan("");
        setSaring("");
      },
      sesudah: () => toast.success("Rujukan internal dicatat (simulasi)", `${no} · ke ${tujuan}`),
    });
  }

  return (
    <Card className={cn(KARTU, "gap-4 p-4")}>
      <div className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs">
        <span className="text-[11px] text-muted-foreground">Dari</span>
        <span className="rounded-md bg-white px-2 py-0.5 font-medium shadow-xs">{poliAsal}</span>
        <ArrowRight aria-hidden="true" className="size-3.5 text-slate-400" />
        <span className="sr-only">ke</span>
        <span className={cn("rounded-md px-2 py-0.5 font-medium", tujuan ? "bg-emerald-100 text-emerald-900" : "border border-dashed border-slate-300 text-muted-foreground")}>
          {tujuan || "Poli tujuan"}
        </span>
        <span className="ml-auto text-[11px] text-muted-foreground tabular-nums">SEP {noSep ?? "belum terbit"}</span>
        <BadgeNada tone="amber" className="gap-1">
          <FlaskConical aria-hidden="true" className="size-3" />
          Simulasi
        </BadgeNada>
      </div>

      <div className="flex flex-col gap-1.5">
        {semuaPoli.length > 12 && (
          <div className="flex flex-col gap-1">
            <label htmlFor={`${id}-saring`} className="sr-only">
              Saring poli tujuan
            </label>
            <Input
              id={`${id}-saring`}
              type="search"
              value={saring}
              onChange={(e) => setSaring(e.target.value)}
              placeholder="Saring poli…"
              autoComplete="off"
              className="h-8 max-w-64 rounded-lg border-0 bg-slate-100 text-base shadow-none focus-visible:bg-white md:text-xs"
            />
          </div>
        )}
        <PilihanRadio
          id={`${id}-tujuan`}
          label={poliMaster === null ? "Poli tujuan (memuat daftar poli…)" : "Poli tujuan"}
          opsi={poliTampil}
          value={tujuan}
          onChange={(v) => {
            setTujuan(v);
            if (v) setGalat((g) => ({ ...g, tujuan: undefined }));
          }}
          wajib
          galat={galat.tujuan}
          hint={poliMaster !== null && poliMaster.length === 0 ? "Master poli kosong / tak terjangkau — memakai daftar SMF cadangan." : undefined}
        />
        {s && poliTampil.length === 0 && <p className="text-[11px] text-muted-foreground">Tidak ada poli yang cocok dengan “{saring}”.</p>}
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="flex min-w-0 flex-col gap-1">
          <label htmlFor={`${id}-dx`} className="text-[11px] font-medium text-slate-600">
            Diagnosa<span aria-hidden="true" className="ml-0.5 text-rose-600">*</span>
          </label>
          <PilihDiagnosa
            id={`${id}-dx`}
            value={diagnosa}
            onChange={(v) => {
              setDiagnosa(v);
              if (v) setGalat((g) => ({ ...g, dx: undefined }));
            }}
            saran={primaryDx.kode ? [{ opsi: { code: primaryDx.kode, name: primaryDx.nama ?? primaryDx.kode }, sumber: "kunjungan ini" }] : []}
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
          <label htmlFor={`${id}-catatan`} className="text-[11px] font-medium text-slate-600">
            Alasan / pesan untuk poli tujuan
          </label>
          <Textarea
            id={`${id}-catatan`}
            value={catatan}
            onChange={(e) => setCatatan(e.target.value.slice(0, MAKS_CATATAN))}
            rows={2}
            placeholder="mis. Konsul jantung pra-operasi"
            aria-describedby={`${id}-catatan-n`}
            className="min-h-9 resize-none rounded-lg border-0 bg-slate-100 text-base shadow-none focus-visible:bg-white md:text-xs"
          />
          <p id={`${id}-catatan-n`} className="text-right text-[11px] text-muted-foreground tabular-nums">
            {catatan.length}/{MAKS_CATATAN}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-x-3 gap-y-2 border-t border-slate-100 pt-3">
        {alasanKunci && <p className="mr-auto text-[11px] text-muted-foreground">{alasanKunci}</p>}
        <Button type="button" size="xs" onClick={ajukan} disabled={!!alasanKunci} className={SENTUH}>
          <Send aria-hidden="true" />
          Catat rujukan internal
        </Button>
      </div>

      {tercatat.length > 0 && (
        <section aria-labelledby={`${id}-riwayat`} className="flex flex-col gap-1.5">
          <h4 id={`${id}-riwayat`} className="text-[11px] font-medium text-slate-600">
            Dicatat di sesi ini (simulasi)
          </h4>
          <ul className="flex flex-col gap-1">
            {tercatat.map((t) => (
              <li key={t.no} className="flex flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg bg-amber-50/60 px-3 py-1.5 text-xs">
                <span className="font-semibold tabular-nums">{t.no}</span>
                <span className="text-muted-foreground">→</span>
                <span className="font-medium">{t.tujuan}</span>
                <span className="text-[11px] text-muted-foreground">
                  · <span className="tabular-nums">{t.diagnosa.code}</span> {t.diagnosa.name}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Card>
  );
}
