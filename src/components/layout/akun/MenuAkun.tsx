"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { ChevronDown, KeyRound, LogOut } from "lucide-react";
import { pesanGalat } from "@/components/shared/GalatMuat";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSession } from "@/contexts/SessionContext";
import { sebutDraf, useDaftarDraf } from "@/lib/draf/simpananDraf";
import { toast } from "@/lib/ui/toastStore";

const KonfirmasiBuang = dynamic(() => import("@/components/shared/draf/KonfirmasiBuang").then((m) => m.KonfirmasiBuang));
const DialogPin = dynamic(() => import("./DialogPin").then((m) => m.DialogPin), { ssr: false });

function inisial(nama?: string): string {
  const kata = (nama ?? "").split(/\s+/).filter((k) => k && !k.includes(".")).map((k) => k.replace(/[^\p{L}]/gu, "")).filter(Boolean);
  return kata.length > 0 ? (kata[0][0] + (kata[1]?.[0] ?? "")).toUpperCase() : "?";
}

export function MenuAkun() {
  const { session, logout } = useSession();
  const draf = useDaftarDraf();
  const [keluar, setKeluar] = useState(false);
  const [tanyaBuang, setTanyaBuang] = useState(false);
  const [aturPin, setAturPin] = useState(false);
  const nama = session?.namaTampil ?? "Tamu";

  async function akhiri() {
    if (keluar) return;
    setTanyaBuang(false);
    setKeluar(true);
    try {
      await logout();
    } catch (e) {
      toast.error("Belum berhasil keluar", pesanGalat(e));
      setKeluar(false);
    }
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" aria-label={`Menu akun ${nama}`} className="group h-auto gap-2 rounded-lg px-2 py-1.5 font-normal hover:bg-slate-100">
            <span aria-hidden="true" className="flex size-7 items-center justify-center rounded-full bg-teal-700 text-xs font-bold text-white">
              {inisial(session?.namaTampil)}
            </span>
            <span className="hidden max-w-40 truncate text-sm font-medium text-slate-700 sm:block">{nama}</span>
            <ChevronDown aria-hidden="true" className="size-3.5 text-slate-500 transition-transform duration-200 group-data-[state=open]:rotate-180 motion-reduce:transition-none" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" data-accent="emerald" className="w-52">
          <DropdownMenuLabel>
            <span className="block truncate text-sm text-slate-900">{nama}</span>
            <span className="block text-xs font-normal text-slate-600">{session?.roles[0] ?? "Belum masuk"}</span>
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          {session && (
            <DropdownMenuItem onSelect={() => setAturPin(true)}>
              <KeyRound aria-hidden="true" />PIN konfirmasi
            </DropdownMenuItem>
          )}
          <DropdownMenuItem variant="destructive" disabled={keluar} onSelect={() => (draf.length > 0 ? setTanyaBuang(true) : void akhiri())}>
            <LogOut aria-hidden="true" />{keluar ? "Keluar…" : "Keluar"}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {aturPin && <DialogPin onTutup={() => setAturPin(false)} />}
      {tanyaBuang && draf.length > 0 && (
        <KonfirmasiBuang
          judul="Keluar dari EHIS?"
          isian={draf.map(sebutDraf)}
          labelBuang="Buang isian dan keluar"
          onBuang={() => void akhiri()}
          onBatal={() => setTanyaBuang(false)}
        />
      )}
    </>
  );
}
