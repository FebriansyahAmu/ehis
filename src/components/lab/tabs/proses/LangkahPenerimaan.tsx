"use client";

// Langkah 1 — Penerimaan sampel. Analis mencocokkan label tabung dengan formulir permintaan (SKP 1:
// minimal 2 penanda — nama + tanggal lahir/No. RM) dan menilai kelayakan sampel, lalu menerima order
// (server: Menunggu → Diterima + stempel waktu & penerima dari akun login). Tombol tidak dikunci:
// kesalahan ditampilkan saat dikirim dan fokus pindah ke isian pertama yang belum benar.
// Sesudah diterima → ringkasan satu baris. Order rawat jalan diterima otomatis saat dibuat.
// Komponen shadcn: Checkbox · RadioGroup · Alert · Button · Collapsible.

import { useId, useRef, useState, type FormEvent, type ReactNode, type RefObject } from "react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { AlertTriangle, ChevronDown, ShieldAlert, ShieldCheck, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Spinner } from "@/components/ui/spinner";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { cn } from "@/lib/ui/utils";
import { toast } from "@/lib/ui/toastStore";
import { ApiError } from "@/lib/api/client";
import { receiveLabOrder } from "@/lib/api/lab/labOrder";
import type { LabOrder } from "../../labShared";
import { Langkah } from "@/components/shared/langkah/Langkah";
import { identitasCukup, KRITERIA_TOLAK, type PenandaIdentitas } from "./prosesShared";

type Kelayakan = "layak" | "tidak";

const fmtWaktu = (iso?: string) =>
  iso ? new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "";

export function LangkahPenerimaan({
  order, penerima, bolehTerima, onDiterima,
}: {
  order: LabOrder;
  /** Nama akun login (penerima). */
  penerima: string;
  /** false = akun tidak ditugaskan ke Laboratorium (server juga menolak). */
  bolehTerima: boolean;
  onDiterima: () => void;
}) {
  const diterima = order.status !== "Menunggu";

  if (diterima) {
    return (
      <Langkah
        no={1}
        judul="Penerimaan sampel"
        status="selesai"
        ket={order.timestamps.terima
          ? <>Diterima <span className="font-medium text-slate-700">{order.diterima_oleh || "petugas Lab"}</span> · <time dateTime={order.timestamps.terima} className="tabular-nums">{fmtWaktu(order.timestamps.terima)}</time></>
          : "Order rawat jalan — diterima otomatis saat order dibuat"}
      />
    );
  }

  return (
    <Langkah no={1} judul="Penerimaan sampel" status="aktif" ket="Cocokkan label tabung dengan formulir permintaan, lalu nilai kelayakan sampel">
      <FormPenerimaan order={order} penerima={penerima} bolehTerima={bolehTerima} onDiterima={onDiterima} />
    </Langkah>
  );
}

function FormPenerimaan({ order, penerima, bolehTerima, onDiterima }: {
  order: LabOrder; penerima: string; bolehTerima: boolean; onDiterima: () => void;
}) {
  const uid = useId();
  const [cek, setCek] = useState<Record<PenandaIdentitas, boolean>>({ nama: false, tglLahir: false, noRm: false });
  const [layak, setLayak] = useState<Kelayakan | "">("");
  const [dicoba, setDicoba] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const refNama = useRef<HTMLButtonElement>(null);
  const refTgl = useRef<HTMLButtonElement>(null);
  const refLayak = useRef<HTMLDivElement>(null);

  const identitasOk = identitasCukup(cek);
  const tglLahir = order.tanggalLahir
    ? new Date(order.tanggalLahir).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })
    : "—";
  const penanda: { k: PenandaIdentitas; label: string; nilai: string; ref?: RefObject<HTMLButtonElement | null> }[] = [
    { k: "nama", label: "Nama lengkap", nilai: order.namaPasien, ref: refNama },
    { k: "tglLahir", label: "Tanggal lahir", nilai: tglLahir, ref: refTgl },
    { k: "noRm", label: "No. rekam medis", nilai: order.noRM },
  ];

  async function kirim(e: FormEvent) {
    e.preventDefault();
    setDicoba(true);
    if (!identitasOk) { (cek.nama ? refTgl : refNama).current?.focus(); return; }
    if (layak !== "layak") { refLayak.current?.querySelector<HTMLElement>("[role=radio]")?.focus(); return; }
    if (sibuk) return;
    setSibuk(true);
    setGalat(null);
    try {
      await receiveLabOrder(order.id);
      toast.success("Order diterima", `${order.namaPasien} · lanjut entry hasil`);
      onDiterima();
    } catch (err) {
      setGalat(err instanceof ApiError ? err.message : "Gagal menerima order — periksa koneksi lalu coba lagi");
      if (err instanceof ApiError && err.status === 409) onDiterima(); // sudah diterima petugas lain
    } finally {
      setSibuk(false);
    }
  }

  return (
    <form onSubmit={kirim} aria-labelledby="langkah-1" noValidate className="flex flex-col gap-3.5 p-3.5">
      {/* Identitas */}
      <fieldset aria-describedby={`${uid}-id-ket`} className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-xs font-medium text-slate-800">Identitas pada label sampel cocok dengan</legend>
        <p id={`${uid}-id-ket`} className={cn("-mt-1 mb-1 text-[11px]", dicoba && !identitasOk ? "font-medium text-rose-700" : "text-muted-foreground")}>
          {dicoba && !identitasOk && <AlertTriangle aria-hidden="true" className="mr-1 inline size-3 -translate-y-px" />}
          Minimal 2 penanda: nama lengkap ditambah tanggal lahir atau No. RM.
        </p>
        <ul className="grid gap-1.5 @xl:grid-cols-3">
          {penanda.map(({ k, label, nilai, ref }) => (
            <li key={k}>
              <label
                htmlFor={`${uid}-${k}`}
                className={cn(
                  "flex h-full cursor-pointer items-start gap-2.5 rounded-lg px-2.5 py-2 ring-1 ring-inset transition-colors",
                  cek[k] ? "bg-emerald-50/70 ring-emerald-300" : "bg-white ring-slate-200 hover:bg-slate-50",
                  dicoba && !identitasOk && !cek[k] && (k === "nama" || !cek.tglLahir) && "ring-rose-300",
                )}
              >
                <Checkbox
                  id={`${uid}-${k}`}
                  ref={ref}
                  checked={cek[k]}
                  onCheckedChange={(v) => setCek((c) => ({ ...c, [k]: v === true }))}
                  aria-invalid={dicoba && !identitasOk && !cek[k] ? true : undefined}
                  className="mt-0.5"
                />
                <span className="min-w-0">
                  <span className="block text-[11px] text-muted-foreground">{label}{k === "nama" && <span className="text-rose-600" aria-hidden="true"> *</span>}</span>
                  <span className="block truncate text-xs font-semibold text-slate-900 tabular-nums">{nilai}</span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>

      {/* Kelayakan sampel */}
      <fieldset className="flex flex-col gap-1.5">
        <legend className="mb-1.5 text-xs font-medium text-slate-800">Kondisi sampel</legend>
        <RadioGroupPrimitive.Root
          ref={refLayak}
          value={layak}
          onValueChange={(v) => setLayak(v as Kelayakan)}
          aria-label="Kondisi sampel"
          aria-invalid={dicoba && layak !== "layak" ? true : undefined}
          className="flex flex-wrap gap-1.5"
        >
          <Pilihan value="layak" nada="emerald"><ShieldCheck aria-hidden="true" className="size-3.5" />Layak diperiksa</Pilihan>
          <Pilihan value="tidak" nada="rose"><ShieldAlert aria-hidden="true" className="size-3.5" />Tidak layak</Pilihan>
        </RadioGroupPrimitive.Root>
        {dicoba && layak === "" && <p className="text-[11px] font-medium text-rose-700">Pilih kondisi sampel.</p>}
        {layak === "tidak" && (
          <Alert className="mt-1 border-amber-200 bg-amber-50 py-2.5 text-amber-900 [&>svg]:text-amber-600">
            <AlertTriangle aria-hidden="true" />
            <AlertTitle className="text-xs font-semibold">Jangan terima order dengan sampel yang tidak layak</AlertTitle>
            <AlertDescription className="text-[11px] text-amber-800">
              Hubungi {order.unitAsal}{order.dokter ? ` (${order.dokter})` : ""} untuk pengambilan sampel ulang. Order tetap menunggu sampai sampel baru diterima.
            </AlertDescription>
          </Alert>
        )}
        <Collapsible>
          <CollapsibleTrigger className="group inline-flex items-center gap-1 rounded-sm text-[11px] font-medium text-sky-700 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring">
            Kriteria penolakan sampel
            <ChevronDown aria-hidden="true" className="size-3 transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none" />
          </CollapsibleTrigger>
          <CollapsibleContent>
            <dl className="mt-1.5 grid gap-x-3 gap-y-1 rounded-lg bg-slate-50 p-2.5 text-[11px] @xl:grid-cols-2">
              {KRITERIA_TOLAK.map(({ k, d }) => (
                <div key={k} className="flex gap-2">
                  <dt className="w-28 shrink-0 font-medium text-slate-800">{k}</dt>
                  <dd className="text-slate-600">{d}</dd>
                </div>
              ))}
            </dl>
          </CollapsibleContent>
        </Collapsible>
      </fieldset>

      {!bolehTerima && (
        <Alert className="border-amber-200 bg-amber-50 py-2.5 text-amber-900 [&>svg]:text-amber-600">
          <ShieldAlert aria-hidden="true" />
          <AlertTitle className="text-xs font-semibold">Anda belum ditugaskan ke Laboratorium</AlertTitle>
          <AlertDescription className="text-[11px] text-amber-800">Hanya petugas yang ditugaskan (SDM Assignment) yang dapat menerima order. Hubungi admin.</AlertDescription>
        </Alert>
      )}
      {galat && (
        <p role="alert" className="flex items-start gap-1.5 rounded-lg bg-rose-50 px-2.5 py-2 text-[11px] text-rose-800 ring-1 ring-rose-200 ring-inset">
          <AlertTriangle aria-hidden="true" className="mt-px size-3.5 shrink-0" />{galat}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
        <span className="flex min-w-0 flex-1 basis-48 items-center gap-1.5 text-[11px] text-muted-foreground">
          <UserRound aria-hidden="true" className="size-3.5 shrink-0" />
          Diterima oleh <span className="truncate font-medium text-slate-800">{penerima || "—"}</span>
          <span className="rounded bg-slate-100 px-1 text-[10px] text-slate-500">akun login</span>
        </span>
        <Button type="submit" size="xs" disabled={sibuk || !bolehTerima} aria-describedby={`${uid}-id-ket`}>
          {sibuk ? <Spinner className="size-3" /> : <ShieldCheck aria-hidden="true" />}
          Terima order
        </Button>
      </div>
    </form>
  );
}

function Pilihan({ value, nada, children }: { value: Kelayakan; nada: "emerald" | "rose"; children: ReactNode }) {
  return (
    <RadioGroupPrimitive.Item
      value={value}
      className={cn(
        SENTUH,
        "inline-flex h-7 items-center gap-1.5 rounded-md bg-white px-2.5 text-xs font-medium text-slate-700 ring-1 ring-slate-200 ring-inset transition-colors",
        "hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600",
        nada === "emerald"
          ? "data-[state=checked]:bg-emerald-50 data-[state=checked]:text-emerald-900 data-[state=checked]:ring-2 data-[state=checked]:ring-emerald-600"
          : "data-[state=checked]:bg-rose-50 data-[state=checked]:text-rose-900 data-[state=checked]:ring-2 data-[state=checked]:ring-rose-600",
      )}
    >
      {children}
    </RadioGroupPrimitive.Item>
  );
}
