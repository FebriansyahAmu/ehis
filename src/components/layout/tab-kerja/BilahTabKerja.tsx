"use client";

import { useEffect, useRef } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useSession } from "@/contexts/SessionContext";
import { catatAlamat, kunciAlamat, tabPengganti } from "@/lib/tab-kerja/aturanTab";
import { labelTab, perluBilahTab } from "@/lib/tab-kerja/labelTab";
import { bukaTab, tutupTab, useTabKerja } from "@/lib/tab-kerja/simpananTab";
import { ItemTab } from "./ItemTab";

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
  const tautan = useRef(new Map<string, HTMLAnchorElement>());

  const tabs = tersimpan.length > 0 ? tersimpan : catatAlamat([], alamat, 0);
  const kunciAktif = kunciAlamat(alamat);
  const idAktif = tabs.find((t) => kunciAktif !== null && t.kunci.includes(kunciAktif))?.id;
  const tampil = tabs.flatMap((tab) => {
    const label = labelTab(tab, can);
    return label ? [{ tab, label }] : [];
  });

  useEffect(() => bukaTab(alamat), [alamat]);

  const namaAktif = tampil.find((t) => t.tab.id === idAktif)?.label.utama;

  useEffect(() => {
    if (idAktif) tautan.current.get(idAktif)?.parentElement?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [idAktif, namaAktif]);

  if (!perluBilahTab(can)) return null;

  function tutup(id: string) {
    const ganti = tabPengganti(tampil.map((t) => t.tab), id);
    if (!ganti) return;
    tutupTab(id);
    tautan.current.get(ganti.id)?.focus();
    if (id === idAktif) router.push(ganti.url);
  }

  return (
    <nav aria-label="Tab kerja" className="no-print shrink-0 border-b border-slate-200 bg-white">
      <ul className="relative flex h-12 items-center gap-1 overflow-x-auto px-3 [scrollbar-width:none]">
        {tampil.map(({ tab, label }) => (
          <ItemTab
            key={tab.id}
            ref={(el) => {
              if (el) tautan.current.set(tab.id, el);
              else tautan.current.delete(tab.id);
            }}
            label={label}
            url={tab.url}
            aktif={tab.id === idAktif}
            onTutup={tampil.length > 1 ? () => tutup(tab.id) : null}
          />
        ))}
      </ul>
    </nav>
  );
}
