"use client";

// Peringatan "kunjungan sudah diklaim" di dialog Batal Selesai IGD/RI/RJ (EG-25).
// • Klaim Final/Terkirim → panel rose + kotak centang konfirmasi WAJIB (server menolak reopen tanpa
//   `konfirmasiKlaim`). Galat konfirmasi tampil di bawah kotak centang (aria-invalid + aria-describedby).
// • Klaim tahap lebih awal → info sky ringkas (tidak memblokir).
// • Gagal memuat status → tidak memblokir; server tetap menjaga (galat ber-`details.klaimTerkait`
//   diumpankan balik lewat `klaimDariGalat`).
// Hook `useKlaimTerkait` hanya memanggil API untuk kunjungan nyata (UUID); pasien demo → null.

import { useEffect, useState } from "react";
import { Info, Loader2, ShieldAlert } from "lucide-react";
import { STATUS_BPJS_INFO, TAHAP_INFO, waktu } from "@/components/eklaim/shared/klaimLabel";
import { ApiError } from "@/lib/api/client";
import { getKlaimTerkait, type KlaimTerkaitDTO } from "@/lib/api/kunjungan";
import { cn } from "@/lib/ui/utils";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function useKlaimTerkait(kunjunganId: string | null | undefined) {
  const nyata = !!kunjunganId && UUID_RE.test(kunjunganId);
  const [klaim, setKlaim] = useState<KlaimTerkaitDTO | null>(null);
  const [memuat, setMemuat] = useState(nyata);

  useEffect(() => {
    if (!nyata) return;
    const ac = new AbortController();
    getKlaimTerkait(kunjunganId!, ac.signal)
      .then((k) => setKlaim(k))
      .catch(() => {
        /* gagal memuat → jangan blokir; server tetap menjaga */
      })
      .finally(() => !ac.signal.aborted && setMemuat(false));
    return () => ac.abort();
  }, [kunjunganId, nyata]);

  return { klaim, memuat: nyata && memuat, setKlaim };
}

/** Ambil klaim terkait dari galat server reopen (FORBIDDEN_STATE + details.klaimTerkait), bila ada. */
export function klaimDariGalat(e: unknown): KlaimTerkaitDTO | null {
  if (!(e instanceof ApiError) || !e.details || typeof e.details !== "object") return null;
  const k = (e.details as { klaimTerkait?: KlaimTerkaitDTO }).klaimTerkait;
  return k && typeof k.noSep === "string" ? k : null;
}

export default function PeringatanKlaimReopen({
  id,
  klaim,
  memuat,
  konfirmasi,
  onKonfirmasi,
  galat,
}: {
  /** Dasar id elemen — kotak centang = `${id}-konfirmasi` (untuk fokus saat galat). */
  id: string;
  klaim: KlaimTerkaitDTO | null;
  memuat: boolean;
  konfirmasi: boolean;
  onKonfirmasi: (v: boolean) => void;
  galat: string | null;
}) {
  if (memuat) {
    return (
      <p role="status" className="flex items-center gap-1.5 text-[11px] text-slate-500">
        <Loader2 size={12} className="animate-spin" aria-hidden="true" />
        Memeriksa status klaim kunjungan…
      </p>
    );
  }
  if (!klaim) return null;

  if (!klaim.perluKonfirmasi) {
    return (
      <div role="status" className="flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2.5">
        <Info size={14} className="mt-0.5 shrink-0 text-sky-600" aria-hidden="true" />
        <p className="text-[11px] leading-relaxed text-sky-900">
          Klaim SEP <b className="tabular-nums">{klaim.noSep}</b> sedang disusun tim klaim (tahap{" "}
          <b>{TAHAP_INFO[klaim.tahap].label.toLowerCase()}</b>). Perubahan rekam medis akan menandai data klaim perlu
          dikirim ulang.
        </p>
      </div>
    );
  }

  const terkirim = klaim.tahap === "Terkirim";
  const kapan = terkirim ? klaim.terkirimAt : klaim.finalAt;

  return (
    <div className="flex flex-col gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-3">
      <div className="flex items-start gap-2">
        <ShieldAlert size={15} className="mt-0.5 shrink-0 text-rose-600" aria-hidden="true" />
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-xs font-semibold text-rose-900">{terkirim ? "Kunjungan ini sudah diklaim ke BPJS" : "Klaim kunjungan ini sudah final"}</p>
          <p className="text-[11px] leading-relaxed text-rose-900/90">
            SEP <b className="tabular-nums">{klaim.noSep}</b>
            {kapan && (
              <>
                {" "}· {terkirim ? "terkirim" : "final"} <time dateTime={kapan}>{waktu(kapan)}</time>
              </>
            )}
            {klaim.statusBpjs && <> · status BPJS: <b>{STATUS_BPJS_INFO[klaim.statusBpjs].label}</b></>}
          </p>
          <ul className="mt-0.5 list-disc space-y-0.5 pl-4 text-[11px] leading-relaxed text-rose-900/90">
            <li>Mengubah diagnosa, tindakan, atau tanggal pulang membuat data klaim tidak sesuai lagi.</li>
            <li>
              {terkirim
                ? "Tim klaim harus membuka final, menyesuaikan, lalu mengirim ulang — klaim bisa dikembalikan (pending) oleh verifikator."
                : "Tim klaim harus membuka final klaim dan menyesuaikan koding sebelum dikirim."}
            </li>
          </ul>
        </div>
      </div>
      <label
        htmlFor={`${id}-konfirmasi`}
        className={cn(
          "flex cursor-pointer items-start gap-2 rounded-md border bg-white px-2.5 py-2 text-[11px] font-medium text-slate-800 transition-colors",
          galat ? "border-rose-400" : konfirmasi ? "border-rose-300" : "border-rose-200 hover:border-rose-300",
        )}
      >
        <input
          id={`${id}-konfirmasi`}
          type="checkbox"
          checked={konfirmasi}
          onChange={(e) => onKonfirmasi(e.target.checked)}
          aria-invalid={galat ? true : undefined}
          aria-describedby={galat ? `${id}-konfirmasi-galat` : undefined}
          className="mt-0.5 size-3.5 shrink-0 accent-rose-600"
        />
        Tim klaim sudah saya beri tahu dan perubahan ini memang diperlukan.
      </label>
      {galat && (
        <p id={`${id}-konfirmasi-galat`} className="text-[11px] font-medium text-rose-700">
          {galat}
        </p>
      )}
    </div>
  );
}
