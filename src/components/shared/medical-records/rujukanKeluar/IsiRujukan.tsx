import { useId, useState } from "react";
import RujukanCetakModal from "@/components/rawat-jalan/tabs/disposisi/RujukanCetakModal";
import { LanjutanDraf } from "@/components/shared/draf/LanjutanDraf";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { useIsianDraf } from "@/hooks/useIsianDraf";
import {
  createRujukan, deleteRujukan, type RujukanDetail, type RujukanEksternalDTO, type RujukanKonteksDTO,
} from "@/lib/api/rujukanEksternal/rujukanEksternal";
import { toast } from "@/lib/ui/toastStore";
import { DaftarSuratTerbit } from "./DaftarSuratTerbit";
import { KonfirmasiBatal, KonfirmasiTerbit } from "./DialogRujukan";
import { FormRujukan, idField } from "./FormRujukan";
import { KepalaRujukan } from "./KepalaRujukan";
import { PanelRingkasan } from "./PanelRingkasan";
import {
  DRAF_RUJUKAN_KELUAR, URUTAN_FIELD, isianAwal, periksa, type FieldRujukan, type IsianRujukan,
} from "./rujukanKeluarShared";
import { galatDariServer, keInputRujukan, suratContoh } from "./terbitRujukan";

type GalatRujukan = Partial<Record<FieldRujukan, string>>;

function fokusKe(id: string) {
  const el = document.getElementById(id);
  const sasaran =
    el?.getAttribute("role") === "radiogroup"
      ? (el.querySelector<HTMLElement>('[role="radio"][data-state="checked"]') ?? el.querySelector<HTMLElement>('[role="radio"]:not([disabled])'))
      : el;
  sasaran?.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  sasaran?.focus({ preventScroll: true });
}

export function IsiRujukan({
  kunjunganId, konteks, suratAwal = [], contoh = false,
}: {
  kunjunganId: string;
  konteks: RujukanKonteksDTO;
  suratAwal?: RujukanEksternalDTO[];
  contoh?: boolean;
}) {
  const idDasar = useId();
  const { isian, lanjutan, ubah, mulaiDari } = useIsianDraf(DRAF_RUJUKAN_KELUAR, kunjunganId, isianAwal(konteks));
  const [surat, setSurat] = useState(suratAwal);
  const [disentuh, setDisentuh] = useState<ReadonlySet<FieldRujukan>>(new Set());
  const [dicoba, setDicoba] = useState(false);
  const [galatServer, setGalatServer] = useState<GalatRujukan>({});
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [menerbitkan, setMenerbitkan] = useState(false);
  const [batal, setBatal] = useState<RujukanEksternalDTO | null>(null);
  const [membatalkan, setMembatalkan] = useState(false);
  const [cetak, setCetak] = useState<RujukanDetail | null>(null);
  const [umumkan, setUmumkan] = useState("");

  const temuan = periksa(isian, konteks);
  const galatSemua: GalatRujukan = Object.fromEntries(URUTAN_FIELD.map((f) => [f, galatServer[f] ?? temuan[f]]));
  const salah = URUTAN_FIELD.filter((f) => galatSemua[f]);
  const galatTampil: GalatRujukan = Object.fromEntries(salah.filter((f) => dicoba || disentuh.has(f)).map((f) => [f, galatSemua[f]]));

  const fokus = (f: FieldRujukan) => fokusKe(idField(idDasar, f));

  function ubahIsian(patch: Partial<IsianRujukan>, field?: FieldRujukan) {
    ubah(patch);
    if (!field) return;
    setDisentuh((s) => new Set(s).add(field));
    setGalatServer((g) => ({ ...g, [field]: undefined }));
  }

  function mulaiUlang() {
    mulaiDari(isianAwal(konteks));
    setDisentuh(new Set());
    setDicoba(false);
    setGalatServer({});
  }

  function periksaLaluKonfirmasi() {
    if (salah.length === 0) {
      setKonfirmasi(true);
      return;
    }
    setDicoba(true);
    setUmumkan(`${salah.length} isian perlu diperbaiki sebelum surat diterbitkan.`);
    fokus(salah[0]);
  }

  async function terbitkan() {
    setMenerbitkan(true);
    try {
      const terbit = contoh ? suratContoh(isian, konteks, surat.length + 1) : await createRujukan(kunjunganId, keInputRujukan(isian));
      setSurat((s) => [terbit, ...s]);
      mulaiUlang();
      toast.success("Surat rujukan terbit", `${terbit.nomor} — ${terbit.detail.tujuanRujukan.nama}${contoh ? " (contoh, tidak tersimpan)" : ""}`);
      setCetak(terbit.detail);
    } catch (e) {
      const galat = galatDariServer(e);
      const pertama = URUTAN_FIELD.find((f) => galat[f]);
      setGalatServer(galat);
      if (pertama) {
        setDicoba(true);
        fokus(pertama);
      }
      toast.error("Rujukan belum terbit", pesanGalat(e));
    } finally {
      setKonfirmasi(false);
      setMenerbitkan(false);
    }
  }

  async function batalkan() {
    if (!batal) return;
    setMembatalkan(true);
    try {
      if (!contoh) await deleteRujukan(kunjunganId, batal.id);
      setSurat((s) => s.filter((r) => r.id !== batal.id));
      toast.success("Surat rujukan dibatalkan", batal.nomor);
      setBatal(null);
    } catch (e) {
      toast.error("Gagal membatalkan", pesanGalat(e));
    } finally {
      setMembatalkan(false);
    }
  }

  return (
    <div data-accent="sky" className="@container flex flex-col gap-3">
      <p role="status" aria-live="polite" className="sr-only">{umumkan}</p>
      <KepalaRujukan konteks={konteks} contoh={contoh} />
      <DaftarSuratTerbit items={surat} hariIni={konteks.hariIni} onCetak={(r) => setCetak(r.detail)} onBatal={setBatal} />
      {lanjutan && (
        <LanjutanDraf
          {...lanjutan}
          namaData="Data kunjungan"
          judulBuang="Buang isian rujukan keluar?"
          isian={[DRAF_RUJUKAN_KELUAR.nama]}
          onUlang={mulaiUlang}
        />
      )}
      <div className="grid grid-cols-1 items-start gap-3 @4xl:grid-cols-[minmax(0,1fr)_20rem]">
        <FormRujukan idDasar={idDasar} konteks={konteks} isian={isian} ubah={ubahIsian} galat={galatTampil} />
        <PanelRingkasan
          konteks={konteks}
          isian={isian}
          galatSemua={galatSemua}
          onFokus={fokus}
          onTerbit={periksaLaluKonfirmasi}
          menerbitkan={menerbitkan}
        />
      </div>

      <KonfirmasiTerbit open={konfirmasi} onOpenChange={setKonfirmasi} konteks={konteks} isian={isian} onYa={terbitkan} sibuk={menerbitkan} />
      <KonfirmasiBatal target={batal} onOpenChange={(o) => !o && setBatal(null)} onYa={batalkan} sibuk={membatalkan} />
      <RujukanCetakModal open={!!cetak} onClose={() => setCetak(null)} data={cetak} />
    </div>
  );
}
