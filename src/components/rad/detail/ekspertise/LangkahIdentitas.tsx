"use client";

// Langkah 1 — Verifikasi identitas pasien (SKP 1) sebelum pemeriksaan/pembacaan: nama lengkap dicocokkan
// bersama tanggal lahir atau No. RM. Tersimpan di server (petugas = akun login, waktu, penanda) dan
// menjadi syarat menerbitkan laporan. Order yang belum diterima sekaligus diterima di sini.
// Tombol tidak dikunci: kekurangan ditampilkan saat dikirim dan fokus pindah ke penanda yang kurang.
// Komponen shadcn: Checkbox · Alert · Button.

import { useId, useState, type FormEvent } from "react";
import { AlertTriangle, ShieldAlert, ShieldCheck, UserRound } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Spinner } from "@/components/ui/spinner";
import { Langkah } from "@/components/shared/langkah/Langkah";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { cn } from "@/lib/ui/utils";
import { toast } from "@/lib/ui/toastStore";
import { ApiError } from "@/lib/api/client";
import { verifikasiIdentitasRad } from "@/lib/api/rad/radOrder";
import { PENANDA_IDENTITAS, penandaCukup, type PenandaIdentitas, type RadOrderDetailDTO } from "@/lib/schemas/rad/radOrder";
import { fmtTglLahir, fmtWaktu, LABEL_PENANDA, sudahTerbit } from "../radDetail";

/** Sasaran fokus dari daftar kelengkapan. */
export const ID_PENANDA_NAMA = "rad-penanda-nama";

export function LangkahIdentitas({ order, petugas, ditugaskan, onSegar }: {
  order: RadOrderDetailDTO;
  /** Nama akun login. */
  petugas: string;
  ditugaskan: boolean;
  onSegar: () => void;
}) {
  const v = order.verifikasi;
  if (v) {
    return (
      <Langkah
        no={1}
        nada="teal"
        judul="Verifikasi identitas"
        status="selesai"
        ket={<>
          {v.penanda.map((p) => LABEL_PENANDA[p]).join(" + ")} cocok · <span className="font-medium text-slate-700">{v.oleh}</span> · <time dateTime={v.at} className="tabular-nums">{fmtWaktu(v.at)}</time>
        </>}
      />
    );
  }
  if (sudahTerbit(order.status)) {
    return <Langkah no={1} nada="teal" judul="Verifikasi identitas" status="kosong" ket="Tidak tercatat. Laporan diterbitkan sebelum verifikasi identitas disimpan di sistem." />;
  }
  return (
    <Langkah
      no={1}
      nada="teal"
      judul="Verifikasi identitas"
      status="aktif"
      ket={order.status === "Menunggu"
        ? "Cocokkan dengan gelang atau jawaban pasien. Order sekaligus diterima."
        : "Cocokkan dengan gelang atau jawaban pasien sebelum pemeriksaan."}
    >
      <FormIdentitas order={order} petugas={petugas} ditugaskan={ditugaskan} onSegar={onSegar} />
    </Langkah>
  );
}

function FormIdentitas({ order, petugas, ditugaskan, onSegar }: {
  order: RadOrderDetailDTO; petugas: string; ditugaskan: boolean; onSegar: () => void;
}) {
  const uid = useId();
  const [cek, setCek] = useState<PenandaIdentitas[]>([]);
  const [dicoba, setDicoba] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);

  const cukup = penandaCukup(cek);
  const salah = dicoba && !cukup;
  const nilai: Record<PenandaIdentitas, string> = {
    nama: order.namaPasien, tglLahir: fmtTglLahir(order.tanggalLahir), noRm: order.noRM,
  };
  const idPenanda = (k: PenandaIdentitas) => (k === "nama" ? ID_PENANDA_NAMA : `${uid}-${k}`);
  const kurang = (k: PenandaIdentitas) => salah && !cek.includes(k) && (k === "nama" || !cek.some((x) => x !== "nama"));

  async function kirim(e: FormEvent) {
    e.preventDefault();
    setDicoba(true);
    if (!cukup) { document.getElementById(idPenanda(cek.includes("nama") ? "tglLahir" : "nama"))?.focus(); return; }
    if (sibuk || !ditugaskan) return;
    setSibuk(true);
    setGalat(null);
    try {
      await verifikasiIdentitasRad(order.id, cek);
      toast.success("Identitas terverifikasi", order.namaPasien);
      onSegar();
    } catch (err) {
      setGalat(err instanceof ApiError ? err.message : "Gagal menyimpan. Periksa koneksi lalu coba lagi.");
      if (err instanceof ApiError && err.status === 409) onSegar(); // sudah diverifikasi petugas lain
    } finally {
      setSibuk(false);
    }
  }

  return (
    <form onSubmit={kirim} noValidate aria-labelledby="langkah-1" className="flex flex-col gap-3 p-3.5">
      <fieldset aria-describedby={`${uid}-ket`}>
        <legend className="text-xs font-medium text-slate-800">Penanda yang cocok</legend>
        <p id={`${uid}-ket`} className={cn("mt-0.5 mb-2 text-[11px]", salah ? "font-medium text-rose-700" : "text-muted-foreground")}>
          {salah && <AlertTriangle aria-hidden="true" className="mr-1 inline size-3 -translate-y-px" />}
          {salah ? "Belum cukup: cocokkan nama lengkap ditambah tanggal lahir atau No. RM." : "Nama lengkap ditambah tanggal lahir atau No. RM."}
        </p>
        <ul className="grid gap-1.5 @xl:grid-cols-3">
          {PENANDA_IDENTITAS.map((k) => {
            const aktif = cek.includes(k);
            return (
              <li key={k}>
                <label
                  htmlFor={idPenanda(k)}
                  className={cn(
                    "flex h-full cursor-pointer items-start gap-2.5 rounded-lg px-2.5 py-2 ring-1 ring-inset transition-colors",
                    aktif ? "bg-emerald-50/70 ring-emerald-300" : "bg-white ring-slate-200 hover:bg-slate-50",
                    kurang(k) && "ring-rose-300",
                  )}
                >
                  <Checkbox
                    id={idPenanda(k)}
                    checked={aktif}
                    onCheckedChange={(v) => setCek((c) => (v === true ? [...c, k] : c.filter((x) => x !== k)))}
                    aria-invalid={kurang(k) || undefined}
                    className="mt-0.5"
                  />
                  <span className="min-w-0">
                    <span className="block text-[11px] text-muted-foreground">{LABEL_PENANDA[k]}</span>
                    <span className="block text-xs font-semibold break-words text-slate-900 tabular-nums">{nilai[k]}</span>
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>

      {!ditugaskan && (
        <Alert className="border-amber-200 bg-amber-50 py-2.5 text-amber-900 [&>svg]:text-amber-600">
          <ShieldAlert aria-hidden="true" />
          <AlertTitle className="text-xs font-semibold">Anda belum ditugaskan ke Radiologi</AlertTitle>
          <AlertDescription className="text-[11px] text-amber-800">Hanya petugas dengan penugasan Radiologi yang bisa mencatat. Hubungi admin.</AlertDescription>
        </Alert>
      )}
      {galat && (
        <p role="alert" className="flex items-start gap-1.5 rounded-lg bg-rose-50 px-2.5 py-2 text-[11px] text-rose-800 ring-1 ring-rose-200 ring-inset">
          <AlertTriangle aria-hidden="true" className="mt-px size-3.5 shrink-0" />{galat}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
        <span className="flex min-w-0 flex-1 basis-48 items-center gap-1.5 text-[11px] text-muted-foreground">
          <UserRound aria-hidden="true" className="size-3.5 shrink-0" />
          Dicatat atas nama <span className="truncate font-medium text-slate-800">{petugas || "akun login"}</span>
        </span>
        <Button type="submit" size="xs" disabled={sibuk || !ditugaskan} className={SENTUH}>
          {sibuk ? <Spinner className="size-3" /> : <ShieldCheck aria-hidden="true" />}
          {order.status === "Menunggu" ? "Verifikasi & terima order" : "Verifikasi identitas"}
        </Button>
      </div>
    </form>
  );
}
