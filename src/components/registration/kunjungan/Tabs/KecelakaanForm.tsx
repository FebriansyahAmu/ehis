"use client";

// Tab Data Kecelakaan (detail kunjungan registrasi) — persist encounter.Kecelakaan (1:1 kunjungan).
// • Jenis: Lalu lintas (Jasa Raharja) · Kecelakaan kerja (BPJS TK/JKK) · Lainnya — kartu radio shadcn.
// • Tata letak 2 kolom berdasar lebar WADAH (container query): kiri isian, kanan ringkasan
//   (penjamin + kelengkapan yang bisa diklik → fokus ke isian kosong · jaminan di SEP · berkas cetak).
// • Semua pilihan = tombol kecil yang selalu terlihat; tanggal/jam DIKETIK — tanpa dropdown/picker bawaan.
// • Simpan = bilah lengket (status perubahan, Batalkan perubahan, Simpan, Ctrl/⌘+S). Hasil lewat toast
//   (dulu layar "Tersimpan" yang menutupi form). Gagal muat → pesan + Coba lagi (dulu form kosong
//   yang bisa menimpa data tersimpan). Perubahan belum disimpan bertahan saat pindah tab (memori) +
//   peringatan saat menutup halaman. Kunjungan dibatalkan / tanpa izin → hanya-baca.
// • Pasien demo (id non-UUID) → hanya di layar ini.
// Tombol xs; aksen emerald. Komponen shadcn: Card · RadioGroup · Button · Input · Textarea · Switch ·
// Popover · Command · Dialog · Skeleton.

import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Car, Check, HardHat, Info, Lock, Receipt, RotateCcw, Save, TriangleAlert, type LucideIcon } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RadioGroup } from "@/components/ui/radio-group";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { useCan } from "@/components/auth/Can";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { MEDAN_INPUT, SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import { getKecelakaan, saveKecelakaan } from "@/lib/api/kecelakaan";
import type { KunjunganRecord, PatientMaster } from "@/lib/data";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import type { KunjunganTabId } from "../KunjunganTabs";
import { KonfirmasiRujukan, type PermintaanKonfirmasi } from "./rujukan/KonfirmasiRujukan";
import { CetakDokumenPanel } from "./kecelakaan/CetakDokumenPanel";
import { KejadianSection } from "./kecelakaan/KejadianSection";
import { KKPanel } from "./kecelakaan/KKPanel";
import { KLLPanel } from "./kecelakaan/KLLPanel";
import { LainnyaPanel } from "./kecelakaan/LainnyaPanel";
import { RingkasanPanel } from "./kecelakaan/RingkasanPanel";
import { SepBridgePanel } from "./kecelakaan/SepBridgePanel";
import { Bagian, Catatan, PilihanStatus } from "./kecelakaan/kecelakaanShared";
import {
  BLANK_DRAFT, MAKS, MEKANISME_PER_JENIS, STATUS_KLAIM, dtoToDraft, samaDraft,
  type JenisKecelakaan, type KecelakaanDraft, type SetDraft,
} from "./kecelakaan/kecelakaanTypes";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Perubahan belum disimpan per kunjungan — bertahan saat berpindah tab (panel di-unmount), hilang
// saat muat ulang halaman. `dasar` = data tersimpan saat draf dibuat (draf hanya dipulihkan bila
// data tersimpan di server belum berubah sejak itu).
const DRAF = new Map<string, { draft: KecelakaanDraft; dasar: KecelakaanDraft | null }>();

const JENIS: readonly { v: JenisKecelakaan; label: string; ket: string; dasar: string; ikon: LucideIcon; nada: "amber" | "emerald" | "slate" }[] = [
  { v: "kll", label: "Lalu lintas", ket: "Kendaraan di jalan", dasar: "Jasa Raharja", ikon: Car, nada: "amber" },
  { v: "kerja", label: "Kecelakaan kerja", ket: "Saat / akibat bekerja", dasar: "BPJS Ketenagakerjaan", ikon: HardHat, nada: "emerald" },
  { v: "lainnya", label: "Lainnya", ket: "Jatuh, luka bakar, dll.", dasar: "Penjamin kunjungan", ikon: TriangleAlert, nada: "slate" },
];

const JENIS_TERPILIH = {
  amber: "data-[state=checked]:bg-amber-50 data-[state=checked]:ring-amber-400",
  emerald: "data-[state=checked]:bg-emerald-50 data-[state=checked]:ring-emerald-500",
  slate: "data-[state=checked]:bg-slate-100 data-[state=checked]:ring-slate-400",
} as const;
const JENIS_IKON = {
  amber: "bg-amber-100 text-amber-800",
  emerald: "bg-emerald-100 text-emerald-800",
  slate: "bg-slate-200 text-slate-700",
} as const;

function PilihJenis({ id, value, onChange }: { id: string; value: JenisKecelakaan; onChange: (v: JenisKecelakaan) => void }) {
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend id={`${id}-legend`} className="mb-2 text-[11px] font-medium text-slate-600">Jenis kecelakaan</legend>
      <RadioGroup
        value={value}
        onValueChange={(v) => onChange(v as JenisKecelakaan)}
        aria-labelledby={`${id}-legend`}
        className="grid gap-2 @lg:grid-cols-3"
      >
        {JENIS.map((j) => {
          const Ikon = j.ikon;
          return (
            <RadioGroupPrimitive.Item
              key={j.v}
              value={j.v}
              className={cn(
                "group/j flex items-start gap-2.5 rounded-xl bg-white p-3 text-left shadow-xs ring-1 ring-slate-200 outline-none transition-colors ring-inset",
                "hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-emerald-600 data-[state=checked]:ring-2",
                JENIS_TERPILIH[j.nada],
              )}
            >
              <span aria-hidden="true" className={cn("grid size-8 shrink-0 place-items-center rounded-lg [&_svg]:size-4", JENIS_IKON[j.nada])}>
                <Ikon />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-slate-900">{j.label}</span>
                <span className="block text-[11px] text-muted-foreground">{j.ket}</span>
                <span className="mt-1 block text-[11px] font-medium text-slate-700">Penjamin: {j.dasar}</span>
              </span>
              <Check aria-hidden="true" className="size-4 shrink-0 text-emerald-700 opacity-0 group-data-[state=checked]/j:opacity-100" />
            </RadioGroupPrimitive.Item>
          );
        })}
      </RadioGroup>
    </fieldset>
  );
}

function StatusKlaimBagian({ idDasar, draft, setDraft }: { idDasar: string; draft: KecelakaanDraft; setDraft: SetDraft }) {
  const label =
    draft.jenis === "kll" ? "Klaim santunan Jasa Raharja" : draft.jenis === "kerja" ? "Klaim JKK BPJS Ketenagakerjaan" : "Klaim asuransi / penjamin";
  return (
    <Bagian id={`${idDasar}-klaim`} ikon={Receipt} judul="Status klaim">
      <PilihanStatus
        id={`${idDasar}-statusklaim`}
        label={label}
        opsi={STATUS_KLAIM}
        value={draft.statusKlaim}
        onChange={(v) => setDraft((d) => ({ ...d, statusKlaim: v }))}
      />
      {(draft.statusKlaim === "proses" || draft.statusKlaim === "selesai") && (
        <div className="flex min-w-0 flex-col gap-1 sm:max-w-xs">
          <label htmlFor={`${idDasar}-noklaim`} className="text-[11px] font-medium text-slate-600">Nomor klaim</label>
          <Input
            id={`${idDasar}-noklaim`}
            value={draft.nomorKlaim}
            onChange={(e) => setDraft((d) => ({ ...d, nomorKlaim: e.target.value }))}
            placeholder="Dari Jasa Raharja / BPJS TK / asuransi"
            maxLength={MAKS.nomorKlaim}
            autoComplete="off"
            spellCheck={false}
            className={cn(MEDAN_INPUT, "tabular-nums")}
          />
        </div>
      )}
    </Bagian>
  );
}

const fmtWaktuSimpan = (iso: string) =>
  new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function KecelakaanForm({
  kunjungan,
  patient,
  onNavigate,
}: {
  kunjungan: KunjunganRecord;
  patient: PatientMaster;
  onNavigate?: (id: KunjunganTabId) => void;
}) {
  const id = useId();
  const persist = UUID_RE.test(kunjungan.id);
  const bpjs = /bpjs/i.test(kunjungan.penjamin ?? "");
  const bolehIzin = useCan()("registration.kunjungan", "update");
  const terkunci =
    kunjungan.status === "Dibatalkan"
      ? "Kunjungan dibatalkan — data kecelakaan hanya dapat dilihat."
      : persist && !bolehIzin
        ? "Anda tidak punya izin mengubah kunjungan ini — data hanya dapat dilihat."
        : null;

  const cache = DRAF.get(kunjungan.id);
  const [muat, setMuat] = useState<"memuat" | "siap" | "galat">(persist ? "memuat" : "siap");
  const [galatMuat, setGalatMuat] = useState<string | null>(null);
  const [ulang, setUlang] = useState(0);
  const [draft, setDraft] = useState<KecelakaanDraft>(() => (!persist && cache ? cache.draft : { ...BLANK_DRAFT }));
  const [tersimpan, setTersimpan] = useState<KecelakaanDraft | null>(() => (!persist && cache ? cache.dasar : null));
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [dipulihkan, setDipulihkan] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [galatSimpan, setGalatSimpan] = useState<string | null>(null);
  const [minta, setMinta] = useState<PermintaanKonfirmasi | null>(null);
  const formRef = useRef<HTMLFormElement>(null);

  const dasar = tersimpan ?? BLANK_DRAFT;
  const berubah = muat === "siap" && !samaDraft(draft, dasar);

  // Muat data tersimpan (pasien DB) + pulihkan draf memori bila data server belum berubah.
  useEffect(() => {
    if (!persist) return;
    const ac = new AbortController();
    getKecelakaan(kunjungan.id, ac.signal)
      .then((row) => {
        const server = row ? dtoToDraft(row) : null;
        const c = DRAF.get(kunjungan.id);
        const pulihkan = !!c && samaDraft(c.dasar ?? BLANK_DRAFT, server ?? BLANK_DRAFT) && !samaDraft(c.draft, server ?? BLANK_DRAFT);
        setTersimpan(server);
        setUpdatedAt(row?.updatedAt ?? null);
        setDraft(pulihkan && c ? c.draft : (server ?? { ...BLANK_DRAFT }));
        setDipulihkan(pulihkan);
        if (!pulihkan) DRAF.delete(kunjungan.id);
        setMuat("siap");
      })
      .catch((e: unknown) => {
        if (ac.signal.aborted) return;
        setGalatMuat(e instanceof Error && e.message ? e.message : "Data kecelakaan gagal dimuat.");
        setMuat("galat");
      });
    return () => ac.abort();
  }, [persist, kunjungan.id, ulang]);

  // Simpan draf ke memori selama ada perubahan (dipulihkan saat kembali ke tab ini).
  useEffect(() => {
    if (muat !== "siap") return;
    if (berubah) DRAF.set(kunjungan.id, { draft, dasar: tersimpan });
    else DRAF.delete(kunjungan.id);
  }, [muat, berubah, draft, tersimpan, kunjungan.id]);

  // Peringatan saat menutup / memuat ulang halaman dengan perubahan belum disimpan.
  useEffect(() => {
    if (!berubah) return;
    const tahan = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", tahan);
    return () => window.removeEventListener("beforeunload", tahan);
  }, [berubah]);

  const gantiJenis = (jenis: JenisKecelakaan) =>
    setDraft((d) => ({ ...d, jenis, mekanismeTrauma: MEKANISME_PER_JENIS[jenis].includes(d.mekanismeTrauma) ? d.mekanismeTrauma : "" }));

  async function simpan(e?: FormEvent) {
    e?.preventDefault();
    if (sibuk || !berubah || terkunci) return;
    setGalatSimpan(null);
    const kirim = draft;
    if (!persist) {
      setTersimpan(kirim);
      setDipulihkan(false);
      toast.info("Tersimpan di layar ini", "Pasien demo — tidak dikirim ke server");
      return;
    }
    setSibuk(true);
    try {
      const { data } = await saveKecelakaan(kunjungan.id, kirim);
      const baru = dtoToDraft(data);
      setTersimpan(baru);
      setUpdatedAt(data.updatedAt);
      setDraft((d) => (samaDraft(d, kirim) ? baru : d)); // isian yang diketik selama menyimpan tetap
      setDipulihkan(false);
      toast.success("Data kecelakaan tersimpan", `Kunjungan ${kunjungan.noKunjungan}`);
    } catch (err) {
      setGalatSimpan(err instanceof Error && err.message ? err.message : "Gagal menyimpan data kecelakaan.");
    } finally {
      setSibuk(false);
    }
  }

  function tombolKeyboard(e: KeyboardEvent<HTMLFormElement>) {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      // Terapkan isian tanggal/jam yang sedang diketik (dibaca saat keluar isian) sebelum menyimpan.
      (document.activeElement as HTMLElement | null)?.blur();
      requestAnimationFrame(() => formRef.current?.requestSubmit());
    }
  }

  const buangPerubahan = () =>
    setMinta({
      judul: "Buang perubahan yang belum disimpan?",
      deskripsi: tersimpan ? "Isian kembali ke data tersimpan terakhir." : "Isian dikosongkan kembali.",
      baris: [],
      nada: "amber",
      labelAksi: "Buang perubahan",
      ikonAksi: RotateCcw,
      jalankan: async () => {
        setDraft(tersimpan ?? { ...BLANK_DRAFT });
        setDipulihkan(false);
        setGalatSimpan(null);
      },
    });

  const noSep = kunjungan.noSEP || null;
  const alasanSinkron = terkunci
    ? terkunci
    : !tersimpan
      ? "Simpan data kecelakaan dulu."
      : berubah
        ? "Simpan perubahan dulu — yang disinkronkan adalah data tersimpan."
        : null;

  return (
    <div data-accent="emerald" className="@container flex w-full flex-col gap-4 text-foreground">
      <header className="flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 id={`${id}-judul`} className="text-base font-semibold text-slate-900">Data Kecelakaan</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Pelaporan & klaim kecelakaan untuk kunjungan{" "}
            <span className="font-medium text-slate-700 tabular-nums">{kunjungan.noKunjungan}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <BadgeNada tone={bpjs ? "teal" : "slate"}>{kunjungan.penjamin || "Umum"}</BadgeNada>
          {muat === "siap" &&
            (berubah ? (
              <BadgeNada tone="amber" titik>Belum disimpan</BadgeNada>
            ) : tersimpan ? (
              <BadgeNada tone="emerald" titik>
                Tersimpan{updatedAt ? ` · ${fmtWaktuSimpan(updatedAt)}` : ""}
              </BadgeNada>
            ) : (
              <BadgeNada tone="slate" titik>Belum diisi</BadgeNada>
            ))}
        </div>
      </header>

      {muat === "memuat" && (
        <div aria-busy="true" aria-label="Memuat data kecelakaan" className="flex flex-col gap-3">
          <div className="grid gap-2 @lg:grid-cols-3">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 rounded-xl" />)}
          </div>
          <Skeleton className="h-56 rounded-xl" />
          <Skeleton className="h-40 rounded-xl" />
        </div>
      )}

      {muat === "galat" && (
        <Catatan
          nada="rose"
          ikon={TriangleAlert}
          peran="alert"
          judul="Data kecelakaan gagal dimuat"
          aksi={
            <Button
              type="button"
              variant="outline"
              size="xs"
              onClick={() => {
                setMuat("memuat");
                setGalatMuat(null);
                setUlang((n) => n + 1);
              }}
              className={SENTUH}
            >
              <RotateCcw aria-hidden="true" />
              Coba lagi
            </Button>
          }
        >
          {galatMuat} Form disembunyikan agar data tersimpan tidak tertimpa isian kosong.
        </Catatan>
      )}

      {muat === "siap" && (
        <>
          {(terkunci || !persist || dipulihkan) && (
            <div className="flex flex-col gap-2">
              {terkunci && <Catatan nada="amber" ikon={Lock}>{terkunci}</Catatan>}
              {!persist && <Catatan ikon={Info}>Pasien demo — data kecelakaan hanya tersimpan di layar ini, tidak dikirim ke server.</Catatan>}
              {dipulihkan && !terkunci && (
                <Catatan
                  nada="sky"
                  ikon={RotateCcw}
                  aksi={
                    <Button type="button" variant="ghost" size="xs" onClick={buangPerubahan} className={cn(SENTUH, "text-sky-900 hover:bg-sky-100")}>
                      Buang
                    </Button>
                  }
                >
                  Perubahan yang belum disimpan sejak tab ini terakhir dibuka dipulihkan.
                </Catatan>
              )}
            </div>
          )}

          <div className="grid items-start gap-4 @4xl:grid-cols-[minmax(0,1fr)_18rem] @6xl:grid-cols-[minmax(0,1fr)_20rem]">
            <form
              ref={formRef}
              noValidate
              aria-labelledby={`${id}-judul`}
              onSubmit={simpan}
              onKeyDown={tombolKeyboard}
              className="flex min-w-0 flex-col gap-4"
            >
              <fieldset disabled={!!terkunci} className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0">
                <legend className="sr-only">Isian data kecelakaan</legend>
                <PilihJenis id={`${id}-jenis`} value={draft.jenis} onChange={gantiJenis} />
                <KejadianSection idDasar={id} draft={draft} setDraft={setDraft} />
                {draft.jenis === "kll" && <KLLPanel idDasar={id} draft={draft} setDraft={setDraft} />}
                {draft.jenis === "kerja" && <KKPanel idDasar={id} draft={draft} setDraft={setDraft} />}
                {draft.jenis === "lainnya" && (
                  <LainnyaPanel idDasar={id} draft={draft} setDraft={setDraft} penjamin={kunjungan.penjamin ?? ""} />
                )}
                <StatusKlaimBagian idDasar={id} draft={draft} setDraft={setDraft} />
              </fieldset>

              {!terkunci && (
                <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-white/95 px-3 py-2.5 shadow-md ring-1 ring-slate-200 backdrop-blur supports-backdrop-filter:bg-white/80">
                  <p role="status" className="flex min-w-0 flex-1 items-center gap-1.5 text-xs">
                    <span
                      aria-hidden="true"
                      className={cn("size-1.5 shrink-0 rounded-full", sibuk ? "bg-sky-500" : berubah ? "bg-amber-500" : "bg-emerald-500")}
                    />
                    <span className={berubah ? "font-medium text-amber-900" : "text-muted-foreground"}>
                      {sibuk ? "Menyimpan…" : berubah ? "Ada perubahan belum disimpan" : tersimpan ? "Semua perubahan tersimpan" : "Belum ada isian"}
                    </span>
                  </p>
                  {galatSimpan && (
                    <p role="alert" className="order-last w-full text-xs text-rose-800">
                      {galatSimpan}
                    </p>
                  )}
                  <div className="flex items-center gap-1.5">
                    {berubah && (
                      <Button type="button" variant="ghost" size="xs" onClick={buangPerubahan} disabled={sibuk} className={SENTUH}>
                        Batalkan perubahan
                      </Button>
                    )}
                    <Button
                      type="submit"
                      size="xs"
                      disabled={!berubah}
                      aria-disabled={sibuk || undefined}
                      aria-keyshortcuts="Control+S Meta+S"
                      className={cn(SENTUH, "aria-disabled:cursor-wait")}
                    >
                      {sibuk ? <Spinner aria-hidden="true" className="size-3" /> : <Save aria-hidden="true" />}
                      Simpan
                      <kbd aria-hidden="true" className="ml-1 hidden rounded bg-white/20 px-1 text-[10px] font-normal pointer-fine:inline">Ctrl+S</kbd>
                    </Button>
                  </div>
                </div>
              )}
            </form>

            <aside aria-label="Ringkasan data kecelakaan" className="flex min-w-0 flex-col gap-4">
              <RingkasanPanel draft={draft} idDasar={id} penjaminKunjungan={kunjungan.penjamin ?? ""} />
              {persist && bpjs && draft.jenis !== "lainnya" && (
                <SepBridgePanel
                  kunjunganId={kunjungan.id}
                  noSep={noSep}
                  draft={draft}
                  setDraft={setDraft}
                  terkunci={!!terkunci}
                  alasanNonaktif={alasanSinkron}
                  onBukaUpdateSep={onNavigate ? () => onNavigate("update-sep") : undefined}
                />
              )}
              <CetakDokumenPanel draft={draft} patient={patient} kunjungan={kunjungan} belumTersimpan={berubah} />
            </aside>
          </div>
        </>
      )}

      <KonfirmasiRujukan permintaan={minta} onTutup={() => setMinta(null)} />
    </div>
  );
}
