"use client";

// Informed Consent — shared IGD/RI/RJ (satu komponen; unit hanya membungkus data pasien).
// Format 2026-12-12 mengikuti UU 17/2023 Ps. 293–294 + PMK 290/2008 + format lazim RS:
//   1 Tindakan & pemberi informasi · 2 Pemberian informasi (butir a–g + tata cara, tanda "Dipahami")
//   3 Penerima informasi & pemberi persetujuan · 4 Keputusan, saksi & waktu · 5 Tanda tangan.
// Kelengkapan diperiksa aturan yang sama dengan server (periksaIc). Galat tampil sesudah disentuh /
// percobaan simpan; tombol simpan tetap aktif → fokus ke isian pertama yang salah. Draf bertahan
// antartab (memori modul). Sesudah simpan → riwayat + jendela cetak (tanda tangan basah).

import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { ClipboardList, FilePlus2, ShieldCheck } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useSessionOptional } from "@/contexts/SessionContext";
import { listTindakanTersedia, type TindakanTersediaDTO } from "@/lib/api/master/tindakanTersedia";
import { listPetugasKunjungan } from "@/lib/api/penugasanRuangan";
import { getDiagnosa } from "@/lib/api/diagnosa/diagnosa";
import {
  addInformedConsent, deleteInformedConsent, getInformedConsent, getInformedConsentDetail,
  type InformedConsentDTO, type InformedConsentDetailDTO,
} from "@/lib/api/informedConsent/informedConsent";
import { ApiError } from "@/lib/api/client";
import { LanjutanDraf } from "@/components/shared/draf/LanjutanDraf";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { useIsianDraf } from "@/hooks/useIsianDraf";
import { HUBUNGAN_SENDIRI, type FieldIc } from "@/lib/informed-consent/aturanIc";
import { toast } from "@/lib/ui/toastStore";
import { SeksiTindakan } from "@/components/shared/informed-consent/SeksiTindakan";
import { SeksiInformasi } from "@/components/shared/informed-consent/SeksiInformasi";
import { SeksiKeputusan, SeksiPenerima } from "@/components/shared/informed-consent/SeksiPersetujuan";
import { SeksiTandaTangan, type SlotTtd } from "@/components/shared/informed-consent/SeksiTandaTangan";
import { PanelKelengkapan } from "@/components/shared/informed-consent/PanelKelengkapan";
import { DialogTandaTangan } from "@/components/shared/informed-consent/DialogTandaTangan";
import { KonfirmasiHapus, KonfirmasiSimpan } from "@/components/shared/informed-consent/DialogIc";
import { RiwayatIC } from "@/components/shared/informed-consent/RiwayatIC";
import ICCetakModal from "@/components/shared/informed-consent/ICCetakModal";
import { idField } from "@/components/shared/informed-consent/icUi";
import {
  DRAF_IC, URUTAN_FIELD, draftDetail, isianAwal, keInput, pasangIc, periksaIsian, petaGalatServer, samaIc,
  type ICPatient, type IsianIc, type PeranTtd, type TtdIc,
} from "@/components/shared/informed-consent/icForm";

export type { ICPatient };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const abaikan = (e: unknown) => e instanceof DOMException && e.name === "AbortError";

function tanpaTtd(ttd: IsianIc["ttd"], peran: PeranTtd): IsianIc["ttd"] {
  const sisa = { ...ttd };
  delete sisa[peran];
  return sisa;
}

function pernyataanPenanda(i: IsianIc, p: ICPatient): string {
  const sendiri = i.penandaHubungan === HUBUNGAN_SENDIRI;
  const siapa = sendiri ? `Saya, ${p.name}, sebagai pasien` : `Saya, ${i.penandaNama || "…"}, ${i.penandaHubungan.toLowerCase()} dari pasien ${p.name}`;
  const pemberi = i.pemberiSama ? i.dokterPelaksana : (i.pemberiInformasi || i.dokterPelaksana);
  const inti = `${siapa}, telah menerima penjelasan dari ${pemberi || "dokter"} tentang tindakan ${i.tindakan.nama || "…"} — termasuk diagnosis, indikasi, tata cara, tujuan, risiko dan komplikasi, prognosis, alternatif, serta risiko bila tindakan tidak dilakukan — dan telah diberi kesempatan bertanya.`;
  return i.keputusan === "menolak"
    ? `${inti} Dengan sadar dan tanpa paksaan saya MENOLAK tindakan tersebut dan memahami bahwa akibat penolakan menjadi tanggung jawab saya.`
    : `${inti} Dengan sadar dan tanpa paksaan saya MENYETUJUI tindakan tersebut.`;
}

export default function InformedConsentTab({ patient }: { patient: ICPatient }) {
  const idDasar = useId();
  const persisted = UUID_RE.test(patient.id);
  const sesi = useSessionOptional();
  const namaSaya = sesi?.session?.namaTampil ?? "";
  const bisaHapus = sesi?.can("clinical.consent", "delete") ?? false;

  const [tab, setTab] = useState<"buat" | "riwayat">("buat");
  const { isian, dasar, lanjutan, ubah: ubahIsian, gantiDasar, mulaiDari } = useIsianDraf(
    DRAF_IC, patient.id, isianAwal(patient, namaSaya), { sama: samaIc, pasang: pasangIc },
  );
  const [disentuh, setDisentuh] = useState<Set<FieldIc>>(new Set());
  const [dicoba, setDicoba] = useState(false);
  const [galatServer, setGalatServer] = useState<Partial<Record<FieldIc, string>>>({});
  const [umumkan, setUmumkan] = useState("");

  const [katalog, setKatalog] = useState<TindakanTersediaDTO[]>([]);
  const [roster, setRoster] = useState<string[]>([]);
  const [diagnosa, setDiagnosa] = useState<string[]>([]);
  const [rows, setRows] = useState<InformedConsentDTO[]>([]);
  const [memuatRiwayat, setMemuatRiwayat] = useState(persisted);
  const [galatRiwayat, setGalatRiwayat] = useState<string | null>(null);
  const [ulangRiwayat, setUlangRiwayat] = useState(0);

  const [ttdPeran, setTtdPeran] = useState<PeranTtd | null>(null);
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [menyimpan, setMenyimpan] = useState(false);
  const [cetak, setCetak] = useState<InformedConsentDetailDTO | null>(null);
  const [cetakId, setCetakId] = useState<string | null>(null);
  const [hapus, setHapus] = useState<InformedConsentDTO | null>(null);
  const [menghapus, setMenghapus] = useState(false);

  // Saksi petugas bawaan = akun login (sesi bisa datang sesudah render pertama) — penyesuaian saat
  // render (bukan effect) agar tidak ada render ganda.
  const [namaTerakhir, setNamaTerakhir] = useState(namaSaya);
  if (namaSaya !== namaTerakhir) {
    setNamaTerakhir(namaSaya);
    gantiDasar({ ...dasar, saksiPetugas: namaSaya });
  }

  // Katalog tindakan ruangan (master, bukan kunjungan-scoped).
  useEffect(() => {
    const ac = new AbortController();
    listTindakanTersedia({}, ac.signal).then(setKatalog).catch((e) => { if (!abaikan(e)) setKatalog([]); });
    return () => ac.abort();
  }, []);

  // Roster dokter + diagnosa kunjungan (kunjungan nyata saja).
  useEffect(() => {
    if (!persisted) return;
    const ac = new AbortController();
    listPetugasKunjungan(patient.id, "Dokter", ac.signal)
      .then((items) => setRoster(items.map((p) => p.namaTampil)))
      .catch((e) => { if (!abaikan(e)) setRoster([]); });
    getDiagnosa(patient.id, ac.signal)
      .then((d) => setDiagnosa(d.items.map((x) => `${x.namaDiagnosis} (${x.kodeIcd10})`)))
      .catch((e) => { if (!abaikan(e)) setDiagnosa([]); });
    return () => ac.abort();
  }, [persisted, patient.id]);

  // Riwayat formulir.
  useEffect(() => {
    if (!persisted) return;
    const ac = new AbortController();
    getInformedConsent(patient.id, ac.signal)
      .then((r) => { setRows(r); setGalatRiwayat(null); })
      .catch((e) => { if (!abaikan(e)) setGalatRiwayat(pesanGalat(e)); })
      .finally(() => { if (!ac.signal.aborted) setMemuatRiwayat(false); });
    return () => ac.abort();
  }, [persisted, patient.id, ulangRiwayat]);

  const dokter = useMemo(() => {
    const s = new Set(roster);
    if (patient.dpjp) s.add(patient.dpjp);
    return [...s].sort((a, b) => a.localeCompare(b, "id"));
  }, [roster, patient.dpjp]);

  const galatSemua = useMemo(() => ({ ...periksaIsian(isian), ...galatServer }), [isian, galatServer]);
  const galatTampil = useMemo(() => {
    const out: Partial<Record<FieldIc, string>> = {};
    for (const f of URUTAN_FIELD) if (galatSemua[f] && (dicoba || disentuh.has(f))) out[f] = galatSemua[f];
    return out;
  }, [galatSemua, dicoba, disentuh]);

  const ubah = useCallback((patch: Partial<IsianIc>, field?: FieldIc) => {
    // Pernyataan yang ditandatangani berubah → TTD pemberi persetujuan tidak berlaku lagi.
    const berubah = (patch.keputusan !== undefined && patch.keputusan !== isian.keputusan)
      || (patch.penandaHubungan !== undefined && patch.penandaHubungan !== isian.penandaHubungan);
    const batalTtd = berubah && !!isian.ttd.penanda;
    if (batalTtd) toast.info("Tanda tangan perlu diulang", "Keputusan atau pemberi persetujuan berubah.");
    ubahIsian(batalTtd ? { ...patch, ttd: tanpaTtd(patch.ttd ?? isian.ttd, "penanda") } : patch);
    if (field) {
      setDisentuh((s) => (s.has(field) ? s : new Set(s).add(field)));
      setGalatServer((g) => {
        if (!g[field]) return g;
        const rest = { ...g };
        delete rest[field];
        return rest;
      });
    }
  }, [ubahIsian, isian.keputusan, isian.penandaHubungan, isian.ttd]);

  const fokus = useCallback((f: FieldIc) => {
    setTab("buat");
    requestAnimationFrame(() => {
      const el = document.getElementById(idField(idDasar, f));
      if (!el) return;
      const sasaran = el.getAttribute("role") === "radiogroup"
        ? el.querySelector<HTMLElement>('[role="radio"][data-state="checked"]') ?? el.querySelector<HTMLElement>('[role="radio"]:not([disabled])')
        : el;
      sasaran?.scrollIntoView({ block: "center", behavior: "smooth" });
      sasaran?.focus({ preventScroll: true });
    });
  }, [idDasar]);

  const coba = () => {
    const salah = URUTAN_FIELD.filter((f) => galatSemua[f]);
    if (salah.length) {
      setDicoba(true);
      setUmumkan(`${salah.length} isian perlu dilengkapi sebelum formulir disimpan.`);
      fokus(salah[0]);
      return;
    }
    setKonfirmasi(true);
  };

  const reset = () => {
    mulaiDari(isianAwal(patient, namaSaya));
    setDisentuh(new Set());
    setDicoba(false);
    setGalatServer({});
  };

  const bukaCetak = async (row: InformedConsentDTO) => {
    setCetakId(row.id);
    try {
      setCetak(await getInformedConsentDetail(patient.id, row.id));
    } catch (e) {
      toast.error("Formulir gagal dimuat", pesanGalat(e));
    } finally {
      setCetakId(null);
    }
  };

  const simpan = async () => {
    if (!persisted) {
      setKonfirmasi(false);
      toast.info("Pasien contoh", "Formulir tidak disimpan ke database — pratinjau ditampilkan.");
      setCetak(draftDetail(isian, patient, namaSaya || "—"));
      return;
    }
    setMenyimpan(true);
    try {
      const row = await addInformedConsent(patient.id, keInput(isian));
      setKonfirmasi(false);
      setRows((r) => [row, ...r]);
      toast.success(row.keputusan === "menolak" ? "Penolakan tindakan dicatat" : "Persetujuan tersimpan", row.noFormulir);
      reset();
      setTab("riwayat");
      void bukaCetak(row);
    } catch (e) {
      setKonfirmasi(false);
      const fields = e instanceof ApiError ? petaGalatServer((e.details as { fields?: unknown } | undefined)?.fields) : {};
      if (Object.keys(fields).length) {
        setGalatServer(fields);
        setDicoba(true);
        fokus(URUTAN_FIELD.find((f) => fields[f]) ?? "tindakan");
      }
      toast.error("Formulir belum tersimpan", pesanGalat(e));
    } finally {
      setMenyimpan(false);
    }
  };

  const hapusKonfirm = async () => {
    if (!hapus) return;
    setMenghapus(true);
    try {
      await deleteInformedConsent(patient.id, hapus.id);
      setRows((r) => r.filter((x) => x.id !== hapus.id));
      toast.success("Formulir dihapus", hapus.noFormulir);
      setHapus(null);
    } catch (e) {
      toast.error("Formulir gagal dihapus", pesanGalat(e));
    } finally {
      setMenghapus(false);
    }
  };

  const bukaTtd = (peran: PeranTtd) => {
    if (peran === "penanda" && !isian.keputusan) {
      setDisentuh((s) => new Set(s).add("keputusan"));
      setUmumkan("Pilih keputusan setuju atau menolak sebelum pemberi persetujuan menandatangani.");
      fokus("keputusan");
      return;
    }
    setTtdPeran(peran);
  };

  const simpanTtd = (peran: PeranTtd, ttd: TtdIc) => {
    ubah({ ttd: { ...isian.ttd, [peran]: ttd } });
    setTtdPeran(null);
  };

  const sendiri = isian.penandaHubungan === HUBUNGAN_SENDIRI;
  const slot: SlotTtd[] = [
    { peran: "penanda", judul: sendiri ? "Pasien" : `Pemberi persetujuan (${isian.penandaHubungan.toLowerCase()})`, nama: sendiri ? patient.name : isian.penandaNama },
    { peran: "dokter", judul: "Dokter pelaksana", nama: isian.dokterPelaksana },
    { peran: "saksi", judul: "Saksi tenaga kesehatan", nama: isian.saksiPetugas },
  ];
  const namaTtd = slot.find((s) => s.peran === ttdPeran)?.nama ?? "";
  const props = { idDasar, isian, ubah, galat: galatTampil };

  return (
    <div data-accent="sky" className="@container flex flex-col gap-3">
      <p aria-live="polite" className="sr-only">{umumkan}</p>

      <Tabs value={tab} onValueChange={(v) => setTab(v as "buat" | "riwayat")} className="gap-3">
        <div className="flex flex-wrap items-center gap-3 rounded-xl bg-white px-4 py-3 shadow-xs ring-1 ring-slate-200">
          <span aria-hidden className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-700">
            <ShieldCheck className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="text-[13.5px] font-semibold text-slate-900">Persetujuan tindakan kedokteran</h2>
            <p className="text-[11px] text-slate-500">
              {patient.name} <span className="tabular-nums">· {patient.noRM}</span> · UU 17/2023 Ps. 293–294 · PMK 290/2008
            </p>
          </div>
          <TabsList className="h-7">
            <TabsTrigger value="buat" className="h-6 gap-1 px-2 text-xs"><FilePlus2 aria-hidden className="size-3" /> Formulir baru</TabsTrigger>
            <TabsTrigger value="riwayat" className="h-6 gap-1 px-2 text-xs">
              <ClipboardList aria-hidden className="size-3" /> Riwayat
              {persisted && <span className="rounded-full bg-slate-200 px-1.5 text-[10px] tabular-nums text-slate-700">{rows.length}</span>}
            </TabsTrigger>
          </TabsList>
        </div>

        <TabsContent value="buat" className="mt-0">
          {lanjutan && (
            <LanjutanDraf pada={lanjutan.pada} judulBuang="Buang isian persetujuan tindakan?" isian={[DRAF_IC.nama]} onUlang={reset} className="mb-3" />
          )}
          <p className="mb-2 text-[11px] text-slate-500">Isian bertanda <span aria-hidden="true" className="text-red-600">*</span> wajib diisi.</p>
          <div className="grid items-start gap-3 @4xl:grid-cols-[minmax(0,1fr)_17.5rem]">
            <div className="flex min-w-0 flex-col gap-3">
              <SeksiTindakan {...props} katalog={katalog} dokter={dokter} />
              <SeksiInformasi {...props} diagnosa={diagnosa} />
              <SeksiPenerima {...props} patient={patient} />
              <SeksiKeputusan {...props} />
              <SeksiTandaTangan slot={slot} ttd={isian.ttd} onBuka={bukaTtd} onHapus={(p) => ubah({ ttd: tanpaTtd(isian.ttd, p) })} />
            </div>
            <PanelKelengkapan
              isian={isian}
              galat={galatSemua}
              onFokus={fokus}
              onPratinjau={() => setCetak(draftDetail(isian, patient, namaSaya || "—"))}
              onSimpan={coba}
              sibuk={menyimpan}
              persisted={persisted}
            />
          </div>
        </TabsContent>

        <TabsContent value="riwayat" className="mt-0">
          <RiwayatIC
            persisted={persisted}
            rows={rows}
            memuat={memuatRiwayat}
            galat={galatRiwayat}
            onMuatUlang={() => { setMemuatRiwayat(true); setGalatRiwayat(null); setUlangRiwayat((n) => n + 1); }}
            onCetak={bukaCetak}
            cetakId={cetakId}
            onHapus={setHapus}
            bisaHapus={bisaHapus}
            onBuat={() => setTab("buat")}
          />
        </TabsContent>
      </Tabs>

      <DialogTandaTangan
        peran={ttdPeran}
        onOpenChange={(o) => { if (!o) setTtdPeran(null); }}
        nama={namaTtd}
        pernyataan={ttdPeran === "penanda" ? pernyataanPenanda(isian, patient) : undefined}
        onSimpan={simpanTtd}
      />
      <KonfirmasiSimpan open={konfirmasi} onOpenChange={setKonfirmasi} isian={isian} patient={patient} onYa={simpan} sibuk={menyimpan} />
      <KonfirmasiHapus target={hapus} onOpenChange={(o) => { if (!o) setHapus(null); }} onYa={hapusKonfirm} sibuk={menghapus} />
      <ICCetakModal detail={cetak} onOpenChange={(o) => { if (!o) setCetak(null); }} />
    </div>
  );
}
