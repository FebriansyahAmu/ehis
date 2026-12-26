"use client";

import { useState, useRef, useEffect } from "react";
import { Bell, Menu } from "lucide-react";

import { useSidebar } from "@/contexts/SidebarContext";
import type { ModuleKey } from "@/lib/navigation";
import ModuleSwitcher from "./ModuleSwitcher";
import GlobalSearch from "./GlobalSearch";
import { MenuAkun } from "./akun/MenuAkun";

const NOTIFS = [
  { msg: "Hasil lab pasien Joko Prasetyo tersedia", t: "5 menit lalu"  },
  { msg: "Ada 3 pasien menunggu di IGD",            t: "12 menit lalu" },
  { msg: "Stok obat amoxicillin hampir habis",      t: "1 jam lalu"    },
];

export default function Navbar({ activeModule }: { activeModule: ModuleKey }) {
  const { toggle } = useSidebar();
  const [notifOpen, setNotifOpen]       = useState(false);
  const notifRef    = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node))
        setNotifOpen(false);
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  return (
    <header
      className="relative z-30 grid h-14 shrink-0 grid-cols-[1fr_minmax(0,480px)_1fr] items-center gap-4 border-b border-slate-200 bg-white px-5"
      role="banner"
    >
      {/* Left — hamburger + module switcher */}
      <div className="flex items-center gap-1">
        <button
          onClick={toggle}
          className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 lg:hidden"
          aria-label="Buka menu"
        >
          <Menu size={18} />
        </button>
        <ModuleSwitcher active={activeModule} />
      </div>

      {/* Center — search pasien */}
      <div className="flex justify-center">
        <GlobalSearch />
      </div>

      {/* Right — bell + avatar */}
      <div className="flex items-center justify-end gap-1">
        {/* Bell */}
        <div ref={notifRef} className="relative">
          <button
            onClick={() => setNotifOpen((v) => !v)}
            className="relative rounded-lg p-2 text-slate-500 transition hover:bg-slate-100"
            aria-label="Notifikasi"
            aria-expanded={notifOpen}
          >
            <Bell size={17} />
            <span
              className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-rose-500"
              aria-hidden="true"
            />
          </button>

          {notifOpen && (
            <div className="animate-fade-in absolute right-0 top-full z-50 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
              <p className="px-3 py-2 text-[10px] font-semibold uppercase tracking-widest text-slate-400">
                Notifikasi
              </p>
              {NOTIFS.map((n, i) => (
                <button
                  key={i}
                  className="flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left transition hover:bg-slate-50"
                >
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-500" />
                  <div className="min-w-0">
                    <p className="text-sm text-slate-700">{n.msg}</p>
                    <p className="text-xs text-slate-400">{n.t}</p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <span className="mx-1 h-5 w-px bg-slate-200" aria-hidden="true" />

        <MenuAkun />
      </div>
    </header>
  );
}
