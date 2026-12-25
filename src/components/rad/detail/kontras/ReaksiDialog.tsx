"use client";

// Dialog catat reaksi kontras: kejadian sesudah pemberian (jam mulai, tanda vital, penanganan) atau riwayat
// dari pasien (zat bisa tidak diketahui). Jenis dan derajat dihitung dari gejala; hanya dipilih manual bila
// gejalanya tidak diketahui. Menutup dialog yang sudah diisi meminta konfirmasi.

import { useId, useState, type FormEvent } from "react";
import { Save, Siren, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import PilihTanggal from "@/components/rawat-inap/pasienPulang/suratKontrol/PilihTanggal";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { useKirimanMasuk } from "@/hooks/useKirimanMasuk";
import { kabariBelumIkut, kabariTersimpan } from "@/hooks/useKirimanTersimpan";
import { catatReaksiKontras, hapusPemberianKontras, hapusReaksiKontras } from "@/lib/api/rad/kontras";
import { kirimPasti } from "@/lib/draf/kirimPasti";
import {
  AWITAN, DERAJAT, GEJALA, GOLONGAN, JENIS_REAKSI, LABEL_AWITAN, LABEL_DERAJAT, LABEL_GOLONGAN, LABEL_JENIS, LABEL_LUARAN, LUARAN,
  nilaiGejala, PENANGANAN, zatDari, zatGolongan,
  type Awitan, type Derajat, type Golongan, type JenisReaksi, type Luaran,
} from "@/lib/radiologi/kontras/katalogKontras";
import type { KontrasDTO, PemberianKontrasDTO, ReaksiKontrasBody, ReaksiKontrasDTO } from "@/lib/schemas/rad/kontras";
import { localInputToIso, toLocalInputValue } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { bacaAngka, fmtWaktu } from "../radDetail";
import { fokus, Galat, GalatKirim, ISIAN, LABEL, LencanaReaksi, PilihBanyak, PilihSatu, useKirim } from "./kontrasUi";

const TAK_TAHU = "tidakTahu";

/** Isi awal: pemberian = kejadian; null = riwayat (golongan/zat bisa dari label rekam medis). */
export interface AwalReaksi { pemberian: PemberianKontrasDTO | null; golongan: Golongan | null; zat: string | null }

const kunciReaksi = (orderId: string, { pemberian }: AwalReaksi) => `reaksi-kontras:${orderId}:${pemberian?.id ?? "riwayat"}`;

export function ReaksiDialog({ awal, orderId, tercatat, onData, onTutup }: {
  awal: AwalReaksi | null; orderId: string; tercatat: readonly ReaksiKontrasDTO[]; onData: (d: KontrasDTO) => void; onTutup: () => void;
}) {
  const [diubahPada, setDiubahPada] = useState(0);
  const [tanya, setTanya] = useState(false);
  const kotor = diubahPada > 0;
  function tutup() { setDiubahPada(0); setTanya(false); onTutup(); }
  const mintaTutup = () => (kotor ? setTanya(true) : tutup());
  useKirimanMasuk(awal && kunciReaksi(orderId, awal), (id) => tercatat.some((r) => r.id === id), (dikirimPada) => {
    if (diubahPada > dikirimPada) {
      kabariBelumIkut("Reaksi kontras");
      return;
    }
    kabariTersimpan("Reaksi kontras");
    tutup();
  });
  return (
    <Dialog open={!!awal} onOpenChange={(v) => { if (!v) mintaTutup(); }}>
      <DialogContent data-accent="teal" className="max-h-[92dvh] gap-0 overflow-hidden p-0 sm:max-w-3xl" onInteractOutside={(e) => { if (kotor) e.preventDefault(); }}>
        {awal && <Isi awal={awal} orderId={orderId} onData={onData} tanya={tanya} onKotor={() => setDiubahPada(Date.now())} onLanjut={() => setTanya(false)} onMintaTutup={mintaTutup} onSelesai={tutup} />}
      </DialogContent>
    </Dialog>
  );
}

function Isi({ awal, orderId, onData, tanya, onKotor, onLanjut, onMintaTutup, onSelesai }: {
  awal: AwalReaksi; orderId: string; onData: (d: KontrasDTO) => void; tanya: boolean;
  onKotor: () => void; onLanjut: () => void; onMintaTutup: () => void; onSelesai: () => void;
}) {
  const uid = useId();
  const p = awal.pemberian;
  const [golongan, setGolongan] = useState<Golongan | "">(p?.golongan ?? awal.golongan ?? "");
  const [zat, setZat] = useState(p?.zat ?? awal.zat ?? "");
  const [waktuRiwayat, setWaktuRiwayat] = useState("");
  // DateTimePicker global tidak bisa diklik di dalam Dialog Radix (portal ke body) → tanggal + jam ketik.
  const [awalMulai] = useState(() => toLocalInputValue(new Date().toISOString()));
  const [tgl, setTgl] = useState(awalMulai.slice(0, 10));
  const [jam, setJam] = useState(awalMulai.slice(11, 16));
  const mulai = tgl && /^([01]\d|2[0-3]):[0-5]\d$/.test(jam) ? `${tgl}T${jam}` : "";
  const [awitan, setAwitan] = useState<Awitan | "">("");
  const [gejala, setGejala] = useState<string[]>([]);
  const [jenis, setJenis] = useState<JenisReaksi | "">("");
  const [derajat, setDerajat] = useState<Derajat | "">("");
  const [penanganan, setPenanganan] = useState<string[]>([]);
  const [vital, setVital] = useState({ td: "", nadi: "", napas: "", spo2: "" });
  const [luaran, setLuaran] = useState<Luaran | "">("");
  const [triptase, setTriptase] = useState(false);
  const [rujuk, setRujuk] = useState<boolean | null>(null);
  const [catatan, setCatatan] = useState("");
  const [dicoba, setDicoba] = useState(false);
  const { sibuk, galat, kirim } = useKirim(orderId, onData);
  const ubah = <T,>(set: (v: T) => void) => (v: T) => { set(v); onKotor(); };

  const nilai = nilaiGejala(gejala);
  const hasil = nilai ?? (jenis && derajat ? { jenis, derajat, bahayaKulit: false } : null);
  // Reaksi alergi sedang/berat: rujukan alergi tercentang sejak awal, tetap bisa dilepas.
  const rujukAlergi = rujuk ?? (hasil?.jenis === "Hipersensitivitas" && (hasil.derajat === "Sedang" || hasil.derajat === "Berat"));
  const angka = { nadi: bacaAngka(vital.nadi), napas: bacaAngka(vital.napas), spo2: bacaAngka(vital.spo2) };

  const salah: { k: string; pesan: string }[] = [
    ...(golongan ? [] : [{ k: "golongan", pesan: "Pilih golongan kontras." }]),
    ...(zat ? [] : golongan ? [{ k: "zat", pesan: "Pilih zat, atau Tidak diketahui." }] : []),
    ...(p && !mulai ? [{ k: "mulai", pesan: "Isi tanggal dan jam, mis. 14:30." }] : []),
    ...(!p && !awitan ? [{ k: "awitan", pesan: "Pilih kapan gejala muncul." }] : []),
    ...(p && !nilai ? [{ k: "gejala", pesan: "Pilih gejala yang terjadi." }] : []),
    ...(!p && !nilai && !jenis ? [{ k: "jenis", pesan: "Pilih gejala di atas, atau jenis reaksinya." }] : []),
    ...(!p && !nilai && !derajat ? [{ k: "derajat", pesan: "Pilih derajat." }] : []),
    ...(p && vital.td.trim() && !/^\d{2,3}\/\d{2,3}$/.test(vital.td.trim()) ? [{ k: "td", pesan: "Mis. 120/80." }] : []),
    ...(p ? (["nadi", "napas", "spo2"] as const).filter((k) => angka[k] === null || (k === "spo2" && (angka[k] ?? 0) > 100)).map((k) => ({ k, pesan: "Isi dengan angka." })) : []),
    ...(luaran ? [] : [{ k: "luaran", pesan: "Pilih kondisi akhir." }]),
  ];
  const galatDi = (k: string) => (dicoba ? salah.find((s) => s.k === k)?.pesan ?? null : null);

  async function simpan(e: FormEvent) {
    e.preventDefault();
    if (sibuk) return;
    setDicoba(true);
    if (salah[0] || !golongan || !luaran) { if (salah[0]) fokus(`${uid}-${salah[0].k}`); return; }
    const isi: ReaksiKontrasBody = {
      pemberianId: p?.id, golongan, zat: zat === TAK_TAHU ? null : zat,
      waktuRiwayat: p ? undefined : waktuRiwayat,
      mulaiAt: p ? (localInputToIso(mulai) ?? mulai) : undefined,
      awitan: awitan || "tidakTahu", // kejadian: dihitung server dari jam pemberian
      gejala, jenis: nilai ? undefined : jenis || undefined, derajat: nilai ? undefined : derajat || undefined,
      penanganan,
      vital: p && Object.values(vital).some((v) => v.trim()) ? { td: vital.td, nadi: angka.nadi ?? null, napas: angka.napas ?? null, spo2: angka.spo2 ?? null } : undefined,
      luaran, triptase: !!p && triptase, rujukAlergi, catatan,
    };
    const ok = await kirim(() => kirimPasti(kunciReaksi(orderId, awal), isi, (x, id) => catatReaksiKontras(orderId, x, id)), "Reaksi kontras tercatat", hasil?.jenis === "Hipersensitivitas" ? "Masuk juga ke daftar alergi pasien." : undefined);
    if (ok) onSelesai();
  }

  const isianVital = (k: keyof typeof vital, label: string) => (
    <div className="min-w-0">
      <label htmlFor={`${uid}-${k}`} className="mb-1 block text-[11px] text-slate-600">{label}</label>
      <Input id={`${uid}-${k}`} value={vital[k]} onChange={(e) => ubah(setVital)({ ...vital, [k]: e.target.value })} inputMode={k === "td" ? "text" : "numeric"} maxLength={7} autoComplete="off" className={ISIAN} aria-invalid={!!galatDi(k) || undefined} aria-describedby={galatDi(k) ? `${uid}-${k}-g` : undefined} />
      {galatDi(k) && <Galat id={`${uid}-${k}-g`}>{galatDi(k)}</Galat>}
    </div>
  );
  const centang = (label: string, ket: string, v: boolean, set: (v: boolean) => void) => (
    <label className="flex cursor-pointer items-start gap-2 text-xs text-slate-800">
      <Checkbox checked={v} onCheckedChange={(x) => ubah(set)(x === true)} className="mt-0.5" />
      <span>{label}<span className="block text-[11px] text-muted-foreground">{ket}</span></span>
    </label>
  );

  return (
    <form onSubmit={simpan} noValidate className="flex max-h-[92dvh] flex-col">
      <DialogHeader className="gap-1 border-b border-slate-100 px-5 pt-5 pb-3.5 text-left">
        <DialogTitle className="text-sm font-semibold">{p ? "Catat reaksi setelah kontras" : "Catat riwayat reaksi kontras"}</DialogTitle>
        <DialogDescription className="text-xs tabular-nums">
          {p ? `${zatDari(p.zat)?.nama ?? p.zat}, ${p.dosisMl.toLocaleString("id-ID")} mL, diberikan ${fmtWaktu(p.diberikanAt)}.` : "Reaksi yang pernah dialami pasien sebelum pemeriksaan ini."}
        </DialogDescription>
      </DialogHeader>

      <div className="@container relative flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
        {!p && <>
          <PilihSatu id={`${uid}-golongan`} legenda="Golongan kontras" nilai={golongan} galat={galatDi("golongan")} onUbah={(g) => { setGolongan(g); setZat(""); onKotor(); }} opsi={GOLONGAN.map((g) => ({ v: g, label: LABEL_GOLONGAN[g] }))} />
          {golongan && <PilihSatu id={`${uid}-zat`} legenda="Zat" ket={zatDari(zat) && `Merek: ${zatDari(zat)!.merek}`} nilai={zat} galat={galatDi("zat")} onUbah={ubah(setZat)} opsi={[...zatGolongan(golongan).map((z) => ({ v: z.kode, label: z.nama })), { v: TAK_TAHU, label: "Tidak diketahui" }]} />}
        </>}

        <div className="grid gap-3 @lg:grid-cols-2">
          {p ? (
            <fieldset className="min-w-0">
              <legend className={LABEL}>Gejala mulai</legend>
              <div className="flex flex-wrap items-center gap-2">
                <PilihTanggal id={`${uid}-tgl`} value={tgl} onChange={ubah(setTgl)} min={toLocalInputValue(p.diberikanAt).slice(0, 10)} max={awalMulai.slice(0, 10)} hariIni={awalMulai.slice(0, 10)} />
                <Input
                  id={`${uid}-mulai`} aria-label="Jam gejala mulai" value={jam} onChange={(e) => ubah(setJam)(e.target.value.replace(/[^\d:]/g, "").slice(0, 5))} inputMode="numeric" autoComplete="off" placeholder="JJ:MM"
                  className={cn(ISIAN, "w-20")} aria-invalid={!!galatDi("mulai") || undefined} aria-describedby={galatDi("mulai") ? `${uid}-mulai-g` : undefined}
                />
              </div>
              {galatDi("mulai") && <Galat id={`${uid}-mulai-g`}>{galatDi("mulai")}</Galat>}
            </fieldset>
          ) : <>
            <div className="min-w-0">
              <label htmlFor={`${uid}-wr`} className={LABEL}>Perkiraan waktu <span className="font-normal text-muted-foreground">(opsional)</span></label>
              <Input id={`${uid}-wr`} value={waktuRiwayat} onChange={(e) => ubah(setWaktuRiwayat)(e.target.value)} maxLength={60} autoComplete="off" placeholder="mis. 2023, saat CT perut" className={ISIAN} />
            </div>
            <PilihSatu id={`${uid}-awitan`} legenda="Gejala muncul" nilai={awitan} galat={galatDi("awitan")} onUbah={ubah(setAwitan)} opsi={AWITAN.map((a) => ({ v: a, label: LABEL_AWITAN[a] }))} />
          </>}
        </div>

        <section id={`${uid}-gejala`} aria-label="Gejala" className="flex flex-col gap-2">
          <p className={cn(LABEL, "mb-0")}>Gejala{!p && <span className="font-normal text-muted-foreground"> (kosongkan bila tidak diketahui)</span>}</p>
          {JENIS_REAKSI.map((j) => (
            <div key={j}>
              <p className="mb-1 text-[11px] text-slate-600">{LABEL_JENIS[j]}</p>
              <PilihBanyak label={LABEL_JENIS[j]} opsi={GEJALA.filter((g) => g.jenis === j).map((g) => ({ v: g.kode, label: g.label }))} nilai={gejala} onUbah={ubah(setGejala)} />
            </div>
          ))}
          {galatDi("gejala") && <Galat id={`${uid}-gejala-g`}>{galatDi("gejala")}</Galat>}
        </section>

        {!p && !nilai && (
          <div className="grid gap-3 @lg:grid-cols-2">
            <PilihSatu id={`${uid}-jenis`} legenda="Jenis reaksi" ket="Bila ragu, pilih reaksi alergi." nilai={jenis} galat={galatDi("jenis")} onUbah={ubah(setJenis)} opsi={JENIS_REAKSI.map((j) => ({ v: j, label: LABEL_JENIS[j] }))} />
            <PilihSatu id={`${uid}-derajat`} legenda="Derajat" ket="Perlu dirawat atau disuntik darurat berarti berat." nilai={derajat} galat={galatDi("derajat")} onUbah={ubah(setDerajat)} opsi={DERAJAT.map((d) => ({ v: d, label: d === "TidakDiketahui" ? "Tidak diketahui" : LABEL_DERAJAT[d] }))} />
          </div>
        )}

        <div aria-live="polite">
          {hasil && (
            <div className={cn("flex flex-col gap-1 rounded-lg px-3 py-2.5 ring-1 ring-inset", hasil.derajat === "Berat" ? "bg-rose-50 ring-rose-300" : "bg-slate-50 ring-slate-200")}>
              <p className="flex flex-wrap items-center gap-2 text-[11px] text-slate-600">Dinilai sebagai <LencanaReaksi jenis={hasil.jenis} derajat={hasil.derajat} /></p>
              {p && hasil.derajat === "Berat" && hasil.jenis === "Hipersensitivitas" && !hasil.bahayaKulit && <p className="flex items-start gap-1.5 text-xs font-medium text-rose-900"><Siren aria-hidden="true" className="mt-px size-3.5 shrink-0" />Panggil tim resusitasi. Dewasa: adrenalin 0,5 mg IM di paha luar.</p>}
              {hasil.bahayaKulit && <p className="flex items-start gap-1.5 text-xs font-medium text-rose-900"><TriangleAlert aria-hidden="true" className="mt-px size-3.5 shrink-0" />Curiga reaksi kulit berat. Golongan kontras ini tidak boleh diberikan lagi.</p>}
              <p className="text-[11px] text-slate-600">{hasil.jenis === "Hipersensitivitas" ? "Akan masuk ke daftar alergi pasien." : "Bukan alergi, jadi tidak masuk daftar alergi pasien."}</p>
            </div>
          )}
        </div>

        {p && (
          <fieldset>
            <legend className={LABEL}>Tanda vital saat reaksi</legend>
            <div className="grid grid-cols-2 gap-3 @lg:grid-cols-4">{isianVital("td", "Tekanan darah (mmHg)")}{isianVital("nadi", "Nadi (x/menit)")}{isianVital("napas", "Napas (x/menit)")}{isianVital("spo2", "SpO2 (%)")}</div>
          </fieldset>
        )}
        <div>
          <p className={LABEL}>Penanganan</p>
          <PilihBanyak label="Penanganan" opsi={Object.entries(PENANGANAN).map(([v, label]) => ({ v, label }))} nilai={penanganan} onUbah={ubah(setPenanganan)} />
        </div>
        <PilihSatu id={`${uid}-luaran`} legenda="Kondisi akhir" nilai={luaran} galat={galatDi("luaran")} onUbah={ubah(setLuaran)} opsi={LUARAN.map((l) => ({ v: l, label: LABEL_LUARAN[l] }))} />
        <div className="grid gap-3 @lg:grid-cols-2">
          {centang("Rujuk ke dokter alergi", "Disarankan untuk reaksi alergi sedang dan berat.", rujukAlergi, setRujuk)}
          {p && centang("Triptase diperiksa", "Ambil darah 1 sampai 4 jam setelah gejala, ulangi minimal 24 jam setelah pulih.", triptase, setTriptase)}
        </div>
        <div>
          <label htmlFor={`${uid}-catatan`} className={LABEL}>Catatan <span className="font-normal text-muted-foreground">(opsional)</span></label>
          <Textarea id={`${uid}-catatan`} rows={2} maxLength={1000} value={catatan} onChange={(e) => ubah(setCatatan)(e.target.value)} className="min-h-14 bg-white text-xs md:text-xs" />
        </div>
        <GalatKirim>{galat}</GalatKirim>
      </div>

      {tanya && (
        <div role="alert" className="flex flex-wrap items-center gap-2 border-t border-amber-200 bg-amber-50 px-5 py-2.5 text-xs text-amber-900">
          <span className="flex-1">Isian belum disimpan.</span>
          <Button type="button" variant="outline" size="xs" className="bg-white" autoFocus onClick={onLanjut}>Lanjutkan mengisi</Button>
          <Button type="button" variant="destructive" size="xs" onClick={onSelesai}>Buang isian</Button>
        </div>
      )}
      <div className="flex justify-end gap-2 border-t border-slate-100 bg-slate-50/60 px-5 py-3">
        <Button type="button" variant="outline" size="xs" disabled={sibuk} onClick={onMintaTutup}>Batal</Button>
        <Button type="submit" size="xs" disabled={sibuk}>{sibuk ? <Spinner className="size-3" /> : <Save aria-hidden="true" />}Simpan reaksi</Button>
      </div>
    </form>
  );
}

// ── Hapus (salah catat) ─────────────────────────────────────────────────────

export interface SasaranHapus { jenis: "pemberian" | "reaksi"; id: string; nama: string; ikutAlergi: boolean }

export function HapusDialog({ sasaran, orderId, onData, onTutup }: {
  sasaran: SasaranHapus | null; orderId: string; onData: (d: KontrasDTO) => void; onTutup: () => void;
}) {
  return (
    <Dialog open={!!sasaran} onOpenChange={(v) => { if (!v) onTutup(); }}>
      <DialogContent data-accent="teal" className="sm:max-w-sm">
        {sasaran && <IsiHapus sasaran={sasaran} orderId={orderId} onData={onData} onTutup={onTutup} />}
      </DialogContent>
    </Dialog>
  );
}

function IsiHapus({ sasaran: s, orderId, onData, onTutup }: { sasaran: SasaranHapus; orderId: string; onData: (d: KontrasDTO) => void; onTutup: () => void }) {
  const uid = useId();
  const [alasan, setAlasan] = useState("");
  const [dicoba, setDicoba] = useState(false);
  const { sibuk, galat, kirim } = useKirim(orderId, onData);
  const salah = dicoba && alasan.trim().length < 5;
  async function hapus(e: FormEvent) {
    e.preventDefault();
    if (sibuk) return;
    setDicoba(true);
    if (alasan.trim().length < 5) { fokus(`${uid}-a`); return; }
    const aksi = s.jenis === "reaksi" ? hapusReaksiKontras : hapusPemberianKontras;
    if (await kirim(() => aksi(orderId, s.id, alasan), "Catatan dihapus", s.nama)) onTutup();
  }
  return (
    <form onSubmit={hapus} noValidate className="flex flex-col gap-3">
      <DialogHeader>
        <DialogTitle className="text-sm">Hapus catatan {s.jenis}?</DialogTitle>
        <DialogDescription className="text-xs">{s.nama}. Hanya untuk catatan yang keliru.{s.ikutAlergi && " Baris yang sama di daftar alergi pasien ikut dihapus."}</DialogDescription>
      </DialogHeader>
      <div>
        <label htmlFor={`${uid}-a`} className={LABEL}>Alasan</label>
        <Input id={`${uid}-a`} value={alasan} onChange={(e) => setAlasan(e.target.value)} maxLength={300} autoComplete="off" className={ISIAN} aria-invalid={salah || undefined} aria-describedby={salah ? `${uid}-ag` : undefined} />
        {salah && <Galat id={`${uid}-ag`}>Isi alasan, minimal 5 karakter.</Galat>}
      </div>
      <GalatKirim>{galat}</GalatKirim>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" size="xs" className={SENTUH} disabled={sibuk} onClick={onTutup}>Batal</Button>
        <Button type="submit" variant="destructive" size="xs" className={SENTUH} disabled={sibuk}>{sibuk && <Spinner className="size-3" />}Hapus</Button>
      </div>
    </form>
  );
}
