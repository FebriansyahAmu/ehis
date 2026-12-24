"use client";

import { useState, useEffect } from "react";
import { BookText } from "lucide-react";
import {
  MasterPageLayout, StatCard,
  useMasterCrud,
} from "@/components/master/shared";
import {
  emptyIcdItem, defaultIcdVersion,
  type IcdItem, type IcdJenis,
} from "@/lib/master/icdMock";
import IcdList, { type FilterStatus } from "./IcdList";
import IcdDetail from "./IcdDetail";
import IcdEmptyState from "./IcdEmptyState";
import ImportExcelModal from "./import/ImportExcelModal";
import DiscardDialog from "./DiscardDialog";
import {
  JENIS_CFG, jenisDariSaringan, jenisTerlihat,
  type IcdKategori, type IcdSumber,
} from "./icdShared";
import { listIcd, createIcd, updateIcd, deleteIcd, importIcd } from "@/lib/api/master/icd";
import { ApiError } from "@/lib/api/client";
import { toast } from "@/lib/ui/toastStore";
import { useDiPeramban } from "@/hooks/useDiPeramban";

/** Atribut berkas Kemenkes (CODE2 + flag) dari draft/baris → payload API. Absen = undefined. */
function atributIm(d: IcdItem) {
  return {
    kode2: d.kode2?.trim() || undefined,
    validCode: d.validCode,
    accPdx: d.accPdx,
    asterisk: d.asterisk,
    im: d.im,
  };
}

/** Baris hasil validasi import → item payload POST /master/icd/import. */
function keBarisImport(it: IcdItem) {
  return {
    kode: it.kode,
    display: it.nama,
    version: it.version || undefined,
    namaInggris: it.namaInggris || undefined,
    chapter: it.chapter || undefined,
    blok: it.blok || undefined,
    inaCbg: it.inaCbg || undefined,
    ...atributIm(it),
  };
}

const PAGE_SIZE = 50;
const IMPORT_BATCH = 2000; // baris per request import (file besar dikirim per-batch)

export default function IcdPage() {
  const loaded = useDiPeramban();

  // Saringan: kategori × sumber. "Semua" = WHO + IM berdampingan (kode sama tampil dua baris).
  const [kategori, setKategori]           = useState<IcdKategori>("Diagnosis");
  const [sumber, setSumber]               = useState<IcdSumber>("Semua");
  const jenisBaru = jenisDariSaringan(kategori, sumber); // entri baru / import
  const [query, setQuery]                 = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [filterStatus, setFilterStatus]   = useState<FilterStatus>("Semua");
  const [cursor, setCursor]               = useState<string | null>(null);
  const [hasMore, setHasMore]             = useState(false);
  const [loadingList, setLoadingList]     = useState(true);
  const [loadingMore, setLoadingMore]     = useState(false);
  const [importOpen, setImportOpen]       = useState(false);
  const [importNotice, setImportNotice]   = useState<string | null>(null);
  const [refreshTick, setRefreshTick]     = useState(0);
  // Aksi tertunda yang menunggu konfirmasi "buang perubahan" (gate custom dialog).
  const [pendingNav, setPendingNav]       = useState<(() => void) | null>(null);

  const crud = useMasterCrud<IcdItem>({
    initial: [],
    emptyFactory: () => emptyIcdItem(jenisBaru),
    confirmDirty: () => true, // matikan window.confirm bawaan → konfirmasi via DiscardDialog
  });

  // Jalankan aksi langsung bila form bersih; bila dirty → tahan & minta konfirmasi.
  function guardDirty(action: () => void) {
    if (crud.isDirty) setPendingNav(() => action);
    else action();
  }

  // Debounce pencarian → kurangi request saat mengetik.
  useEffect(() => {
    const t = setTimeout(() => setDebouncedQuery(query.trim()), 300);
    return () => clearTimeout(t);
  }, [query]);

  // Sumber Semua → filter kategori (WHO + IM); selain itu satu jenis.
  const saringJenis = sumber === "Semua" ? { kategori } : { jenis: jenisBaru };

  // Muat halaman pertama saat saringan/status/pencarian berubah (atau refresh manual).
  useEffect(() => {
    const ac = new AbortController();
    setLoadingList(true);
    (async () => {
      try {
        const page = await listIcd(
          { ...saringJenis, q: debouncedQuery || undefined, status: filterStatus, limit: PAGE_SIZE },
          ac.signal,
        );
        if (ac.signal.aborted) return;
        crud.setItems(page.items as IcdItem[]);
        setCursor(page.cursor);
        setHasMore(!!page.cursor);
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") return;
        toast.error("Gagal memuat katalog ICD", e instanceof ApiError ? e.message : undefined);
      } finally {
        if (!ac.signal.aborted) setLoadingList(false);
      }
    })();
    return () => ac.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kategori, sumber, filterStatus, debouncedQuery, refreshTick]);

  async function handleLoadMore() {
    if (!cursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const page = await listIcd(
        { ...saringJenis, q: debouncedQuery || undefined, status: filterStatus, cursor, limit: PAGE_SIZE },
      );
      crud.setItems((prev) => [...prev, ...(page.items as IcdItem[])]);
      setCursor(page.cursor);
      setHasMore(!!page.cursor);
    } catch (e) {
      toast.error("Gagal memuat lebih banyak", e instanceof ApiError ? e.message : undefined);
    } finally {
      setLoadingMore(false);
    }
  }

  function handleKategoriChange(k: IcdKategori) {
    setKategori(k);
    crud.reset(); // selection lama tak relevan utk kategori baru
  }

  function handleSumberChange(s: IcdSumber) {
    setSumber(s);
    crud.reset();
  }

  async function handleSave() {
    const d = crud.draft;
    if (!d) return;
    try {
      if (crud.isNew) {
        const created = await createIcd({
          jenis: d.jenis,
          kode: d.kode.trim(),
          nama: d.nama.trim(),
          version: d.version.trim() || defaultIcdVersion(d.jenis),
          namaInggris: d.namaInggris?.trim() || undefined,
          chapter: d.chapter?.trim() || undefined,
          blok: d.blok?.trim() || undefined,
          inaCbg: d.inaCbg?.trim() || undefined,
          ...atributIm(d),
          status: d.status,
        });
        crud.commit(created as IcdItem);
        toast.success("Kode ICD ditambahkan", `${created.kode} — ${created.nama}`);
      } else {
        const updated = await updateIcd(d.id, {
          kode: d.kode.trim(),
          nama: d.nama.trim(),
          version: d.version.trim(),
          namaInggris: d.namaInggris?.trim() || undefined,
          chapter: d.chapter?.trim() || undefined,
          blok: d.blok?.trim() || undefined,
          inaCbg: d.inaCbg?.trim() || undefined,
          ...atributIm(d),
          status: d.status,
        });
        crud.commit(updated as IcdItem);
        toast.success("Kode ICD diperbarui", updated.kode);
      }
    } catch (e) {
      toast.error("Gagal menyimpan kode ICD", e instanceof ApiError ? e.message : undefined);
    }
  }

  async function handleDelete() {
    const sel = crud.selected;
    if (!sel) return;
    if (!window.confirm(`Hapus kode "${sel.kode}"? Aksi ini tidak dapat di-undo.`)) return;
    try {
      await deleteIcd(sel.id);
      crud.removeLocal(sel.id);
      toast.success("Kode ICD dihapus", sel.kode);
    } catch (e) {
      toast.error("Gagal menghapus kode ICD", e instanceof ApiError ? e.message : undefined);
    }
  }

  // Import file besar: kelompokkan per jenis (berkas Kemenkes bisa menggabungkan ICD-9 IM &
  // ICD-10 IM; API menerima 1 jenis per permintaan) → kirim per batch → server dedup → agregasi.
  async function handleImportCommit(rows: IcdItem[]) {
    if (rows.length === 0) return;
    const perJenis = new Map<IcdJenis, IcdItem[]>();
    for (const r of rows) {
      const g = perJenis.get(r.jenis);
      if (g) g.push(r);
      else perJenis.set(r.jenis, [r]);
    }
    const angka = (n: number) => n.toLocaleString("id-ID");
    const selesai: string[] = []; // "ICD-9 IM 1.234 baru" per jenis yang sudah tersimpan
    let inserted = 0;
    let skipped = 0;
    try {
      for (const [jenis, daftar] of perJenis) {
        const label = JENIS_CFG[jenis].short;
        let masuk = 0;
        for (let i = 0; i < daftar.length; i += IMPORT_BATCH) {
          setImportNotice(
            `Mengimpor ${label} · ${angka(Math.min(i + IMPORT_BATCH, daftar.length))}/${angka(daftar.length)} kode…`,
          );
          const r = await importIcd({ jenis, items: daftar.slice(i, i + IMPORT_BATCH).map(keBarisImport) });
          masuk += r.inserted;
          inserted += r.inserted;
          skipped += r.skipped;
        }
        selesai.push(`${label} ${angka(masuk)} baru`);
      }
      const rincian = perJenis.size > 1 ? ` (${selesai.join(" · ")})` : "";
      setImportNotice(
        `${angka(inserted)} kode ditambahkan${rincian} · ${angka(skipped)} dilewati (sudah ada). Total ${angka(rows.length)} baris.`,
      );
      toast.success(
        "Import ICD selesai",
        `${angka(inserted)} kode baru${rincian} · ${angka(skipped)} dilewati · ${angka(rows.length)} baris diproses`,
      );
      if (jenisTerlihat(kategori, sumber).some((j) => perJenis.has(j))) setRefreshTick((t) => t + 1); // tampilkan data baru
      window.setTimeout(() => setImportNotice(null), 8000);
    } catch (e) {
      setImportNotice(null);
      const pesan = e instanceof ApiError ? e.message : "Terjadi kesalahan.";
      // Jenis yang sudah selesai tetap tersimpan; import ulang aman (kode yang ada dilewati).
      toast.error(
        "Import ICD gagal",
        selesai.length > 0
          ? `${pesan} Sudah tersimpan: ${selesai.join(" · ")}. Ulangi import — kode yang sudah ada dilewati.`
          : pesan,
      );
      if (selesai.length > 0) setRefreshTick((t) => t + 1);
    }
  }

  return (
    <>
      <MasterPageLayout
        loaded={loaded}
        accent="sky"
        eyebrow="EHIS Master · Reference"
        title="ICD-10 & ICD-9-CM · WHO & IM"
        description="Katalog diagnosis (ICD-10) & prosedur klinis (ICD-9-CM) versi WHO (SatuSehat) dan IM Kemenkes (dasar koding iDRG). Inti = CODE · DISPLAY · VERSION; berkas IM menambah CODE2 + validcode · accpdx · asterisk · im. Cari & paginasi di server; import dataset penuh via Excel/CSV."
        skeletonStatCount={1}
        stats={
          <StatCard
            icon={BookText}
            label="Kode dimuat"
            value={`${crud.items.length}${hasMore ? "+" : ""}`}
            tone="sky"
          />
        }
        list={
          <IcdList
            items={crud.items}
            selectedId={crud.selectedId}
            onSelect={(id) => guardDirty(() => crud.handleSelect(id))}
            onAddNew={() => guardDirty(() => crud.handleAddNew())}
            kategori={kategori}
            sumber={sumber}
            onKategoriChange={(k) => guardDirty(() => handleKategoriChange(k))}
            onSumberChange={(s) => guardDirty(() => handleSumberChange(s))}
            query={query}
            onQueryChange={setQuery}
            filterStatus={filterStatus}
            onFilterStatusChange={setFilterStatus}
            loading={loadingList}
            hasMore={hasMore}
            loadingMore={loadingMore}
            onLoadMore={handleLoadMore}
            onImport={() => setImportOpen(true)}
            importNotice={importNotice}
            onDismissNotice={() => setImportNotice(null)}
          />
        }
        detail={
          crud.draft ? (
            <IcdDetail
              draft={crud.draft}
              isNew={crud.isNew}
              isDirty={crud.isDirty}
              onPatch={crud.handlePatch}
              onSave={handleSave}
              onCancel={() => guardDirty(() => crud.handleCancel())}
              onDelete={!crud.isNew ? handleDelete : undefined}
            />
          ) : (
            <IcdEmptyState totalItem={crud.items.length} onAddNew={() => guardDirty(() => crud.handleAddNew())} jenis={jenisBaru} />
          )
        }
      />
      <ImportExcelModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onCommit={handleImportCommit}
        existingItems={[]}
        defaultJenis={jenisBaru}
      />
      <DiscardDialog
        open={!!pendingNav}
        onConfirm={() => { const a = pendingNav; setPendingNav(null); a?.(); }}
        onCancel={() => setPendingNav(null)}
      />
    </>
  );
}
