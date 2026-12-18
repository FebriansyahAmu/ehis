"use client";

// Sub-tab "Surat Kontrol" Pasien Pulang RI — surat kontrol pasca ranap terbit SESUDAH pasien pulang:
//   1. Kunjungan selesai (disposisi di sub-menu Pasien Pulang)
//   2. Tanggal pulang di SEP — dikirim OTOMATIS server saat kunjungan diselesaikan
//      (V-Claim SEP/2.0/updtglplg; non-BPJS dilewati; kirim ulang hanya bila otomatis gagal)
//   3. Surat kontrol (RencanaKontrol/insert) — form INLINE (tanpa modal) + cetak Surat Rencana Kontrol
// Lebar penuh: langkah 1–2 berdampingan di wadah lebar (container query), langkah 3 selebar wadah.
// Gerbang yang sama ditegakkan server (jadwalKontrolService ← tglPulangService). Pasien contoh
// (non-UUID) tidak punya kunjungan nyata → keadaan kosong.

import { useCallback, useEffect, useState } from "react";
import { CalendarPlus, CheckCircle2, ClipboardX, LogOut, RefreshCw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";
import { cn } from "@/lib/ui/utils";
import { useSession } from "@/contexts/SessionContext";
import { useRsProfil } from "@/lib/master/rsProfilClient";
import { getPulangSep, type PulangSepDTO } from "@/lib/api/sep/tglPulang";
import { listJadwalKontrol, type JadwalKontrolDTO } from "@/lib/api/jadwalKontrol/jadwalKontrol";
import type { RawatInapPatientDetail } from "@/lib/data";
import CetakSuratKontrolDialog from "@/components/cetakan/suratKontrol/CetakSuratKontrolDialog";
import type { SuratKontrolCetak } from "@/components/cetakan/suratKontrol/SuratRencanaKontrolSheet";
import LangkahTglPulang from "./LangkahTglPulang";
import FormSuratKontrol from "./FormSuratKontrol";
import DaftarSuratKontrol from "./DaftarSuratKontrol";
import { BarisData, KartuLangkah, Lencana, fmtTgl, fmtWaktu, pesanGalat } from "./suratKontrolUi";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const JENIS_LABEL: Record<string, string> = {
  Pulang: "Pulang atas persetujuan dokter", APS: "Pulang atas permintaan sendiri",
  Rujuk: "Dirujuk ke rumah sakit lain", Meninggal: "Meninggal",
};

export default function SuratKontrolPane({
  patient, onBukaPasienPulang,
}: {
  patient: RawatInapPatientDetail;
  /** Pindah ke sub-menu Pasien Pulang (langkah 1). */
  onBukaPasienPulang: () => void;
}) {
  const nyata = UUID_RE.test(patient.id);
  const { session } = useSession();
  const rs = useRsProfil();
  const userNama = session?.namaTampil ?? "";

  const [pulang, setPulang] = useState<PulangSepDTO | null>(null);
  const [items, setItems] = useState<JadwalKontrolDTO[]>([]);
  const [galat, setGalat] = useState<string | null>(null);
  const [muat, setMuat] = useState(0);
  // Form inline: terbuka bila diminta (Terbitkan baru / Ubah). Tanpa surat terbit → selalu tampil.
  const [form, setForm] = useState<{ open: boolean; edit: JadwalKontrolDTO | null }>({ open: false, edit: null });
  const [cetak, setCetak] = useState<{ open: boolean; idx: number }>({ open: false, idx: 0 });

  useEffect(() => {
    if (!nyata) return;
    const ac = new AbortController();
    setGalat(null);
    Promise.all([getPulangSep(patient.id, ac.signal), listJadwalKontrol(patient.id, ac.signal)])
      .then(([p, j]) => { setPulang(p); setItems(j); })
      .catch((e) => { if (!ac.signal.aborted) setGalat(pesanGalat(e, "Data kepulangan gagal dimuat")); });
    return () => ac.abort();
  }, [nyata, patient.id, muat]);

  const toCetak = useCallback((j: JadwalKontrolDTO): SuratKontrolCetak => ({
    bpjs: !!j.noReferensi,
    noSurat: j.noReferensi ?? j.nomor,
    nomorInternal: j.nomor,
    tglRencana: j.tanggal,
    tglEntri: j.createdAt,
    dokterTujuan: j.dokterNama || "—",
    poliTujuan: j.poliNama,
    peserta: {
      nama: pulang?.peserta.nama ?? patient.name,
      kelamin: pulang?.peserta.kelamin ?? patient.gender,
      tglLahir: pulang?.peserta.tglLahir ?? null,
      noKartu: pulang?.peserta.noKartu ?? patient.noBpjs ?? null,
      noRm: pulang?.peserta.noRm ?? patient.noRM,
    },
    noSep: j.noSep || null,
    diagnosa: pulang?.disposisi?.diagnosaKeluar[0]
      ?? (patient.diagnosa[0] ? `${patient.diagnosa[0].kodeIcd10} ${patient.diagnosa[0].namaDiagnosis}` : pulang?.sep?.diagAwal ?? ""),
    dpjp: pulang?.disposisi?.dokter || patient.dpjp,
    ruangan: patient.ruangan,
    tglPulang: pulang?.saran.tglPulang ?? null,
    catatan: j.catatan,
    rsNama: rs.nama,
  }), [pulang, patient, rs.nama]);

  if (!nyata) {
    return (
      <Empty className="rounded-xl border border-dashed border-slate-300 bg-white py-10">
        <EmptyHeader>
          <EmptyMedia variant="icon"><ClipboardX /></EmptyMedia>
          <EmptyTitle className="text-sm">Pasien contoh</EmptyTitle>
          <EmptyDescription className="text-xs">Surat kontrol pasca ranap butuh kunjungan rawat inap nyata (tersimpan di basis data).</EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  if (galat) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800">
        <TriangleAlert className="size-4" aria-hidden="true" />{galat}
        <Button size="xs" variant="outline" className="ml-auto" onClick={() => setMuat((n) => n + 1)}><RefreshCw />Coba lagi</Button>
      </div>
    );
  }

  if (!pulang) {
    return (
      <div className="grid gap-3" aria-busy="true" aria-label="Memuat data kepulangan">
        <Skeleton className="h-10 w-full rounded-xl" /><Skeleton className="h-28 w-full rounded-xl" /><Skeleton className="h-40 w-full rounded-xl" />
      </div>
    );
  }

  const selesai = pulang.tahap !== "belum-selesai";
  const sepBeres = !pulang.bpjs || (pulang.tahap !== "tanpa-sep" && pulang.tahap !== "perlu-update" && pulang.tahap !== "berubah");
  const siap = pulang.tahap === "siap";
  const dibukaUlang = pulang.kunjungan.selesaiPertamaAt && pulang.kunjungan.selesaiAt
    && pulang.kunjungan.selesaiPertamaAt !== pulang.kunjungan.selesaiAt;
  const tampilForm = siap && (form.open || items.length === 0);
  const tutupForm = () => setForm({ open: false, edit: null });
  const jejak = [
    { no: 1, label: "Kunjungan selesai", ok: selesai, href: "#langkah-selesai" },
    { no: 2, label: pulang.bpjs ? "Tanggal pulang SEP" : "Tanggal pulang", ok: selesai && sepBeres, href: "#langkah-sep" },
    { no: 3, label: items.length ? `Surat kontrol · ${items.length} terbit` : "Surat kontrol", ok: items.length > 0, href: "#langkah-surat" },
  ];

  return (
    <div data-accent="emerald" className="@container grid w-full gap-3">
      {/* Jejak alur — tautan lompat ke tiap langkah */}
      <nav aria-label="Alur surat kontrol pasca ranap" className="rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-xs">
        <ol className="flex flex-col gap-1.5 @xl:flex-row @xl:items-center @xl:gap-0">
          {jejak.map((s, i) => (
            <li key={s.no} className="flex items-center @xl:flex-1">
              <a href={s.href} className="flex items-center gap-2 rounded-md px-1.5 py-1 text-xs hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:outline-none">
                <span aria-hidden="true" className={cn(
                  "flex size-5 items-center justify-center rounded-full text-[10px] font-semibold tabular-nums",
                  s.ok ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-500 ring-1 ring-slate-200",
                )}>{s.ok ? <CheckCircle2 className="size-3" /> : s.no}</span>
                <span className={s.ok ? "font-medium text-slate-800" : "text-slate-600"}>{s.label}</span>
                <span className="sr-only">{s.ok ? "(selesai)" : "(belum)"}</span>
              </a>
              {i < jejak.length - 1 && <span aria-hidden="true" className="mx-2 hidden h-px flex-1 bg-slate-200 @xl:block" />}
            </li>
          ))}
        </ol>
      </nav>

      <div className="grid gap-3 @5xl:grid-cols-2 @5xl:items-start">
      {/* Langkah 1 — kunjungan selesai */}
      <KartuLangkah
        no={1} id="langkah-selesai" judul="Kunjungan selesai"
        status={selesai ? "selesai" : "aktif"}
        lencana={selesai ? <Lencana nada="aman">Pasien sudah pulang</Lencana> : <Lencana nada="waspada">Belum diselesaikan</Lencana>}
        ket={selesai ? undefined : "Isi disposisi kepulangan dan selesaikan kunjungan. Saat disimpan, tanggal keluar langsung dikirim sebagai tanggal pulang SEP."}
        aksi={!selesai ? <Button size="xs" onClick={onBukaPasienPulang}><LogOut />Buka Pasien Pulang</Button> : undefined}
      >
        {selesai && (
          <dl className="grid @lg:grid-cols-2 @lg:gap-x-6">
            <BarisData label="Cara keluar">{pulang.disposisi ? JENIS_LABEL[pulang.disposisi.jenis] ?? pulang.disposisi.jenis : "—"}</BarisData>
            <BarisData label="Tanggal keluar">{fmtTgl(pulang.kunjungan.tglKeluar)} <span className="font-normal text-slate-500">· {fmtWaktu(pulang.kunjungan.selesaiAt)}</span></BarisData>
            <BarisData label="Dokter">{pulang.disposisi?.dokter || patient.dpjp}</BarisData>
            {dibukaUlang && (
              <BarisData label="Selesai pertama">
                {fmtWaktu(pulang.kunjungan.selesaiPertamaAt)}
                <span className="block text-[11px] font-normal text-slate-500">Kunjungan pernah dibuka ulang — dipakai tanggal keluar terakhir.</span>
              </BarisData>
            )}
          </dl>
        )}
      </KartuLangkah>

      {/* Langkah 2 — tanggal pulang SEP */}
      <LangkahTglPulang data={pulang} kunjunganId={patient.id} userNama={userNama} onUpdated={setPulang} />
      </div>

      {/* Langkah 3 — surat kontrol */}
      <KartuLangkah
        no={3} id="langkah-surat" judul="Surat kontrol"
        status={items.length ? "selesai" : siap ? "aktif" : "terkunci"}
        lencana={pulang.tahap === "meninggal" ? <Lencana nada="netral">Tidak berlaku</Lencana>
          : items.length ? <Lencana nada="aman">{items.length} terbit</Lencana>
          : siap ? <Lencana nada="waspada">Belum terbit</Lencana> : undefined}
        ket={siap
          ? (pulang.bpjs ? "Terbit lewat V-Claim RencanaKontrol/insert, memakai SEP rawat inap kunjungan ini." : "Surat kontrol internal rumah sakit.")
          : pulang.alasan}
        aksi={siap && !tampilForm ? (
          <Button size="xs" onClick={() => setForm({ open: true, edit: null })}><CalendarPlus />Terbitkan surat baru</Button>
        ) : undefined}
      >
        {(tampilForm || items.length > 0) && (
          <div className="grid gap-4">
            {tampilForm && (
              <FormSuratKontrol
                key={form.edit?.id ?? "baru"} edit={form.edit}
                kunjunganId={patient.id} pulang={pulang} dpjpNama={patient.dpjp} userNama={userNama}
                bisaTutup={items.length > 0} onTutup={tutupForm}
                onSaved={(d) => {
                  setItems((xs) => (xs.some((x) => x.id === d.id) ? xs.map((x) => (x.id === d.id ? d : x)) : [d, ...xs]));
                  tutupForm();
                }}
              />
            )}
            {items.length > 0 && (
              <section aria-labelledby="sk-daftar-judul" className="grid gap-2">
                <h4 id="sk-daftar-judul" className="text-xs font-semibold text-slate-700">
                  Surat kontrol terbit <span className="font-normal text-slate-500 tabular-nums">· {items.length}</span>
                </h4>
                <DaftarSuratKontrol
                  items={items} kunjunganId={patient.id} hariIni={pulang.hariIni} tglPulang={pulang.saran.tglPulang}
                  bisaUbah={siap}
                  onCetak={(idx) => setCetak({ open: true, idx })}
                  onUbah={(j) => setForm({ open: true, edit: j })}
                  onDihapus={(id) => {
                    setItems((xs) => xs.filter((x) => x.id !== id));
                    if (form.edit?.id === id) tutupForm();
                  }}
                />
              </section>
            )}
          </div>
        )}
      </KartuLangkah>
      <CetakSuratKontrolDialog
        open={cetak.open} awal={cetak.idx} list={items.map(toCetak)}
        onOpenChange={(v) => setCetak((c) => ({ ...c, open: v }))}
      />
    </div>
  );
}
