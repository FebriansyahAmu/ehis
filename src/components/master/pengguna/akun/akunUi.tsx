import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import type { BadgeTone } from "@/components/bpjs/shared/badge";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { Badge } from "@/components/ui/badge";
import { ApiError } from "@/lib/api/client";
import type { StatusAkun } from "@/lib/api/users";
import { inisial } from "@/lib/pengguna/nama";
import { cfgPeran } from "@/lib/pengguna/peran";
import { cn } from "@/lib/ui/utils";

export const STATUS_AKUN: Record<StatusAkun, { label: string; nada: BadgeTone; arti: string }> = {
  Active: { label: "Aktif", nada: "emerald", arti: "Bisa masuk dan bekerja sesuai perannya" },
  Suspended: { label: "Ditangguhkan", nada: "amber", arti: "Tidak bisa masuk untuk sementara, misalnya selama cuti panjang" },
  Locked: { label: "Nonaktif", nada: "slate", arti: "Tidak bisa masuk lagi, misalnya sudah berhenti. Nama dan catatannya tetap tersimpan" },
};

export const pesanAkun = (e: unknown): string => (e instanceof ApiError && e.status === 403 ? e.message : pesanGalat(e));

export function LencanaStatus({ status }: { status: StatusAkun }) {
  const { label, nada } = STATUS_AKUN[status];
  return (
    <BadgeNada tone={nada} titik>
      {label}
    </BadgeNada>
  );
}

export function LencanaPeran({ roles, maks = roles.length }: { roles: readonly string[]; maks?: number }) {
  const sisa = roles.slice(maks).map((kunci) => cfgPeran(kunci).label);
  return (
    <ul className="flex flex-wrap items-center gap-1">
      {roles.slice(0, maks).map((kunci) => {
        const { label, bg, text } = cfgPeran(kunci);
        return (
          <li key={kunci}>
            <Badge className={cn("px-1.5 text-[11px]", bg, text)}>{label}</Badge>
          </li>
        );
      })}
      {sisa.length > 0 && (
        <li className="text-[11px] text-muted-foreground tabular-nums" title={sisa.join(", ")}>
          +{sisa.length}
          <span className="sr-only"> peran lain: {sisa.join(", ")}</span>
        </li>
      )}
    </ul>
  );
}

export function AvatarNama({ nama, roles = [], besar = false }: { nama: string; roles?: readonly string[]; besar?: boolean }) {
  const warna = roles.length > 0 ? cfgPeran(roles[0]) : { bg: "bg-slate-100", text: "text-slate-600" };
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full font-semibold",
        besar ? "size-11 text-sm" : "size-8 text-[11px]",
        warna.bg,
        warna.text,
      )}
    >
      {inisial(nama)}
    </span>
  );
}
