import { useMemo, type ReactNode } from "react";
import { ArrowRight, AtSign, BedDouble, Building2, KeyRound, ShieldCheck, ToggleRight, UserPlus, type LucideIcon } from "lucide-react";
import { BADGE, type BadgeTone } from "@/components/bpjs/shared/badge";
import { KerangkaDaftar } from "@/components/bpjs/shared/daftarUi";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import { TombolLanjut } from "@/components/shared/daftar/TombolLanjut";
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { useDaftarHalaman } from "@/hooks/useDaftarHalaman";
import { listRiwayatAkun, type RiwayatAkunDTO, type UserListItemDTO } from "@/lib/api/users";
import type { DaftarHalaman, SumberHalaman } from "@/lib/daftar/halaman";
import { makeIngatan } from "@/lib/ingatan/ingatan";
import { selisih, type JenisRiwayat } from "@/lib/pengguna/riwayat";
import { StatusAkun } from "@/lib/schemas/user";
import { waktuSingkat } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { LencanaPeran, LencanaStatus } from "./akunUi";

const PER_HALAMAN = 20;
const ingatan = makeIngatan<DaftarHalaman<RiwayatAkunDTO>>({ maks: 5 });

const TAMPILAN: Record<JenisRiwayat, { judul: string; ikon: LucideIcon; nada: BadgeTone }> = {
  dibuat: { judul: "Akun dibuat", ikon: UserPlus, nada: "emerald" },
  username: { judul: "Username diganti", ikon: AtSign, nada: "slate" },
  kata_sandi: { judul: "Kata sandi diatur ulang", ikon: KeyRound, nada: "amber" },
  peran: { judul: "Peran diubah", ikon: ShieldCheck, nada: "sky" },
  status: { judul: "Status diubah", ikon: ToggleRight, nada: "amber" },
  unit_kerja: { judul: "Unit kerja diubah", ikon: Building2, nada: "slate" },
  penugasan: { judul: "Penugasan ruangan diubah", ikon: BedDouble, nada: "slate" },
};

function Beralih({ dari, ke }: { dari: ReactNode; ke: ReactNode }) {
  return (
    <p className="flex flex-wrap items-center gap-1.5">
      <span className="sr-only">Dari</span>
      {dari}
      <ArrowRight aria-hidden="true" className="size-3 text-muted-foreground" />
      <span className="sr-only">menjadi</span>
      {ke}
    </p>
  );
}

function Selisih({ sebelum, sesudah, tampil }: { sebelum: string[]; sesudah: string[]; tampil: (isi: string[]) => ReactNode }) {
  const { ditambah, dilepas } = selisih(sebelum, sesudah);
  return (
    <dl className="flex flex-col gap-1">
      {[
        { label: "Ditambah", isi: ditambah },
        { label: "Dilepas", isi: dilepas },
      ]
        .filter(({ isi }) => isi.length > 0)
        .map(({ label, isi }) => (
          <div key={label} className="flex items-start gap-2">
            <dt className="w-14 shrink-0 text-muted-foreground">{label}</dt>
            <dd className="min-w-0">{tampil(isi)}</dd>
          </div>
        ))}
    </dl>
  );
}

const keStatus = (isi: string[]) => <LencanaStatus status={StatusAkun.parse(isi[0])} />;
const kePeran = (isi: string[]) => <LencanaPeran roles={isi} />;

const keTeks = (isi: string[]) => isi.join(", ");

const ISI: Partial<Record<JenisRiwayat, (riwayat: RiwayatAkunDTO) => ReactNode>> = {
  dibuat: ({ sesudah }) => kePeran(sesudah),
  username: ({ sebelum, sesudah }) => <Beralih dari={`@${sebelum[0]}`} ke={`@${sesudah[0]}`} />,
  peran: ({ sebelum, sesudah }) => <Selisih sebelum={sebelum} sesudah={sesudah} tampil={kePeran} />,
  status: ({ sebelum, sesudah }) => <Beralih dari={keStatus(sebelum)} ke={keStatus(sesudah)} />,
  unit_kerja: ({ sebelum, sesudah }) => <Selisih sebelum={sebelum} sesudah={sesudah} tampil={keTeks} />,
  penugasan: ({ sebelum, sesudah }) => <Selisih sebelum={sebelum} sesudah={sesudah} tampil={keTeks} />,
};

function BarisRiwayat({ riwayat }: { riwayat: RiwayatAkunDTO }) {
  const { jenis, alasan, olehNama, waktu } = riwayat;
  const { judul, ikon: Ikon, nada } = TAMPILAN[jenis];
  return (
    <li className="relative flex gap-3 pb-5 last:pb-0 not-last:before:absolute not-last:before:top-8 not-last:before:bottom-1 not-last:before:left-3.5 not-last:before:w-px not-last:before:bg-slate-200">
      <span aria-hidden="true" className={cn("flex size-7 shrink-0 items-center justify-center rounded-full", BADGE[nada])}>
        <Ikon className="size-3.5" />
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5 pt-1 text-xs">
        <div>
          <p className="font-semibold text-slate-900">{judul}</p>
          <p className="text-[11px] break-words text-muted-foreground tabular-nums">
            <time dateTime={waktu}>{waktuSingkat(waktu)}</time> · oleh {olehNama}
          </p>
        </div>
        {ISI[jenis]?.(riwayat)}
        {alasan && <p className="rounded-lg bg-slate-50 px-2.5 py-1.5 break-words text-slate-700">{alasan}</p>}
      </div>
    </li>
  );
}

export function RiwayatAkun({ akun }: { akun: UserListItemDTO }) {
  const sumber = useMemo<SumberHalaman<RiwayatAkunDTO>>(
    () => ({
      kunci: akun.id,
      sebutan: "riwayat",
      perHalaman: PER_HALAMAN,
      ambil: (halaman, signal) => listRiwayatAkun(akun.id, halaman, signal),
      idDari: ({ id }) => id,
    }),
    [akun],
  );
  const { daftar, galat, muat, muatLagi, menambah } = useDaftarHalaman(ingatan, akun.id, sumber);
  return (
    <div className="flex flex-col gap-4">
      <GalatMuatan sebutan="Riwayat akun" adaData={daftar !== null} galat={galat} onUlang={() => void muat()} />
      {!daftar && !galat && <KerangkaDaftar baris={4} tinggi="h-14" />}
      {daftar?.items.length === 0 && (
        <Empty className="p-6">
          <EmptyHeader>
            <EmptyTitle className="text-sm">Belum ada perubahan yang tercatat</EmptyTitle>
            <EmptyDescription className="text-xs/relaxed">Perubahan sebelum riwayat ini ada tidak ikut tersimpan.</EmptyDescription>
          </EmptyHeader>
        </Empty>
      )}
      {daftar && daftar.items.length > 0 && (
        <ol aria-label="Riwayat akun">
          {daftar.items.map((riwayat) => (
            <BarisRiwayat key={riwayat.id} riwayat={riwayat} />
          ))}
        </ol>
      )}
      {daftar?.cursor && <TombolLanjut kosong={false} menambah={menambah} onMuat={() => void muatLagi()} />}
    </div>
  );
}
