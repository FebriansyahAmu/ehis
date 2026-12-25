"use client";

import { useEffect, useId, useRef, type FormEvent, type ReactNode } from "react";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/ui/utils";

interface Props {
  label: string;
  placeholder: string;
  petunjuk: string;
  perhatian?: boolean;
  nilai: string;
  onUbah: (nilai: string) => void;
  onCari: () => void;
  mencari: boolean;
  tanda?: ReactNode;
}

const SEDANG_MENGISI = "input, textarea, select, [contenteditable='true']";

export function KolomCari({ label, placeholder, petunjuk, perhatian = false, nilai, onUbah, onCari, mencari, tanda }: Props) {
  const id = useId();
  const kolom = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const fokuskan = (e: KeyboardEvent) => {
      if (e.key !== "/" || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return;
      const sasaran = e.target instanceof HTMLElement ? e.target : null;
      if (sasaran?.closest(SEDANG_MENGISI) || document.querySelector("[role='dialog']")) return;
      e.preventDefault();
      kolom.current?.focus();
    };
    document.addEventListener("keydown", fokuskan);
    return () => document.removeEventListener("keydown", fokuskan);
  }, []);

  function kirim(e: FormEvent) {
    e.preventDefault();
    onCari();
  }

  return (
    <form onSubmit={kirim} className="flex flex-col gap-1">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <div className="relative">
        <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          ref={kolom}
          id={id}
          type="search"
          value={nilai}
          onChange={(e) => onUbah(e.target.value)}
          placeholder={placeholder}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          spellCheck={false}
          enterKeyHint="search"
          aria-describedby={`${id}-petunjuk`}
          className="h-10 rounded-xl border-0 bg-slate-100 pr-24 pl-9 text-sm shadow-none placeholder:text-muted-foreground/70 focus-visible:bg-white focus-visible:ring-ring/40 md:text-sm [&::-webkit-search-cancel-button]:appearance-none"
        />
        <span className="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1">
          {tanda}
          {mencari && <Spinner aria-hidden="true" className="size-3.5 text-muted-foreground" />}
          {nilai && (
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              onClick={() => {
                onUbah("");
                kolom.current?.focus();
              }}
              aria-label="Kosongkan pencarian"
              className="relative pointer-coarse:before:absolute pointer-coarse:before:-inset-2.5"
            >
              <X aria-hidden="true" />
            </Button>
          )}
        </span>
      </div>
      <p id={`${id}-petunjuk`} className={cn("text-[11px]", perhatian ? "text-amber-800" : "text-muted-foreground")}>
        {petunjuk}
      </p>
    </form>
  );
}
