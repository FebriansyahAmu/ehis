import type { ReactNode } from "react";
import { PauseCircle, ShieldCheck, UserCheck, UserPlus, UserX, type LucideIcon } from "lucide-react";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { Skeleton } from "@/components/ui/skeleton";
import type { RingkasanAkunDTO } from "@/lib/api/users";
import { cn } from "@/lib/ui/utils";

export type TujuanRingkasan = "Active" | "Suspended" | "Locked" | "admin" | "belum";

interface Ubin {
  kunci: TujuanRingkasan;
  label: string;
  ikon: LucideIcon;
  warna: string;
  nilai: number;
  ket: ReactNode;
  sorot?: boolean;
}

const ANGKA = new Intl.NumberFormat("id-ID");

function Komposisi({ status }: { status: RingkasanAkunDTO["status"] }) {
  const bagian = [
    { kunci: "Active", n: status.Active, warna: "bg-emerald-500" },
    { kunci: "Suspended", n: status.Suspended, warna: "bg-amber-400" },
    { kunci: "Locked", n: status.Locked, warna: "bg-slate-300" },
  ].filter(({ n }) => n > 0);
  return (
    <span aria-hidden="true" className="mt-1.5 flex h-1 gap-0.5 overflow-hidden rounded-full bg-slate-100">
      {bagian.map(({ kunci, n, warna }) => (
        <span key={kunci} className={cn("h-full rounded-full", warna)} style={{ flexGrow: n }} />
      ))}
    </span>
  );
}

const daftarUbin = ({ status, administrator, belumBerakun }: RingkasanAkunDTO): Ubin[] => [
  {
    kunci: "Active", label: "Akun aktif", ikon: UserCheck, warna: "bg-emerald-100 text-emerald-700", nilai: status.Active,
    ket: `dari ${ANGKA.format(status.Active + status.Suspended + status.Locked)} akun`,
  },
  {
    kunci: "belum", label: "Belum berakun", ikon: UserPlus, warna: "bg-amber-100 text-amber-700", nilai: belumBerakun,
    ket: belumBerakun > 0 ? "Pegawai belum bisa masuk" : "Semua pegawai sudah berakun", sorot: belumBerakun > 0,
  },
  { kunci: "admin", label: "Administrator", ikon: ShieldCheck, warna: "bg-rose-100 text-rose-700", nilai: administrator, ket: "Akses penuh ke semua modul" },
  { kunci: "Suspended", label: "Ditangguhkan", ikon: PauseCircle, warna: "bg-amber-100 text-amber-700", nilai: status.Suspended, ket: "Tidak bisa masuk sementara" },
  { kunci: "Locked", label: "Nonaktif", ikon: UserX, warna: "bg-slate-100 text-slate-600", nilai: status.Locked, ket: "Tidak bisa masuk lagi" },
];

export function RingkasanPengguna({ ringkasan, galat, terpilih, bisaBelum, onPilih, onUlang }: {
  ringkasan: RingkasanAkunDTO | null;
  galat: string | null;
  terpilih: TujuanRingkasan | null;
  bisaBelum: boolean;
  onPilih: (tujuan: TujuanRingkasan) => void;
  onUlang: () => void;
}) {
  if (!ringkasan && galat) return <GalatSederhana judul="Jumlah akun belum bisa dihitung" pesan={galat} onUlang={onUlang} />;
  return (
    <section aria-label="Ringkasan akun" className="@container">
      <ul className="grid grid-cols-2 gap-2 @2xl:grid-cols-3 @5xl:grid-cols-5">
        {!ringkasan
          ? Array.from({ length: 5 }, (_, i) => (
              <li key={i} aria-hidden="true">
                <Skeleton className="h-22 rounded-xl bg-white" />
              </li>
            ))
          : daftarUbin(ringkasan).map(({ kunci, label, ikon: Ikon, warna, nilai, ket, sorot }) => (
              <li key={kunci} className="last:@max-2xl:col-span-2">
                <button
                  type="button"
                  aria-pressed={terpilih === kunci}
                  disabled={kunci === "belum" && !bisaBelum}
                  onClick={() => onPilih(kunci)}
                  className={cn(
                    "flex h-full w-full flex-col rounded-xl bg-white p-3 text-left shadow-xs ring-1 ring-transparent transition-colors ring-inset outline-none enabled:cursor-pointer enabled:hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-ring",
                    sorot && "bg-amber-50 ring-amber-300/80 enabled:hover:bg-amber-100/60",
                    terpilih === kunci && "ring-2 ring-emerald-600",
                  )}
                >
                  <span className="flex items-center gap-2">
                    <span aria-hidden="true" className={cn("flex size-6 shrink-0 items-center justify-center rounded-md", warna)}>
                      <Ikon className="size-3.5" />
                    </span>
                    <span className={cn("truncate text-[11px] font-medium", sorot ? "text-amber-900" : "text-muted-foreground")}>{label}</span>
                  </span>
                  <span className={cn("mt-2 block text-xl/tight font-semibold tracking-tight tabular-nums", sorot && "text-amber-900")}>
                    {ANGKA.format(nilai)}
                  </span>
                  <span className={cn("mt-0.5 block max-w-full truncate text-[11px] tabular-nums", sorot ? "text-amber-800" : "text-muted-foreground")}>{ket}</span>
                  {kunci === "Active" && <Komposisi status={ringkasan.status} />}
                </button>
              </li>
            ))}
      </ul>
    </section>
  );
}
