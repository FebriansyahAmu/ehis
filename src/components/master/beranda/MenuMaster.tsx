import { useId, useState } from "react";
import Link from "next/link";
import { useCan } from "@/components/auth/Can";
import { KepalaKartu, SaringKosong } from "@/components/bpjs/shared/daftarUi";
import { KARTU, KolomSaring } from "@/components/bpjs/shared/vclaimUi";
import { Card } from "@/components/ui/card";
import type { JumlahMaster, KunciJumlah } from "@/lib/master/beranda/jumlah";
import { masterNav, visibleNav } from "@/lib/navigation";
import { cn } from "@/lib/ui/utils";
import { angka } from "./labelMaster";
import { TAUTAN_BARIS } from "./tautanMaster";

const BERANDA = "/ehis-master";

const JUMLAH_HALAMAN: Readonly<Record<string, KunciJumlah>> = {
  "/ehis-master/ruangan": "ruangan",
  "/ehis-master/dokter": "dokter",
  "/ehis-master/jadwal-dokter": "jadwalDokter",
  "/ehis-master/pengguna": "akunAktif",
  "/ehis-master/katalog-obat": "obat",
  "/ehis-master/katalog-bmhp": "bmhp",
  "/ehis-master/katalog-tindakan": "tindakan",
  "/ehis-master/katalog-lab": "laboratorium",
  "/ehis-master/katalog-radiologi": "radiologi",
  "/ehis-master/icd": "icd",
  "/ehis-master/katalog-keperawatan": "keperawatan",
  "/ehis-master/skala-risiko": "skalaRisiko",
  "/ehis-master/skala-penyakit": "skalaPenyakit",
  "/ehis-master/kriteria-intensif": "kriteriaIntensif",
  "/ehis-master/triase-igd": "triase",
  "/ehis-master/asesmen-katalog": "asesmen",
  "/ehis-master/status-enum": "enumStatus",
  "/ehis-master/template-anamnesis": "templateAnamnesis",
  "/ehis-master/tarif": "paket",
};

export function MenuMaster({ jumlah }: { jumlah: JumlahMaster }) {
  const id = useId();
  const can = useCan();
  const [cari, setCari] = useState("");
  const kata = cari.trim().toLowerCase();
  const semua = visibleNav(masterNav, can).map((g) => ({ ...g, items: g.items.filter(({ href }) => href !== BERANDA) }));
  const grup = semua
    .map((g) => ({ ...g, items: g.label.toLowerCase().includes(kata) ? g.items : g.items.filter(({ label }) => label.toLowerCase().includes(kata)) }))
    .filter(({ items }) => items.length > 0);
  if (semua.every(({ items }) => items.length === 0)) return null;

  return (
    <Card className={KARTU}>
      <nav aria-labelledby={`${id}-judul`} className="@container flex flex-col gap-3 py-4">
        <KepalaKartu judulId={`${id}-judul`} judul="Semua data master" deskripsi="Halaman yang bisa Anda buka, dengan jumlah isinya">
          <KolomSaring id={`${id}-cari`} value={cari} onChange={setCari} label="Cari halaman master" placeholder="Cari halaman" />
        </KepalaKartu>
        {grup.length > 0 ? (
          <div className="gap-4 px-2 @xl:columns-2 @4xl:columns-3 @6xl:columns-4">
            {grup.map(({ label, items }) => (
              <div key={label} className="mb-3 break-inside-avoid">
                <h3 className="px-2 pb-0.5 text-[11px] font-medium text-muted-foreground">{label}</h3>
                <ul>
                  {items.map(({ href, label: nama, icon: Ikon }) => {
                    const n = jumlah[JUMLAH_HALAMAN[href]];
                    return (
                      <li key={href}>
                        <Link href={href} className={cn(TAUTAN_BARIS, "flex items-center gap-2.5 rounded-lg px-2 py-1.5 pointer-coarse:py-2.5")}>
                          <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-md bg-slate-100 text-slate-600 transition-colors group-hover:bg-emerald-100 group-hover:text-emerald-700">
                            <Ikon className="size-3.5" />
                          </span>
                          <span className="min-w-0 flex-1 truncate text-xs font-medium">{nama}</span>
                          {n !== undefined && <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">{angka(n)}</span>}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        ) : (
          <SaringKosong pesan={`Tidak ada halaman bernama "${cari.trim()}".`} onReset={() => setCari("")} />
        )}
      </nav>
    </Card>
  );
}
