"use client";

// Kirim klaim final ke pusat data Kemenkes & BPJS lewat antrean kirim (EG-33, EKL-FR-E3/E4) — satu klaim
// atau beberapa sekaligus dari kelompok "Siap kirim". Mengirim = tindakan ke sistem luar dan tidak
// bisa ditarik dari EHIS, jadi dialog menyebut klaim apa saja, kode INA-CBG, dan nilai yang dikirim.
// • Satu klaim (C-A13): dikirim langsung; server/pusat data tidak terjangkau → "Masuk antrean" (dicoba
//   lagi otomatis), bukan galat. Galat lain (mis. klaim belum final di E-Klaim) → "Kirim ulang".
// • Beberapa klaim (C-A14): daftar centang (checkbox native + accent-color, label membungkus baris →
//   target sentuh ≥ 44 px; "Pilih semua" bisa setengah tercentang). Semua masuk antrean server sekaligus
//   lalu dikirim di latar — dialog boleh ditutup; kemajuan terlihat di kartu Antrean kirim. Klaim yang
//   tidak memenuhi syarat dilewati beserta alasannya.
// • Status tiap baris diumumkan lewat satu role="status". Selama permintaan berjalan dialog tidak bisa ditutup.
// Komponen shadcn: Dialog · Button · Spinner.

import { useEffect, useId, useRef, useState } from "react";
import { CheckCircle2, Clock, MinusCircle, Send, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Spinner } from "@/components/ui/spinner";
import { kirimKlaim, kirimKolektif } from "@/lib/api/eklaim/klaim";
import type { KlaimListItemDTO } from "@/lib/schemas/eklaim/klaim";
import { cn } from "@/lib/ui/utils";
import { angka, rp } from "../shared/klaimLabel";
import { JenisRawatBadge, pesanGalat } from "../shared/klaimUi";

type StatusKirim =
  | { s: "menunggu" }
  | { s: "proses" }
  | { s: "ok" }
  | { s: "antre"; pesan: string }
  | { s: "dilewati"; pesan: string }
  | { s: "gagal"; pesan: string };

/** Hasil kirim untuk halaman: terkirim langsung vs masuk antrean. */
export interface HasilKirim {
  terkirim: string[];
  antre: string[];
}

const tarifInacbg = (k: KlaimListItemDTO) => (k.inacbg?.valid ? k.inacbg.tarif : 0);

function PilihSemua({ total, dipilih, onUbah, disabled }: { total: number; dipilih: number; onUbah: (semua: boolean) => void; disabled: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = dipilih > 0 && dipilih < total;
  }, [dipilih, total]);
  return (
    <label className="flex min-h-9 cursor-pointer items-center gap-2.5 px-3 text-xs font-medium has-disabled:cursor-not-allowed">
      <input
        ref={ref}
        type="checkbox"
        checked={dipilih === total}
        disabled={disabled}
        onChange={(e) => onUbah(e.target.checked)}
        className="size-3.5 cursor-pointer accent-teal-700 disabled:cursor-not-allowed disabled:opacity-50"
      />
      Pilih semua
      <span className="ml-auto font-normal text-muted-foreground tabular-nums">
        {angka(dipilih)} dari {angka(total)} dipilih
      </span>
    </label>
  );
}

function IkonStatus({ st }: { st: StatusKirim | undefined }) {
  if (!st || st.s === "menunggu") return null;
  if (st.s === "proses") return <Spinner className="size-3.5 text-teal-700" aria-hidden="true" />;
  if (st.s === "ok") return <CheckCircle2 aria-hidden="true" className="size-4 text-emerald-600" />;
  if (st.s === "antre") return <Clock aria-hidden="true" className="size-4 text-amber-600" />;
  if (st.s === "dilewati") return <MinusCircle aria-hidden="true" className="size-4 text-slate-500" />;
  return <XCircle aria-hidden="true" className="size-4 text-rose-600" />;
}

function IsiKirim({
  daftar,
  modeContoh,
  berjalan,
  setBerjalan,
  onTutup,
  onTerkirim,
}: {
  daftar: KlaimListItemDTO[];
  modeContoh: boolean;
  /** Dipegang induk supaya dialog tidak bisa ditutup (Esc / klik luar) selama mengirim. */
  berjalan: boolean;
  setBerjalan: (b: boolean) => void;
  onTutup: () => void;
  onTerkirim: (hasil: HasilKirim) => void;
}) {
  const id = useId();
  const banyak = daftar.length > 1;
  const [dipilih, setDipilih] = useState<Set<string>>(() => new Set(daftar.map((k) => k.id)));
  const [status, setStatus] = useState<Record<string, StatusKirim>>({});
  const [pengumuman, setPengumuman] = useState("");

  const nOk = Object.values(status).filter((s) => s.s === "ok").length;
  const nAntre = Object.values(status).filter((s) => s.s === "antre").length;
  const gagal = daftar.filter((k) => status[k.id]?.s === "gagal");
  const sudahJalan = Object.keys(status).length > 0;
  const terpilih = daftar.filter((k) => dipilih.has(k.id) && status[k.id]?.s !== "ok" && status[k.id]?.s !== "antre");
  const total = terpilih.reduce((s, k) => s + tarifInacbg(k), 0);

  const ubah = (kid: string, on: boolean) =>
    setDipilih((p) => {
      const n = new Set(p);
      if (on) n.add(kid);
      else n.delete(kid);
      return n;
    });

  /** Satu klaim: kirim langsung; server tidak terjangkau → masuk antrean (bukan galat). */
  const kirimSatu = async (k: KlaimListItemDTO) => {
    setStatus((p) => ({ ...p, [k.id]: { s: "proses" } }));
    try {
      const d = await kirimKlaim(k.id, k.version);
      if (d.kirim.status === "terkirim") {
        setStatus((p) => ({ ...p, [k.id]: { s: "ok" } }));
        setPengumuman("Klaim terkirim ke pusat data.");
        onTerkirim({ terkirim: [k.id], antre: [] });
      } else {
        const pesan = d.kirim.keterangan ?? "Dicoba lagi otomatis.";
        setStatus((p) => ({ ...p, [k.id]: { s: "antre", pesan } }));
        setPengumuman(`Klaim masuk antrean kirim. ${pesan}`);
        onTerkirim({ terkirim: d.tahap === "Terkirim" ? [k.id] : [], antre: [k.id] });
      }
    } catch (e) {
      const pesan = pesanGalat(e);
      setStatus((p) => ({ ...p, [k.id]: { s: "gagal", pesan } }));
      setPengumuman(`Klaim gagal dikirim. ${pesan}`);
    }
  };

  /** Beberapa klaim: semua masuk antrean server sekaligus (C-A14), dikirim di latar. */
  const kirimBanyak = async (target: KlaimListItemDTO[]) => {
    setStatus((p) => ({ ...p, ...Object.fromEntries(target.map((k) => [k.id, { s: "proses" } as StatusKirim])) }));
    try {
      const h = await kirimKolektif(target.map((k) => ({ id: k.id, version: k.version })));
      const lewat = new Map(h.dilewati.map((d) => [d.klaimId, d.alasan]));
      const masuk = target.filter((k) => !lewat.has(k.id)).map((k) => k.id);
      setStatus((p) => ({
        ...p,
        ...Object.fromEntries(
          target.map((k) => {
            const alasan = lewat.get(k.id);
            const st: StatusKirim = alasan
              ? { s: "dilewati", pesan: alasan }
              : modeContoh
                ? { s: "ok" }
                : { s: "antre", pesan: "Masuk antrean — dikirim otomatis di latar" };
            return [k.id, st];
          }),
        ),
      }));
      setPengumuman(
        `${angka(masuk.length)} klaim ${modeContoh ? "terkirim" : "masuk antrean kirim"}` +
          (h.dilewati.length > 0 ? `, ${angka(h.dilewati.length)} dilewati. Alasan ada di tiap baris.` : "."),
      );
      if (masuk.length > 0) onTerkirim(modeContoh ? { terkirim: masuk, antre: [] } : { terkirim: [], antre: masuk });
    } catch (e) {
      const pesan = pesanGalat(e);
      setStatus((p) => ({ ...p, ...Object.fromEntries(target.map((k) => [k.id, { s: "gagal", pesan } as StatusKirim])) }));
      setPengumuman(`Klaim gagal dimasukkan ke antrean. ${pesan}`);
    }
  };

  const kirim = async (target: KlaimListItemDTO[]) => {
    if (berjalan || target.length === 0) return;
    setBerjalan(true);
    setPengumuman(target.length > 1 ? `Memasukkan ${angka(target.length)} klaim ke antrean kirim…` : "Mengirim klaim…");
    try {
      if (target.length === 1 && !banyak) await kirimSatu(target[0]);
      else await kirimBanyak(target);
    } finally {
      setBerjalan(false);
    }
  };

  const k1 = daftar[0];
  const judul = banyak ? `Kirim ${angka(daftar.length)} klaim ke pusat data?` : `Kirim klaim ${k1.pasien.nama}?`;
  const tuntas = sudahJalan && !berjalan && gagal.length === 0;
  const judulTuntas = nAntre > 0 && nOk === 0 ? "Klaim masuk antrean kirim" : "Pengiriman selesai";

  return (
    <>
      <DialogHeader className="gap-1.5">
        <span aria-hidden="true" className="mb-1 flex size-8 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
          <Send className="size-4" />
        </span>
        <DialogTitle className="text-sm">{tuntas ? judulTuntas : judul}</DialogTitle>
        <DialogDescription className="text-xs">
          Klaim dikirim lewat E-Klaim ke pusat data Kemenkes dan BPJS.{" "}
          {banyak
            ? "Semua klaim terpilih masuk antrean dan dikirim di latar; dialog ini boleh ditutup."
            : "Bila server E-Klaim atau pusat data tidak terjangkau, klaim masuk antrean dan dicoba lagi otomatis."}{" "}
          Sesudah terkirim, klaim tidak bisa diubah dari EHIS.
        </DialogDescription>
      </DialogHeader>

      <div className="overflow-hidden rounded-lg ring-1 ring-slate-200">
        {banyak && !sudahJalan && (
          <div className="border-b border-slate-100 bg-slate-50/60">
            <PilihSemua
              total={daftar.length}
              dipilih={dipilih.size}
              disabled={berjalan}
              onUbah={(semua) => setDipilih(semua ? new Set(daftar.map((k) => k.id)) : new Set())}
            />
          </div>
        )}
        <ul aria-label="Klaim yang dikirim" className="max-h-[min(22rem,50dvh)] divide-y divide-slate-100 overflow-y-auto overscroll-contain">
          {daftar.map((k) => {
            const st = status[k.id];
            const isi = (
              <>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="flex flex-wrap items-center gap-1.5 text-xs font-medium">
                    {k.pasien.nama}
                    <JenisRawatBadge jenis={k.jenisRawat} />
                  </span>
                  <span className="text-[11px] text-muted-foreground tabular-nums">
                    SEP {k.noSep} · INA-CBG {k.inacbg?.kode ?? "—"}
                  </span>
                  {st?.s === "gagal" && <span className="text-[11px] text-rose-800">{st.pesan}</span>}
                  {st?.s === "antre" && <span className="text-[11px] text-amber-900">{st.pesan}</span>}
                  {st?.s === "dilewati" && <span className="text-[11px] text-muted-foreground">Dilewati: {st.pesan}</span>}
                </span>
                <span className="flex shrink-0 items-center gap-2 text-xs font-medium tabular-nums">
                  {rp(tarifInacbg(k))}
                  <IkonStatus st={st} />
                  {st && st.s !== "menunggu" && (
                    <span className="sr-only">
                      {st.s === "proses" ? "Sedang dikirim" : st.s === "ok" ? "Terkirim" : st.s === "antre" ? "Di antrean" : st.s === "dilewati" ? "Dilewati" : "Gagal"}
                    </span>
                  )}
                </span>
              </>
            );
            return (
              <li key={k.id} className={cn(st?.s === "ok" && "bg-emerald-50/40", st?.s === "gagal" && "bg-rose-50/40")}>
                {banyak && !sudahJalan ? (
                  <label className="flex min-h-11 cursor-pointer items-center gap-2.5 px-3 py-2 hover:bg-slate-50 has-disabled:cursor-not-allowed">
                    <input
                      type="checkbox"
                      checked={dipilih.has(k.id)}
                      disabled={berjalan}
                      onChange={(e) => ubah(k.id, e.target.checked)}
                      aria-describedby={`${id}-total`}
                      className="size-3.5 shrink-0 cursor-pointer accent-teal-700 disabled:cursor-not-allowed"
                    />
                    {isi}
                  </label>
                ) : (
                  <div className="flex min-h-11 items-center gap-2.5 px-3 py-2">{isi}</div>
                )}
              </li>
            );
          })}
        </ul>
        <p id={`${id}-total`} className="flex items-center justify-between border-t border-slate-100 bg-slate-50/60 px-3 py-2 text-xs tabular-nums">
          <span className="text-muted-foreground">
            {sudahJalan
              ? [nOk > 0 && `${angka(nOk)} terkirim`, nAntre > 0 && `${angka(nAntre)} di antrean`].filter(Boolean).join(" · ") || "Belum ada yang terkirim"
              : `${angka(terpilih.length)} klaim · tarif INA-CBG`}
          </span>
          {!sudahJalan && <span className="font-semibold">{rp(total)}</span>}
        </p>
      </div>

      <p role="status" className="sr-only">
        {pengumuman}
      </p>

      {modeContoh && (
        <p className="text-[11px] text-muted-foreground">
          Mode data contoh: pengiriman hanya disimulasikan di browser ini, tidak sampai ke E-Klaim maupun BPJS.
        </p>
      )}

      <DialogFooter>
        {tuntas ? (
          <Button type="button" size="sm" onClick={onTutup} autoFocus>
            Selesai
          </Button>
        ) : (
          <>
            <Button type="button" variant="outline" size="sm" onClick={onTutup} aria-disabled={berjalan} className="aria-disabled:opacity-50">
              {sudahJalan ? "Tutup" : "Batal"}
            </Button>
            {sudahJalan && gagal.length > 0 ? (
              <Button type="button" size="sm" onClick={() => void kirim(gagal)} aria-disabled={berjalan} className="aria-disabled:cursor-wait">
                {berjalan ? <Spinner className="size-3.5" aria-hidden="true" /> : <Send aria-hidden="true" />}
                Kirim ulang yang gagal ({angka(gagal.length)})
              </Button>
            ) : (
              <Button
                type="button"
                size="sm"
                onClick={() => void kirim(terpilih)}
                aria-disabled={berjalan || terpilih.length === 0}
                className="aria-disabled:cursor-not-allowed aria-disabled:opacity-60"
              >
                {berjalan ? <Spinner className="size-3.5" aria-hidden="true" /> : <Send aria-hidden="true" />}
                {berjalan ? "Mengirim…" : banyak ? `Kirim ${angka(terpilih.length)} klaim lewat antrean` : "Kirim klaim"}
              </Button>
            )}
          </>
        )}
      </DialogFooter>
    </>
  );
}

export default function KirimKlaimDialog({
  daftar,
  modeContoh,
  onTutup,
  onTerkirim,
}: {
  /** null = tertutup. */
  daftar: KlaimListItemDTO[] | null;
  modeContoh: boolean;
  onTutup: () => void;
  onTerkirim: (hasil: HasilKirim) => void;
}) {
  const [berjalan, setBerjalan] = useState(false);
  return (
    <Dialog
      open={daftar !== null && daftar.length > 0}
      onOpenChange={(buka) => {
        if (!buka && !berjalan) onTutup();
      }}
    >
      <DialogContent
        data-accent="teal"
        showCloseButton={!berjalan}
        onInteractOutside={(e) => berjalan && e.preventDefault()}
        onEscapeKeyDown={(e) => berjalan && e.preventDefault()}
        className="gap-4 overscroll-contain sm:max-w-lg"
      >
        {daftar && daftar.length > 0 && (
          <IsiKirim
            key={daftar.map((k) => k.id).join("|")}
            daftar={daftar}
            modeContoh={modeContoh}
            berjalan={berjalan}
            setBerjalan={setBerjalan}
            onTutup={() => !berjalan && onTutup()}
            onTerkirim={onTerkirim}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
