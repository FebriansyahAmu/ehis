"use client";

// Tab "Akuisisi & dosis" (opsional) — radiografer pelaksana, waktu, parameter alat, proteksi, dan dosis.
// Isian mengikuti modalitas order; USG & MRI tanpa proteksi/dosis radiasi. Dosis dibandingkan dengan DRL
// dari Katalog Radiologi (tanpa DRL di katalog → tanpa penilaian). Catatan tersimpan bisa diubah selama
// laporan belum terbit; server menyimpan tiap versi. Komponen shadcn: Input · Checkbox · Alert · Button.

import { useId, useState, type FormEvent, type ReactNode } from "react";
import { AlertTriangle, Camera, Pencil, Save, ShieldAlert } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { LanjutanDraf } from "@/components/shared/draf/LanjutanDraf";
import { TombolBatal } from "@/components/shared/draf/TombolBatal";
import { DateTimePicker } from "@/components/shared/inputs/DateTimePicker";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { useIsianDraf } from "@/hooks/useIsianDraf";
import { useSaatBerubah } from "@/hooks/useSaatBerubah";
import { saveRadAkuisisi, type SaveRadAkuisisiBody } from "@/lib/api/rad/radAkuisisi";
import { isiMedan } from "@/lib/draf/gabungIsian";
import { kirimPasti, perluMuatUlang, pesanKirim } from "@/lib/draf/kirimPasti";
import type { RadAkuisisiDTO, RadProteksiInput } from "@/lib/schemas/rad/radAkuisisi";
import type { RadPetugasDTO } from "@/lib/schemas/rad/radOrder";
import { localInputToIso, toLocalInputValue } from "@/lib/time/localTime";
import { cn } from "@/lib/ui/utils";
import { toast } from "@/lib/ui/toastStore";
import type { useRadRoster } from "../useRadRoster";
import { PilihPetugas } from "./PilihPetugas";
import { DRAF_AKUISISI, isianPelaksanaan } from "./isianRad";
import {
  bacaAngka, bisaDitulis, drlOrder, fmtWaktu, isianAkuisisi, nilaiAkuisisi, payloadAkuisisi, pengion,
  type DetailRad, type IsianAkuisisi, type KunciAkuisisi,
} from "./radDetail";

const PROTEKSI: { k: keyof RadProteksiInput; label: string }[] = [
  { k: "apron", label: "Apron timbal" },
  { k: "collar", label: "Pelindung leher" },
  { k: "thyroidShield", label: "Pelindung tiroid" },
  { k: "gonadShield", label: "Pelindung gonad" },
];

export function AkuisisiPane({ detail, roster, ditugaskan, pegawaiId, onSegar, onKeIdentitas }: {
  detail: DetailRad;
  roster: ReturnType<typeof useRadRoster>;
  ditugaskan: boolean;
  /** Akun login — radiografer bawaan bila ditugaskan. */
  pegawaiId: string | null;
  onSegar: () => Promise<void>;
  onKeIdentitas: () => void;
}) {
  const { order, akuisisi } = detail;
  const [ubah, setUbah] = useState(() => DRAF_AKUISISI.baca(order.id) !== null);
  const tulis = bisaDitulis(order.status);

  if (akuisisi && !(ubah && tulis)) {
    return <Tersimpan detail={detail} akuisisi={akuisisi} onUbah={tulis ? () => setUbah(true) : undefined} />;
  }
  if (!tulis) {
    return (
      <Kosong judul="Akuisisi belum dicatat">
        {order.status === "Menunggu"
          ? <>Order belum diterima. <Button variant="link" size="xs" className="h-auto px-0" onClick={onKeIdentitas}>Verifikasi identitas &amp; terima order</Button></>
          : "Pencatatan akuisisi opsional dan tidak diisi pada order ini."}
      </Kosong>
    );
  }
  return (
    <FormAkuisisi
      detail={detail}
      roster={roster}
      ditugaskan={ditugaskan}
      pegawaiId={pegawaiId}
      onKeIdentitas={onKeIdentitas}
      onBatal={akuisisi ? () => setUbah(false) : undefined}
      onSegar={onSegar}
      onSelesai={() => setUbah(false)}
    />
  );
}

// ── Formulir ────────────────────────────────────────────────────────────────

function FormAkuisisi({ detail, roster, ditugaskan, pegawaiId, onKeIdentitas, onBatal, onSegar, onSelesai }: {
  detail: DetailRad; roster: ReturnType<typeof useRadRoster>; ditugaskan: boolean; pegawaiId: string | null;
  onKeIdentitas: () => void; onBatal?: () => void; onSegar: () => Promise<void>; onSelesai: () => void;
}) {
  const { order, item, akuisisi } = detail;
  const uid = useId();
  const { isian: isi, berubah, lanjutan, atur, ubah, gantiDasar, mulaiDari, tandaiTersimpan } = useIsianDraf(DRAF_AKUISISI, order.id, isianPelaksanaan(akuisisi));
  useSaatBerubah(akuisisi, () => gantiDasar(isianPelaksanaan(akuisisi)));
  const { petugas: pilihan, mulai, selesai, nilai, proteksi } = isi;
  const [salah, setSalah] = useState<{ petugas?: boolean; waktu?: boolean; angka: KunciAkuisisi[] }>({ angka: [] });
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  useSaatBerubah(akuisisi?.id, () => setGalat(null));

  // Petugas yang pernah tercatat tetap bisa dipilih walau penugasannya sudah berakhir.
  const petugas: RadPetugasDTO[] = [
    ...roster.petugas,
    ...(akuisisi?.radiografer ?? [])
      .filter((r) => r.pegawaiId && !roster.petugas.some((p) => p.pegawaiId === r.pegawaiId))
      .map((r) => ({ pegawaiId: r.pegawaiId, namaTampil: r.nama, profesi: null })),
  ];
  const radiografer = pilihan ?? (pegawaiId && roster.isAssigned(pegawaiId) ? [pegawaiId] : []);
  const isian = isianAkuisisi(item.modalitas);
  const adaRadiasi = pengion(item.modalitas);

  function batal() {
    mulaiDari(isianPelaksanaan(akuisisi));
    onBatal?.();
  }

  async function simpan(e: FormEvent) {
    e.preventDefault();
    if (sibuk || !ditugaskan) return;
    const p = payloadAkuisisi(item.modalitas, nilai, order.acuan);
    const cek = {
      petugas: radiografer.length === 0,
      waktu: mulai !== "" && selesai !== "" && selesai < mulai,
      angka: p.salah,
    };
    setSalah(cek);
    const fokus = cek.petugas ? `${uid}-petugas` : cek.waktu ? `${uid}-selesai` : cek.angka[0] ? `${uid}-${cek.angka[0]}` : null;
    if (fokus) { document.getElementById(fokus)?.focus(); return; }
    setSibuk(true);
    setGalat(null);
    try {
      const isiAkuisisi: SaveRadAkuisisiBody = {
        radiografer: radiografer.flatMap((id) => {
          const x = petugas.find((q) => q.pegawaiId === id);
          return x ? [{ pegawaiId: id, nama: x.namaTampil }] : [];
        }),
        mulaiAt: localInputToIso(mulai),
        selesaiAt: localInputToIso(selesai),
        paramTeknis: p.paramTeknis,
        dosis: p.dosis,
        proteksi: adaRadiasi ? proteksi : undefined,
      };
      await kirimPasti(DRAF_AKUISISI.kunci(order.id), isiAkuisisi, (baru, idPermintaan) => saveRadAkuisisi(order.id, baru, idPermintaan));
      tandaiTersimpan(isi);
      toast.success("Akuisisi tersimpan", order.namaPasien);
      await onSegar();
      onSelesai();
    } catch (err) {
      setGalat(pesanKirim(err));
      if (perluMuatUlang(err)) await onSegar();
    } finally {
      setSibuk(false);
    }
  }

  const isianAngka = (x: IsianAkuisisi, drl: number | null) => (
    <IsianTeknis
      key={x.k}
      id={`${uid}-${x.k}`}
      isian={x}
      nilai={nilai[x.k] ?? ""}
      salah={salah.angka.includes(x.k)}
      drl={drl}
      onUbah={(v) => atur((kini) => ({ ...kini, nilai: isiMedan(kini.nilai, x.k, v) }))}
    />
  );

  return (
    <form onSubmit={simpan} noValidate className="@container flex flex-col gap-3">
      {lanjutan && (
        <LanjutanDraf
          pada={lanjutan.pada}
          dasarBerubah={lanjutan.dasarBerubah}
          namaData="Catatan akuisisi"
          judulBuang="Mulai dari awal?"
          isian={["Akuisisi dan dosis"]}
          onUlang={() => mulaiDari(isianPelaksanaan(akuisisi))}
        />
      )}
      {!order.verifikasi && (
        <Alert className="border-amber-200 bg-amber-50 py-2.5 text-amber-900 [&>svg]:text-amber-600">
          <ShieldAlert aria-hidden="true" />
          <AlertTitle className="text-xs font-semibold">Identitas pasien belum diverifikasi</AlertTitle>
          <AlertDescription className="text-[11px] text-amber-800">
            <Button type="button" variant="link" size="xs" className="h-auto px-0 text-[11px] text-amber-900" onClick={onKeIdentitas}>Verifikasi sekarang</Button>
          </AlertDescription>
        </Alert>
      )}

      <Bagian judul="Pelaksanaan">
        <div className="grid gap-3 @2xl:grid-cols-3">
          <div className="min-w-0">
            <p id={`${uid}-lp`} className={LABEL}>Radiografer<span aria-hidden="true" className="text-rose-600"> *</span></p>
            <PilihPetugas
              id={`${uid}-petugas`} banyak petugas={petugas} nilai={radiografer} memuat={roster.loading}
              onUbah={(dipilih) => ubah({ petugas: dipilih })} placeholder="Pilih radiografer" labelledBy={`${uid}-lp`}
              describedBy={salah.petugas && !radiografer.length ? `${uid}-gp` : undefined} salah={salah.petugas && !radiografer.length}
            />
            {salah.petugas && !radiografer.length && <Galat id={`${uid}-gp`}>Pilih minimal satu radiografer.</Galat>}
          </div>
          <Waktu id={`${uid}-mulai`} label="Mulai" nilai={mulai} onUbah={(v) => ubah({ mulai: v })} />
          <div className="min-w-0">
            <Waktu id={`${uid}-selesai`} label="Selesai" nilai={selesai} onUbah={(v) => ubah({ selesai: v })} />
            {salah.waktu && selesai < mulai && <Galat id={`${uid}-gs`}>Waktu selesai sebelum waktu mulai.</Galat>}
          </div>
        </div>
      </Bagian>

      {isian.param.length > 0 && (
        <Bagian judul="Parameter alat">
          <div className="grid gap-3 @md:grid-cols-2 @3xl:grid-cols-4">{isian.param.map((x) => isianAngka(x, null))}</div>
        </Bagian>
      )}

      {adaRadiasi && (
        <Bagian judul="Dosis & proteksi">
          {isian.dosis.length > 0 && <div className="grid gap-3 @md:grid-cols-2 @3xl:grid-cols-4">{isian.dosis.map((x) => isianAngka(x, drlDari(detail, x.k)))}</div>}
          <fieldset className={cn(isian.dosis.length > 0 && "mt-3.5")}>
            <legend className={LABEL}>Pelindung yang dipakai</legend>
            <div className="flex flex-wrap gap-1.5">
              {PROTEKSI.map(({ k, label }) => (
                <label key={k} className={cn(
                  "inline-flex h-8 cursor-pointer items-center gap-2 rounded-lg px-2.5 text-xs ring-1 ring-inset transition-colors",
                  proteksi[k] ? "bg-teal-50 font-medium text-teal-900 ring-teal-300" : "bg-white text-slate-700 ring-slate-200 hover:bg-slate-50",
                )}>
                  <Checkbox checked={!!proteksi[k]} onCheckedChange={(v) => atur((kini) => ({ ...kini, proteksi: { ...kini.proteksi, [k]: v === true } }))} />{label}
                </label>
              ))}
            </div>
          </fieldset>
        </Bagian>
      )}

      {!ditugaskan && (
        <p className="flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-2 text-[11px] text-amber-900 ring-1 ring-amber-200 ring-inset">
          <ShieldAlert aria-hidden="true" className="size-3.5 shrink-0 text-amber-600" />Anda belum ditugaskan ke Radiologi, jadi belum bisa menyimpan. Hubungi admin.
        </p>
      )}
      {galat && (
        <p role="alert" className="flex items-start gap-1.5 rounded-lg bg-rose-50 px-2.5 py-2 text-[11px] text-rose-800 ring-1 ring-rose-200 ring-inset">
          <AlertTriangle aria-hidden="true" className="mt-px size-3.5 shrink-0" />{galat}
        </p>
      )}
      <div className="flex justify-end gap-2">
        {onBatal && <TombolBatal berubah={berubah} isian="Akuisisi dan dosis" disabled={sibuk} onBatal={batal} />}
        <Button type="submit" size="xs" className={SENTUH} disabled={sibuk || !ditugaskan}>
          {sibuk ? <Spinner className="size-3" /> : <Save aria-hidden="true" />}Simpan akuisisi
        </Button>
      </div>
    </form>
  );
}

// ── Tampilan tersimpan ──────────────────────────────────────────────────────

function Tersimpan({ detail, akuisisi, onUbah }: { detail: DetailRad; akuisisi: RadAkuisisiDTO; onUbah?: () => void }) {
  const nilai = nilaiAkuisisi(akuisisi);
  const { param, dosis } = isianAkuisisi(detail.item.modalitas);
  const terisi = (xs: IsianAkuisisi[]) => xs.filter((x) => nilai[x.k]);
  const pelindung = PROTEKSI.filter((p) => akuisisi.proteksi?.[p.k]).map((p) => p.label);
  return (
    <div className="@container flex flex-col gap-3">
      <Bagian judul="Pelaksanaan" aksi={onUbah && <Button variant="outline" size="xs" className={cn(SENTUH, "bg-white")} onClick={onUbah}><Pencil aria-hidden="true" />Ubah</Button>}>
        <dl className="grid gap-3 @2xl:grid-cols-3">
          <Butir label="Radiografer">{akuisisi.radiografer.map((r) => r.nama).join(", ") || "—"}</Butir>
          <Butir label="Mulai">{fmtWaktu(akuisisi.mulaiAt)}</Butir>
          <Butir label="Selesai">{fmtWaktu(akuisisi.selesaiAt)}</Butir>
        </dl>
      </Bagian>
      {terisi(param).length > 0 && (
        <Bagian judul="Parameter alat">
          <dl className="grid gap-3 @md:grid-cols-2 @3xl:grid-cols-4">
            {terisi(param).map((x) => <Butir key={x.k} label={x.label}>{nilai[x.k]} {x.satuan}</Butir>)}
          </dl>
        </Bagian>
      )}
      {pengion(detail.item.modalitas) && (
        <Bagian judul="Dosis & proteksi">
          <dl className="grid gap-3 @md:grid-cols-2 @3xl:grid-cols-4">
            {terisi(dosis).map((x) => (
              <Butir key={x.k} label={x.label}>
                {nilai[x.k]} {x.satuan}
                <PenilaianDrl nilai={nilai[x.k] ?? ""} drl={drlTersimpan(akuisisi, x.k) ?? drlDari(detail, x.k)} satuan={x.satuan} />
              </Butir>
            ))}
            <Butir label="Pelindung">{pelindung.join(", ") || "Tidak ada yang dicatat"}</Butir>
          </dl>
        </Bagian>
      )}
    </div>
  );
}

// ── Potongan ────────────────────────────────────────────────────────────────

const LABEL = "mb-1 text-xs font-medium text-slate-800";

const drlDari = (d: DetailRad, k: KunciAkuisisi): number | null =>
  k === "ctdiVol" || k === "dlp" || k === "dap" || k === "waktuFluoro" || k === "doseEntrance" ? drlOrder(d.order.acuan, k) : null;

/** DRL yang berlaku saat akuisisi dicatat. */
function drlTersimpan(a: RadAkuisisiDTO, k: KunciAkuisisi): number | null {
  const d = a.dosis;
  return (k === "ctdiVol" ? d?.drlCtdiVol : k === "dlp" ? d?.drlDlp : k === "doseEntrance" ? d?.drlEntrance : null) ?? null;
}

function PenilaianDrl({ nilai, drl, satuan }: { nilai: string; drl: number | null; satuan?: string }) {
  const n = bacaAngka(nilai);
  if (drl === null || typeof n !== "number") return null;
  const lewat = n > drl;
  return (
    <Badge className={cn("mt-1 h-5 w-fit rounded-md px-1.5 text-[10px] font-semibold ring-1 ring-inset", lewat ? "bg-amber-50 text-amber-900 ring-amber-300" : "bg-emerald-50 text-emerald-800 ring-emerald-200")}>
      {lewat ? "Di atas DRL" : "Dalam DRL"} {drl.toLocaleString("id-ID")} {satuan}
    </Badge>
  );
}

function IsianTeknis({ id, isian, nilai, salah, drl, onUbah }: {
  id: string; isian: IsianAkuisisi; nilai: string; salah: boolean; drl: number | null; onUbah: (v: string) => void;
}) {
  const galat = salah && bacaAngka(nilai) === null;
  return (
    <div className="flex min-w-0 flex-col">
      <label htmlFor={id} className={LABEL}>{isian.label}{isian.satuan && <span className="font-normal text-muted-foreground"> ({isian.satuan})</span>}</label>
      <Input
        id={id}
        value={nilai}
        onChange={(e) => onUbah(e.target.value)}
        inputMode={isian.angka ? "decimal" : "text"}
        autoComplete="off"
        placeholder={isian.contoh && `mis. ${isian.contoh}`}
        aria-invalid={galat || undefined}
        aria-describedby={galat ? `${id}-g` : undefined}
        className="h-8 bg-white text-xs tabular-nums md:text-xs"
      />
      {galat ? <Galat id={`${id}-g`}>Isi dengan angka, mis. 12,5.</Galat> : <PenilaianDrl nilai={nilai} drl={drl} satuan={isian.satuan} />}
    </div>
  );
}

function Waktu({ id, label, nilai, onUbah }: { id: string; label: string; nilai: string; onUbah: (v: string) => void }) {
  return (
    <div className="min-w-0">
      <div className="flex items-center justify-between">
        <label htmlFor={id} className={LABEL}>{label}</label>
        <Button type="button" variant="link" size="xs" className="h-5 px-0 text-[11px]" onClick={() => onUbah(toLocalInputValue(new Date().toISOString()))}>
          Sekarang<span className="sr-only">, isi waktu {label.toLowerCase()}</span>
        </Button>
      </div>
      <DateTimePicker id={id} value={nilai} onChange={onUbah} placeholder="Pilih waktu" />
    </div>
  );
}

function Bagian({ judul, aksi, children }: { judul: string; aksi?: ReactNode; children: ReactNode }) {
  return (
    <section aria-label={judul} className="rounded-xl bg-white p-3.5 shadow-xs ring-1 ring-slate-200">
      <div className="mb-2.5 flex min-h-6 items-center justify-between gap-2">
        <h3 className="text-[13px] font-semibold text-slate-900">{judul}</h3>{aksi}
      </div>
      {children}
    </section>
  );
}

function Butir({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className="flex flex-col text-xs font-medium text-slate-900 tabular-nums">{children}</dd>
    </div>
  );
}

function Galat({ id, children }: { id: string; children: ReactNode }) {
  return <p id={id} className="mt-1 flex items-center gap-1 text-[11px] font-medium text-rose-700"><AlertTriangle aria-hidden="true" className="size-3 shrink-0" />{children}</p>;
}

export function Kosong({ judul, ikon: Ikon = Camera, children }: { judul: string; ikon?: typeof Camera; children: ReactNode }) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center gap-1.5 py-14 text-center">
      <span aria-hidden="true" className="mb-1 flex size-10 items-center justify-center rounded-full bg-slate-100 text-slate-400"><Ikon className="size-5" /></span>
      <h3 className="text-sm font-semibold text-slate-900">{judul}</h3>
      <div className="text-xs text-muted-foreground">{children}</div>
    </div>
  );
}
