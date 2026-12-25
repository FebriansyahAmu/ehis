"use client";

import { useState, useRef, useEffect } from "react";
import dynamic from "next/dynamic";
import {
  Bell,
  ChevronDown,
  LogOut,
  User,
  Settings,
  Menu,
} from "lucide-react";

import { useSidebar } from "@/contexts/SidebarContext";
import { useSession } from "@/contexts/SessionContext";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { sebutDraf, useDaftarDraf } from "@/lib/draf/simpananDraf";
import { toast } from "@/lib/ui/toastStore";
import { cn } from "@/lib/utils";
import type { ModuleKey } from "@/lib/navigation";
import ModuleSwitcher from "./ModuleSwitcher";
import GlobalSearch from "./GlobalSearch";

const KonfirmasiBuang = dynamic(() => import("@/components/shared/draf/KonfirmasiBuang").then((m) => m.KonfirmasiBuang));

/** Inisial dari namaTampil (abaikan gelar bertanda titik, mis. "dr.", "Sp.JP"). */
function initialsOf(name?: string): string {
  if (!name) return "?";
  const words = name
    .split(/\s+/)
    .filter((w) => w && !w.includes("."))
    .map((w) => w.replace(/[^\p{L}]/gu, ""))
    .filter(Boolean);
  if (!words.length) return "?";
  return (words[0][0] + (words[1]?.[0] ?? "")).toUpperCase();
}

const NOTIFS = [
  { msg: "Hasil lab pasien Joko Prasetyo tersedia", t: "5 menit lalu"  },
  { msg: "Ada 3 pasien menunggu di IGD",            t: "12 menit lalu" },
  { msg: "Stok obat amoxicillin hampir habis",      t: "1 jam lalu"    },
];

export default function Navbar({ activeModule }: { activeModule: ModuleKey }) {
  const { toggle } = useSidebar();
  const { session, logout } = useSession();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [notifOpen, setNotifOpen]       = useState(false);
  const [loggingOut, setLoggingOut]     = useState(false);
  const [tanyaBuang, setTanyaBuang]     = useState(false);
  const draf = useDaftarDraf();
  const dropdownRef = useRef<HTMLDivElement>(null);
  const notifRef    = useRef<HTMLDivElement>(null);

  const nama = session?.namaTampil ?? "Tamu";
  const peran = session?.roles[0] ?? "Belum masuk";

  async function handleLogout() {
    if (loggingOut) return;
    setTanyaBuang(false);
    setLoggingOut(true);
    try {
      await logout();
    } catch (e) {
      toast.error("Belum berhasil keluar", pesanGalat(e));
      setLoggingOut(false);
    }
  }

  useEffect(() => {
    function handler(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node))
        setDropdownOpen(false);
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

        {/* Avatar */}
        <div ref={dropdownRef} className="relative">
          <button
            onClick={() => setDropdownOpen((v) => !v)}
            className="flex items-center gap-2 rounded-lg px-2 py-1.5 transition hover:bg-slate-100"
            aria-label="Menu pengguna"
            aria-expanded={dropdownOpen}
            aria-haspopup="menu"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-teal-600 text-xs font-bold text-white">
              {initialsOf(session?.namaTampil)}
            </span>
            <span className="hidden max-w-40 truncate text-sm font-medium text-slate-700 sm:block">
              {nama}
            </span>
            <ChevronDown
              size={13}
              className={cn(
                "text-slate-400 transition-transform duration-200",
                dropdownOpen && "rotate-180",
              )}
            />
          </button>

          {dropdownOpen && (
            <div
              role="menu"
              className="animate-fade-in absolute right-0 top-full z-50 mt-2 w-52 rounded-xl border border-slate-200 bg-white p-1 shadow-xl"
            >
              <div className="px-3 py-2.5">
                <p className="truncate text-sm font-semibold text-slate-800">{nama}</p>
                <p className="text-xs text-slate-400">{peran} · EHIS</p>
              </div>
              <hr className="border-slate-100" />
              {[
                { icon: User,     label: "Profil Saya" },
                { icon: Settings, label: "Pengaturan"  },
              ].map(({ icon: Icon, label }) => (
                <button
                  key={label}
                  role="menuitem"
                  className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-slate-600 transition hover:bg-slate-50"
                >
                  <Icon size={14} className="text-slate-400" />
                  {label}
                </button>
              ))}
              <hr className="border-slate-100" />
              <button
                role="menuitem"
                onClick={() => (draf.length > 0 ? setTanyaBuang(true) : void handleLogout())}
                disabled={loggingOut}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm text-rose-600 transition hover:bg-rose-50 disabled:opacity-60"
              >
                <LogOut size={14} />
                {loggingOut ? "Keluar…" : "Keluar"}
              </button>
            </div>
          )}
        </div>
      </div>
      {tanyaBuang && draf.length > 0 && (
        <KonfirmasiBuang
          judul="Keluar dari EHIS?"
          isian={draf.map(sebutDraf)}
          labelBuang="Buang isian dan keluar"
          onBuang={() => void handleLogout()}
          onBatal={() => setTanyaBuang(false)}
        />
      )}
    </header>
  );
}
