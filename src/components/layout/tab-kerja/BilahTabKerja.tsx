"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useSession } from "@/contexts/SessionContext";
import { sebutDraf, useDaftarDraf } from "@/lib/draf/simpananDraf";
import { catatAlamat, kunciAlamat, tabPengganti, type TabKerja } from "@/lib/tab-kerja/aturanTab";
import { labelTab, perluBilahTab } from "@/lib/tab-kerja/labelTab";
import { bukaTab, tutupTab, useTabKerja } from "@/lib/tab-kerja/simpananTab";
import { ItemTab } from "./ItemTab";

const TAB_ANTREAN = "modul:antrian";
const PAPAN_ANTREAN = "/ehis-antrian/antrean";

const MenungguLoket = dynamic(() => import("./MenungguLoket").then((m) => m.MenungguLoket));
const KonfirmasiBuang = dynamic(() => import("@/components/shared/draf/KonfirmasiBuang").then((m) => m.KonfirmasiBuang));

function useAlamat(): string {
  const pathname = usePathname();
  const param = useSearchParams().toString();
  return param ? `${pathname}?${param}` : pathname;
}

export function BilahTabKerja() {
  const { can } = useSession();
  const router = useRouter();
  const alamat = useAlamat();
  const tersimpan = useTabKerja();
  const draf = useDaftarDraf();
  const [ditanya, setDitanya] = useState<string | null>(null);
  const tautan = useRef(new Map<string, HTMLAnchorElement>());
  const pengganti = useRef("");
  const fokusPengganti = () => tautan.current.get(pengganti.current)?.focus();

  const tabs = tersimpan.length > 0 ? tersimpan : catatAlamat([], alamat, 0);
  const kunciAktif = kunciAlamat(alamat);
  const idAktif = tabs.find((t) => kunciAktif !== null && t.kunci.includes(kunciAktif))?.id;
  const tampil = tabs.flatMap((tab) => {
    const label = labelTab(tab, can);
    return label ? [{ tab, label, draf: draf.filter((d) => tab.kunci.includes(d.tab)) }] : [];
  });
  const hitungLoket = can("antrean.loket", "read") && !alamat.startsWith(PAPAN_ANTREAN);
  const konfirmasi = tampil.find((t) => t.tab.id === ditanya);

  useEffect(() => bukaTab(alamat), [alamat]);

  const namaAktif = tampil.find((t) => t.tab.id === idAktif)?.label.utama;

  useEffect(() => {
    if (idAktif) tautan.current.get(idAktif)?.parentElement?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [idAktif, namaAktif]);

  if (!perluBilahTab(can)) return null;

  function tutup(tab: TabKerja) {
    setDitanya(null);
    const ganti = tabPengganti(tampil.map((t) => t.tab), tab.id);
    if (!ganti) return;
    tutupTab(tab);
    pengganti.current = ganti.id;
    fokusPengganti();
    if (tab.id === idAktif) router.push(ganti.url);
  }

  return (
    <nav aria-label="Tab kerja" className="no-print shrink-0 border-b border-slate-200 bg-white">
      <ul className="relative flex h-12 items-center gap-1 overflow-x-auto px-3 [scrollbar-width:none]">
        {tampil.map(({ tab, label, draf: belumDisimpan }) => (
          <ItemTab
            key={tab.id}
            ref={(el) => {
              if (el) tautan.current.set(tab.id, el);
              else tautan.current.delete(tab.id);
            }}
            label={label}
            url={tab.url}
            aktif={tab.id === idAktif}
            berdraf={belumDisimpan.length > 0}
            lencana={hitungLoket && tab.id === TAB_ANTREAN && <MenungguLoket />}
            onTutup={tampil.length > 1 ? () => (belumDisimpan.length > 0 ? setDitanya(tab.id) : tutup(tab)) : null}
          />
        ))}
      </ul>
      {konfirmasi && konfirmasi.draf.length > 0 && (
        <KonfirmasiBuang
          judul={`Tutup tab ${konfirmasi.label.utama}?`}
          isian={konfirmasi.draf.map((d) => (konfirmasi.tab.pasien ? d.nama : sebutDraf(d)))}
          labelBuang="Buang isian dan tutup"
          onBuang={() => tutup(konfirmasi.tab)}
          onBatal={() => setDitanya(null)}
          onSesudahBuang={fokusPengganti}
        />
      )}
    </nav>
  );
}
