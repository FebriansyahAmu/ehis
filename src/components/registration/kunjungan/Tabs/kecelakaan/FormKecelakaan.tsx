import { useId, useRef, useState, type FormEvent, type KeyboardEvent } from "react";
import { Info, Lock, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { useCan } from "@/components/auth/Can";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import { LanjutanDraf } from "@/components/shared/draf/LanjutanDraf";
import { TombolBuangIsian } from "@/components/shared/draf/TombolBuangIsian";
import { useIsianDraf } from "@/hooks/useIsianDraf";
import { berkode, pesanServer } from "@/lib/api/galat";
import { getKecelakaan, saveKecelakaan } from "@/lib/api/kecelakaan";
import type { KunjunganRecord, PatientMaster } from "@/lib/data";
import type { KecelakaanDTO } from "@/lib/schemas/kecelakaan/kecelakaan";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import type { KunjunganTabId } from "../../KunjunganTabs";
import { KepalaTab, berpenjaminBpjs } from "../KepalaTab";
import { CetakDokumenPanel } from "./CetakDokumenPanel";
import { KejadianSection } from "./KejadianSection";
import { KKPanel } from "./KKPanel";
import { KLLPanel } from "./KLLPanel";
import { LainnyaPanel } from "./LainnyaPanel";
import { PilihJenis } from "./PilihJenis";
import { RingkasanPanel } from "./RingkasanPanel";
import { SepBridgePanel } from "./SepBridgePanel";
import { StatusKlaimBagian } from "./StatusKlaimBagian";
import { Catatan } from "./kecelakaanShared";
import {
  BLANK_DRAFT, DRAF_KECELAKAAN, KEPALA_KECELAKAAN, MEKANISME_PER_JENIS, dtoToDraft, pasangKecelakaan, samaDraft,
  type JenisKecelakaan,
} from "./kecelakaanTypes";

const SUDAH_DIUBAH =
  "Petugas lain baru saja menyimpan data ini. Data terbaru sudah dipasang dan perubahan Anda tetap ada. Periksa dulu, lalu simpan lagi.";
const BUANG = { judul: "Buang perubahan data kecelakaan?", isian: [DRAF_KECELAKAAN.nama] };

const waktuSimpan = (iso: string) =>
  new Date(iso).toLocaleString("id-ID", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function alasanTerkunci(kunjungan: KunjunganRecord, bolehUbah: boolean): string | null {
  if (kunjungan.status === "Dibatalkan") return "Kunjungan dibatalkan — data kecelakaan hanya dapat dilihat.";
  return bolehUbah ? null : "Anda tidak punya izin mengubah kunjungan ini — data hanya dapat dilihat.";
}

export function FormKecelakaan({
  kunjungan, patient, tersimpanDiServer, tersimpan, onTersimpan, onNavigate,
}: {
  kunjungan: KunjunganRecord;
  patient: PatientMaster;
  tersimpanDiServer: boolean;
  tersimpan: KecelakaanDTO | null;
  onTersimpan: (baru: KecelakaanDTO) => void;
  onNavigate?: (id: KunjunganTabId) => void;
}) {
  const id = useId();
  const can = useCan();
  const terkunci = alasanTerkunci(kunjungan, !tersimpanDiServer || can("registration.kunjungan", "update"));
  const { isian: draft, dasar, berubah, lanjutan, atur, gantiDasar, mulaiDari, tandaiTersimpan } = useIsianDraf(
    DRAF_KECELAKAAN,
    kunjungan.id,
    tersimpan ? dtoToDraft(tersimpan) : BLANK_DRAFT,
    { terkunci: terkunci !== null, sama: samaDraft, pasang: pasangKecelakaan },
  );
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const terisi = !samaDraft(dasar, BLANK_DRAFT);

  const gantiJenis = (jenis: JenisKecelakaan) =>
    atur((d) => ({ ...d, jenis, mekanismeTrauma: MEKANISME_PER_JENIS[jenis].includes(d.mekanismeTrauma) ? d.mekanismeTrauma : "" }));

  function buangPerubahan() {
    mulaiDari(dasar);
    setGalat(null);
  }

  function tandaiBerhasil(data: KecelakaanDTO) {
    tandaiTersimpan(draft, dtoToDraft(data));
    onTersimpan(data);
    toast.success("Data kecelakaan tersimpan", `Kunjungan ${kunjungan.noKunjungan}`);
  }

  async function pasangTerbaru() {
    const terbaru = await getKecelakaan(kunjungan.id);
    if (terbaru && samaDraft(draft, dtoToDraft(terbaru))) return tandaiBerhasil(terbaru);
    if (terbaru) {
      gantiDasar(dtoToDraft(terbaru));
      onTersimpan(terbaru);
    }
    setGalat(SUDAH_DIUBAH);
  }

  async function simpan(e: FormEvent) {
    e.preventDefault();
    if (sibuk || !berubah) return;
    setGalat(null);
    if (!tersimpanDiServer) {
      tandaiTersimpan(draft);
      toast.info("Tersimpan di layar ini", "Pasien demo — tidak dikirim ke server");
      return;
    }
    setSibuk(true);
    try {
      const { data } = await saveKecelakaan(kunjungan.id, { ...draft, expectedVersion: tersimpan?.version ?? null });
      tandaiBerhasil(data);
    } catch (err) {
      if (berkode(err, "CONFLICT_VERSION")) await pasangTerbaru().catch((e) => setGalat(pesanServer(e)));
      else setGalat(pesanServer(err));
    } finally {
      setSibuk(false);
    }
  }

  function simpanLewatPapanKetik(e: KeyboardEvent<HTMLFormElement>) {
    if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== "s") return;
    e.preventDefault();
    (document.activeElement as HTMLElement | null)?.blur();
    requestAnimationFrame(() => formRef.current?.requestSubmit());
  }

  const alasanSinkron =
    terkunci ??
    (!tersimpan
      ? "Simpan data kecelakaan dulu."
      : berubah
        ? "Simpan perubahan dulu — yang disinkronkan adalah data tersimpan."
        : null);

  return (
    <>
      <KepalaTab id={`${id}-judul`} {...KEPALA_KECELAKAAN} kunjungan={kunjungan}>
        {berubah ? (
          <BadgeNada tone="amber" titik>Belum disimpan</BadgeNada>
        ) : terisi || tersimpan ? (
          <BadgeNada tone="emerald" titik>Tersimpan{tersimpan ? ` · ${waktuSimpan(tersimpan.updatedAt)}` : ""}</BadgeNada>
        ) : (
          <BadgeNada tone="slate" titik>Belum diisi</BadgeNada>
        )}
      </KepalaTab>

      <div className="flex flex-col gap-2 empty:hidden">
        {terkunci && <Catatan nada="amber" ikon={Lock}>{terkunci}</Catatan>}
        {!tersimpanDiServer && <Catatan ikon={Info}>Pasien demo — data kecelakaan hanya tersimpan di layar ini, tidak dikirim ke server.</Catatan>}
        {lanjutan && (
          <LanjutanDraf {...lanjutan} namaData="Data kecelakaan" judulBuang={BUANG.judul} isian={BUANG.isian} onUlang={buangPerubahan} />
        )}
      </div>

      <div className="grid items-start gap-4 @4xl:grid-cols-[minmax(0,1fr)_18rem] @6xl:grid-cols-[minmax(0,1fr)_20rem]">
        <form
          ref={formRef}
          noValidate
          aria-labelledby={`${id}-judul`}
          onSubmit={simpan}
          onKeyDown={simpanLewatPapanKetik}
          className="flex min-w-0 flex-col gap-4"
        >
          <fieldset disabled={terkunci !== null} className="m-0 flex min-w-0 flex-col gap-4 border-0 p-0">
            <legend className="sr-only">Isian data kecelakaan</legend>
            <PilihJenis id={`${id}-jenis`} value={draft.jenis} onChange={gantiJenis} />
            <KejadianSection idDasar={id} draft={draft} setDraft={atur} />
            {draft.jenis === "kll" && <KLLPanel idDasar={id} draft={draft} setDraft={atur} />}
            {draft.jenis === "kerja" && <KKPanel idDasar={id} draft={draft} setDraft={atur} />}
            {draft.jenis === "lainnya" && (
              <LainnyaPanel idDasar={id} draft={draft} setDraft={atur} penjamin={kunjungan.penjamin ?? ""} />
            )}
            <StatusKlaimBagian idDasar={id} draft={draft} setDraft={atur} />
          </fieldset>

          {!terkunci && (
            <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-white/95 px-3 py-2.5 shadow-md ring-1 ring-slate-200 backdrop-blur supports-backdrop-filter:bg-white/80">
              <p role="status" className="flex min-w-0 flex-1 items-center gap-1.5 text-xs">
                <span
                  aria-hidden="true"
                  className={cn("size-1.5 shrink-0 rounded-full", sibuk ? "bg-sky-500" : berubah ? "bg-amber-500" : "bg-emerald-500")}
                />
                <span className={berubah ? "font-medium text-amber-900" : "text-muted-foreground"}>
                  {sibuk ? "Menyimpan…" : berubah ? "Ada perubahan belum disimpan" : terisi || tersimpan ? "Semua perubahan tersimpan" : "Belum ada isian"}
                </span>
              </p>
              {galat && <p role="alert" className="order-last w-full text-xs text-rose-800">{galat}</p>}
              <div className="flex items-center gap-1.5">
                {berubah && (
                  <TombolBuangIsian {...BUANG} labelBuang="Buang perubahan" onBuang={buangPerubahan} disabled={sibuk} className={SENTUH}>
                    Batalkan perubahan
                  </TombolBuangIsian>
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
          {tersimpanDiServer && berpenjaminBpjs(kunjungan) && draft.jenis !== "lainnya" && (
            <SepBridgePanel
              kunjunganId={kunjungan.id}
              noSep={kunjungan.noSEP || null}
              draft={draft}
              setDraft={atur}
              terkunci={terkunci !== null}
              alasanNonaktif={alasanSinkron}
              onBukaUpdateSep={onNavigate ? () => onNavigate("update-sep") : undefined}
            />
          )}
          <CetakDokumenPanel draft={draft} patient={patient} kunjungan={kunjungan} belumTersimpan={berubah} />
        </aside>
      </div>
    </>
  );
}
