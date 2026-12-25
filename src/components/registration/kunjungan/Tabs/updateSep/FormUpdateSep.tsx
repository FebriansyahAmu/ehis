import { useId, useState, type FormEvent } from "react";
import { Lock, RotateCcw, Send, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useCan } from "@/components/auth/Can";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import { LanjutanDraf } from "@/components/shared/draf/LanjutanDraf";
import { TombolBuangIsian } from "@/components/shared/draf/TombolBuangIsian";
import { useIsianDraf } from "@/hooks/useIsianDraf";
import { ApiError } from "@/lib/api/client";
import { updateSepKunjungan } from "@/lib/api/sep/updateSep";
import type { KunjunganRecord } from "@/lib/data";
import type { KunjunganDTO, SepDTO } from "@/lib/schemas/kunjungan";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/ui/utils";
import type { KunjunganTabId } from "../../KunjunganTabs";
import { Catatan } from "../kecelakaan/kecelakaanShared";
import { KepalaTab } from "../KepalaTab";
import { KonfirmasiRujukan, type PermintaanKonfirmasi } from "../rujukan/KonfirmasiRujukan";
import { getIcdName } from "../rujukan/rujukanTypes";
import { PerubahanSep, barisKonfirmasi } from "./PerubahanSep";
import { namaDpjp, useDpjpBpjs } from "./PilihDpjp";
import { SepIsian } from "./SepIsian";
import { KartuSep, KartuTerkait } from "./SepRingkasan";
import {
  DRAF_UPDATE_SEP, KEPALA_UPDATE_SEP, MEDAN_NAIK_KELAS, URUTAN_MEDAN, daftarBeda, dariSep, keInput, pasangSep, samaSep,
  validasi, type FormSep, type MedanSep,
} from "./updateSepTypes";

const BUANG = { judul: "Buang perubahan SEP?", isian: [DRAF_UPDATE_SEP.nama] };

function fokusKe(id: string) {
  const el = document.getElementById(id);
  const target =
    el?.tagName === "FIELDSET"
      ? (el.querySelector<HTMLElement>("[role=radio][data-state=checked]") ?? el.querySelector<HTMLElement>("[role=radio]"))
      : el;
  target?.focus({ preventScroll: true });
  (target ?? el)?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

function alasanTerkunci(kunjungan: KunjunganRecord, bolehUbah: boolean): string | null {
  if (kunjungan.status === "Dibatalkan") return "Kunjungan dibatalkan — SEP hanya dapat dilihat.";
  return bolehUbah ? null : "Anda tidak punya izin mengubah kunjungan ini — SEP hanya dapat dilihat.";
}

export function FormUpdateSep({
  kunjungan, sep, asal, onTersimpan, onMuatUlang, onNavigate,
}: {
  kunjungan: KunjunganRecord;
  sep: SepDTO;
  asal: Pick<KunjunganDTO, "rujukan" | "kodeIcdMasuk" | "diagnosaMasuk">;
  onTersimpan: (baru: SepDTO) => void;
  onMuatUlang: () => void;
  onNavigate?: (id: KunjunganTabId) => void;
}) {
  const id = useId();
  const can = useCan();
  const terkunci = alasanTerkunci(kunjungan, can("registration.kunjungan", "update"));
  const ranap = sep.jnsPelayanan === "RawatInap";
  const { isian: form, dasar, berubah, lanjutan, ubah, mulaiDari, tandaiTersimpan } = useIsianDraf(
    DRAF_UPDATE_SEP,
    kunjungan.id,
    dariSep(sep),
    { terkunci: terkunci !== null, sama: (a, b) => samaSep(a, b, ranap), pasang: pasangSep },
  );
  const [coba, setCoba] = useState(false);
  const [konflik, setKonflik] = useState(false);
  const [minta, setMinta] = useState<PermintaanKonfirmasi | null>(null);
  const { daftar: dpjp, galat: dpjpGalat } = useDpjpBpjs();

  const beda = daftarBeda(dasar, form, ranap, (k) => namaDpjp(dpjp, k));
  const medanBeda = new Set<MedanSep>(beda.flatMap((r) => (r.medan === "naikKelas" ? MEDAN_NAIK_KELAS : [r.medan])));
  const galat = coba ? validasi(form, ranap) : {};
  const saranKunjungan = asal.kodeIcdMasuk
    ? { opsi: { code: asal.kodeIcdMasuk, name: asal.diagnosaMasuk || getIcdName(asal.kodeIcdMasuk) }, sumber: "kunjungan ini" }
    : null;

  const set = <K extends MedanSep>(medan: K, nilai: FormSep[K]) => ubah({ [medan]: nilai } as Pick<FormSep, K>);

  function buangPerubahan() {
    mulaiDari(dasar);
    setCoba(false);
  }

  async function kirim() {
    try {
      const { data: baru } = await updateSepKunjungan(kunjungan.id, keInput(form, sep.version, ranap));
      tandaiTersimpan(form, dariSep(baru));
      onTersimpan(baru);
      setCoba(false);
    } catch (e) {
      if (e instanceof ApiError && e.status === 409) setKonflik(true);
      throw new Error(e instanceof Error && e.message ? e.message : "Gagal mengirim perubahan SEP.");
    }
  }

  function ajukan(e: FormEvent) {
    e.preventDefault();
    if (!berubah) return;
    const temuan = validasi(form, ranap);
    setCoba(true);
    const pertama = URUTAN_MEDAN.find((m) => temuan[m]);
    if (pertama) {
      requestAnimationFrame(() => fokusKe(`${id}-${pertama}`));
      return;
    }
    setMinta({
      judul: "Kirim perubahan SEP ke BPJS?",
      deskripsi: `SEP ${sep.noSep} diperbarui di V-Claim, lalu disimpan di EHIS.`,
      baris: barisKonfirmasi(beda),
      dampak: "Bila BPJS menolak, tidak ada yang berubah. Rujukan dan jaminan kecelakaan pada SEP tidak ikut diubah.",
      nada: "amber",
      labelAksi: "Kirim ke BPJS",
      ikonAksi: Send,
      labelSibuk: "Mengirim…",
      jalankan: kirim,
      sesudah: () => toast.success("SEP diperbarui", sep.noSep ?? undefined),
    });
  }

  return (
    <>
      <KepalaTab id={`${id}-judul`} {...KEPALA_UPDATE_SEP} kunjungan={kunjungan}>
        {berubah ? <BadgeNada tone="amber" titik>Belum dikirim</BadgeNada> : <BadgeNada tone="emerald" titik>Sesuai BPJS</BadgeNada>}
      </KepalaTab>
      <KartuSep sep={sep} />
      <div className="flex flex-col gap-2 empty:hidden">
        {terkunci && <Catatan nada="amber" ikon={Lock}>{terkunci}</Catatan>}
        {konflik && (
          <Catatan
            nada="rose"
            ikon={TriangleAlert}
            peran="alert"
            judul="SEP diubah petugas lain"
            aksi={
              <Button type="button" variant="outline" size="xs" onClick={onMuatUlang} className={SENTUH}>
                <RotateCcw aria-hidden="true" />
                Muat ulang
              </Button>
            }
          >
            Muat ulang untuk mengambil data terbaru. Perubahan Anda tetap dipertahankan.
          </Catatan>
        )}
        {lanjutan && <LanjutanDraf {...lanjutan} namaData="SEP" judulBuang={BUANG.judul} isian={BUANG.isian} onUlang={buangPerubahan} />}
      </div>
      <div className="grid items-start gap-4 @4xl:grid-cols-[minmax(0,1fr)_18rem] @6xl:grid-cols-[minmax(0,1fr)_20rem]">
        <form noValidate aria-labelledby={`${id}-judul`} onSubmit={ajukan} className="flex min-w-0 flex-col gap-4">
          <fieldset disabled={terkunci !== null} className="m-0 min-w-0 border-0 p-0">
            <legend className="sr-only">Isian SEP yang dapat diperbarui</legend>
            <SepIsian
              idDasar={id}
              sep={sep}
              rujukan={asal.rujukan}
              saranKunjungan={saranKunjungan}
              form={form}
              set={set}
              galat={galat}
              beda={medanBeda}
              dpjp={dpjp}
              dpjpGalat={dpjpGalat}
            />
          </fieldset>
          {!terkunci && (
            <div className="sticky bottom-0 z-10 -mx-1 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl bg-white/95 px-3 py-2.5 shadow-md ring-1 ring-slate-200 backdrop-blur supports-backdrop-filter:bg-white/80">
              <p role="status" className="flex min-w-0 flex-1 items-center gap-1.5 text-xs">
                <span aria-hidden="true" className={cn("size-1.5 shrink-0 rounded-full", berubah ? "bg-amber-500" : "bg-emerald-500")} />
                <span className={berubah ? "font-medium text-amber-900" : "text-muted-foreground"}>
                  {berubah ? `${beda.length} perubahan belum dikirim` : "SEP sesuai data di BPJS"}
                </span>
              </p>
              <div className="flex items-center gap-1.5">
                {berubah && (
                  <TombolBuangIsian {...BUANG} labelBuang="Buang perubahan" onBuang={buangPerubahan} className={SENTUH}>
                    Batalkan perubahan
                  </TombolBuangIsian>
                )}
                <Button type="submit" size="xs" disabled={!berubah} className={SENTUH}>
                  <Send aria-hidden="true" />
                  Kirim ke BPJS
                </Button>
              </div>
            </div>
          )}
        </form>

        <aside aria-label="Ringkasan perubahan SEP" className="flex min-w-0 flex-col gap-4">
          <PerubahanSep beda={beda} />
          <KartuTerkait sep={sep} rujukan={asal.rujukan} onNavigate={onNavigate} bolehHubBpjs={can("bpjs.sep", "read")} />
        </aside>
      </div>
      <KonfirmasiRujukan permintaan={minta} onTutup={() => setMinta(null)} />
    </>
  );
}
