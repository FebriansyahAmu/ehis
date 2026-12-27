import Link from "next/link";
import { BookText, Building2, Pill, Stethoscope, TestTube, Users, type LucideIcon } from "lucide-react";
import type { JumlahMaster } from "@/lib/master/beranda/jumlah";
import { cn } from "@/lib/ui/utils";
import { angka } from "./labelMaster";
import { useBolehBuka } from "./tautanMaster";

const NADA = {
  orang: "bg-sky-100 text-sky-700",
  tempat: "bg-slate-100 text-slate-600",
  katalog: "bg-emerald-100 text-emerald-700",
} as const;

interface Ubin {
  label: string;
  ikon: LucideIcon;
  nada: keyof typeof NADA;
  href: string;
  nilai: number;
  ket: string;
}

const jumlahkan = (...bagian: (number | undefined)[]): number => bagian.reduce<number>((total, n) => total + (n ?? 0), 0);

function daftarUbin(j: JumlahMaster): Ubin[] {
  return [
    {
      label: "Dokter aktif", ikon: Stethoscope, nada: "orang", href: "/ehis-master/dokter",
      nilai: jumlahkan(j.dokterAktif), ket: `${angka(jumlahkan(j.jadwalDokter))} jadwal praktik`,
    },
    {
      label: "Akun aktif", ikon: Users, nada: "orang", href: "/ehis-master/pengguna",
      nilai: jumlahkan(j.akunAktif), ket: j.pegawai === undefined ? "Bisa masuk ke sistem" : `dari ${angka(j.pegawai)} pegawai`,
    },
    {
      label: "Ruangan", ikon: Building2, nada: "tempat", href: "/ehis-master/ruangan",
      nilai: jumlahkan(j.ruangan), ket: `${angka(jumlahkan(j.tempatTidur))} tempat tidur`,
    },
    {
      label: "Obat dan BMHP", ikon: Pill, nada: "katalog", href: "/ehis-master/katalog-obat",
      nilai: jumlahkan(j.obat, j.bmhp), ket: `${angka(jumlahkan(j.obat))} obat, ${angka(jumlahkan(j.bmhp))} BMHP`,
    },
    {
      label: "Layanan", ikon: TestTube, nada: "katalog", href: "/ehis-master/katalog-tindakan",
      nilai: jumlahkan(j.tindakan, j.laboratorium, j.radiologi),
      ket: `${angka(jumlahkan(j.tindakan))} tindakan, ${angka(jumlahkan(j.laboratorium))} lab, ${angka(jumlahkan(j.radiologi))} radiologi`,
    },
    {
      label: "Kode ICD", ikon: BookText, nada: "katalog", href: "/ehis-master/icd",
      nilai: jumlahkan(j.icd), ket: "Diagnosa dan prosedur",
    },
  ];
}

export function RingkasanMaster({ jumlah }: { jumlah: JumlahMaster }) {
  const bolehBuka = useBolehBuka();
  const ubin = daftarUbin(jumlah).filter(({ href }) => bolehBuka(href));
  if (ubin.length === 0) return null;

  return (
    <section aria-label="Jumlah data master" className="@container">
      <ul className={cn("grid auto-rows-fr grid-cols-2 gap-2", ubin.length > 2 && "@lg:grid-cols-3")}>
        {ubin.map(({ label, ikon: Ikon, nada, href, nilai, ket }) => (
          <li key={href}>
            <Link
              href={href}
              className="flex h-full flex-col rounded-xl bg-white p-3 shadow-xs ring-1 ring-transparent transition-colors ring-inset outline-none hover:bg-slate-50 hover:ring-slate-200 focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex items-center gap-2">
                <span aria-hidden="true" className={cn("flex size-6 shrink-0 items-center justify-center rounded-md", NADA[nada])}>
                  <Ikon className="size-3.5" />
                </span>
                <span className="truncate text-[11px] font-medium text-muted-foreground">{label}</span>
              </span>
              <span className="mt-2 block text-xl/tight font-semibold tracking-tight tabular-nums">{angka(nilai)}</span>
              <span className="mt-0.5 block text-[11px] text-muted-foreground tabular-nums">{ket}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
