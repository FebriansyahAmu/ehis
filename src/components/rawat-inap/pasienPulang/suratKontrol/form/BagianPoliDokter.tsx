"use client";

// Bagian 2–3 form surat kontrol: poliklinik → dokter tujuan (urutan V-Claim). Pencarian di
// <search> menyaring poli (nama/kode) DAN dokter (nama). Pilihan = radio native di fieldset.
// Pasien BPJS: poli tanpa kode BPJS & dokter tanpa kode DPJP tidak bisa dipilih (alasan tampil).

import { useState, type Ref } from "react";
import { Check, Hospital, Search, Stethoscope, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/ui/utils";
import type { DpjpTersediaDTO } from "@/lib/api/master/dpjpTersedia";
import BagianForm from "./BagianForm";

export interface PoliGrup { kode: string; nama: string; dokter: DpjpTersediaDTO[] }

export const samaNama = (a: string, b: string) =>
  a.toLowerCase().replace(/[^a-z]/g, "") === b.toLowerCase().replace(/[^a-z]/g, "");

function inisial(nama: string): string {
  const inti = nama.replace(/^(dr|drg|prof)\.?\s+/gi, "").split(",")[0];
  return inti.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
}

const KARTU = "relative cursor-pointer rounded-lg border bg-white transition-[border-color,background-color,box-shadow] duration-150 has-focus-visible:ring-2 has-focus-visible:ring-emerald-300 motion-reduce:transition-none";

export default function BagianPoliDokter({
  grup, bpjs, poli, dokterId, dpjpNama, galatPoli, galatDokter, onPoli, onDokter, poliRef, dokterRef,
}: {
  grup: PoliGrup[];
  bpjs: boolean;
  poli: string | null;
  dokterId: string;
  dpjpNama: string;
  galatPoli?: string;
  galatDokter?: string;
  onPoli: (kode: string, saranDokter: string) => void;
  onDokter: (id: string) => void;
  poliRef?: Ref<HTMLDivElement>;
  dokterRef?: Ref<HTMLDivElement>;
}) {
  const [cari, setCari] = useState("");
  const q = cari.trim().toLowerCase();
  const cocokDokter = (d: DpjpTersediaDTO) => d.nama.toLowerCase().includes(q);
  const cocokPoli = (g: PoliGrup) => g.nama.toLowerCase().includes(q) || g.kode.toLowerCase().includes(q);

  const poliTampil = q ? grup.filter((g) => cocokPoli(g) || g.dokter.some(cocokDokter)) : grup;
  const aktif = grup.find((g) => g.kode === poli) ?? null;

  // Dokter poli aktif: DPJP pasien → terpetakan → nama. Saat mencari nama dokter, saring.
  const skor = (d: DpjpTersediaDTO) => (samaNama(d.nama, dpjpNama) ? 0 : 2) + (bpjs && !d.kodeBpjs ? 1 : 0);
  const dokterTampil = !aktif ? [] : (q && !cocokPoli(aktif) ? aktif.dokter.filter(cocokDokter) : [...aktif.dokter])
    .sort((a, b) => skor(a) - skor(b) || a.nama.localeCompare(b.nama, "id"));

  function pilihPoli(g: PoliGrup) {
    // Saran dokter: DPJP pasien bila praktik di poli ini, else satu-satunya dokter yang bisa dipilih.
    const bisa = g.dokter.filter((d) => !bpjs || d.kodeBpjs);
    const saran = bisa.find((d) => samaNama(d.nama, dpjpNama)) ?? (bisa.length === 1 ? bisa[0] : null);
    onPoli(g.kode, saran?.dokterId ?? "");
  }

  const dokter = aktif?.dokter.find((d) => d.dokterId === dokterId) ?? null;

  return (
    <>
      <BagianForm
        id="sk-poli" no={2} grup judul="Poliklinik tujuan" galat={galatPoli} selesai={poli !== null && (!bpjs || !!poli)}
        ringkas={aktif ? `${aktif.nama}${aktif.kode ? ` · ${aktif.kode}` : ""}` : undefined}
        ket={bpjs ? "Kode poli dikirim sebagai poliKontrol." : undefined}
        aksi={
          <search className="flex flex-wrap items-center gap-2">
            <label htmlFor="sk-cari" className="text-[11px] text-slate-500">Cari poli atau dokter</label>
            <div className="relative w-full max-w-72 @md:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-2 size-3.5 -translate-y-1/2 text-slate-400" aria-hidden="true" />
              <Input
                id="sk-cari" type="search" value={cari} onChange={(e) => setCari(e.target.value)} autoComplete="off"
                placeholder="mis. jantung, Budi" className="h-7 bg-white pr-7 pl-7 text-xs [&::-webkit-search-cancel-button]:hidden"
              />
              {cari && (
                <Button type="button" size="icon-xs" variant="ghost" aria-label="Hapus pencarian"
                  className="absolute top-1/2 right-0.5 -translate-y-1/2" onClick={() => setCari("")}><X /></Button>
              )}
            </div>
            {q && <span role="status" className="text-[11px] text-slate-500 tabular-nums">{poliTampil.length} poli cocok</span>}
          </search>
        }
      >
        {poliTampil.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-200 bg-white px-3 py-4 text-center text-xs text-slate-500">
            Tidak ada poli atau dokter yang cocok dengan “{cari.trim()}”.
          </p>
        ) : (
          <div ref={poliRef} className="relative grid max-h-60 gap-1.5 overflow-y-auto p-0.5 @md:grid-cols-2 @3xl:grid-cols-3 @6xl:grid-cols-4">
            {poliTampil.map((g) => {
              const nonaktif = bpjs && !g.kode;
              const pilih = poli === g.kode;
              const nDokter = g.dokter.filter((d) => !bpjs || d.kodeBpjs).length;
              return (
                <label key={g.kode || "_"} className={cn(
                  KARTU, "flex items-center gap-2.5 px-2.5 py-2",
                  pilih ? "border-emerald-500 bg-emerald-50 shadow-sm" : "border-slate-200 hover:border-emerald-300",
                  nonaktif && "cursor-not-allowed opacity-55 hover:border-slate-200",
                )}>
                  <input type="radio" name="sk-poli" className="sr-only" checked={pilih} disabled={nonaktif}
                    onChange={() => pilihPoli(g)} aria-describedby={galatPoli ? "sk-poli-galat" : undefined} />
                  <span aria-hidden="true" className={cn(
                    "flex size-7 shrink-0 items-center justify-center rounded-md transition-colors",
                    pilih ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-500",
                  )}><Hospital className="size-3.5" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium text-slate-800">{g.nama}</span>
                    <span className="block text-[10px] text-slate-500 tabular-nums">
                      {g.kode || "Tanpa kode BPJS"} · {nDokter} dokter
                    </span>
                  </span>
                  {pilih && <Check className="size-3.5 shrink-0 text-emerald-600" aria-hidden="true" />}
                </label>
              );
            })}
          </div>
        )}
      </BagianForm>

      <BagianForm
        id="sk-dokter" no={3} grup judul="Dokter tujuan" galat={galatDokter} selesai={!!dokter}
        ringkas={dokter?.nama}
        ket={bpjs ? "Kode DPJP dokter dikirim sebagai kodeDokter." : undefined}
      >
        {!aktif ? (
          <p className="flex items-center justify-center gap-1.5 rounded-lg border border-dashed border-slate-200 bg-white px-3 py-4 text-xs text-slate-500">
            <Stethoscope className="size-3.5" aria-hidden="true" />Pilih poliklinik dulu — dokter tampil sesuai poli.
          </p>
        ) : dokterTampil.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-200 bg-white px-3 py-4 text-center text-xs text-slate-500">
            Tidak ada dokter {aktif.nama} yang cocok dengan “{cari.trim()}”.
          </p>
        ) : (
          <div ref={dokterRef} className="relative grid max-h-64 gap-1.5 overflow-y-auto p-0.5 @md:grid-cols-2 @5xl:grid-cols-3">
            {dokterTampil.map((d) => {
              const nonaktif = bpjs && !d.kodeBpjs;
              const pilih = dokterId === d.dokterId;
              const dpjp = samaNama(d.nama, dpjpNama);
              return (
                <label key={d.dokterId} className={cn(
                  KARTU, "flex items-center gap-2.5 px-2.5 py-2",
                  pilih ? "border-emerald-500 bg-emerald-50 shadow-sm" : "border-slate-200 hover:border-emerald-300",
                  nonaktif && "cursor-not-allowed opacity-60 hover:border-slate-200",
                )}>
                  <input type="radio" name="sk-dokter" className="sr-only" checked={pilih} disabled={nonaktif}
                    onChange={() => onDokter(d.dokterId)} aria-describedby={galatDokter ? "sk-dokter-galat" : undefined} />
                  <span aria-hidden="true" className={cn(
                    "flex size-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold transition-colors",
                    pilih ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-600",
                  )}>{inisial(d.nama)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5">
                      <span className="truncate text-xs font-medium text-slate-800">{d.nama}</span>
                      {dpjp && <span className="shrink-0 rounded bg-emerald-100 px-1 text-[10px] font-medium text-emerald-800">DPJP pasien</span>}
                    </span>
                    <span className={cn("block text-[10px] tabular-nums", d.kodeBpjs ? "text-slate-500" : "text-amber-700")}>
                      {d.kodeBpjs ? `Kode DPJP ${d.kodeBpjs}` : "Belum dipetakan ke DPJP BPJS"}
                    </span>
                  </span>
                  {pilih && <Check className="size-3.5 shrink-0 text-emerald-600" aria-hidden="true" />}
                </label>
              );
            })}
          </div>
        )}
      </BagianForm>
    </>
  );
}
