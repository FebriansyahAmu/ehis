import { TriangleAlert } from "lucide-react";
import type { UserListItemDTO } from "@/lib/api/users";
import { perhatianAkun } from "@/lib/pengguna/akun";
import { waktuSingkat } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { BARIS, ISI_TABEL, KEPALA, KEPALA_TABEL, NAMA_REGANG, SEL, SEL_AKSI, SEL_NAMA, TABEL } from "../tabelUi";
import { AvatarNama, LencanaPeran, LencanaStatus } from "./akunUi";
import { MenuAkun } from "./MenuAkun";
import type { AksiAkun, HakAkun } from "./useHakAkun";

interface Aksi {
  hak: HakAkun;
  onBuka: (akun: UserListItemDTO) => void;
  onAksi: (aksi: AksiAkun, akun: UserListItemDTO) => void;
}

function BarisAkun({ akun, hak, onBuka, onAksi }: Aksi & { akun: UserListItemDTO }) {
  const perhatian = perhatianAkun(akun);
  return (
    <tr className={BARIS}>
      <th scope="row" className={SEL_NAMA}>
        <div className="flex items-center gap-2.5">
          <AvatarNama nama={akun.namaTampil} roles={akun.roles} />
          <div className="min-w-0">
            <button type="button" data-regang="" onClick={() => onBuka(akun)} className={NAMA_REGANG}>
              {akun.namaTampil}
              <span className="sr-only">, lihat rincian akun</span>
            </button>
            <p className="text-xs text-muted-foreground tabular-nums">
              @{akun.username} · NIP {akun.nip}
            </p>
          </div>
        </div>
      </th>
      <td data-label="Peran" className={cn(SEL, "@max-3xl:col-span-2")}>
        <LencanaPeran roles={akun.roles} maks={3} />
        {perhatian && (
          <p className="mt-1 flex max-w-72 items-start gap-1 text-[11px]/snug text-amber-800">
            <TriangleAlert aria-hidden="true" className="mt-px size-3 shrink-0" />
            {perhatian}
          </p>
        )}
      </td>
      <td data-label="Unit kerja" className={cn(SEL, "max-w-52 text-slate-700 @max-3xl:max-w-none")}>
        {akun.unitKerja || <span className="text-muted-foreground">Belum diisi</span>}
      </td>
      <td data-label="Terakhir masuk" className={cn(SEL, "whitespace-nowrap tabular-nums")}>
        {akun.lastLoginAt ? (
          <time dateTime={akun.lastLoginAt}>{waktuSingkat(akun.lastLoginAt)}</time>
        ) : (
          <span className="text-muted-foreground">Belum pernah</span>
        )}
      </td>
      <td data-label="Status" className={SEL}>
        <LencanaStatus status={akun.status} />
        {akun.terkunciSampai && <p className="mt-0.5 text-[11px] text-rose-700">Terkunci sementara</p>}
      </td>
      <td className={cn(SEL_AKSI, "@max-3xl:absolute @max-3xl:top-3 @max-3xl:right-2")}>
        <MenuAkun akun={akun} boleh={hak.boleh(akun)} onAksi={(aksi) => onAksi(aksi, akun)} />
      </td>
    </tr>
  );
}

export function TabelAkun({ baris, judul, ...aksi }: Aksi & { baris: readonly UserListItemDTO[]; judul: string }) {
  return (
    <div className="@container">
      <table className={TABEL}>
        <caption className="sr-only">{judul}</caption>
        <thead className={KEPALA_TABEL}>
          <tr>
            {["Pengguna", "Peran", "Unit kerja", "Terakhir masuk", "Status"].map((kolom) => (
              <th key={kolom} scope="col" className={KEPALA}>
                {kolom}
              </th>
            ))}
            <th scope="col" className={KEPALA}>
              <span className="sr-only">Aksi</span>
            </th>
          </tr>
        </thead>
        <tbody className={ISI_TABEL}>
          {baris.map((akun) => (
            <BarisAkun key={akun.id} akun={akun} {...aksi} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
