"use client";

// Panel kanan (Sheet) Rekanan — satu panel tiga mode: lihat (detail) · ubah · baru. Berpindah
// lihat ↔ ubah di panel yang sama (tanpa dialog bertumpuk). Menutup / batal saat isian form berubah
// → konfirmasi "Buang perubahan?". Selama aksi berjalan panel tak bisa ditutup.
// Komponen shadcn: Sheet · Badge (BadgeNada) · Dialog (KonfirmasiDialog) · Skeleton · Empty.

import { useState } from "react";
import { Handshake, SearchX, Trash2 } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import { KerangkaDaftar, KosongData } from "@/components/bpjs/shared/daftarUi";
import type { VendorDTO } from "@/lib/api/inventory/vendor";
import KonfirmasiDialog from "../opname/KonfirmasiDialog";
import DetailRekanan, { type IzinRekanan } from "./DetailRekanan";
import FormRekanan from "./FormRekanan";
import { JENIS, STATUS_REKANAN } from "./rekananShared";

export type PanelBuka = { mode: "lihat" | "ubah"; id: string } | { mode: "baru" };

export default function PanelRekanan({
  panel,
  vendor,
  memuatDaftar,
  izin,
  onMode,
  onTutup,
  onTersimpan,
  onTerhapus,
}: {
  panel: PanelBuka | null;
  /** Rekanan untuk mode lihat/ubah (null = belum termuat / tidak ada). */
  vendor: VendorDTO | null;
  memuatDaftar: boolean;
  izin: IzinRekanan & { buat: boolean };
  onMode: (p: PanelBuka) => void;
  onTutup: () => void;
  /** `baru` = rekanan yang baru ditambahkan. */
  onTersimpan: (v: VendorDTO, baru: boolean) => void;
  onTerhapus: (id: string) => void;
}) {
  const [kotor, setKotor] = useState(false);
  const [sibuk, setSibuk] = useState(false);
  const [tanyaBuang, setTanyaBuang] = useState<"tutup" | "batal" | null>(null);

  const mode = panel?.mode ?? null;
  const formAktif = mode === "ubah" || mode === "baru";
  const butuhVendor = mode === "lihat" || mode === "ubah";
  const bolehForm = mode === "baru" ? izin.buat : izin.ubah;

  const keluarForm = (aksi: "tutup" | "batal") => {
    setKotor(false);
    if (aksi === "tutup" || !panel || panel.mode === "baru") onTutup();
    else onMode({ mode: "lihat", id: panel.id });
  };
  const minta = (aksi: "tutup" | "batal") => {
    if (sibuk) return;
    if (formAktif && kotor) setTanyaBuang(aksi);
    else keluarForm(aksi);
  };

  const st = vendor ? STATUS_REKANAN[vendor.status] : null;
  const judul = mode === "baru" ? "Rekanan baru" : vendor ? (mode === "ubah" ? `Ubah ${vendor.nama}` : vendor.nama) : "Rekanan";
  const deskripsi =
    mode === "baru"
      ? "Kode VND dibuat otomatis saat disimpan."
      : vendor
        ? `${vendor.kode} · ${JENIS[vendor.jenis].label}${mode === "ubah" ? " — ubah data lalu simpan" : ""}`
        : memuatDaftar
          ? "Memuat rekanan…"
          : "Rekanan tidak ditemukan";

  return (
    <Sheet open={!!panel} onOpenChange={(o) => !o && minta("tutup")}>
      <SheetContent data-accent="emerald" showCloseButton={!sibuk} className="w-full gap-0 border-0 p-0 text-foreground sm:max-w-xl">
        <SheetHeader className="gap-1 border-b border-slate-100 px-5 py-4 text-left">
          <div className="flex items-center gap-2.5 pr-8">
            <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <Handshake className="size-4" />
            </span>
            <SheetTitle className="min-w-0 truncate text-sm font-semibold">{judul}</SheetTitle>
            {mode === "lihat" && st && (
              <BadgeNada tone={st.tone} titik>
                {st.label}
              </BadgeNada>
            )}
          </div>
          <SheetDescription className="text-xs tabular-nums">{deskripsi}</SheetDescription>
        </SheetHeader>

        {butuhVendor && !vendor ? (
          <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto px-5 py-4">
            {memuatDaftar ? (
              <KerangkaDaftar baris={4} tinggi="h-12" />
            ) : (
              <KosongData ikon={SearchX} judul="Rekanan tidak ditemukan" deskripsi="Mungkin sudah dihapus. Tutup panel ini lalu muat ulang daftar." />
            )}
          </div>
        ) : formAktif && !bolehForm ? (
          <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto px-5 py-4">
            <KosongData ikon={SearchX} judul="Tanpa izin" deskripsi={mode === "baru" ? "Hubungi admin untuk izin menambah rekanan." : "Hubungi admin untuk izin mengubah rekanan."} />
          </div>
        ) : mode === "lihat" && vendor ? (
          <DetailRekanan
            key={vendor.id}
            v={vendor}
            izin={izin}
            onUbah={() => onMode({ mode: "ubah", id: vendor.id })}
            onBerubah={(v) => onTersimpan(v, false)}
            onTerhapus={(id) => {
              setSibuk(false);
              onTerhapus(id);
            }}
            onSibuk={setSibuk}
          />
        ) : formAktif ? (
          <FormRekanan
            key={mode === "ubah" && vendor ? `ubah:${vendor.id}` : "baru"}
            awal={mode === "ubah" ? vendor : null}
            onKotor={setKotor}
            onBatal={() => minta("batal")}
            onTersimpan={(v, berubah) => {
              setKotor(false);
              if (berubah) onTersimpan(v, mode === "baru");
              onMode({ mode: "lihat", id: v.id });
            }}
          />
        ) : null}

        <KonfirmasiDialog
          open={tanyaBuang !== null}
          onBatal={() => setTanyaBuang(null)}
          nada="amber"
          ikon={Trash2}
          judul="Buang perubahan?"
          utama={{
            label: "Buang perubahan",
            ikon: Trash2,
            onClick: () => {
              const aksi = tanyaBuang;
              setTanyaBuang(null);
              if (aksi) keluarForm(aksi);
            },
          }}
          labelBatal="Lanjut mengisi"
        >
          <p className="text-xs/relaxed text-muted-foreground">Isian yang belum disimpan akan hilang.</p>
        </KonfirmasiDialog>
      </SheetContent>
    </Sheet>
  );
}
