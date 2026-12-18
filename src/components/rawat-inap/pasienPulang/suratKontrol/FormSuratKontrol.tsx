"use client";

// Form INLINE terbit / ubah surat kontrol pasca ranap (V-Claim RencanaKontrol/insert · /Update) —
// tanpa modal; tampil di kartu langkah 3. Isian = payload V-Claim: tglRencanaKontrol · poliKontrol ·
// kodeDokter (dari dokter terpilih, resolve server via Mapping DPJP BPJS) · noSEP (SEP rawat inap
// kunjungan ini, dipaksa server) · user (akun login).
// Tata letak: stepper vertikal bernomor (tanggal → poli → dokter → catatan, urutan V-Claim) di kiri,
// pratinjau surat + kelengkapan + aksi lengket di kanan (container query). Bagian: ./form/*.

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Braces, CalendarPlus, ChevronDown, Save, TriangleAlert, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Spinner } from "@/components/ui/spinner";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { toast } from "@/lib/ui/toastStore";
import { listDpjpTersedia, type DpjpTersediaDTO } from "@/lib/api/master/dpjpTersedia";
import {
  createJadwalKontrol, updateJadwalKontrol, type JadwalKontrolDTO,
} from "@/lib/api/jadwalKontrol/jadwalKontrol";
import type { PulangSepDTO } from "@/lib/api/sep/tglPulang";
import { cekTanggalKontrol, tambahHari } from "@/lib/sep/pulangSep";
import { resolvePoliBpjs, spesialistikFromSpesialisKode } from "@/components/igd/tabs/pasienPulang/smfPoliMap";
import BagianForm from "./form/BagianForm";
import BagianTanggal from "./form/BagianTanggal";
import BagianPoliDokter, { samaNama, type PoliGrup } from "./form/BagianPoliDokter";
import BagianCatatan from "./form/BagianCatatan";
import PratinjauSurat from "./form/PratinjauSurat";
import { RingkasanGalat, fmtTgl, pesanGalat } from "./suratKontrolUi";

type Kunci = "tanggal" | "poli" | "dokter";

function grupPoli(list: DpjpTersediaDTO[]): PoliGrup[] {
  const m = new Map<string, PoliGrup>();
  for (const d of list) {
    const p = resolvePoliBpjs(spesialistikFromSpesialisKode(d.spesialisKode));
    const kode = p?.kode ?? "";
    const g = m.get(kode) ?? { kode, nama: p?.nama ?? "Poli umum / belum dipetakan", dokter: [] };
    g.dokter.push(d);
    m.set(kode, g);
  }
  return [...m.values()].sort((a, b) => (a.kode ? 0 : 1) - (b.kode ? 0 : 1) || a.nama.localeCompare(b.nama, "id"));
}

export default function FormSuratKontrol({
  edit, kunjunganId, pulang, dpjpNama, userNama, bisaTutup, onTutup, onSaved,
}: {
  /** Surat yang diubah (null = terbit baru). */
  edit: JadwalKontrolDTO | null;
  kunjunganId: string;
  pulang: PulangSepDTO;
  dpjpNama: string;
  userNama: string;
  /** Form boleh disembunyikan (sudah ada surat terbit / mode ubah). */
  bisaTutup: boolean;
  onTutup: () => void;
  onSaved: (d: JadwalKontrolDTO) => void;
}) {
  const bpjs = pulang.bpjs;
  const tglPulang = pulang.saran.tglPulang ?? pulang.hariIni;
  const besok = tambahHari(tglPulang, 1);
  const minTgl = pulang.hariIni > besok ? pulang.hariIni : besok;

  const [dokterList, setDokterList] = useState<DpjpTersediaDTO[] | null>(null);
  const [galatMuat, setGalatMuat] = useState<string | null>(null);
  const [coba, setCoba] = useState(0);
  const [tanggal, setTanggal] = useState("");
  const [poli, setPoli] = useState<string | null>(null);
  const [dokterId, setDokterId] = useState("");
  const [catatan, setCatatan] = useState("");
  const [galat, setGalat] = useState<Partial<Record<Kunci, string>>>({});
  const [sibuk, setSibuk] = useState(false);
  const [tanyaBuang, setTanyaBuang] = useState(false);
  const awal = useRef("");
  const akarRef = useRef<HTMLElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const judulRef = useRef<HTMLHeadingElement>(null);
  const kalenderRef = useRef<HTMLButtonElement>(null);
  const poliRef = useRef<HTMLDivElement>(null);
  const dokterRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (dokterList) return;
    const ac = new AbortController();
    listDpjpTersedia(ac.signal)
      .then(setDokterList)
      .catch((e) => { if (!ac.signal.aborted) setGalatMuat(pesanGalat(e, "Daftar dokter gagal dimuat")); });
    return () => ac.abort();
  }, [dokterList, coba]);

  const grup = useMemo(() => grupPoli(dokterList ?? []), [dokterList]);

  // Isi awal: edit = data surat · baru = DPJP pasien + poli-nya, tanggal DIKOSONGKAN (dipilih petugas).
  useEffect(() => {
    if (!dokterList) return;
    const dok = edit?.dokterId
      ? dokterList.find((d) => d.dokterId === edit.dokterId)
      : dokterList.find((d) => samaNama(d.nama, dpjpNama) && (!bpjs || d.kodeBpjs)) ?? null;
    const p = edit ? edit.poliKontrol : dok ? grup.find((g) => g.dokter.includes(dok))?.kode ?? null : null;
    const t = edit?.tanggal ?? "";
    setTanggal(t); setPoli(p); setDokterId(dok?.dokterId ?? ""); setCatatan(edit?.catatan ?? "");
    setGalat({}); setTanyaBuang(false);
    awal.current = JSON.stringify([t, p, dok?.dokterId ?? "", edit?.catatan ?? ""]);
  }, [dokterList, edit, grup, dpjpNama, bpjs]);

  // Mode ubah dibuka dari daftar → bawa form ke layar + fokus ke judulnya.
  useEffect(() => {
    if (!edit) return;
    akarRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    judulRef.current?.focus({ preventScroll: true });
  }, [edit]);

  const grupAktif = grup.find((g) => g.kode === poli) ?? null;
  const dokter = dokterList?.find((d) => d.dokterId === dokterId) ?? null;
  const berubah = !!dokterList && JSON.stringify([tanggal, poli, dokterId, catatan]) !== awal.current;
  const terisi = [!!tanggal, poli !== null && (!bpjs || !!poli), !!dokter].filter(Boolean).length;

  function bersihkan(k: Kunci) { setGalat((g) => ({ ...g, [k]: undefined })); }

  function lompat(k: string) {
    const fokusPertama = (el: HTMLElement | null) =>
      el?.querySelector<HTMLElement>("input:not(:disabled), button:not(:disabled)")?.focus();
    if (k === "tanggal") fokusPertama(document.getElementById("sk-tanggal-bagian"));
    else if (k === "dokter" && dokterRef.current) fokusPertama(dokterRef.current);
    else fokusPertama(poliRef.current ?? document.getElementById("sk-poli"));
  }

  function tutup() {
    if (berubah && !tanyaBuang) { setTanyaBuang(true); return; }
    onTutup();
  }

  function pintasan(e: KeyboardEvent<HTMLFormElement>) {
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); formRef.current?.requestSubmit(); }
  }

  async function simpan() {
    if (sibuk) return;
    const g: Partial<Record<Kunci, string>> = {};
    const gt = tanggal ? cekTanggalKontrol(tanggal, tglPulang, pulang.hariIni) : "Pilih tanggal rencana kontrol";
    if (gt) g.tanggal = gt;
    if (poli === null) g.poli = "Pilih poliklinik tujuan";
    else if (bpjs && !poli) g.poli = "Poli belum punya kode BPJS — pilih poli lain";
    if (!dokter) g.dokter = "Pilih dokter tujuan";
    else if (bpjs && !dokter.kodeBpjs) g.dokter = "Dokter belum dipetakan ke kode DPJP BPJS";
    setGalat(g);
    const pertama = Object.keys(g)[0];
    if (pertama) { lompat(pertama); return; }

    const isi = {
      tanggal, poliNama: grupAktif?.nama ?? "", poliKontrol: poli ?? "",
      dokterId: dokter!.dokterId, dokterNama: dokter!.nama, catatan: catatan.trim(),
    };
    setSibuk(true);
    try {
      const hasil = edit
        ? await updateJadwalKontrol(kunjunganId, edit.id, isi)
        : await createJadwalKontrol(kunjunganId, { ...isi, bpjs, noSep: pulang.sep?.noSep ?? "" });
      onSaved(hasil);
      toast.success(edit ? "Surat kontrol diperbarui" : "Surat kontrol terbit", `${hasil.noReferensi ?? hasil.nomor} · ${fmtTgl(hasil.tanggal)}`);
    } catch (e) {
      toast.error(edit ? "Gagal memperbarui surat kontrol" : "Gagal menerbitkan surat kontrol", pesanGalat(e));
    } finally {
      setSibuk(false);
    }
  }

  const payload = {
    request: {
      ...(edit?.noReferensi ? { noSuratKontrol: edit.noReferensi } : {}),
      noSEP: pulang.sep?.noSep ?? "",
      kodeDokter: dokter?.kodeBpjs ?? "",
      poliKontrol: poli ?? "",
      tglRencanaKontrol: tanggal,
      user: userNama,
    },
  };

  const daftarGalat = (Object.entries(galat).filter(([, v]) => v) as [Kunci, string][]).map(([kunci, pesan]) => ({ kunci, pesan }));

  return (
    <section
      ref={akarRef} aria-labelledby="sk-form-judul"
      className="@container scroll-mt-4 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs"
    >
      <header className="flex flex-wrap items-start gap-3 border-b border-slate-100 bg-linear-to-r from-emerald-50/70 to-white px-4 py-3">
        <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-600 text-white shadow-sm">
          {edit ? <Save className="size-4" /> : <CalendarPlus className="size-4" />}
        </span>
        <div className="min-w-0 flex-1">
          <h4 id="sk-form-judul" ref={judulRef} tabIndex={-1} className="text-sm font-semibold text-slate-800 outline-none">
            {edit ? "Ubah surat kontrol" : "Terbitkan surat kontrol"}
          </h4>
          <p className="mt-0.5 text-[11px] text-slate-500">
            {edit?.noReferensi
              ? <>No. surat <span className="font-medium tabular-nums text-slate-700">{edit.noReferensi}</span> tetap — perubahan dikirim lewat RencanaKontrol/Update.</>
              : bpjs ? "Dikirim ke V-Claim RencanaKontrol/insert memakai SEP rawat inap kunjungan ini."
              : "Surat kontrol internal rumah sakit (pasien non-BPJS)."}
          </p>
        </div>
        {bisaTutup && (
          <Button type="button" size="icon-xs" variant="ghost" aria-label="Tutup form" disabled={sibuk} onClick={tutup}><X /></Button>
        )}
      </header>

      <form
        ref={formRef} noValidate aria-labelledby="sk-form-judul" onKeyDown={pintasan}
        onSubmit={(e) => { e.preventDefault(); void simpan(); }}
        className="grid gap-5 p-4 @4xl:grid-cols-[minmax(0,1fr)_18rem] @4xl:gap-6"
      >
        <ol className="grid min-w-0 content-start [&>li:last-child>.garis]:hidden">
          <BagianForm
            id="sk-tanggal-bagian" no={1} grup judul="Tanggal rencana kontrol" galat={galat.tanggal}
            selesai={!!tanggal} ringkas={tanggal ? fmtTgl(tanggal) : undefined}
            ket={`Sesudah tanggal pulang ${fmtTgl(tglPulang, { day: "numeric", month: "long", year: "numeric" })}.`}
          >
            <BagianTanggal
              tanggal={tanggal} onChange={(t) => { setTanggal(t); bersihkan("tanggal"); }}
              tglPulang={tglPulang} minTgl={minTgl} hariIni={pulang.hariIni}
              invalid={!!galat.tanggal} describedBy={galat.tanggal ? "sk-tanggal-bagian-galat" : undefined}
              kalenderRef={kalenderRef}
            />
          </BagianForm>

          {dokterList ? (
            <BagianPoliDokter
              grup={grup} bpjs={bpjs} poli={poli} dokterId={dokterId} dpjpNama={dpjpNama}
              galatPoli={galat.poli} galatDokter={galat.dokter} poliRef={poliRef} dokterRef={dokterRef}
              onPoli={(kode, saran) => { setPoli(kode); setDokterId(saran); bersihkan("poli"); if (saran) bersihkan("dokter"); }}
              onDokter={(id) => { setDokterId(id); bersihkan("dokter"); }}
            />
          ) : (
            <BagianForm id="sk-poli" no={2} judul="Poliklinik & dokter tujuan" selesai={false} galat={galat.poli ?? galat.dokter}>
              {galatMuat ? (
                <p role="alert" className="flex items-center gap-1.5 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800 ring-1 ring-red-200">
                  <TriangleAlert className="size-3.5" aria-hidden="true" />{galatMuat}
                  <Button type="button" size="xs" variant="outline" className="ml-auto" onClick={() => { setGalatMuat(null); setCoba((n) => n + 1); }}>Coba lagi</Button>
                </p>
              ) : (
                <div className="grid gap-1.5 @md:grid-cols-3" aria-busy="true" aria-label="Memuat daftar poli dan dokter">
                  <Skeleton className="h-11 rounded-lg" /><Skeleton className="h-11 rounded-lg" /><Skeleton className="h-11 rounded-lg" />
                </div>
              )}
            </BagianForm>
          )}

          <BagianForm id="sk-catatan-bagian" no={4} opsional judul="Catatan untuk pasien" selesai={!!catatan.trim()}>
            <BagianCatatan value={catatan} onChange={setCatatan} labelledBy="sk-catatan-bagian-judul" />
          </BagianForm>
        </ol>

        {/* Pratinjau + aksi — lengket di wadah lebar */}
        <aside aria-label="Pratinjau dan aksi" className="grid content-start gap-3 @4xl:sticky @4xl:top-3 @4xl:self-start">
          <PratinjauSurat
            tanggal={tanggal} tglPulang={tglPulang} poliNama={grupAktif?.nama ?? null} dokterNama={dokter?.nama ?? null}
            pasien={pulang.peserta.nama} noRm={pulang.peserta.noRm} noSep={pulang.sep?.noSep ?? null}
            bpjs={bpjs} noSurat={edit?.noReferensi ?? edit?.nomor ?? null} terisi={terisi} total={3}
          />

          {daftarGalat.length > 0 && (
            <div className="rounded-lg bg-red-50 px-3 py-2 text-[11px] ring-1 ring-red-200">
              <RingkasanGalat galat={daftarGalat} onLompat={lompat} />
            </div>
          )}

          {tanyaBuang ? (
            <div role="alert" className="grid gap-2 rounded-lg bg-amber-50 px-3 py-2 text-[11px] text-amber-900 ring-1 ring-amber-200">
              <span>Isian belum disimpan. Buang perubahan?</span>
              <span className="flex justify-end gap-1.5">
                <Button type="button" size="xs" variant="outline" onClick={() => setTanyaBuang(false)}>Lanjut isi</Button>
                <Button type="button" size="xs" variant="ghost" className="text-red-700 hover:bg-red-50 hover:text-red-800" onClick={onTutup}>Buang</Button>
              </span>
            </div>
          ) : (
            <div className="grid gap-1.5">
              <div className="flex flex-wrap justify-end gap-1.5">
                {bisaTutup && <Button type="button" size="xs" variant="outline" disabled={sibuk} onClick={tutup}>Batal</Button>}
                <Button type="submit" size="xs" disabled={sibuk} aria-describedby="sk-pintasan">
                  {sibuk ? <Spinner className="size-3" /> : edit ? <Save /> : <CalendarPlus />}
                  {sibuk ? (edit ? "Menyimpan…" : "Menerbitkan…") : edit ? "Simpan perubahan" : "Terbitkan surat kontrol"}
                </Button>
              </div>
              <p id="sk-pintasan" className="text-right text-[10px] text-slate-500">
                Pintasan <kbd className="rounded border border-slate-200 bg-slate-50 px-1 font-sans">Ctrl</kbd> + <kbd className="rounded border border-slate-200 bg-slate-50 px-1 font-sans">Enter</kbd>
              </p>
            </div>
          )}

          {bpjs && (
            <Collapsible>
              <CollapsibleTrigger asChild>
                <Button type="button" size="xs" variant="ghost" className="group text-slate-600">
                  <Braces />Payload RencanaKontrol/{edit?.noReferensi ? "Update" : "insert"}
                  <ChevronDown className="transition-transform group-data-[state=open]:rotate-180" />
                </Button>
              </CollapsibleTrigger>
              <CollapsibleContent>
                <pre className="mt-2 max-h-52 overflow-auto rounded-lg bg-slate-900 p-3 text-[11px] leading-relaxed text-slate-100">
                  {JSON.stringify(payload, null, 2)}
                </pre>
                <p className="mt-1 text-[11px] text-slate-500">kodeDokter ditentukan ulang server dari Mapping DPJP BPJS; noSEP dipaksa ke SEP rawat inap kunjungan ini.</p>
              </CollapsibleContent>
            </Collapsible>
          )}
        </aside>
      </form>
    </section>
  );
}
