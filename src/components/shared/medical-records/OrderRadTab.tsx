"use client";

import { useState, useRef, useEffect, useMemo } from "react";
import {
  Search, X, User, Building2, Calendar, Clock, Stethoscope, AlertCircle, Ban,
  FileText, Activity, Radiation, Check, Send, Loader2, ServerCog,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "@/lib/ui/toastStore";
import { useSession } from "@/contexts/SessionContext";
import { listRadCatalogTersedia } from "@/lib/api/master/radCatalogTersedia";
import { createRadOrder, type RadOrderDTO } from "@/lib/api/rad/radOrder";
import { adalahUuid } from "@/lib/core/uuid";
import { KeadaanOrder } from "./order/KeadaanOrder";
import { useFormOrder } from "./order/useFormOrder";
import { bodyOrderRad, DRAF_ORDER_RAD, ORDER_RAD_KOSONG, salinOrderRad, tambahPemeriksaan } from "./orderRad/isianOrderRad";
import { ACTIVE_ORDERS_MOCK, RIWAYAT_RAD_MOCK } from "./orderRad/orderRadMock";
import {
  dtoToRadTest, fmtRp, MODALITAS_COLOR, MODALITAS_ICON, ModalitasChip, PAKET_DEFS, STATUS_ORDER_BADGE,
  TARIF_PENJAMIN_KODE, tarifTierForUnit, type ActiveOrder, type RadTest, type StatusOrder,
} from "./orderRad/orderRadShared";
import RiwayatRadSection from "./orderRad/OrderRadHistory";
import RiwayatOrderRad from "./orderRad/RiwayatOrderRad";

// ── Normalized patient interface ──────────────────────────

export interface OrderRadPatient {
  /** kunjunganId — UUID → persist order ke DB (medicalrecord.RadOrder → worklist Rad); selain itu lokal (mock). */
  kunjunganId?: string;
  doctor:       string;
  name:         string;
  noRM:         string;
  age:          number;
  gender:       "L" | "P";
  tglOrder:     string;
  unitPengirim: string;
}

// ── Rad search ────────────────────────────────────────────

function RadSearch({ catalog, onSelect }: { catalog: RadTest[]; onSelect: (test: RadTest) => void }) {
  const [query, setQuery]     = useState("");
  const [open, setOpen]       = useState(false);
  const [results, setResults] = useState<RadTest[]>([]);
  const containerRef          = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node))
        setOpen(false);
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const handleInput = (q: string) => {
    setQuery(q);
    if (q.length < 2) { setResults([]); setOpen(false); return; }
    const filtered = catalog.filter(
      (t) => t.nama.toLowerCase().includes(q.toLowerCase()) || t.kode.toLowerCase().includes(q.toLowerCase()),
    ).slice(0, 8);
    setResults(filtered);
    setOpen(filtered.length > 0);
  };

  const pick = (test: RadTest) => {
    setQuery("");
    setOpen(false);
    onSelect(test);
  };

  return (
    <div ref={containerRef} className="relative">
      <div className="relative">
        <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          value={query}
          onChange={(e) => handleInput(e.target.value)}
          onFocus={() => query.length >= 2 && results.length > 0 && setOpen(true)}
          placeholder="Ketik nama pemeriksaan atau kode RAD-..."
          className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-8 pr-3 text-xs text-slate-800 shadow-xs outline-none focus:border-indigo-300 focus:ring-1 focus:ring-indigo-300"
        />
      </div>
      {open && (
        <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border border-slate-200 bg-white shadow-lg">
          {results.map((test) => {
            const color = MODALITAS_COLOR[test.modalitas];
            const Icon  = MODALITAS_ICON[test.modalitas];
            return (
              <button
                key={test.kode}
                type="button"
                onClick={() => pick(test)}
                className="flex w-full items-center gap-3 border-b border-slate-50 px-3 py-2.5 text-left text-xs last:border-0 transition hover:bg-slate-50"
              >
                <span className={cn("flex h-6 w-6 shrink-0 items-center justify-center rounded-md ring-1", color.bg, color.ring)}>
                  <Icon size={11} className={color.icon} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-slate-800">{test.nama}</p>
                  <p className="text-[10px] text-slate-400">{test.kode}</p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-0.5">
                  <span className={cn("rounded px-1.5 py-0.5 text-[10px] font-medium ring-1", color.bg, color.text, color.ring)}>
                    {test.modalitas}
                  </span>
                  <span className="flex items-center gap-0.5 text-[10px] text-slate-400">
                    <Clock size={9} /> {test.waktuTunggu}
                  </span>
                  {test.harga != null && (
                    <span className="font-mono text-[10px] font-semibold tabular-nums text-emerald-600">{fmtRp(test.harga)}</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Empty state ───────────────────────────────────────────

function EmptyOrder() {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-10 text-center">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-300">
        <Radiation size={18} />
      </span>
      <p className="text-xs text-slate-400">Belum ada pemeriksaan dalam daftar order</p>
      <p className="text-[11px] text-slate-300">Cari tindakan radiologi di kolom kiri</p>
    </div>
  );
}

// ── Active order card ─────────────────────────────────────

function ActiveOrderCard({
  order,
  onCancel,
}: {
  order: ActiveOrder;
  onCancel: (id: string) => void;
}) {
  const canCancel = order.status === "Menunggu";

  return (
    <div className={cn(
      "overflow-hidden rounded-xl border shadow-xs",
      order.status === "Dibatalkan" ? "border-slate-200 opacity-60" : "border-slate-200 bg-white",
    )}>
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-4 py-2.5">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-0.5">
          <span className="font-mono text-[11px] font-semibold text-slate-700">{order.noOrder}</span>
          <span className="text-[11px] text-slate-400">{order.jam} · {order.tanggal}</span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <span className={cn("rounded-md px-2 py-0.5 text-[10px] font-medium", STATUS_ORDER_BADGE[order.status])}>
            {order.status}
          </span>
          {canCancel && (
            <button
              type="button"
              onClick={() => onCancel(order.id)}
              className="flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1 text-[11px] font-medium text-rose-600 transition hover:bg-rose-100"
            >
              <Ban size={10} /> Batalkan
            </button>
          )}
        </div>
      </div>

      <div className="px-4 py-2.5">
        <div className="mb-2 flex items-center gap-1.5 text-[11px] text-slate-500">
          <Stethoscope size={11} className="shrink-0 text-slate-400" />
          <span>{order.dokter}</span>
          {order.catatan && (
            <>
              <span className="text-slate-300">·</span>
              <span className="text-amber-600">{order.catatan}</span>
            </>
          )}
        </div>
        <div className="flex flex-wrap gap-1.5">
          {order.items.map((item) => {
            const color = MODALITAS_COLOR[item.modalitas];
            const Icon  = MODALITAS_ICON[item.modalitas];
            return (
              <span
                key={item.id}
                className={cn("inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium ring-1", color.bg, color.text, color.ring)}
              >
                <Icon size={10} className={color.icon} />
                {item.nama}
                <span className="ml-0.5 text-[10px] opacity-70">({item.waktuTunggu})</span>
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────

export default function OrderRadTab({ patient }: { patient: OrderRadPatient }) {
  const kunjunganId = patient.kunjunganId;
  const isPersisted = !!kunjunganId && adalahUuid(kunjunganId);

  const order = useFormOrder(DRAF_ORDER_RAD, kunjunganId ?? patient.noRM, ORDER_RAD_KOSONG);
  const { items: orderItems, catatan, prioritas: priority } = order.isian;
  // Order Aktif (mock) hanya utk pasien demo (non-UUID). Persisted → Riwayat Order Rad (DB) yang menampilkan.
  const [activeOrders, setActiveOrders] = useState<ActiveOrder[]>(
    isPersisted ? [] : ACTIVE_ORDERS_MOCK[patient.noRM] ?? [],
  );
  const [catalog, setCatalog]           = useState<RadTest[]>([]);
  const [loading, setLoading]           = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  // Hanya dokter pengirim (clinical.tindakan:update) boleh membatalkan order (server tetap penjaga).
  const canCancel = useSession().can("clinical.tindakan", "update");

  // Muat katalog pemeriksaan ter-assign (Radiologi) sekali saat mount. Harga via tier unit pengirim.
  // setState dijalankan pasca-await → hindari set-state-in-effect sinkron.
  useEffect(() => {
    const ac = new AbortController();
    let alive = true;
    (async () => {
      try {
        const dtos = await listRadCatalogTersedia(
          { penjaminKode: TARIF_PENJAMIN_KODE, jenisRuangan: tarifTierForUnit(patient.unitPengirim) },
          ac.signal,
        );
        if (alive) { setCatalog(dtos.map(dtoToRadTest)); setCatalogError(null); }
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return;
        if (alive) setCatalogError("Gagal memuat katalog radiologi ter-assign");
      } finally {
        if (alive && !ac.signal.aborted) setLoading(false);
      }
    })();
    return () => { alive = false; ac.abort(); };
  }, [patient.unitPengirim]);

  const riwayat = RIWAYAT_RAD_MOCK[patient.noRM] ?? [];

  const alreadyInOrder = new Set(orderItems.map((i) => i.kode));

  const catalogByKode = useMemo(() => {
    const m = new Map<string, RadTest>();
    for (const t of catalog) m.set(t.kode, t);
    return m;
  }, [catalog]);

  // Paket cepat dari master: resolve anggota by kode, sembunyikan paket tanpa anggota, harga = jumlah.
  const pakets = useMemo(
    () =>
      PAKET_DEFS.map((p) => {
        const tests = p.codes.map((c) => catalogByKode.get(c)).filter((t): t is RadTest => !!t);
        return { label: p.label, tests, total: tests.reduce((s, t) => s + (t.harga ?? 0), 0) };
      }).filter((p) => p.tests.length > 0),
    [catalogByKode],
  );

  const addTest = (...tests: RadTest[]) => order.aturBaris((lama) => tambahPemeriksaan(lama, tests));
  const removeTest = (id: string) => order.aturBaris((lama) => lama.filter((i) => i.id !== id));

  // Batalkan order demo (mock lokal). Order DB → dibatalkan dari panel Riwayat Order Rad.
  const cancelOrder = (orderId: string) =>
    setActiveOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status: "Dibatalkan" as StatusOrder } : o)),
    );

  const copyOrderToForm = (o: RadOrderDTO) => order.aturBaris((lama) => salinOrderRad(lama, o));

  const tambahOrderLokal = () => {
    const baru: ActiveOrder = {
      id: `ao-rad-${Date.now()}`,
      noOrder: `RAD/2026/04/${String(Math.floor(Math.random() * 900) + 100).padStart(4, "0")}`,
      tanggal: patient.tglOrder,
      jam: new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }),
      dokter: patient.doctor,
      status: "Menunggu",
      catatan: priority === "Cito" ? "CITO" : catatan || undefined,
      items: orderItems,
    };
    setActiveOrders((prev) => [baru, ...prev]);
  };

  const terkirim = () => {
    toast.success("Order Radiologi dikirim", `${orderItems.length} pemeriksaan → Radiologi`);
  };

  const handleSubmit = () => {
    if (orderItems.length === 0) return;
    if (isPersisted) {
      void order.kirim(bodyOrderRad(order.isian, patient.doctor), (isi, id) => createRadOrder(kunjunganId, isi, id), terkirim);
      return;
    }
    tambahOrderLokal();
    order.bersihkan();
    terkirim();
  };

  const nonCancelledActiveOrders = activeOrders.filter((o) => o.status !== "Dibatalkan");
  const cancelledOrders          = activeOrders.filter((o) => o.status === "Dibatalkan");

  const itemsWithPersiapan = orderItems.filter((i) => i.persiapan);
  const orderTotal = orderItems.reduce((s, i) => s + (i.harga ?? 0), 0);

  return (
    <div className="flex flex-col gap-4">
      <KeadaanOrder nama="Order Radiologi" order={order} />

      {/* ── Header info ── */}
      <div className="rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-sky-50 text-sky-600">
              <User size={14} />
            </span>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Dokter Pengirim</p>
              <p className="text-xs font-semibold text-slate-800">{patient.doctor}</p>
            </div>
          </div>

          <div className="hidden h-7 w-px bg-slate-100 sm:block" />

          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <FileText size={14} />
            </span>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Pasien</p>
              <p className="text-xs font-semibold text-slate-800">{patient.name}</p>
              <p className="text-[11px] text-slate-400">
                {patient.noRM} · {patient.age} thn · {patient.gender === "L" ? "Laki-laki" : "Perempuan"}
              </p>
            </div>
          </div>

          <div className="hidden h-7 w-px bg-slate-100 sm:block" />

          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
              <Calendar size={14} />
            </span>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Tanggal Order</p>
              <p className="text-xs font-semibold text-slate-800">{patient.tglOrder}</p>
            </div>
          </div>

          <div className="hidden h-7 w-px bg-slate-100 sm:block" />

          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <Building2 size={14} />
            </span>
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Unit Pengirim</p>
              <p className="text-xs font-semibold text-slate-800">{patient.unitPengirim}</p>
            </div>
          </div>
        </div>
      </div>

      {/* ── Two-column area ── */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">

        {/* ── Left: Search (katalog ter-assign Radiologi) ── */}
        <div className="flex flex-col gap-3">

          {/* Search */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-700">Tambah Pemeriksaan</p>
              {loading ? (
                <span className="flex items-center gap-1 text-[10px] text-slate-400">
                  <Loader2 size={11} className="animate-spin" /> memuat…
                </span>
              ) : !catalogError ? (
                <span className="rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-sky-600 ring-1 ring-sky-200">
                  {catalog.length} pemeriksaan
                </span>
              ) : null}
            </div>

            {catalogError && (
              <div className="mb-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-[11px] text-amber-700">
                <ServerCog size={12} className="mt-0.5 shrink-0 text-amber-500" />
                <span>{catalogError}. Pastikan pemeriksaan sudah dipetakan ke ruangan Radiologi di Mapping Hub → Layanan Unit.</span>
              </div>
            )}

            <div className="flex flex-col gap-3">
              <div>
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Cari Tindakan Radiologi <span className="text-rose-400">*</span>
                </p>
                <RadSearch catalog={catalog} onSelect={addTest} />
                <p className="mt-1.5 text-[10px] text-slate-400">Ketik minimal 2 karakter · hanya pemeriksaan ter-assign ke unit Radiologi · yang sudah ditambah tidak muncul kembali</p>
              </div>

              {/* Quick-add paket — resolve dari katalog ter-assign */}
              {pakets.length > 0 && (
                <div>
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Paket Cepat</p>
                  <div className="flex flex-wrap gap-1.5">
                    {pakets.map((pkg) => {
                      const allAdded = pkg.tests.every((t) => alreadyInOrder.has(t.kode));
                      return (
                        <button
                          key={pkg.label}
                          type="button"
                          disabled={allAdded}
                          onClick={() => addTest(...pkg.tests)}
                          title={pkg.total > 0 ? `${pkg.tests.length} tindakan · ${fmtRp(pkg.total)}` : `${pkg.tests.length} tindakan`}
                          className={cn(
                            "rounded-lg border px-2.5 py-1.5 text-[11px] font-medium transition",
                            allAdded
                              ? "cursor-default border-emerald-200 bg-emerald-50 text-emerald-600"
                              : "border-slate-200 bg-white text-slate-600 hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700",
                          )}
                        >
                          {allAdded ? <><Check size={9} className="mr-0.5 inline" />{pkg.label}</> : `+ ${pkg.label}`}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Persiapan notice */}
              {itemsWithPersiapan.length > 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2.5">
                  <p className="mb-1.5 text-[10px] font-bold uppercase tracking-widest text-amber-600">
                    Persiapan Diperlukan
                  </p>
                  <ul className="space-y-1">
                    {itemsWithPersiapan.map((item) => (
                      <li key={item.id} className="flex items-start gap-1.5 text-[11px] text-amber-700">
                        <AlertCircle size={10} className="mt-0.5 shrink-0 text-amber-500" />
                        <span><span className="font-medium">{item.nama}:</span> {item.persiapan}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Priority */}
              <div>
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">Prioritas</p>
                <div className="flex gap-2">
                  {(["Rutin", "Cito"] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => order.ubah({ prioritas: p })}
                      className={cn(
                        "flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition",
                        priority === p
                          ? p === "Cito"
                            ? "border-rose-400 bg-rose-50 text-rose-700"
                            : "border-sky-400 bg-sky-50 text-sky-700"
                          : "border-slate-200 bg-white text-slate-500 hover:bg-slate-50",
                      )}
                    >
                      {p === "Cito" && <AlertCircle size={11} />}
                      {p}
                    </button>
                  ))}
                </div>
                {priority === "Cito" && (
                  <p className="mt-1.5 flex items-center gap-1 text-[11px] text-rose-600">
                    <AlertCircle size={10} />
                    Order CITO memerlukan konfirmasi telepon ke unit radiologi
                  </p>
                )}
              </div>

              {/* Klinis / indikasi */}
              <div>
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                  Klinis &amp; Indikasi <span className="normal-case font-normal text-slate-300">(wajib diisi)</span>
                </p>
                <textarea
                  value={catatan}
                  onChange={(e) => order.ubah({ catatan: e.target.value })}
                  rows={2}
                  placeholder="Contoh: nyeri dada, curiga edema paru; trauma kepala dengan penurunan kesadaran..."
                  className="w-full resize-none rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-800 outline-none focus:border-sky-300 focus:ring-1 focus:ring-sky-300"
                />
              </div>
            </div>
          </div>
        </div>

        {/* ── Right: Daftar order + active orders ── */}
        <div className="flex flex-col gap-3">

          {/* Daftar order baru */}
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5">
              <div className="flex items-center gap-2">
                <p className="text-xs font-semibold text-slate-700">Daftar Order Baru</p>
                <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-bold text-sky-700">
                  {orderItems.length}
                </span>
              </div>
              {orderItems.length > 0 && (
                <button
                  onClick={() => order.aturBaris(() => [])}
                  className="text-[11px] text-slate-400 transition hover:text-rose-500"
                >
                  Hapus semua
                </button>
              )}
            </div>
            <div className="p-3">
              {orderItems.length === 0 ? (
                <EmptyOrder />
              ) : (
                <div className="flex flex-col gap-2">
                  {orderItems.map((item) => {
                    const color = MODALITAS_COLOR[item.modalitas];
                    const Icon  = MODALITAS_ICON[item.modalitas];
                    return (
                      <div
                        key={item.id}
                        className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-xs"
                      >
                        <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ring-1", color.bg, color.ring)}>
                          <Icon size={14} className={color.icon} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-slate-800">{item.nama}</p>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5">
                            <ModalitasChip modalitas={item.modalitas} />
                            <span className="flex items-center gap-0.5 text-[10px] text-slate-400">
                              <Clock size={9} /> {item.waktuTunggu}
                            </span>
                          </div>
                          {item.persiapan && (
                            <p className="mt-1 text-[10px] text-amber-600">
                              <AlertCircle size={9} className="mr-0.5 inline" />
                              {item.persiapan}
                            </p>
                          )}
                        </div>
                        {item.harga != null && (
                          <span className="shrink-0 self-center font-mono text-[11px] font-semibold tabular-nums text-emerald-600">
                            {fmtRp(item.harga)}
                          </span>
                        )}
                        <button
                          onClick={() => removeTest(item.id)}
                          className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-slate-200 text-slate-400 transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-500"
                        >
                          <X size={11} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Active orders */}
          {activeOrders.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
              <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-2.5">
                <Activity size={13} className="text-slate-400" />
                <p className="text-xs font-semibold text-slate-700">Order Aktif</p>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500">
                  {nonCancelledActiveOrders.length} order
                </span>
              </div>
              <div className="flex flex-col gap-3 p-3">
                {nonCancelledActiveOrders.map((order) => (
                  <ActiveOrderCard key={order.id} order={order} onCancel={cancelOrder} />
                ))}
                {cancelledOrders.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">Dibatalkan</p>
                    {cancelledOrders.map((order) => (
                      <ActiveOrderCard key={order.id} order={order} onCancel={cancelOrder} />
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Riwayat Order Radiologi (DB) — pasien terpersist (UUID); status + Salin/Batalkan ── */}
      <RiwayatOrderRad
        kunjunganId={kunjunganId ?? ""}
        onCopy={copyOrderToForm}
        canWrite={canCancel}
        refreshSignal={order.versiRiwayat}
      />

      {/* ── Riwayat pemeriksaan (mock) — hanya pasien demo (noRM mock) ── */}
      {riwayat.length > 0 && <RiwayatRadSection riwayat={riwayat} />}

      {/* ── Sticky footer ── */}
      <div className="sticky bottom-0 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <div className="flex items-center gap-3">
          {orderItems.length === 0 ? (
            <p className="text-xs text-slate-400">Tambahkan tindakan radiologi ke daftar order terlebih dahulu</p>
          ) : (
            <>
              <p className="text-xs text-slate-600">
                <span className="font-semibold text-slate-800">{orderItems.length} tindakan</span> siap dikirim
              </p>
              {orderTotal > 0 && (
                <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-emerald-700 ring-1 ring-emerald-200">
                  Est. {fmtRp(orderTotal)}
                </span>
              )}
              {priority === "Cito" && (
                <span className="flex items-center gap-1 rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-bold text-rose-600 ring-1 ring-rose-200">
                  <AlertCircle size={10} /> CITO
                </span>
              )}
            </>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleSubmit}
            disabled={orderItems.length === 0 || order.mengirim}
            className={cn(
              "flex items-center gap-1.5 rounded-lg px-5 py-2 text-xs font-semibold text-white transition disabled:cursor-not-allowed disabled:opacity-40",
              priority === "Cito" ? "bg-rose-600 hover:bg-rose-700" : "bg-sky-600 hover:bg-sky-700",
            )}
          >
            {order.mengirim ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
            {order.mengirim ? "Mengirim…" : priority === "Cito" ? "Kirim Order CITO" : "Kirim Order ke Radiologi"}
          </button>
        </div>
      </div>
    </div>
  );
}
