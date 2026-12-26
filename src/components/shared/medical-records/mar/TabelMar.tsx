import { Fragment } from "react";
import { Ban, PhoneCall, Plus } from "lucide-react";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import type { MarEntryDTO, MarObatDTO } from "@/lib/api/mar/mar";
import { jadwalObat, type JadwalMar, type JenisJadwal } from "@/lib/mar/jadwalMar";
import type { Dinas } from "@/lib/shift/jamShift";
import { cn } from "@/lib/ui/utils";
import { berakhirDiShift, keteranganObat, STATUS_MAR, tulisTanggal } from "./marShared";

type Kelompok = JenisJadwal | "belumSerah" | "berakhir";

const KELOMPOK: { id: Kelompok; label: string }[] = [
  { id: "terjadwal", label: "Terjadwal" },
  { id: "tanpaJam", label: "Kontinu, titrasi, atau tanpa jam tetap" },
  { id: "prn", label: "Bila perlu (PRN)" },
  { id: "belumSerah", label: "Belum diserahkan Farmasi" },
  { id: "berakhir", label: "Sudah berhenti atau dikembalikan" },
];

function kelompokObat(obat: MarObatDTO, sampai: string): Kelompok {
  if (berakhirDiShift(obat, sampai)) return "berakhir";
  return obat.diserahkan === undefined ? "belumSerah" : jadwalObat(obat.signa).jenis;
}

type Pilih = (obat: MarObatDTO, jadwal: string | null, entri?: MarEntryDTO) => void;

interface Props {
  obat: MarObatDTO[];
  entri: MarEntryDTO[];
  dinas: Dinas;
  jadwal: JadwalMar;
  kini: string;
  ganda: ReadonlySet<string>;
  halangan: string | null;
  lewat: boolean;
  onPilih: Pilih;
  onInstruksi?: (obat: MarObatDTO) => void;
}

const bisaDiinstruksi = ({ akhir }: MarObatDTO): boolean => !akhir || akhir.sebab === "LewatDurasi";

const jamTampil = (e: MarEntryDTO) => e.waktuPemberian ?? e.jadwal;

function TandaEntri({ obat, entri, bisaUbah, onPilih }: { obat: MarObatDTO; entri: MarEntryDTO; bisaUbah: boolean; onPilih: Pilih }) {
  const { label, ikon: Ikon, cls } = STATUS_MAR[entri.status];
  const isi = (
    <>
      <Ikon aria-hidden="true" className="size-3 shrink-0" />
      {entri.status === "Diberikan" ? jamTampil(entri) : label}
    </>
  );
  const kelas = cn("inline-flex h-6 items-center gap-1 rounded-full px-2 text-[11px] font-semibold tabular-nums ring-1 ring-inset", cls);
  if (!bisaUbah) return <span className={kelas}>{isi}<span className="sr-only"> {label}</span></span>;
  return (
    <button
      type="button"
      onClick={() => onPilih(obat, entri.jadwal, entri)}
      aria-label={`Ubah catatan ${obat.namaObat} jadwal ${entri.jadwal}: ${label}${entri.waktuPemberian ? ` ${entri.waktuPemberian}` : ""}`}
      className={cn(SENTUH, kelas, "cursor-pointer outline-none hover:brightness-95 focus-visible:ring-2 focus-visible:ring-ring")}
    >
      {isi}
    </button>
  );
}

function KosongAtauCatat({ obat, jadwal, berakhir, halangan, lewat, onPilih }: Pick<Props, "halangan" | "lewat" | "onPilih"> & {
  obat: MarObatDTO;
  jadwal: string | null;
  berakhir: boolean;
}) {
  if (berakhir) {
    const tanda = obat.akhir?.sebab === "Dihentikan" ? "Dihentikan" : "Tidak berlaku";
    if (halangan) return <span className="text-[11px] text-muted-foreground">{tanda}</span>;
    return (
      <Button
        type="button" variant="ghost" size="xs" onClick={() => onPilih(obat, jadwal)}
        aria-label={`${tanda}. Catat ${obat.namaObat} yang diberikan sebelum itu`}
        className={cn(SENTUH, "font-normal text-slate-600")}
      >
        <Ban aria-hidden="true" />{tanda}
      </Button>
    );
  }
  if (halangan) return <span className="text-[11px] text-muted-foreground">{lewat ? "Tidak dicatat" : "Belum mulai"}</span>;
  return (
    <Button
      type="button" variant="outline" size="xs" onClick={() => onPilih(obat, jadwal)}
      aria-label={jadwal ? `Catat ${obat.namaObat} jadwal ${jadwal}` : `Catat pemberian ${obat.namaObat}`}
      className={cn(SENTUH, "border-dashed bg-white")}
    >
      <Plus aria-hidden="true" />Catat
    </Button>
  );
}

function BarisObat({
  obat, entri, kolom, dinas, jadwal, kini, ganda, halangan, lewat, onPilih, onInstruksi,
}: Omit<Props, "obat"> & { obat: MarObatDTO; kolom: string[] }) {
  const jam = jadwal.jamShift(obat.signa, dinas.shift);
  const sampai = jadwal.rentangShift(dinas).akhir;
  const terjadwal = jadwalObat(obat.signa).jenis === "terjadwal";
  const petugas = [...new Set(entri.flatMap((e) => e.perawat ?? []))];
  const petugasKedua = [...new Set(entri.flatMap((e) => e.perawat2 ?? []))];
  const sel = { obat, halangan, lewat, onPilih };
  return (
    <tr className="align-middle hover:bg-slate-50/60">
      <th scope="row" className="py-2 pr-3 pl-3 text-left font-normal">
        <span className="flex flex-wrap items-center gap-1.5">
          <span className="font-medium text-slate-900">{obat.namaObat}</span>
          {obat.isHAM && <span className="rounded bg-rose-600 px-1 text-[10px] font-semibold text-white">HAM</span>}
        </span>
        <span className="block text-[11px] text-muted-foreground">{[obat.dosis, obat.rute, obat.signa].filter(Boolean).join(" · ")}</span>
        {keteranganObat(obat, { sampai, kini, ganda }).map(({ teks, awas }) => (
          <span key={teks} className={cn("block max-w-72 text-[11px]/relaxed", awas ? "font-medium text-amber-800" : "text-slate-700")}>{teks}</span>
        ))}
        {onInstruksi && bisaDiinstruksi(obat) && (
          <Button
            type="button" variant="ghost" size="xs" onClick={() => onInstruksi(obat)} aria-label={`Catat instruksi dokter untuk ${obat.namaObat}`}
            className={cn(SENTUH, "-ml-2 text-[11px] font-normal text-slate-700")}
          >
            <PhoneCall aria-hidden="true" />Instruksi dokter
          </Button>
        )}
      </th>
      {terjadwal ? kolom.map((slot) => {
        const tercatat = entri.find((e) => e.jadwal === slot);
        return (
          <td key={slot} className="px-2 py-2 text-center">
            {tercatat ? <TandaEntri obat={obat} entri={tercatat} bisaUbah={!halangan && jam.includes(slot)} onPilih={onPilih} />
              : jam.includes(slot) ? <KosongAtauCatat {...sel} jadwal={slot} berakhir={jadwal.dosisBerakhir(obat, dinas, slot)} />
              : <span aria-hidden="true" className="text-slate-300">–</span>}
          </td>
        );
      }) : (
        <td colSpan={Math.max(kolom.length, 1)} className="px-2 py-2">
          <span className="flex flex-wrap items-center justify-center gap-1.5">
            {jadwal.urutJam(dinas.shift, entri.map((e) => e.jadwal)).map((j) => {
              const tercatat = entri.find((e) => e.jadwal === j);
              return tercatat && <TandaEntri key={j} obat={obat} entri={tercatat} bisaUbah={!halangan} onPilih={onPilih} />;
            })}
            {(!halangan || entri.length === 0) && <KosongAtauCatat {...sel} jadwal={null} berakhir={berakhirDiShift(obat, sampai)} />}
          </span>
        </td>
      )}
      {terjadwal && kolom.length === 0 && <td className="px-2 py-2 text-center text-[11px] text-muted-foreground">Tidak ada jadwal di shift ini</td>}
      <td className="py-2 pr-3 pl-2 text-[11px] text-slate-600">
        {petugas.join(", ") || "—"}
        {petugasKedua.length > 0 && <span className="block">bersama {petugasKedua.join(", ")}</span>}
      </td>
    </tr>
  );
}

export function TabelMar(props: Props) {
  const { obat, entri, dinas, jadwal } = props;
  const sampai = jadwal.rentangShift(dinas).akhir;
  const kolom = jadwal.urutJam(dinas.shift, obat.flatMap((o) => [
    ...jadwal.jamShift(o.signa, dinas.shift),
    ...(jadwalObat(o.signa).jenis === "terjadwal" ? entri.filter((e) => e.resepItemId === o.id).map((e) => e.jadwal) : []),
  ]));
  const lebar = Math.max(kolom.length, 1) + 2;
  return (
    <div
      role="region" aria-label={`Pemberian obat shift ${dinas.shift}`} tabIndex={0}
      className="relative overflow-x-auto rounded-xl bg-white ring-1 ring-slate-200 focus-visible:outline-2 focus-visible:outline-emerald-700"
    >
      <table className="w-full min-w-[34rem] text-xs">
        <thead>
          <tr className="border-b border-slate-200 text-left text-[11px] text-muted-foreground">
            <th scope="col" className="py-2 pr-3 pl-3 font-medium">Obat</th>
            {kolom.length === 0 && <th scope="col" className="px-2 py-2 text-center font-medium">Pemberian</th>}
            {kolom.map((slot) => {
              const tanggal = jadwal.waktuNyata(dinas, slot).slice(0, 10);
              return (
                <th key={slot} scope="col" className="px-2 py-2 text-center font-semibold text-slate-900 tabular-nums">
                  {slot}
                  {tanggal !== dinas.tanggal && <span className="block text-[10px] font-normal text-muted-foreground">{tulisTanggal(tanggal)}</span>}
                </th>
              );
            })}
            <th scope="col" className="py-2 pr-3 pl-2 font-medium">Perawat</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {KELOMPOK.map(({ id, label }) => {
            const anggota = obat.filter((o) => kelompokObat(o, sampai) === id);
            return anggota.length > 0 && (
              <Fragment key={id}>
                <tr className="bg-slate-50">
                  <th scope="colgroup" colSpan={lebar} className="px-3 py-1.5 text-left text-[11px] font-medium text-slate-600">{label}</th>
                </tr>
                {anggota.map((o) => (
                  <BarisObat key={o.id} {...props} obat={o} kolom={kolom} entri={entri.filter((e) => e.resepItemId === o.id)} />
                ))}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
