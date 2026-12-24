"use client";

// Pratinjau pasien (Sheet kanan) dari daftar Pasien — verifikasi identitas cepat di loket sebelum
// membuka dasbor: status kunjungan aktif, alergi (disorot), identitas, kontak & alamat, penjamin,
// kontak darurat, dan 5 kunjungan terakhir.
// • Data baris daftar tampil seketika; detail segar dimuat dari GET /patients/:id (tercatat di log
//   akses rekam medis — identitas pasien) + GET /kunjungan?patientId=.
// • Pasien terakhir disimpan selama animasi tutup agar judul Sheet tak hilang mendadak.
// Komponen shadcn: Sheet · Button · Badge (BadgeNada) · Skeleton · Alert (GalatSederhana).

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { AlertTriangle, ArrowRight, CalendarClock, Mail, Phone } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { BadgeNada } from "@/components/bpjs/shared/vclaimUi";
import CopyValueButton from "@/components/shared/CopyValueButton";
import { GalatSederhana, pesanGalat } from "@/components/shared/GalatMuat";
import { getPatient, type PatientDTO, type PatientListItemDTO } from "@/lib/api/patients";
import { listKunjungan, type KunjunganListItemDTO } from "@/lib/api/kunjungan";
import { kelengkapanPasien } from "@/lib/pasien/kelengkapan";
import { cn } from "@/lib/ui/utils";
import { SENTUH } from "@/components/registration/pasien-baru/pasienBaruShared";
import { AvatarPasien, PenandaPasien } from "./TabelPasien";
import {
  GOL_DARAH,
  PENJAMIN,
  STATUS_KAWIN,
  UNIT,
  alamatRingkas,
  fmtTanggalKalender,
  hrefKunjungan,
  hrefPasien,
  labelUmur,
  namaTampil,
  perluDilengkapi,
  statusKunjungan,
  waktuRelatif,
} from "./pasienListShared";

const NADA_ALERGI: Record<string, string> = {
  Berat: "bg-rose-100 text-rose-900",
  Sedang: "bg-amber-100 text-amber-900",
  Ringan: "bg-white text-rose-900",
};
const TAUTAN = "rounded-sm outline-none hover:text-emerald-800 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600";

export default function PratinjauPasien({ pasien, onTutup }: { pasien: PatientListItemDTO | null; onTutup: () => void }) {
  const [terakhir, setTerakhir] = useState(pasien);
  if (pasien && pasien !== terakhir) setTerakhir(pasien);
  const p = pasien ?? terakhir;

  return (
    <Sheet open={!!pasien} onOpenChange={(o) => !o && onTutup()}>
      <SheetContent data-accent="emerald" className="w-full gap-0 border-0 p-0 text-foreground sm:max-w-lg">
        {p ? (
          <IsiPratinjau key={p.id} awal={p} onTutup={onTutup} />
        ) : (
          <SheetHeader className="sr-only">
            <SheetTitle>Pratinjau pasien</SheetTitle>
            <SheetDescription>Tidak ada pasien dipilih</SheetDescription>
          </SheetHeader>
        )}
      </SheetContent>
    </Sheet>
  );
}

function IsiPratinjau({ awal, onTutup }: { awal: PatientListItemDTO; onTutup: () => void }) {
  const [detail, setDetail] = useState<PatientDTO>(awal);
  const [kunjungan, setKunjungan] = useState<KunjunganListItemDTO[] | null>(null);
  const [galatKunjungan, setGalatKunjungan] = useState<string | null>(null);
  const [ulang, setUlang] = useState(0);

  useEffect(() => {
    const ac = new AbortController();
    Promise.allSettled([getPatient(awal.id, ac.signal), listKunjungan({ patientId: awal.id, limit: 5 }, ac.signal)]).then(([pr, kr]) => {
      if (ac.signal.aborted) return;
      if (pr.status === "fulfilled") setDetail(pr.value);
      if (kr.status === "fulfilled") {
        setKunjungan(kr.value.items);
        setGalatKunjungan(null);
      } else {
        setGalatKunjungan(pesanGalat(kr.reason));
      }
    });
    return () => ac.abort();
  }, [awal.id, ulang]);

  const p = detail;
  const sekarang = new Date();
  const aktif = kunjungan?.find((k) => statusKunjungan(k.status, k.statusAntrean === "Booked").aktif) ?? null;
  const ktp = p.alamat.find((a) => a.jenis === "KTP") ?? p.alamat[0];
  const domisili = p.alamat.find((a) => a.jenis === "Domisili");
  const { belumDiisi } = kelengkapanPasien(p);
  const kekurangan = belumDiisi.length > 0 ? `Belum diisi: ${belumDiisi.join(", ")}.` : "Data pasien masih draf.";
  const darah = p.golonganDarah ? `${GOL_DARAH[p.golonganDarah] ?? p.golonganDarah}${p.rhesus === "Positif" ? "+" : p.rhesus === "Negatif" ? "−" : ""}` : null;

  return (
    <>
      <SheetHeader className="gap-2 border-b border-slate-100 px-5 py-4 text-left">
        <div className="flex items-start gap-3 pr-8">
          <AvatarPasien p={p} besar />
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <SheetTitle className="text-sm/snug font-semibold">{namaTampil(p)}</SheetTitle>
            <div className="flex flex-wrap items-center gap-x-1">
              <SheetDescription className="text-xs text-muted-foreground tabular-nums">
                RM {p.noRm} · {p.gender === "P" ? "Perempuan" : "Laki-laki"} · {labelUmur(p, sekarang)}
              </SheetDescription>
              <CopyValueButton value={p.noRm} label="No. RM" />
            </div>
            <PenandaPasien p={p} />
          </div>
        </div>
      </SheetHeader>

      <div className="relative flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-5 py-4">
        {aktif && (
          <div role="note" className="flex items-start gap-2.5 rounded-xl bg-emerald-50 px-3 py-2.5 text-emerald-950">
            <CalendarClock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-emerald-700" />
            <div className="flex min-w-0 flex-1 flex-col gap-0.5 text-xs">
              <p className="font-semibold">
                {statusKunjungan(aktif.status, false).label} — {UNIT[aktif.unit] ?? aktif.unit}
                {aktif.poli ? ` · ${aktif.poli}` : ""}
              </p>
              <p className="text-[11px] text-emerald-900/80 tabular-nums">
                {aktif.noKunjungan} · sejak <time dateTime={aktif.waktuKunjungan}>{waktuRelatif(aktif.waktuKunjungan, sekarang)}</time>. Cek
                sebelum mendaftarkan kunjungan baru.
              </p>
            </div>
            <Button asChild variant="secondary" size="xs" className={cn("shrink-0 bg-white", SENTUH)}>
              <Link href={hrefKunjungan(p.id, aktif.id)}>Buka kunjungan</Link>
            </Button>
          </div>
        )}
        {perluDilengkapi(p) && (
          <div role="note" className="flex items-start gap-2.5 rounded-xl bg-amber-50 px-3 py-2.5 text-xs text-amber-950">
            <AlertTriangle aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-amber-700" />
            <p>
              {p.isAnonim
                ? "Pasien tak dikenal — identitas sementara. Lengkapi atau gabungkan saat identitas diketahui."
                : `${kekurangan} Lengkapi di dasbor pasien sebelum pelayanan.`}
              {p.catatanIdentitas && <span className="mt-1 block text-amber-900/80">Ciri: {p.catatanIdentitas}</span>}
            </p>
          </div>
        )}

        <Bagian judul="Alergi">
          {p.alergiAwal.length > 0 ? (
            <div className="flex flex-col gap-2 rounded-xl bg-rose-50 p-3">
              <p className="flex items-center gap-1.5 text-[11px] font-medium text-rose-900">
                <AlertTriangle aria-hidden="true" className="size-3.5" />
                {p.alergiAwal.length} alergi tercatat saat registrasi
              </p>
              <ul className="flex flex-wrap gap-1.5">
                {p.alergiAwal.map((a) => (
                  <li key={a.nama} className={cn("rounded-lg px-2 py-1 text-[11px]", NADA_ALERGI[a.tingkat ?? ""] ?? "bg-white text-rose-900")}>
                    <span className="font-semibold">{a.nama}</span>
                    {a.reaksi && <span> · {a.reaksi}</span>}
                    {a.tingkat && <span className="ml-1 font-medium">({a.tingkat})</span>}
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">Tidak ada alergi tercatat saat registrasi.</p>
          )}
        </Bagian>

        <Bagian judul="Identitas">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5">
            <Info label={p.isWna ? "Paspor / NIK" : "NIK"} nilai={p.nikMasked ?? (p.isWna ? "Paspor (tersimpan terenkripsi)" : null)} angka />
            <Info label="Tempat, tanggal lahir" nilai={[p.tempatLahir, fmtTanggalKalender(p.tanggalLahir)].filter(Boolean).join(", ")} angka />
            <Info label="Nama ibu kandung" nilai={p.namaIbu} />
            <Info label="Golongan darah" nilai={darah} />
            <Info label="Status perkawinan" nilai={p.statusPerkawinan ? (STATUS_KAWIN[p.statusPerkawinan] ?? p.statusPerkawinan) : null} />
            <Info label="Agama" nilai={p.agama} />
            <Info label="Pekerjaan" nilai={p.pekerjaan} />
            <Info label="Kewarganegaraan" nilai={p.kewarganegaraan} />
          </dl>
        </Bagian>

        <Bagian judul="Kontak & alamat">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5">
            <Info
              label="No. HP"
              nilai={
                p.noHp ? (
                  <a href={`tel:${p.noHp.replace(/[^\d+]/g, "")}`} className={cn(TAUTAN, "inline-flex items-center gap-1 tabular-nums")}>
                    <Phone aria-hidden="true" className="size-3" />
                    {p.noHp}
                  </a>
                ) : null
              }
            />
            <Info
              label="Email"
              nilai={
                p.email ? (
                  <a href={`mailto:${p.email}`} className={cn(TAUTAN, "inline-flex min-w-0 items-center gap-1 break-all")}>
                    <Mail aria-hidden="true" className="size-3 shrink-0" />
                    {p.email}
                  </a>
                ) : null
              }
            />
            <Info label="Alamat KTP" nilai={alamatRingkas(ktp) || null} lebar />
            {domisili && <Info label="Alamat domisili" nilai={alamatRingkas(domisili) || null} lebar />}
          </dl>
        </Bagian>

        <Bagian judul="Penjamin">
          {p.penjamin.length === 0 ? (
            <p className="text-xs text-muted-foreground">Umum / mandiri — belum ada penjamin tercatat.</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {p.penjamin.map((j) => {
                const info = PENJAMIN[j.tipe] ?? { label: j.tipe, tone: "slate" as const };
                return (
                  <li key={j.id} className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl bg-slate-50 px-3 py-2 text-xs">
                    <BadgeNada tone={info.tone}>{info.label}</BadgeNada>
                    <span className="min-w-0 flex-1 truncate">{j.nama}</span>
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {[j.nomorMasked, j.kelas ? `Kelas ${j.kelas}` : null, j.noPolis ? `Polis ${j.noPolis}` : null].filter(Boolean).join(" · ")}
                    </span>
                    {j.isPrimer && p.penjamin.length > 1 && <BadgeNada tone="emerald">Utama</BadgeNada>}
                  </li>
                );
              })}
            </ul>
          )}
        </Bagian>

        <Bagian judul="Kontak darurat">
          {p.kontakDarurat.length === 0 ? (
            <p className="text-xs text-muted-foreground">Belum ada kontak darurat.</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {p.kontakDarurat.map((k, i) => (
                <li key={`${k.nama}-${i}`} className="flex flex-wrap items-center gap-x-2 rounded-xl bg-slate-50 px-3 py-2 text-xs">
                  <span className="font-medium">{k.nama}</span>
                  <span className="text-muted-foreground">{k.hubungan}</span>
                  <a href={`tel:${k.noHp.replace(/[^\d+]/g, "")}`} className={cn(TAUTAN, "ml-auto tabular-nums")}>
                    {k.noHp}
                    <span className="sr-only">, telepon {k.nama}</span>
                  </a>
                </li>
              ))}
            </ul>
          )}
        </Bagian>

        <Bagian judul="Kunjungan terakhir">
          {galatKunjungan ? (
            <GalatSederhana judul="Riwayat kunjungan gagal dimuat" pesan={galatKunjungan} onUlang={() => setUlang((n) => n + 1)} />
          ) : kunjungan === null ? (
            <div aria-hidden="true" className="flex flex-col gap-1.5">
              <Skeleton className="h-11 rounded-xl" />
              <Skeleton className="h-11 rounded-xl" />
            </div>
          ) : kunjungan.length === 0 ? (
            <p className="text-xs text-muted-foreground">Belum pernah berkunjung.</p>
          ) : (
            <ul className="flex flex-col gap-1.5">
              {kunjungan.map((k) => {
                const st = statusKunjungan(k.status, k.statusAntrean === "Booked");
                return (
                  <li key={k.id}>
                    <Link
                      href={hrefKunjungan(p.id, k.id)}
                      className="flex items-center gap-3 rounded-xl bg-slate-50 px-3 py-2 text-xs outline-none transition-colors hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-emerald-600"
                    >
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate font-medium">
                          {UNIT[k.unit] ?? k.unit}
                          {k.poli ? ` · ${k.poli}` : ""}
                        </span>
                        <span className="text-[11px] text-muted-foreground tabular-nums">
                          {k.noKunjungan} · <time dateTime={k.waktuKunjungan}>{waktuRelatif(k.waktuKunjungan, sekarang)}</time>
                        </span>
                      </span>
                      <BadgeNada tone={st.tone} titik>
                        {st.label}
                      </BadgeNada>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Bagian>
      </div>

      <SheetFooter className="flex-row items-center justify-end gap-2 border-t border-slate-100 px-5 py-3">
        <Button type="button" variant="ghost" size="xs" onClick={onTutup} className={cn("mr-auto", SENTUH)}>
          Tutup
        </Button>
        <Button asChild size="xs" className={SENTUH}>
          <Link href={hrefPasien(p.id)}>
            Buka dasbor pasien
            <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </SheetFooter>
    </>
  );
}

function Bagian({ judul, children }: { judul: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-xs font-semibold">{judul}</h3>
      {children}
    </section>
  );
}

function Info({ label, nilai, angka = false, lebar = false }: { label: string; nilai: ReactNode; angka?: boolean; lebar?: boolean }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-0.5", lebar && "col-span-2")}>
      <dt className="text-[11px] text-muted-foreground">{label}</dt>
      <dd className={cn("text-xs wrap-break-word", angka && "tabular-nums", !nilai && "text-muted-foreground")}>{nilai || "—"}</dd>
    </div>
  );
}
