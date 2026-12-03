"use client";

import { useId } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { FileSpreadsheet, CheckCircle2, X, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { MasterListPanel } from "@/components/master/shared";
import { type IcdItem, getIcdStatusCfg, isIcdIm } from "@/lib/master/icdMock";
import { JENIS_CFG, jenisDariSaringan, type IcdKategori, type IcdSumber } from "./icdShared";
import SaringIcd from "./SaringIcd";
import AtributImBadges from "./AtributImBadges";

export type FilterStatus = "Semua" | "Aktif" | "Non_Aktif";

interface Props {
  items: IcdItem[]; // halaman yang sudah dimuat (server-filtered)
  selectedId: string | null;
  onSelect: (id: string) => void;
  onAddNew: () => void;
  // Saringan: kategori (diagnosis/prosedur) × sumber (Semua = WHO + IM berdampingan)
  kategori: IcdKategori;
  sumber: IcdSumber;
  onKategoriChange: (k: IcdKategori) => void;
  onSumberChange: (s: IcdSumber) => void;
  // Filter server-side (di-drive parent)
  query: string;
  onQueryChange: (q: string) => void;
  filterStatus: FilterStatus;
  onFilterStatusChange: (s: FilterStatus) => void;
  // Paginasi cursor
  loading: boolean;       // memuat halaman pertama
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  // Import
  onImport?: () => void;
  importNotice?: string | null;
  onDismissNotice?: () => void;
}

export default function IcdList({
  items, selectedId, onSelect, onAddNew,
  kategori, sumber, onKategoriChange, onSumberChange,
  query, onQueryChange, filterStatus, onFilterStatusChange,
  loading, hasMore, loadingMore, onLoadMore,
  onImport, importNotice, onDismissNotice,
}: Props) {
  const hasActiveFilter = filterStatus !== "Semua";
  const cfgTambah = JENIS_CFG[jenisDariSaringan(kategori, sumber)];
  const labelCari = `${kategori === "Diagnosis" ? "ICD-10" : "ICD-9-CM"}${sumber === "Semua" ? " WHO & IM" : ` ${sumber}`}`;
  const idKategori = useId();
  const idSumber = useId();

  return (
    <MasterListPanel
      accent="sky"
      query={query}
      onQueryChange={onQueryChange}
      searchPlaceholder={`Cari ${labelCari} — kode${sumber !== "WHO" ? ", CODE2" : ""} atau display...`}
      visibleCount={items.length}
      totalCount={items.length}
      hasActiveFilter={hasActiveFilter}
      onAddNew={onAddNew}
      addLabel={`Tambah ${cfgTambah.short}`}
      isEmpty={!loading && items.length === 0}
      emptyTitle={query ? "Tidak ada hasil" : "Katalog kosong"}
      emptyDesc={
        query
          ? "Coba kata kunci, kategori, atau sumber lain"
          : sumber === "IM"
            ? "Import berkas ICD IM Kemenkes untuk mengisi katalog"
            : sumber === "WHO"
              ? "Import dataset SatuSehat untuk mengisi katalog"
              : "Import dataset SatuSehat (WHO) atau berkas ICD IM Kemenkes"
      }
      secondaryAction={
        <>
          {onImport && (
            <button
              type="button"
              onClick={onImport}
              className={cn(
                "flex w-full items-center justify-center gap-1.5 rounded-lg border border-sky-300 bg-sky-50 py-1.5 text-[11px] font-semibold text-sky-700 transition",
                "hover:border-sky-400 hover:bg-sky-100",
              )}
            >
              <FileSpreadsheet size={12} />
              Import dari Excel / CSV
            </button>
          )}
          <AnimatePresence>
            {importNotice && (
              <motion.div
                initial={{ opacity: 0, y: -4, height: 0 }}
                animate={{ opacity: 1, y: 0, height: "auto" }}
                exit={{ opacity: 0, y: -4, height: 0 }}
                transition={{ duration: 0.18 }}
                className="overflow-hidden"
              >
                <div className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5">
                  <CheckCircle2 size={12} className="mt-0.5 shrink-0 text-emerald-600" />
                  <p className="flex-1 text-[10.5px] leading-snug text-emerald-800">{importNotice}</p>
                  {onDismissNotice && (
                    <button
                      type="button"
                      onClick={onDismissNotice}
                      aria-label="Tutup notifikasi"
                      className="shrink-0 rounded p-0.5 text-emerald-600 transition hover:bg-emerald-100"
                    >
                      <X size={11} />
                    </button>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </>
      }
      filterSlot={
        <>
          <SaringIcd
            kategori={kategori}
            sumber={sumber}
            onKategoriChange={onKategoriChange}
            onSumberChange={onSumberChange}
            idKategori={idKategori}
            idSumber={idSumber}
          />

          {/* Status filter */}
          <div>
            <p className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">Status</p>
            <div className="flex gap-1">
              {(["Semua", "Aktif", "Non_Aktif"] as FilterStatus[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => onFilterStatusChange(s)}
                  className={cn(
                    "rounded px-2.5 py-1 text-[10px] font-medium transition",
                    filterStatus === s
                      ? "bg-sky-600 text-white"
                      : "border border-slate-200 text-slate-500 hover:border-sky-300 hover:text-sky-600",
                  )}
                >
                  {s === "Non_Aktif" ? "Non-Aktif" : s}
                </button>
              ))}
            </div>
          </div>
        </>
      }
      footer={
        <>
          <strong className="text-slate-700">{items.length}</strong> kode dimuat
          {hasMore && <span className="text-slate-400"> · ada lagi</span>}
        </>
      }
    >
      {loading ? (
        <div className="flex items-center justify-center gap-2 py-10 text-xs text-slate-400">
          <Loader2 size={14} className="animate-spin" /> Memuat katalog…
        </div>
      ) : (
        <>
          <ul>
            {items.map((item, i) => (
              <IcdRow
                key={item.id}
                item={item}
                active={item.id === selectedId}
                index={i}
                onSelect={() => onSelect(item.id)}
              />
            ))}
          </ul>
          {hasMore && (
            <div className="p-2">
              <button
                type="button"
                onClick={onLoadMore}
                disabled={loadingMore}
                className={cn(
                  "flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 py-1.5 text-[11px] font-semibold transition",
                  loadingMore ? "cursor-not-allowed text-slate-300" : "text-slate-600 hover:border-sky-300 hover:bg-sky-50/50 hover:text-sky-700",
                )}
              >
                {loadingMore ? <Loader2 size={12} className="animate-spin" /> : null}
                {loadingMore ? "Memuat…" : "Muat lebih banyak"}
              </button>
            </div>
          )}
        </>
      )}
    </MasterListPanel>
  );
}

// ── Row ──────────────────────────────────────────────────

function IcdRow({
  item, active, index, onSelect,
}: {
  item: IcdItem;
  active: boolean;
  index: number;
  onSelect: () => void;
}) {
  const cfg = JENIS_CFG[item.jenis];
  const stsCfg = getIcdStatusCfg(item.status);

  return (
    <motion.li
      initial={{ opacity: 0, x: -8 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.13, delay: Math.min(index, 12) * 0.01 }}
    >
      <button
        type="button"
        onClick={onSelect}
        className={cn(
          "w-full border-b border-slate-50 px-3 py-2 text-left transition",
          active
            ? "bg-sky-50 border-l-2 border-l-sky-500"
            : "hover:bg-slate-50/80 border-l-2 border-l-transparent",
        )}
      >
        <div className="flex items-start gap-2">
          <div className={cn(
            "shrink-0 rounded-md px-1.5 py-0.5 font-mono text-[10.5px] font-bold tracking-tight",
            active ? cn(cfg.bg, cfg.text) : "bg-slate-100 text-slate-600",
          )}>
            {item.kode}
          </div>
          {isIcdIm(item.jenis) && (
            <span
              title={`${cfg.label} — Kemenkes`}
              className={cn("mt-0.5 shrink-0 rounded px-1 py-px text-[9px] leading-none font-bold ring-1 ring-inset", cfg.bg, cfg.text, cfg.ring)}
            >
              IM
            </span>
          )}

          <div className="min-w-0 flex-1">
            <p className={cn(
              "text-xs font-semibold leading-snug",
              active ? "text-sky-800" : "text-slate-700",
            )}>
              {item.nama}
            </p>
            {item.namaInggris && (
              <p className="mt-0.5 truncate text-[10px] italic text-slate-400">
                {item.namaInggris}
              </p>
            )}
            <div className="mt-1 flex flex-wrap items-center gap-1">
              <span className="rounded bg-sky-50 px-1 font-mono text-[9px] text-sky-600" title="Versi CodeSystem">
                v{item.version}
              </span>
              {item.chapter && (
                <span className="truncate text-[9px] text-slate-400" title={item.chapter}>
                  {item.chapter}
                </span>
              )}
              {item.inaCbg && (
                <span className="rounded bg-emerald-50 px-1 font-mono text-[9px] text-emerald-700" title="INA-CBG mapping">
                  CBG {item.inaCbg}
                </span>
              )}
              <AtributImBadges item={item} />
              {item.status === "Non_Aktif" && (
                <span className={cn("rounded-full px-1 text-[8px]", stsCfg.bg, stsCfg.text)}>off</span>
              )}
            </div>
          </div>
        </div>
      </button>
    </motion.li>
  );
}
