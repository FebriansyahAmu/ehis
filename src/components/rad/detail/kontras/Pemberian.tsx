"use client";

// Pemberian kontras: zat yang benar-benar disuntikkan (nama, dosis, jalur, nomor batch, jam) lalu hasil
// observasi 30 menit. Zat yang pernah memicu reaksi diberi tanda dan wajib beralasan; zat pengganti yang
// disarankan diberi tanda. Aturan yang sama ditegakkan server.

import { useId, useState, type FormEvent } from "react";
import { Check, Clock, Plus, Save, Siren, Trash2, TriangleAlert } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { LanjutanDraf } from "@/components/shared/draf/LanjutanDraf";
import { TombolBatal } from "@/components/shared/draf/TombolBatal";
import { DateTimePicker } from "@/components/shared/inputs/DateTimePicker";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { useIsianDraf } from "@/hooks/useIsianDraf";
import { catatPemberianKontras, tandaiTanpaReaksi } from "@/lib/api/rad/kontras";
import { pertahankanIsian } from "@/lib/draf/gabungIsian";
import { kirimPasti } from "@/lib/draf/kirimPasti";
import { peringatanZat } from "@/lib/radiologi/kontras/aturanKontras";
import { RUTE, zatDari, zatGolongan, zatPengganti, type Rute } from "@/lib/radiologi/kontras/katalogKontras";
import type { KontrasDTO, PemberianKontrasBody, PemberianKontrasDTO, SkriningKontrasDTO } from "@/lib/schemas/rad/kontras";
import { localInputToIso, toLocalInputValue } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { DRAF_PEMBERIAN, isianPemberian } from "../isianRad";
import { bacaAngka, fmtWaktu } from "../radDetail";
import { useKini } from "../useKini";
import { fokus, Galat, GalatKirim, ISIAN, LABEL, LENCANA, PilihSatu, useKirim } from "./kontrasUi";

const OBSERVASI_MENIT = 30;
const jam = (t: number | string) => new Date(t).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

export function DaftarPemberian({ orderId, daftar, tulis, onData, onReaksi, onHapus }: {
  orderId: string;
  daftar: readonly PemberianKontrasDTO[];
  tulis: boolean;
  onData: (d: KontrasDTO) => void;
  onReaksi: (p: PemberianKontrasDTO) => void;
  onHapus: (p: PemberianKontrasDTO) => void;
}) {
  const kini = useKini();
  const { sibuk, galat, kirim } = useKirim(orderId, onData);
  return (
    <div className="flex flex-col gap-2">
      <ul className="divide-y divide-slate-100">
        {daftar.map((p) => {
          const zat = zatDari(p.zat);
          const nama = zat?.nama ?? p.zat;
          const sampai = new Date(p.diberikanAt).getTime() + OBSERVASI_MENIT * 60_000;
          const sisa = Math.ceil((sampai - kini) / 60_000);
          return (
            <li key={p.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5 first:pt-0 last:pb-0">
              <div className="min-w-0 flex-1 basis-56">
                <p className="text-xs font-semibold text-slate-900">{nama}{p.konsentrasi && <span className="font-normal text-slate-600"> {p.konsentrasi}</span>}</p>
                <p className="text-[11px] text-slate-600 tabular-nums">{p.dosisMl.toLocaleString("id-ID")} mL, {p.rute}{p.noBatch && `, batch ${p.noBatch}`}</p>
                <p className="text-[11px] text-muted-foreground tabular-nums">{fmtWaktu(p.diberikanAt)}, {p.petugas}</p>
                {p.alasanZat && <p className="text-[11px] text-slate-600">Alasan memilih zat ini: {p.alasanZat}</p>}
              </div>
              {p.observasi ? (
                <Badge className={cn(LENCANA, "gap-1 tabular-nums", p.observasi.hasil === "AdaReaksi" ? "bg-rose-600 text-white ring-rose-600" : "bg-emerald-50 text-emerald-900 ring-emerald-200")}>
                  {p.observasi.hasil === "AdaReaksi" ? <><Siren aria-hidden="true" />Ada reaksi</> : <><Check aria-hidden="true" />Tanpa reaksi, {jam(p.observasi.at)}</>}
                </Badge>
              ) : (
                <Badge className={cn(LENCANA, "gap-1 tabular-nums", sisa > 0 ? "bg-sky-50 text-sky-900 ring-sky-200" : "bg-amber-50 text-amber-900 ring-amber-300")}>
                  <Clock aria-hidden="true" />{sisa > 0 ? `Observasi sampai ${jam(sampai)}, ${sisa} menit lagi` : "Hasil observasi belum diisi"}
                </Badge>
              )}
              {tulis && (
                <div className="flex items-center gap-1.5">
                  {!p.observasi && <Button type="button" variant="outline" size="xs" className={cn(SENTUH, "bg-white")} disabled={sibuk} onClick={() => kirim(() => tandaiTanpaReaksi(orderId, p.id), "Observasi tercatat", `${nama}, tanpa reaksi`)}><Check aria-hidden="true" />Tanpa reaksi</Button>}
                  <Button type="button" variant="outline" size="xs" className={cn(SENTUH, "bg-white text-rose-700 hover:text-rose-800")} disabled={sibuk} onClick={() => onReaksi(p)}><Siren aria-hidden="true" />Catat reaksi</Button>
                  {p.bisaHapus && p.observasi?.hasil !== "AdaReaksi" && <Button type="button" variant="ghost" size="icon-xs" className={SENTUH} disabled={sibuk} aria-label={`Hapus catatan pemberian ${nama}`} onClick={() => onHapus(p)}><Trash2 aria-hidden="true" /></Button>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <GalatKirim>{galat}</GalatKirim>
    </div>
  );
}

export function FormPemberian({ orderId, data, skrining, dosisBawaan, ruteBawaan, onData, onTutup }: {
  orderId: string;
  data: KontrasDTO;
  skrining: SkriningKontrasDTO;
  dosisBawaan: number | null;
  ruteBawaan: Rute | "";
  onData: (d: KontrasDTO) => void;
  onTutup: () => void;
}) {
  const uid = useId();
  const kosong = isianPemberian(dosisBawaan, ruteBawaan);
  const { isian, berubah, lanjutan, ubah, mulaiDari, tandaiTersimpan } = useIsianDraf(DRAF_PEMBERIAN, orderId, kosong, { pasang: pertahankanIsian });
  const { dosis, konsentrasi, rute, batch, alasan } = isian;
  const kini = useKini();
  const waktu = isian.waktu ?? toLocalInputValue(new Date(kini).toISOString());
  const [dicoba, setDicoba] = useState(false);
  const { sibuk, galat, kirim } = useKirim(orderId, onData);

  const { golongan, ginjal } = skrining.isian;
  const pilihan = [...zatGolongan(golongan), ...(golongan === "Oral" ? [] : zatGolongan("Oral"))];
  const zat = pilihan.some((z) => z.kode === isian.zat) ? isian.zat : "";
  const pemicu = [...new Set(data.reaksi.filter((r) => r.golongan === golongan && r.jenis === "Hipersensitivitas").map((r) => r.zat))];
  const disarankan = pemicu.length ? new Set(zatPengganti(golongan, pemicu).map((z) => z.kode)) : new Set<string>();
  const ginjalRendah = ginjal === "aki" || ginjal === "dialisis" || (skrining.egfr !== null && skrining.egfr < 30);
  const awas = zat ? peringatanZat(zat, data.reaksi, ginjalRendah) : null;
  const nDosis = bacaAngka(dosis);

  const salah = [
    ...(zat ? [] : [{ k: "zat", pesan: "Pilih zat kontras." }]),
    ...(awas?.wajibAlasan && !alasan.trim() ? [{ k: "alasan", pesan: "Isi alasan tetap memakai zat ini." }] : []),
    ...(nDosis ? [] : [{ k: "dosis", pesan: "Isi volume, mis. 90." }]),
    ...(rute ? [] : [{ k: "rute", pesan: "Pilih jalur pemberian." }]),
    ...(waktu ? [] : [{ k: "waktu", pesan: "Isi waktu pemberian." }]),
  ];
  const galatDi = (k: string) => (dicoba ? salah.find((s) => s.k === k)?.pesan ?? null : null);

  async function simpan(e: FormEvent) {
    e.preventDefault();
    if (sibuk) return;
    setDicoba(true);
    if (salah[0]) { fokus(`${uid}-${salah[0].k}`); return; }
    const isi: PemberianKontrasBody = {
      zat, dosisMl: nDosis!, rute: rute as Rute, konsentrasi, noBatch: batch, alasanZat: awas ? alasan : undefined,
      diberikanAt: isian.waktu === null ? new Date().toISOString() : localInputToIso(waktu) ?? waktu,
    };
    const ok = await kirim(() => kirimPasti(
      DRAF_PEMBERIAN.kunci(orderId), isi, (x, id) => catatPemberianKontras(orderId, x, id), { ...isi, diberikanAt: isian.waktu },
    ), "Pemberian kontras tercatat", `${zatDari(zat)?.nama}. Amati pasien minimal 30 menit.`);
    if (ok) { tandaiTersimpan(isian); onTutup(); }
  }

  function batal() {
    mulaiDari(kosong);
    onTutup();
  }

  const teks = (k: string, label: string, nilai: string, set: (v: string) => void, opsi: { contoh?: string; angka?: boolean; maks?: number }) => (
    <div className="min-w-0">
      <label htmlFor={`${uid}-${k}`} className={LABEL}>{label}</label>
      <Input id={`${uid}-${k}`} value={nilai} onChange={(e) => set(e.target.value)} inputMode={opsi.angka ? "decimal" : "text"} maxLength={opsi.maks} autoComplete="off" placeholder={opsi.contoh} className={ISIAN} aria-invalid={!!galatDi(k) || undefined} aria-describedby={galatDi(k) ? `${uid}-${k}-g` : undefined} />
      {galatDi(k) && <Galat id={`${uid}-${k}-g`}>{galatDi(k)}</Galat>}
    </div>
  );

  return (
    <form onSubmit={simpan} noValidate className="@container flex flex-col gap-3.5 rounded-lg bg-slate-50/70 p-3 ring-1 ring-slate-200 ring-inset">
      {lanjutan && (
        <LanjutanDraf
          pada={lanjutan.pada}
          judulBuang="Mulai dari awal?"
          isian={["Pemberian kontras"]}
          onUlang={() => mulaiDari(kosong)}
        />
      )}
      <PilihSatu
        id={`${uid}-zat`} legenda="Zat kontras" nilai={zat} onUbah={(v) => ubah({ zat: v })} galat={galatDi("zat")}
        ket={zat ? `Merek: ${zatDari(zat)?.merek}` : "Cocokkan dengan nama pada botol."}
        opsi={pilihan.map((z) => ({
          v: z.kode, label: z.nama,
          tanda: pemicu.includes(z.kode) ? { teks: "Pernah bereaksi", nada: "awas" } : disarankan.has(z.kode) && !(z.nsf && ginjalRendah) ? { teks: "Disarankan", nada: "baik" } : undefined,
        }))}
      />
      {awas && (
        <div className={cn("flex flex-col gap-2 rounded-lg px-3 py-2.5 ring-1 ring-inset", awas.wajibAlasan ? "bg-rose-50 ring-rose-300" : "bg-amber-50 ring-amber-300")}>
          <p role="status" className="flex items-start gap-1.5 text-xs text-slate-900"><TriangleAlert aria-hidden="true" className={cn("mt-px size-3.5 shrink-0", awas.wajibAlasan ? "text-rose-600" : "text-amber-600")} />{awas.pesan}</p>
          {teks("alasan", awas.wajibAlasan ? "Alasan tetap memakai zat ini" : "Alasan (opsional)", alasan, (v) => ubah({ alasan: v }), { maks: 300 })}
        </div>
      )}
      <div className="grid gap-3 @md:grid-cols-2 @3xl:grid-cols-4">
        {teks("dosis", "Volume (mL)", dosis, (v) => ubah({ dosis: v }), { angka: true, contoh: "mis. 90" })}
        {teks("konsentrasi", "Konsentrasi", konsentrasi, (v) => ubah({ konsentrasi: v }), { maks: 40, contoh: golongan === "Iodium" ? "mis. 350 mgI/mL" : undefined })}
        {teks("batch", "No. batch", batch, (v) => ubah({ batch: v }), { maks: 60 })}
        <div className="min-w-0">
          <label htmlFor={`${uid}-waktu`} className={LABEL}>Waktu pemberian</label>
          <DateTimePicker id={`${uid}-waktu`} value={waktu} onChange={(v) => ubah({ waktu: v })} placeholder="Pilih waktu" />
          {galatDi("waktu") && <Galat id={`${uid}-waktu-g`}>{galatDi("waktu")}</Galat>}
        </div>
      </div>
      <PilihSatu id={`${uid}-rute`} legenda="Jalur" nilai={rute} onUbah={(v) => ubah({ rute: v })} galat={galatDi("rute")} opsi={RUTE.map((r) => ({ v: r, label: r }))} />
      <GalatKirim>{galat}</GalatKirim>
      <div className="flex justify-end gap-2">
        <TombolBatal berubah={berubah} isian="Pemberian kontras" disabled={sibuk} onBatal={batal} />
        <Button type="submit" size="xs" className={SENTUH} disabled={sibuk}>{sibuk ? <Spinner className="size-3" /> : <Save aria-hidden="true" />}Simpan pemberian</Button>
      </div>
    </form>
  );
}

export const TombolCatatPemberian = ({ onClick }: { onClick: () => void }) => (
  <Button type="button" size="xs" className={SENTUH} onClick={onClick}><Plus aria-hidden="true" />Catat pemberian</Button>
);
