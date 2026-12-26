"use client";

import { useState, useEffect, useMemo } from "react";
import { AlertCircle, Building2, Calendar, CheckCircle2, FileText, Phone, Pill, Plus, Printer, ShieldCheck, User, X } from "lucide-react";
import type { IGDPatientDetail } from "@/lib/data";
import { cn } from "@/lib/utils";
import {
  OBAT_CATALOG, SIGNA_OPTIONS, ATURAN_WAKTU, RUTE_OPTIONS,
  KATEGORI_BADGE, type ObatCatalog, obatTersediaToCatalog,
  getAlergiObatRefs, matchAlergiObatRef, mergeAlergiRefs, type AlergiObatRef,
  applyStokDepo,
  tteResep,
} from "@/components/shared/resep/resepShared";
import { barisResep, bodyResep, obatRisikoTinggi, salinanOrder, type IsianObat } from "@/components/shared/resep/isianResep";
import { KonfirmasiHam } from "@/components/shared/resep/KonfirmasiHam";
import { useDepoFarmasi } from "@/components/shared/resep/useDepoFarmasi";
import { useFormResep } from "@/components/shared/resep/useFormResep";
import { KeadaanOrder } from "@/components/shared/medical-records/order/KeadaanOrder";
import { adalahUuid } from "@/lib/core/uuid";
import { Select } from "@/components/shared/inputs/Select";
import {
  KondisiKlinisPanel, AlergiObatBanner, AlergiMatchWarning,
} from "@/components/shared/resep/ResepKlinisPanel";
import { getAlergi } from "@/lib/api/asesmenMedis/asesmenAlergi";
import { createResep, type ResepOrderDTO } from "@/lib/api/resep/resep";
import { toast } from "@/lib/ui/toastStore";
import { listObatTersedia } from "@/lib/api/master/obatTersedia";
import { listStokKlinis, type StokKlinisRow } from "@/lib/api/inventory/stock";
import { useSession } from "@/contexts/SessionContext";
import ObatSearch from "@/components/shared/resep/ObatSearch";
import ResepCetakModal from "@/components/shared/resep/ResepCetakModal";
import RiwayatOrderResep from "@/components/shared/resep/RiwayatOrderResep";
import { useResepKunjungan } from "@/components/shared/resep/useResepKunjungan";
import type { ResepCetakData } from "@/components/shared/resep/ResepCetakTemplate";
import TteBarcode from "@/components/shared/resep/TteBarcode";
import { BarisObat } from "./resep/BarisObat";
import { Field, Label } from "./resep/Medan";
import { RiwayatResepLama } from "./resep/RiwayatResepLama";
import { RIWAYAT_MOCK, type RiwayatResepItem } from "./resep/riwayatResepMock";

// ── Empty resep state ─────────────────────────────────────

function EmptyResep() {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-300">
        <Pill size={18} />
      </span>
      <p className="text-xs text-slate-400">
        Belum ada obat dalam daftar resep
      </p>
      <p className="text-[11px] text-slate-300">
        Cari obat di form kiri, atau salin dari riwayat di bawah
      </p>
    </div>
  );
}

// ── Default form state ────────────────────────────────────

const OBAT_KOSONG: IsianObat = {
  namaObat: "",
  kodeObat: "",
  dosis: "",
  dosisSekali: "",
  signa: "3×1",
  aturanPakai: "PC (Sesudah Makan)",
  rute: "Oral",
  jumlah: 1,
  keterangan: "",
  kategori: "Reguler",
  isHAM: false,
};

// ── Main component ────────────────────────────────────────

export default function ResepPasienTab({
  patient,
}: {
  patient: IGDPatientDetail;
}) {
  const order = useFormResep(patient.id, OBAT_KOSONG);
  const { obat: form, items, catatan, kondisi } = order.isian;
  const depo = useDepoFarmasi(order.isian.depo, "IGD");
  const resep = useResepKunjungan(patient.id, order.versiRiwayat);
  const [periksaHam, setPeriksaHam] = useState(false);
  const [dbAlergiRefs, setDbAlergiRefs] = useState<AlergiObatRef[]>([]);
  // Resep tertanda-tangan (TTE) hasil order → dipakai layar sukses + cetak.
  const [signedOrder, setSignedOrder] = useState<ResepCetakData | null>(null);
  const [showCetak, setShowCetak] = useState(false);

  const { session, can } = useSession();
  const penulis = session?.namaTampil ?? patient.doctor;
  const canOrder = can("clinical.resep", "create");

  const riwayat = RIWAYAT_MOCK[patient.noRM] ?? [];

  // Katalog cari-obat = obat ter-formularium DB (obat-tersedia). Fallback OBAT_CATALOG mock bila
  // kosong/unauth (mis. formularium belum di-set / pasien demo). Obat tampil HANYA bila Aktif &
  // sudah dipetakan ke formularium ≥1 ruangan (Mapping Hub → Formularium).
  const [obatKatalog, setObatKatalog] = useState<ObatCatalog[]>([]);
  useEffect(() => {
    const ac = new AbortController();
    listObatTersedia({}, ac.signal)
      .then((rows) => { if (!ac.signal.aborted) setObatKatalog(rows.map(obatTersediaToCatalog)); })
      .catch(() => {});
    return () => ac.abort();
  }, []);
  // Overlay stok ADVISORY: saldo Obat di depo terpilih (tidak memfilter/menggagalkan peresepan).
  // Penjaga stok sesungguhnya ada di dispensing Farmasi (movement OUT anti-negatif).
  const depoId = depo.id;
  const [stokDepo, setStokDepo] = useState<{ depoId: string; map: Map<string, StokKlinisRow> } | null>(null);
  useEffect(() => {
    if (!depoId) return;
    const ac = new AbortController();
    listStokKlinis(depoId, "Obat", ac.signal)
      .then((rows) => { if (!ac.signal.aborted) setStokDepo({ depoId, map: new Map(rows.map((r) => [r.itemId, r])) }); })
      .catch(() => {}); // diam — stok hanya advisory, kegagalan tak menghalangi resep
    return () => ac.abort();
  }, [depoId]);

  const obatSource = useMemo(() => {
    const base = obatKatalog.length ? obatKatalog : OBAT_CATALOG;
    return depoId && stokDepo?.depoId === depoId ? applyStokDepo(base, stokDepo.map) : base;
  }, [obatKatalog, stokDepo, depoId]);

  // Tarik alergi NYATA pasien dari rekam medis (Asesmen Medis → Alergi) bila kunjungan terpersist.
  // (Pasien demo non-UUID → lewati; state awal sudah []; halaman remount per pasien.)
  useEffect(() => {
    if (!adalahUuid(patient.id)) return;
    const ac = new AbortController();
    getAlergi(patient.id, ac.signal)
      .then((dto) => {
        if (ac.signal.aborted) return;
        setDbAlergiRefs(
          dto.items
            .filter((it) => it.category === "Obat")
            .map((it) => ({
              allergen: it.allergen,
              reactions: it.reactions,
              severity: it.severity,
              bzaKode: it.bzaKode ?? undefined,
            })),
        );
      })
      .catch(() => {}); // diam — fallback ke mock/teks bebas
    return () => ac.abort();
  }, [patient.id]);

  // Referensi alergi obat = DB (rekam medis) ⊕ teks bebas/mock anamnesis. DPJP kontak → "-".
  const alergiRefs     = mergeAlergiRefs(dbAlergiRefs, getAlergiObatRefs(patient.noRM, patient.riwayatAlergi));
  const alergiObat     = alergiRefs.map((r) => r.allergen);
  const dpjpKontak     = (patient as { dpjpKontak?: string }).dpjpKontak?.trim() || "-";
  const formAlergiHit  = form.namaObat ? matchAlergiObatRef(form.namaObat, alergiRefs) : null;

  const copyOrderToForm = (o: ResepOrderDTO) => {
    const salinan = salinanOrder(o);
    if (salinan.length === 0) return toast.warning("Tidak ada yang disalin", "Semua obat di resep ini sudah dihentikan");
    order.tambahBaris(...salinan);
    const berhenti = o.items.length - salinan.length;
    toast.success("Disalin ke resep", [`${salinan.length} obat dari ${o.depoNama}`, berhenti && `${berhenti} obat yang dihentikan tidak ikut`].filter(Boolean).join(". "));
  };

  const copyFromHistory = (asal: RiwayatResepItem) => order.tambahBaris(barisResep(asal, asal.id));
  const copyAllFromHistory = (asal: RiwayatResepItem[]) => order.tambahBaris(...asal.map((b) => barisResep(b, b.id)));

  const buildCetakData = (
    asal: Pick<ResepCetakData, "noResep" | "tanggal" | "dokter" | "tte">,
  ): ResepCetakData => ({
    ...asal,
    pasien: {
      nama: patient.name,
      noRM: patient.noRM,
      usia: `${patient.age} thn`,
      jenisKelamin: patient.gender,
      unit: "IGD",
    },
    dokterKontak: dpjpKontak === "-" ? undefined : dpjpKontak,
    depo: depo.nama,
    catatan: catatan || undefined,
    kondisi: { ginjal: kondisi.ginjal, kehamilan: kondisi.kehamilan, menyusui: kondisi.menyusui },
    items: items.map((it) => ({
      namaObat: it.namaObat,
      dosis: it.dosis || undefined,
      dosisSekali: it.dosisSekali || undefined,
      signa: it.signa,
      jumlah: it.jumlah,
      rute: it.rute || undefined,
      aturanPakai: it.aturanPakai || undefined,
      kategori: it.kategori,
    })),
  });

  const kirimResep = () => {
    if (adalahUuid(patient.id)) {
      const isi = bodyResep(order.isian, {
        depoKode: depo.kode,
        depoNama: depo.nama,
        penulisKontak: dpjpKontak === "-" ? undefined : dpjpKontak,
      });
      void order.kirim(isi, (body, id) => createResep(patient.id, body, id), (dto) =>
        setSignedOrder(buildCetakData({
          noResep: `RES-${dto.id.slice(0, 8).toUpperCase()}`,
          tanggal: dto.createdAt,
          dokter: dto.penulis,
          tte: tteResep(dto),
        })),
      );
      return;
    }
    const kini = new Date().toISOString();
    const token = `TTE-${kini.slice(2, 10).replace(/-/g, "")}-${Math.random().toString(16).slice(2, 10).toUpperCase()}`;
    setSignedOrder(buildCetakData({
      noResep: `RES-${token.slice(-8)}`,
      tanggal: kini,
      dokter: penulis,
      tte: { token, signedBy: penulis, signedAt: kini },
    }));
    order.bersihkan();
  };

  const handleOrder = () => {
    if (items.length === 0 || !canOrder || !order.siapDikirim()) return;
    if (obatRisikoTinggi(items).length > 0) setPeriksaHam(true);
    else kirimResep();
  };

  const resetForm = () => {
    setSignedOrder(null);
    setShowCetak(false);
  };

  // ── Success screen ─────────────────────────────────────

  if (signedOrder) {
    return (
      <>
        <div className="mx-auto flex max-w-md flex-col items-center gap-4 py-12 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
            <CheckCircle2 size={28} />
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-700">{signedOrder.tte ? "Resep Ditandatangani & Diorder" : "Resep Diorder"}</p>
            <p className="mt-1 text-xs text-slate-500">
              {signedOrder.items.length} item dikirim ke{" "}
              <span className="font-semibold text-slate-700">{signedOrder.depo}</span>
            </p>
          </div>

          {!signedOrder.tte && (
            <p className="w-full rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              Belum ditandatangani secara elektronik. Hanya akun dokter yang bisa menandatangani resep.
            </p>
          )}
          {signedOrder.tte && (
          <div className="w-full rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
            <div className="flex items-center justify-center gap-1.5 text-emerald-700">
              <ShieldCheck size={14} />
              <span className="text-[11px] font-bold uppercase tracking-wide">Tanda Tangan Elektronik — Berhasil</span>
            </div>
            <div className="mt-3 flex justify-center">
              <TteBarcode value={signedOrder.tte.token} height={48} />
            </div>
            <p className="mt-2 text-[11px] text-slate-600">
              Ditandatangani oleh <span className="font-semibold text-slate-800">{signedOrder.tte.signedBy}</span>
            </p>
            <p className="text-[10px] text-slate-400">
              {new Date(signedOrder.tte.signedAt).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })}
            </p>
          </div>
          )}

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowCetak(true)}
              className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 active:scale-[0.98]"
            >
              <Printer size={13} /> Preview &amp; Cetak Resep
            </button>
            <button
              onClick={resetForm}
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-50"
            >
              Buat Resep Baru
            </button>
          </div>
        </div>

        <ResepCetakModal open={showCetak} onClose={() => setShowCetak(false)} data={signedOrder} />
      </>
    );
  }

  // ── Main layout ────────────────────────────────────────

  return (
    <div className="flex flex-col gap-4">
      {periksaHam && (
        <KonfirmasiHam
          obat={obatRisikoTinggi(items)}
          onSetuju={() => { setPeriksaHam(false); kirimResep(); }}
          onBatal={() => setPeriksaHam(false)}
        />
      )}
      <KeadaanOrder nama="Resep" order={order} />
      {/* ── Prescriber info header ── */}
      <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <User size={14} />
            </span>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                Penulis Resep
              </p>
              <p className="text-xs font-semibold text-slate-800">
                {penulis}
              </p>
              <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                DPJP {patient.doctor}
                <Phone size={10} className="shrink-0" />
                {dpjpKontak}
              </p>
            </div>
          </div>

          <div className="hidden h-7 w-px bg-slate-100 sm:block" />

          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
              <FileText size={14} />
            </span>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                Pasien
              </p>
              <p className="text-xs font-semibold text-slate-800">
                {patient.name}
              </p>
              <p className="text-[11px] text-slate-400">
                {patient.noRM} · {patient.age} thn ·{" "}
                {patient.gender === "L" ? "Laki-laki" : "Perempuan"}
              </p>
            </div>
          </div>

          <div className="hidden h-7 w-px bg-slate-100 sm:block" />

          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <Building2 size={14} />
            </span>
            <div>
              <p className="mb-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                Depo Farmasi
              </p>
              <Select
                value={depo.nama}
                onChange={(nama) => order.ubah({ depo: nama })}
                options={depo.pilihan}
                className="h-7 min-w-40 py-0"
              />
            </div>
          </div>

          <div className="hidden h-7 w-px bg-slate-100 sm:block" />

          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
              <Calendar size={14} />
            </span>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                Tanggal Resep
              </p>
              <p className="text-xs font-semibold text-slate-800">
                {patient.tglKunjungan}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* ── Two-column main area ── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* ── Left: kondisi klinis + form ── */}
        <div className="flex flex-col gap-3">
          <KondisiKlinisPanel gender={patient.gender} value={kondisi} onChange={(nilai) => order.ubah({ kondisi: nilai })} />

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="mb-3 text-xs font-semibold text-slate-700">
              Tambah Obat ke Resep
            </p>

            <div className="flex flex-col gap-3">
              <AlergiObatBanner allergens={alergiObat} />

              <Field label="Cari Obat" required>
                <ObatSearch
                  value={form.namaObat}
                  onSelect={order.pilihObat}
                  catalog={obatSource}
                  showStock={obatKatalog.length === 0}
                />
              </Field>

              {form.namaObat && (
                <div className="rounded-lg border border-indigo-200 bg-indigo-50/60 px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-semibold text-indigo-800">
                      {form.namaObat}
                    </p>
                    <button
                      onClick={order.lepasObat}
                      className="shrink-0 text-slate-400 transition hover:text-slate-600"
                      aria-label="Hapus pilihan"
                    >
                      <X size={12} />
                    </button>
                  </div>
                  <p className="text-[11px] text-indigo-500">
                    {form.kodeObat} · {form.dosis}
                  </p>
                  <span
                    className={cn(
                      "mt-1 inline-block rounded px-1.5 py-0.5 text-[10px] font-medium",
                      KATEGORI_BADGE[form.kategori],
                    )}
                  >
                    {form.kategori}
                  </span>
                  {form.kategori !== "Reguler" && (
                    <p className="mt-1.5 flex items-center gap-1 text-[11px] text-amber-600">
                      <AlertCircle size={10} />
                      Obat ini memerlukan tanda tangan dan stempel dokter
                    </p>
                  )}
                </div>
              )}

              {formAlergiHit && <AlergiMatchWarning allergen={formAlergiHit.allergen} reactions={formAlergiHit.reactions} />}

              <Field label="Dosis Sekali Minum">
                <input
                  value={form.dosisSekali}
                  onChange={(e) => order.isiObat({ dosisSekali: e.target.value })}
                  placeholder="Mis: 1 tablet, 500 mg, 5 mL"
                  className="h-8 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-800 outline-none focus:border-indigo-300 focus:ring-1 focus:ring-indigo-300"
                />
              </Field>

              <div className="grid grid-cols-2 gap-2">
                <Field label="Jumlah" required>
                  <input
                    type="number"
                    min={1}
                    value={form.jumlah}
                    onChange={(e) =>
                      order.isiObat({ jumlah: Math.max(1, Number(e.target.value)) })
                    }
                    className="h-8 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-800 outline-none focus:border-indigo-300 focus:ring-1 focus:ring-indigo-300"
                  />
                </Field>
                <Field label="Rute Pemberian" required>
                  <Select
                    value={form.rute}
                    onChange={(v) => order.isiObat({ rute: v })}
                    options={[...RUTE_OPTIONS]}
                    className="h-8"
                  />
                </Field>
              </div>

              <div>
                <Label required>Signa (Frekuensi)</Label>
                <div className="flex flex-wrap gap-1">
                  {SIGNA_OPTIONS.map((s) => (
                    <button
                      key={s.val}
                      type="button"
                      title={s.label}
                      onClick={() => order.isiObat({ signa: s.val })}
                      className={cn(
                        "rounded-md border px-2.5 py-1 text-xs font-medium transition",
                        form.signa === s.val
                          ? "border-indigo-400 bg-indigo-50 text-indigo-700"
                          : "border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:bg-slate-50",
                      )}
                    >
                      {s.val}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <Label>Waktu Pemberian</Label>
                <div className="flex flex-wrap gap-1">
                  {ATURAN_WAKTU.map((a) => (
                    <button
                      key={a}
                      type="button"
                      onClick={() => order.isiObat({ aturanPakai: a })}
                      className={cn(
                        "rounded-md border px-2.5 py-1 text-xs font-medium transition",
                        form.aturanPakai === a
                          ? "border-emerald-400 bg-emerald-50 text-emerald-700"
                          : "border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:bg-slate-50",
                      )}
                    >
                      {a}
                    </button>
                  ))}
                </div>
              </div>

              <Field label="Keterangan Tambahan">
                <input
                  value={form.keterangan}
                  onChange={(e) => order.isiObat({ keterangan: e.target.value })}
                  placeholder="Mis: jangan dihancurkan, minum dengan banyak air..."
                  className="h-8 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-800 outline-none focus:border-indigo-300 focus:ring-1 focus:ring-indigo-300"
                />
              </Field>

              <button
                onClick={order.tambahObat}
                disabled={!form.namaObat}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-600 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Plus size={13} />
                Tambahkan ke Daftar Resep
              </button>
            </div>
          </div>
        </div>

        {/* ── Right: daftar resep + catatan ── */}
        <div className="flex flex-col gap-3">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
              <div className="flex items-center gap-2">
                <p className="text-xs font-semibold text-slate-700">
                  Daftar Resep
                </p>
                <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-bold text-indigo-600">
                  {items.length}
                </span>
              </div>
              {items.length > 0 && (
                <button
                  onClick={() => order.ubah({ items: [] })}
                  className="text-[11px] text-slate-400 transition hover:text-rose-500"
                >
                  Hapus semua
                </button>
              )}
            </div>
            <div className="p-3">
              {items.length === 0 ? (
                <EmptyResep />
              ) : (
                <div className="flex flex-col gap-2">
                  {items.map((item, i) => (
                    <BarisObat
                      key={item.id}
                      item={item}
                      index={i}
                      onRemove={() => order.hapusBaris(item.id)}
                      onEdit={order.ubahBaris}
                      alergiHit={matchAlergiObatRef(item.namaObat, alergiRefs)}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <Label>Catatan / Instruksi Farmasi</Label>
            <textarea
              value={catatan}
              onChange={(e) => order.ubah({ catatan: e.target.value })}
              rows={3}
              placeholder="Instruksi khusus untuk petugas farmasi..."
              className="w-full resize-none rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-indigo-300 focus:ring-1 focus:ring-indigo-300"
            />
          </div>
        </div>
      </div>

      {/* ── Riwayat order resep (status pemenuhan Farmasi: belum diterima / diproses / selesai) ── */}
      <RiwayatOrderResep kunjunganId={patient.id} onCopy={copyOrderToForm} canWrite={canOrder} resep={resep} />

      {/* ── Riwayat resep (template copy-dari-kunjungan lalu) ── */}
      {riwayat.length > 0 && (
        <RiwayatResepLama
          riwayat={riwayat}
          onCopy={copyFromHistory}
          onCopyAll={copyAllFromHistory}
          copiedIds={order.disalin}
        />
      )}

      {/* ── Sticky footer ── */}
      <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <p className="text-xs text-slate-400">
          {items.length === 0 ? (
            "Tambahkan obat ke daftar resep terlebih dahulu"
          ) : (
            <>
              <span className="font-semibold text-slate-700">
                {items.length} item
              </span>{" "}
              siap diorder ke{" "}
              <span className="font-semibold text-slate-700">{depo.nama}</span>
            </>
          )}
        </p>
        <div className="flex items-center gap-2">
          {!canOrder && (
            <span className="flex items-center gap-1 text-[11px] font-medium text-amber-600">
              <AlertCircle size={12} /> Hanya dokter yang dapat menandatangani &amp; mengorder resep
            </span>
          )}
          <button
            onClick={handleOrder}
            disabled={items.length === 0 || order.mengirim || !canOrder}
            title={!canOrder ? "Hanya dokter yang dapat order resep" : undefined}
            className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ShieldCheck size={13} />
            {order.mengirim ? "Menandatangani…" : "Tanda Tangani & Order Resep"}
          </button>
        </div>
      </div>
    </div>
  );
}
