import type { ReactNode } from "react";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { Badge } from "@/components/ui/badge";
import type { AlatKeluarDTO, KeluarIntensifDTO, ObatDihentikanDTO, ObatKeluarDTO } from "@/lib/schemas/intensif/keluar";
import { waktuSingkat } from "@/lib/time/localTime";

type Terapi = Pick<KeluarIntensifDTO, "obat" | "alat" | "dihentikan">;

export function NamaObat({ obat: { nama, isHAM } }: { obat: Pick<ObatKeluarDTO, "nama" | "isHAM"> }) {
  return (
    <>
      {nama}
      {isHAM && <Badge className="ml-1.5 h-4 rounded bg-rose-600 px-1 text-[10px] font-semibold text-white">HAM</Badge>}
    </>
  );
}

export const ketObat = ({ aturan, diresepkanAt }: ObatKeluarDTO): string => [aturan, `sejak ${waktuSingkat(diresepkanAt)}`].filter(Boolean).join(", ");

export const ketAlat = ({ sejakAt }: AlatKeluarDTO): string => `Berjalan sejak ${waktuSingkat(sejakAt)}`;

function Baris({ nama, ket, status }: { nama: ReactNode; ket: string | null; status: ReactNode }) {
  return (
    <li className="flex items-start gap-3 py-2">
      <div className="min-w-0 flex-1">
        <p className="text-xs font-medium wrap-anywhere text-slate-900">{nama}</p>
        {ket && <p className="text-[11px]/relaxed wrap-anywhere text-slate-600 tabular-nums">{ket}</p>}
      </div>
      <span className="shrink-0">{status}</span>
    </li>
  );
}

const Diputuskan = ({ dilanjutkan }: { dilanjutkan: boolean }) =>
  dilanjutkan ? <BadgeNada tone="emerald">Dilanjutkan</BadgeNada> : <BadgeNada tone="amber">Belum diputuskan</BadgeNada>;

const Berhenti = ({ keputusan }: Pick<ObatDihentikanDTO, "keputusan">) =>
  keputusan === "Tunda" ? <BadgeNada tone="amber">Ditunda</BadgeNada> : <BadgeNada tone="slate">Berhenti</BadgeNada>;

export function RingkasTerapi({ terapi: { obat, alat, dihentikan } }: { terapi: Terapi }) {
  if (obat.length + alat.length + dihentikan.length === 0) return <p className="text-xs text-slate-600">Tidak ada obat, infus, atau alat yang berjalan.</p>;
  return (
    <ul className="divide-y divide-slate-100">
      {obat.map((o) => <Baris key={o.id} nama={<NamaObat obat={o} />} ket={ketObat(o)} status={<Diputuskan dilanjutkan={o.dilanjutkan} />} />)}
      {alat.map((a) => <Baris key={a.id} nama={a.nama} ket={ketAlat(a)} status={<Diputuskan dilanjutkan={a.dilanjutkan} />} />)}
      {dihentikan.map((d) => <Baris key={d.id} nama={d.nama} ket={d.alasan} status={<Berhenti keputusan={d.keputusan} />} />)}
    </ul>
  );
}
