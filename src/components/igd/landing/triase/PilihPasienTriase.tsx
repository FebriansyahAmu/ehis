"use client";

// Langkah "Siapa yang ditriase?" saat Triase dibuka dari kepala halaman. Satu kolom cari (nama ·
// No. RM · NIK) langsung menyaring pasien IGD terdaftar dan mencari data pasien RS di server.
// Pasien tidak ditemukan / belum punya No. RM tetap bisa ditriase dulu — cukup nama lengkap;
// pendaftaran menyusul dan triase ditautkan loket di Daftar Kunjungan → Detail IGD.
// Pilihan = satu RadioGroup (shadcn) bergrup: Terdaftar di IGD · Data pasien RS · Pasien baru.
// Komponen shadcn: Input · RadioGroup · Skeleton · Button.

import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { Check, Search, UserPlus } from "lucide-react";
import { RadioGroup as RadioGroupPrimitive } from "radix-ui";
import { RadioGroup } from "@/components/ui/radio-group";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { cariPasienTriase, type PasienTriaseDTO } from "@/lib/api/triase";
import { cn } from "@/lib/ui/utils";
import { fmtDurasi, menitSejak } from "@/lib/time/durasi";
import { inisial, peringkat, type IgdItem } from "../igdLanding";
import { TriaseLencana } from "../igdUi";
import { NAMA_MIN, UNIT_LABEL, saranNama, type SubjekTriase } from "./subjekTriase";

const KARTU = cn(
  "group/ps flex w-full items-center gap-2.5 rounded-lg bg-white p-2.5 text-left ring-1 ring-slate-200 ring-inset transition-colors outline-none",
  "hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-ring",
  "data-[state=checked]:bg-sky-50 data-[state=checked]:ring-2 data-[state=checked]:ring-sky-500",
  "data-disabled:cursor-not-allowed data-disabled:opacity-60 data-disabled:hover:bg-white",
);

function Avatar({ nama, baru = false }: { nama: string; baru?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold",
        baru ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-700",
      )}
    >
      {baru ? <UserPlus className="size-3.5" /> : inisial(nama) || "?"}
    </span>
  );
}

function JudulGrup({ id, children, jumlah }: { id?: string; children: string; jumlah?: number }) {
  return (
    <p id={id} className="mt-1 flex items-center gap-1.5 text-[11px] font-medium text-slate-500 first:mt-0">
      {children}
      {jumlah !== undefined && <span className="rounded bg-slate-100 px-1 text-[10px] text-slate-600 tabular-nums">{jumlah}</span>}
    </p>
  );
}

export function PilihPasienTriase({
  kandidat, now, onCalon, galat, idNama,
}: {
  kandidat: readonly IgdItem[];
  now: number;
  /** Pilihan sementara (belum dimulai). null = belum ada pilihan. */
  onCalon: (s: SubjekTriase | null) => void;
  /** Galat langkah ini (mis. nama pasien baru terlalu pendek) — tampil di kartu Pasien baru. */
  galat: string | null;
  /** id isian nama pasien baru (untuk difokus induk saat galat). */
  idNama: string;
}) {
  const [q, setQ] = useState("");
  const [pilih, setPilih] = useState("");
  const [nama, setNama] = useState("");
  const [namaDiubah, setNamaDiubah] = useState(false);
  const [ulangKe, setUlangKe] = useState(0);
  const [hasil, setHasil] = useState<{ kata: string; items: PasienTriaseDTO[]; galat: boolean } | null>(null);
  const namaRef = useRef<HTMLInputElement>(null);

  const kata = q.trim();
  const cariServer = kata.length >= 2;

  // Hasil cari baru tak memuat pasien RS terpilih → pilihan dibatalkan.
  const sesudahCari = useEffectEvent((items: PasienTriaseDTO[]) => {
    if (pilih.startsWith("p:") && !items.some((x) => `p:${x.id}` === pilih)) { setPilih(""); onCalon(null); }
  });

  // Cari data pasien RS (debounce 300 ms, permintaan lama dibatalkan).
  useEffect(() => {
    if (!cariServer) return;
    const ac = new AbortController();
    const t = setTimeout(() => {
      cariPasienTriase(kata, ac.signal)
        .then((items) => {
          if (ac.signal.aborted) return;
          setHasil({ kata, items, galat: false });
          sesudahCari(items);
        })
        .catch(() => { if (!ac.signal.aborted) setHasil({ kata, items: [], galat: true }); });
    }, 300);
    return () => { clearTimeout(t); ac.abort(); };
  }, [kata, cariServer, ulangKe]);

  const kini = cariServer && hasil?.kata === kata ? hasil : null;
  const memuatServer = cariServer && !kini;

  const igd = useMemo(() => {
    const k = kata.toLowerCase();
    return kandidat
      .filter((it) => !k || it.nama.toLowerCase().includes(k) || it.noRM.toLowerCase().includes(k) || it.noKunjungan.toLowerCase().includes(k))
      .sort((a, b) => Number(a.triase !== null) - Number(b.triase !== null) || peringkat(a.triase) - peringkat(b.triase) || a.waktuIso.localeCompare(b.waktuIso));
  }, [kandidat, kata]);

  // Pasien RS yang sudah tampil di grup IGD tidak diulang.
  const rmIgd = useMemo(() => new Set(kandidat.map((k) => k.noRM)), [kandidat]);
  const rs = useMemo(() => (kini?.items ?? []).filter((p) => !rmIgd.has(p.noRM)), [kini, rmIgd]);

  const namaBaru = namaDiubah ? nama : saranNama(q);

  function lapor(nilai: string, namaKini: string) {
    if (nilai === "baru") { onCalon({ jenis: "baru", nama: namaKini.trim().replace(/\s+/g, " ") }); return; }
    if (nilai.startsWith("k:")) {
      const it = kandidat.find((x) => x.id === nilai.slice(2));
      onCalon(it ? { jenis: "kunjungan", item: it } : null);
      return;
    }
    if (nilai.startsWith("p:")) {
      const p = kini?.items.find((x) => x.id === nilai.slice(2));
      onCalon(p ? { jenis: "pasien", pasien: p } : null);
      return;
    }
    onCalon(null);
  }

  function gantiPilih(v: string) {
    setPilih(v);
    lapor(v, namaBaru);
    if (v === "baru") requestAnimationFrame(() => namaRef.current?.focus());
  }

  const tidakAda = cariServer && !!kini && !kini.galat && igd.length === 0 && rs.length === 0;

  return (
    <div className="flex flex-col gap-3">
      <div>
        <h3 id="pilih-pasien-judul" className="text-[13px] font-semibold text-slate-900">Siapa yang ditriase?</h3>
        <p className="text-[11px] text-slate-500">
          Cari nama, No. RM, atau NIK. Pasien yang belum terdaftar tetap bisa ditriase dulu — cukup nama lengkap.
        </p>
      </div>
      <search className="relative">
        <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-slate-400" />
        <Input
          type="search"
          value={q}
          onChange={(e) => {
            const v = e.target.value;
            setQ(v);
            if (pilih === "baru" && !namaDiubah) lapor("baru", saranNama(v));
            // Grup data pasien RS hilang saat kata < 2 huruf → pilihan di grup itu dibatalkan.
            if (pilih.startsWith("p:") && v.trim().length < 2) { setPilih(""); onCalon(null); }
          }}
          placeholder="Cari nama, No. RM, atau NIK pasien"
          aria-label="Cari pasien"
          aria-describedby="pilih-pasien-status"
          autoComplete="off"
          spellCheck={false}
          autoFocus
          className="h-8 bg-white pl-8 md:text-xs"
        />
      </search>
      <p id="pilih-pasien-status" role="status" className="sr-only">
        {memuatServer ? "Mencari data pasien…" : tidakAda ? `Pasien bernama ${kata} tidak ditemukan` : kini ? `${rs.length} data pasien ditemukan` : ""}
      </p>

      <RadioGroup value={pilih} onValueChange={gantiPilih} aria-labelledby="pilih-pasien-judul" className="flex flex-col gap-1.5">
        {/* ── Terdaftar di IGD ── */}
        {igd.length > 0 && (
          <>
            <JudulGrup jumlah={igd.length}>Terdaftar di IGD</JudulGrup>
            <div className="grid gap-1.5 @2xl:grid-cols-2">
              {igd.map((it) => (
                <RadioGroupPrimitive.Item key={it.id} value={`k:${it.id}`} className={KARTU}>
                  <Avatar nama={it.nama} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-semibold text-slate-900">{it.nama}</span>
                    <span className="block truncate text-[11px] text-slate-500 tabular-nums">
                      {it.noRM} · {it.tahap === "Order" ? `menunggu ${fmtDurasi(menitSejak(it.waktuIso, now))}` : "sedang ditangani"}
                    </span>
                  </span>
                  <TriaseLencana triase={it.triase} ringkas />
                  <Check aria-hidden="true" className="hidden size-3.5 shrink-0 text-sky-700 group-data-[state=checked]/ps:block" />
                </RadioGroupPrimitive.Item>
              ))}
            </div>
          </>
        )}

        {/* ── Data pasien RS (server) ── */}
        {cariServer && (
          <>
            <JudulGrup jumlah={kini && !kini.galat ? rs.length : undefined}>Data pasien RS · belum terdaftar di IGD</JudulGrup>
            {memuatServer ? (
              <div className="grid gap-1.5 @2xl:grid-cols-2" aria-hidden="true">
                <Skeleton className="h-13 rounded-lg" />
                <Skeleton className="hidden h-13 rounded-lg @2xl:block" />
              </div>
            ) : kini?.galat ? (
              <p className="flex flex-wrap items-center gap-2 rounded-lg bg-rose-50 px-2.5 py-2 text-[11px] text-rose-800">
                Pencarian data pasien gagal.
                <Button variant="outline" size="xs" onClick={() => setUlangKe((n) => n + 1)}>Coba lagi</Button>
              </p>
            ) : rs.length === 0 ? (
              <p className="rounded-lg bg-slate-50 px-2.5 py-2 text-[11px] text-slate-600">
                {tidakAda ? <>Tidak ada pasien bernama <span className="font-medium text-slate-800">“{kata}”</span>. Triase sebagai pasien baru di bawah.</> : "Tidak ada data pasien lain yang cocok."}
              </p>
            ) : (
              <div className="grid gap-1.5 @2xl:grid-cols-2">
                {rs.map((p) => {
                  const igdAktif = p.kunjunganAktif?.unit === "IGD";
                  const lain = p.kunjunganAktif && !igdAktif ? UNIT_LABEL[p.kunjunganAktif.unit] ?? p.kunjunganAktif.unit : null;
                  return (
                    <RadioGroupPrimitive.Item key={p.id} value={`p:${p.id}`} disabled={igdAktif} className={KARTU}>
                      <Avatar nama={p.nama} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-xs font-semibold text-slate-900">{p.nama}</span>
                        <span className="block truncate text-[11px] text-slate-500 tabular-nums">
                          {p.noRM} · {p.gender} · {p.umur === null ? "umur —" : `${p.umur} th`}
                        </span>
                        {igdAktif && <span className="block text-[11px] text-slate-600">Sudah terdaftar di IGD — muat ulang halaman.</span>}
                        {lain && <span className="block truncate text-[11px] text-amber-800">Kunjungan {lain} masih berjalan</span>}
                      </span>
                      <Check aria-hidden="true" className="hidden size-3.5 shrink-0 text-sky-700 group-data-[state=checked]/ps:block" />
                    </RadioGroupPrimitive.Item>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* ── Pasien baru: nama saja ── */}
        <JudulGrup>Belum terdaftar</JudulGrup>
        <div
          className={cn(
            "rounded-lg ring-1 ring-inset transition-colors",
            pilih === "baru" ? "bg-sky-50 ring-2 ring-sky-500" : "bg-white ring-slate-200",
            galat && pilih === "baru" && "ring-rose-500",
          )}
        >
          <RadioGroupPrimitive.Item value="baru" className={cn(KARTU, "bg-transparent ring-0 hover:bg-transparent data-[state=checked]:bg-transparent data-[state=checked]:ring-0")}>
            <Avatar nama="" baru />
            <span className="min-w-0 flex-1">
              <span className="block text-xs font-semibold text-slate-900">Triase dulu, daftar menyusul</span>
              <span className="block text-[11px] text-slate-500">Pasien tidak ditemukan / belum punya No. RM — cukup nama lengkap.</span>
            </span>
            <Check aria-hidden="true" className="hidden size-3.5 shrink-0 text-sky-700 group-data-[state=checked]/ps:block" />
          </RadioGroupPrimitive.Item>
          {pilih === "baru" && (
            <div className="flex flex-col gap-1 px-2.5 pb-2.5">
              <label htmlFor={idNama} className="text-[11px] font-medium text-slate-700">
                Nama lengkap pasien <span aria-hidden="true" className="text-rose-600">*</span>
              </label>
              <Input
                ref={namaRef}
                id={idNama}
                value={namaBaru}
                onChange={(e) => { setNama(e.target.value); setNamaDiubah(true); lapor("baru", e.target.value); }}
                placeholder="Sesuai KTP bila ada, mis. BUDI SANTOSO"
                autoComplete="off"
                spellCheck={false}
                maxLength={120}
                aria-invalid={!!galat || undefined}
                aria-describedby={`${idNama}-ket`}
                className="h-8 bg-white md:text-xs"
              />
              <p id={`${idNama}-ket`} className={cn("text-[11px]", galat ? "font-medium text-rose-700" : "text-slate-500")}>
                {galat ?? `Minimal ${NAMA_MIN} huruf. Belum diketahui? Tulis ciri pengenal, mis. "TN. X LAKI-LAKI ±40 TH".`}
              </p>
            </div>
          )}
        </div>
      </RadioGroup>
    </div>
  );
}
