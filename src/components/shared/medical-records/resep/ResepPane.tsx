"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus, Pill, User, AlertCircle, X, ChevronDown, ChevronRight,
  Copy, Check, Clock, Stethoscope, Send, Phone,
} from "lucide-react";
import type { ResepRIItem } from "@/lib/data";
import { cn } from "@/lib/utils";
import {
  SIGNA_OPTIONS, ATURAN_WAKTU, RUTE_OPTIONS,
  KATEGORI_BADGE, todayISO, fmtTanggalRI, type ResepPatient,
} from "@/components/shared/resep/resepShared";
import ObatSearch   from "@/components/shared/resep/ObatSearch";
import ResepItemRow from "@/components/shared/resep/ResepItemRow";
import { barisResep, bodyResep, obatRisikoTinggi, salinanOrder, type BarisResep, type IsianObat } from "@/components/shared/resep/isianResep";
import { DialogObatGanda } from "@/components/shared/resep/DialogObatGanda";
import { KonfirmasiHam } from "@/components/shared/resep/KonfirmasiHam";
import { DaftarEfekSamping, PeringatanEfekSamping } from "@/components/shared/resep/RiwayatEfekSamping";
import { useAlergiObat } from "@/components/shared/resep/useAlergiObat";
import { PilihDepo } from "@/components/shared/resep/PilihDepo";
import { useDepoFarmasi } from "@/components/shared/resep/useDepoFarmasi";
import { useFormResep } from "@/components/shared/resep/useFormResep";
import { useKatalogObat } from "@/components/shared/resep/useKatalogObat";
import { useObatGanda, type PilihanObatGanda } from "@/components/shared/resep/useObatGanda";
import { GalatMuatan } from "@/components/shared/daftar/GalatMuatan";
import {
  KondisiKlinisPanel, AlergiObatBanner, AlergiMatchWarning,
} from "@/components/shared/resep/ResepKlinisPanel";
import { matchAlergiObatRef } from "@/lib/alergi/cocokAlergi";
import { createResep, type ResepOrderDTO } from "@/lib/api/resep/resep";
import { useSession } from "@/contexts/SessionContext";
import { toast } from "@/lib/ui/toastStore";
import { adalahUuid } from "@/lib/core/uuid";
import { ObatAsalIgd } from "@/components/shared/resep/berjalan/ObatAsalIgd";
import { ObatBerjalan } from "@/components/shared/resep/berjalan/ObatBerjalan";
import RiwayatOrderResep from "@/components/shared/resep/RiwayatOrderResep";
import { useResepKunjungan } from "@/components/shared/resep/useResepKunjungan";
import { KeadaanOrder } from "../order/KeadaanOrder";

// ── Types ─────────────────────────────────────────────────

interface Props {
  patient:       ResepPatient;
  items:         ResepRIItem[];
  onSend:        (draft: ResepRIItem[]) => void;
  onToggleAktif: (id: string) => void;
}

interface RiwayatGroup {
  key:     string;
  tanggal: string;
  dokter:  string;
  items:   ResepRIItem[];
}

const OBAT_KOSONG: IsianObat = {
  namaObat:    "",
  kodeObat:    "",
  dosis:       "",
  dosisSekali: "",
  signa:       "1×1",
  aturanPakai: "AC (Sebelum Makan)",
  rute:        "Oral",
  jumlah:      1,
  durasiHari:  7,
  keterangan:  "",
  kategori:    "Reguler",
  isHAM:       false,
};

function Label({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return (
    <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
      {children}{required && <span className="ml-0.5 text-rose-400">*</span>}
    </p>
  );
}

// ── Grouping ──────────────────────────────────────────────

function buildGroups(items: ResepRIItem[]): RiwayatGroup[] {
  const map = new Map<string, RiwayatGroup>();
  items.forEach((item) => {
    const key = `${item.tanggalOrder}||${item.dokterPj}`;
    if (!map.has(key)) {
      map.set(key, { key, tanggal: item.tanggalOrder, dokter: item.dokterPj, items: [] });
    }
    map.get(key)!.items.push(item);
  });
  return Array.from(map.values()).sort((a, b) => b.tanggal.localeCompare(a.tanggal));
}

// ── Riwayat section ───────────────────────────────────────

function RiwayatSection({
  groups, copiedIds, onCopy, onCopyAll,
}: {
  groups:    RiwayatGroup[];
  copiedIds: Set<string>;
  onCopy:    (item: ResepRIItem) => void;
  onCopyAll: (items: ResepRIItem[]) => void;
}) {
  const [expanded, setExpanded] = useState<Set<string>>(
    () => new Set(groups[0]?.key ? [groups[0].key] : []),
  );

  const toggle = (key: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  if (groups.length === 0) return null;

  return (
    <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-2.5">
        <Clock size={13} className="text-slate-400" />
        <p className="text-xs font-semibold text-slate-700">Riwayat Order Obat</p>
        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
          {groups.length} tanggal
        </span>
      </div>

      <div className="divide-y divide-slate-50">
        {groups.map((group) => {
          const open       = expanded.has(group.key);
          const allCopied  = group.items.every((it) => copiedIds.has(it.id));
          const someCopied = !allCopied && group.items.some((it) => copiedIds.has(it.id));
          const uncopied   = group.items.filter((it) => !copiedIds.has(it.id));

          return (
            <div key={group.key}>
              <div className="flex items-center gap-2 px-4 py-2.5 transition hover:bg-slate-50">
                <button
                  type="button"
                  onClick={() => toggle(group.key)}
                  className="flex min-w-0 flex-1 items-center gap-2 text-left"
                >
                  <span className="shrink-0 text-slate-400">
                    {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="text-xs font-semibold text-slate-700">
                      {fmtTanggalRI(group.tanggal)}
                    </span>
                    <span className="flex items-center gap-1 text-[11px] text-slate-400">
                      <Stethoscope size={10} />{group.dokter}
                    </span>
                  </div>
                </button>

                <div className="flex shrink-0 items-center gap-1.5">
                  <span className="text-[11px] text-slate-400">{group.items.length} obat</span>
                  <button
                    type="button"
                    onClick={() => !allCopied && onCopyAll(uncopied)}
                    disabled={allCopied}
                    className={cn(
                      "flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-semibold transition",
                      allCopied
                        ? "cursor-default bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200"
                        : someCopied
                          ? "border border-indigo-300 bg-indigo-50 text-indigo-600 hover:bg-indigo-100"
                          : "border border-slate-200 text-slate-500 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-600",
                    )}
                  >
                    {allCopied
                      ? <><Check size={10} /> Semua Disalin</>
                      : someCopied
                        ? <><Copy size={10} /> Salin Sisanya ({uncopied.length})</>
                        : <><Copy size={10} /> Salin Semua ({group.items.length})</>
                    }
                  </button>
                </div>
              </div>

              <AnimatePresence initial={false}>
                {open && (
                  <motion.div
                    key="items"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2, ease: "easeInOut" }}
                    className="overflow-hidden"
                  >
                    <div className="border-t border-slate-50 bg-slate-50/40 px-4 pb-3 pt-2">
                      <div className="flex flex-col gap-2">
                        {group.items.map((item) => {
                          const copied = copiedIds.has(item.id);
                          return (
                            <div key={item.id}
                              className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-3 py-2">
                              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-indigo-50 text-indigo-400">
                                <Pill size={11} />
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <p className="text-xs font-semibold text-slate-800">{item.namaObat}</p>
                                  <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-medium", KATEGORI_BADGE[item.kategori])}>
                                    {item.kategori}
                                  </span>
                                </div>
                                <p className="text-[11px] text-slate-500">
                                  {item.dosis}
                                  {item.dosisSekali && (
                                    <>
                                      <span className="mx-1 text-slate-300">·</span>
                                      <span className="text-slate-600">{item.dosisSekali}/minum</span>
                                    </>
                                  )}
                                  <span className="mx-1 text-slate-300">·</span>
                                  <span className="font-semibold text-indigo-600">{item.signa}</span>
                                  <span className="mx-1 text-slate-300">·</span>
                                  {item.aturanPakai}
                                  <span className="mx-1 text-slate-300">·</span>
                                  {item.rute}
                                  <span className="mx-1 text-slate-300">·</span>
                                  <span className="font-medium text-slate-600">×{item.jumlah}</span>
                                  {item.keterangan && (
                                    <span className="ml-1 italic text-slate-400">({item.keterangan})</span>
                                  )}
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => !copied && onCopy(item)}
                                disabled={copied}
                                className={cn(
                                  "flex shrink-0 items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition",
                                  copied
                                    ? "cursor-default bg-emerald-50 text-emerald-600 ring-1 ring-emerald-200"
                                    : "border border-slate-200 text-slate-500 hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-600",
                                )}
                              >
                                {copied
                                  ? <><Check size={10} /> Disalin</>
                                  : <><Copy size={10} /> Salin ke Resep</>
                                }
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Main ─────────────────────────────────────────────────

export default function ResepPane({ patient, items, onSend, onToggleAktif }: Props) {
  const order = useFormResep(patient.kunjunganId ?? patient.noRM, OBAT_KOSONG);
  const { obat: form, items: draftItems, kondisi } = order.isian;
  const depo = useDepoFarmasi(order.isian.depo, patient.unitLabel);
  const resep = useResepKunjungan(patient.kunjunganId ?? "", order.versiRiwayat);
  const [periksaHam,     setPeriksaHam]     = useState(false);
  const obatGanda = useObatGanda();
  const katalog = useKatalogObat(patient.kunjunganId ?? "");
  const alergi = useAlergiObat({ kunjunganId: patient.kunjunganId ?? "", noRM: patient.noRM, catatan: patient.riwayatAlergi });

  // Batalkan order = DPJP penulis (server gate clinical.resep:update); superuser tetap lolos.
  const { session, can } = useSession();
  const penulis = session?.namaTampil ?? patient.dpjp;
  const canCancelOrder = can("clinical.resep", "update");
  const canOrder = can("clinical.resep", "create");

  const riwayatGroups = buildGroups(items);
  const stoppedItems  = items.filter((i) => !i.aktif);

  const dpjpKontak    = patient.dpjpKontak?.trim() || "-";
  const formAlergiHit = form.namaObat ? matchAlergiObatRef(form.namaObat, alergi.daftar) : null;

  const keItemRI = (baris: BarisResep): ResepRIItem => ({
    ...baris,
    durasiHari: baris.durasiHari ?? 1,
    tanggalOrder: todayISO(),
    dokterPj: penulis,
    aktif: true,
  });

  const copyItem = (asal: ResepRIItem) => order.tambahBaris(barisResep(asal, asal.id));
  const copyAll = (asal: ResepRIItem[]) => order.tambahBaris(...asal.map((b) => barisResep(b, b.id)));

  function copyOrderToForm(o: ResepOrderDTO) {
    const salinan = salinanOrder(o);
    if (salinan.length === 0) return toast.warning("Tidak ada yang disalin", "Semua obat di resep ini sudah dihentikan");
    order.tambahBaris(...salinan);
    const berhenti = o.items.length - salinan.length;
    toast.success("Disalin ke resep", [`${salinan.length} obat dari ${o.depoNama}`, berhenti && `${berhenti} obat yang dihentikan tidak ikut`].filter(Boolean).join(". "));
  }

  function kirimResep(ganda: PilihanObatGanda[] = []) {
    const tujuan = depo.wajib();
    if (!tujuan) return;
    const terkirim = draftItems.map(keItemRI);
    const selesai = () => {
      onSend(terkirim);
      toast.success("Resep dikirim ke Farmasi", `${terkirim.length} obat ke ${tujuan.nama}`);
    };
    const kid = patient.kunjunganId;
    if (kid && adalahUuid(kid)) {
      const isi = bodyResep(order.isian, {
        depoKode: tujuan.kode,
        penulisKontak: dpjpKontak === "-" ? undefined : dpjpKontak,
      });
      void order.kirim({ ...isi, ganda }, (body, id) => obatGanda.periksa(createResep(kid, body, id), ganda), selesai);
      return;
    }
    order.bersihkan();
    selesai();
  }

  function handleSend() {
    if (draftItems.length === 0 || !canOrder || !order.siapDikirim() || !depo.wajib()) return;
    if (obatRisikoTinggi(draftItems).length > 0) setPeriksaHam(true);
    else kirimResep();
  }

  const isValid = !!form.namaObat && form.jumlah > 0;

  return (
    <div className="flex flex-col gap-4">
      {periksaHam && (
        <KonfirmasiHam
          obat={obatRisikoTinggi(draftItems)}
          onSetuju={() => { setPeriksaHam(false); kirimResep(); }}
          onBatal={() => setPeriksaHam(false)}
        />
      )}
      {obatGanda.ganda && <DialogObatGanda ganda={obatGanda.ganda} onKirim={kirimResep} onTutup={obatGanda.tutup} />}
      <KeadaanOrder nama="Resep" order={order} />
      <GalatMuatan sebutan="Alergi dan efek samping obat pasien" adaData={alergi.adaData} galat={alergi.galat} onUlang={() => void alergi.muat()} />
      <GalatMuatan sebutan="Daftar depo farmasi" adaData={depo.adaData} galat={depo.galat} onUlang={() => void depo.muat()} />
      <GalatMuatan sebutan="Daftar obat" adaData={katalog.adaData} galat={katalog.galat} onUlang={() => void katalog.muat()} />
      {patient.unitLabel === "Rawat Inap" && (
        <>
          {canOrder && patient.kunjunganId && resep.data && (
            <ObatAsalIgd kunjunganId={patient.kunjunganId} resep={resep.data} disalin={order.disalin} onSalin={(baris) => order.tambahBaris(...baris)} />
          )}
          <ObatBerjalan kunjunganId={patient.kunjunganId ?? ""} resep={resep} bisaHentikan={canCancelOrder} />
        </>
      )}

      {/* Prescriber info bar */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <User size={14} />
          </span>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Dokter Penulis</p>
            <p className="text-xs font-semibold text-slate-800">{penulis}</p>
            <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
              DPJP {patient.dpjp}
              <Phone size={10} className="shrink-0" />
              {dpjpKontak}
            </p>
          </div>
        </div>
        <div className="hidden h-6 w-px bg-slate-100 sm:block" />
        <div className="flex items-center gap-2">
          <div>
            <p className="mb-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-400">Depo Farmasi</p>
            <PilihDepo depo={depo} onPilih={(nama) => order.ubah({ depo: nama })} />
          </div>
        </div>
        <div className="ml-auto flex items-center gap-1.5">
          {patient.riwayatAlergi && (
            <span className="flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-medium text-rose-700 ring-1 ring-rose-200">
              <AlertCircle size={10} />Alergi: {patient.riwayatAlergi}
            </span>
          )}
        </div>
      </div>

      {/* Two-column: form (left) + active list (right) */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">

        {/* Left: order form */}
        <div className="flex flex-col gap-3">

          <KondisiKlinisPanel kunjunganId={patient.kunjunganId} gender={patient.gender} value={kondisi} onChange={(nilai) => order.ubah({ kondisi: nilai })} />

          <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold text-slate-700">Tambah Order Obat</p>

            <AlergiObatBanner daftar={alergi.daftar} />
            <DaftarEfekSamping riwayat={alergi.efekSamping} />

            <div>
              <Label required>Cari Obat</Label>
              <ObatSearch
                value={form.namaObat}
                onSelect={order.pilihObat}
                catalog={katalog.katalog}
              />
            </div>

            <AnimatePresence>
              {form.namaObat && (
                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.12 }}
                  className="overflow-hidden rounded-xl border border-indigo-200 bg-indigo-50/60 px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-xs font-semibold text-indigo-800">{form.namaObat}</p>
                    <button onClick={order.lepasObat} className="shrink-0 text-slate-400 hover:text-slate-600"><X size={12} /></button>
                  </div>
                  <p className="text-[11px] text-indigo-400">{form.kodeObat} · {form.dosis}</p>
                  <span className={cn("mt-1 inline-block rounded px-1.5 py-0.5 text-[10px] font-medium", KATEGORI_BADGE[form.kategori])}>
                    {form.kategori}
                  </span>
                  {form.kategori !== "Reguler" && (
                    <p className="mt-1 flex items-center gap-1 text-[11px] text-amber-600">
                      <AlertCircle size={10} />Memerlukan tanda tangan dokter &amp; stempel resmi
                    </p>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {formAlergiHit && <AlergiMatchWarning allergen={formAlergiHit.allergen} reactions={formAlergiHit.reactions} />}
            <PeringatanEfekSamping namaObat={form.namaObat} riwayat={alergi.efekSamping} />

            <div>
              <Label>Dosis Sekali Minum</Label>
              <input value={form.dosisSekali} onChange={(e) => order.isiObat({ dosisSekali: e.target.value })}
                placeholder="Mis: 1 tablet, 500 mg, 5 mL"
                className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-700 outline-none placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white" />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label required>Jumlah</Label>
                <input type="number" min={1} value={form.jumlah}
                  onChange={(e) => order.isiObat({ jumlah: Math.max(1, Number(e.target.value)) })}
                  className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800 outline-none focus:border-indigo-400 focus:bg-white" />
              </div>
              <div>
                <Label required>Durasi (hari)</Label>
                <input type="number" min={1} max={30} value={form.durasiHari}
                  onChange={(e) => order.isiObat({ durasiHari: Math.max(1, Number(e.target.value)) })}
                  className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-800 outline-none focus:border-indigo-400 focus:bg-white" />
              </div>
            </div>

            <div>
              <Label required>Rute Pemberian</Label>
              <div className="flex flex-wrap gap-1.5">
                {RUTE_OPTIONS.map((r) => (
                  <button key={r} type="button" onClick={() => order.isiObat({ rute: r })}
                    className={cn("rounded-lg border px-2.5 py-1 text-[11px] font-medium transition",
                      form.rute === r
                        ? "border-indigo-400 bg-indigo-50 text-indigo-700"
                        : "border-slate-200 bg-white text-slate-500 hover:border-slate-300")}>
                    {r}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <Label required>Signa (Frekuensi)</Label>
              <div className="flex flex-wrap gap-1.5">
                {SIGNA_OPTIONS.map((s) => (
                  <button key={s.val} type="button" title={s.label} onClick={() => order.isiObat({ signa: s.val })}
                    className={cn("rounded-lg border px-2.5 py-1 text-[11px] font-medium transition",
                      form.signa === s.val
                        ? "border-indigo-400 bg-indigo-50 text-indigo-700"
                        : "border-slate-200 bg-white text-slate-500 hover:border-slate-300")}>
                    {s.val}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <Label>Waktu Pemberian</Label>
              <div className="flex flex-wrap gap-1.5">
                {ATURAN_WAKTU.map((a) => (
                  <button key={a} type="button" onClick={() => order.isiObat({ aturanPakai: a })}
                    className={cn("rounded-lg border px-2.5 py-1 text-[11px] font-medium transition",
                      form.aturanPakai === a
                        ? "border-emerald-400 bg-emerald-50 text-emerald-700"
                        : "border-slate-200 bg-white text-slate-500 hover:border-slate-300")}>
                    {a}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <Label>Keterangan</Label>
              <input value={form.keterangan} onChange={(e) => order.isiObat({ keterangan: e.target.value })}
                placeholder="Mis: titrasi MAP ≥65, minum banyak air..."
                className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs text-slate-700 outline-none placeholder:text-slate-400 focus:border-indigo-400 focus:bg-white" />
            </div>

            <button type="button" onClick={order.tambahObat} disabled={!isValid}
              className={cn("flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-sm font-bold transition",
                isValid
                  ? "bg-indigo-600 text-white hover:bg-indigo-700"
                  : "cursor-not-allowed bg-slate-100 text-slate-400")}>
              <Plus size={14} />Tambah ke Daftar Order
            </button>
          </div>
        </div>

        {/* Right: draft queue + stopped confirmed items */}
        <div className="flex flex-col gap-3">

          <div className="rounded-xl border border-slate-200 bg-white shadow-xs">
            <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-2.5">
              <p className="text-xs font-semibold text-slate-700">Daftar Order Aktif</p>
              <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-bold text-indigo-700">
                {draftItems.length}
              </span>
              {draftItems.length > 0 && (
                <button
                  type="button"
                  onClick={handleSend}
                  disabled={order.mengirim || !canOrder}
                  title={canOrder ? undefined : "Hanya dokter yang dapat mengirim resep"}
                  className="ml-auto flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-[11px] font-bold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Send size={11} /> {order.mengirim ? "Mengirim…" : "Kirim Order Resep"}
                </button>
              )}
            </div>
            <div className="p-3">
              {draftItems.length === 0 ? (
                <div className="flex flex-col items-center py-8 text-center">
                  <Pill size={22} className="mb-2 text-slate-200" />
                  <p className="text-xs text-slate-400">Belum ada obat yang diorder</p>
                  <p className="text-[11px] text-slate-300">Gunakan form kiri, atau salin dari riwayat di bawah</p>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {draftItems.map((item, i) => (
                    <ResepItemRow key={item.id} item={keItemRI(item)} index={i}
                      onRemove={() => order.hapusBaris(item.id)}
                      onEdit={order.ubahBaris}
                      onToggleAktif={() => {}}
                      alergiHit={matchAlergiObatRef(item.namaObat, alergi.daftar)}
                      peringatan={<PeringatanEfekSamping namaObat={item.namaObat} riwayat={alergi.efekSamping} />} />
                  ))}
                </div>
              )}
            </div>
          </div>

          {stoppedItems.length > 0 && (
            <div className="rounded-xl border border-slate-100 bg-slate-50/50 shadow-xs">
              <div className="border-b border-slate-100 px-4 py-2.5">
                <p className="text-xs font-semibold text-slate-400">Obat Dihentikan ({stoppedItems.length})</p>
              </div>
              <div className="p-3">
                <div className="flex flex-col gap-2">
                  {stoppedItems.map((item: ResepRIItem, i: number) => (
                    <ResepItemRow key={item.id} item={item} index={i}
                      onRemove={() => {}}
                      onEdit={() => {}}
                      onToggleAktif={() => onToggleAktif(item.id)}
                      alergiHit={matchAlergiObatRef(item.namaObat, alergi.daftar)} />
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Riwayat Order Resep (status pemenuhan Farmasi) — Salin / Batalkan + latar per-status.
          Muncul hanya utk kunjungan terpersist (UUID); demo (non-UUID) → panel disembunyikan. */}
      <RiwayatOrderResep
        kunjunganId={patient.kunjunganId ?? ""}
        onCopy={copyOrderToForm}
        canWrite={canCancelOrder}
        resep={resep}
      />

      {/* Riwayat order lokal (template copy-dari-kunjungan; demo/mock) — kosong utk pasien DB */}
      <RiwayatSection
        groups={riwayatGroups}
        copiedIds={order.disalin}
        onCopy={copyItem}
        onCopyAll={copyAll}
      />
    </div>
  );
}
