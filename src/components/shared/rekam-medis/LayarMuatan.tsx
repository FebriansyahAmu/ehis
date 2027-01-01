"use client";

import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, FileX2 } from "lucide-react";
import { LayarMemuat } from "@/components/layout/LayarMemuat";
import { GalatSederhana } from "@/components/shared/GalatMuat";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty";

export interface AsalLayar {
  href: string;
  label: string;
}

export function TombolKembali({ href, label }: AsalLayar) {
  return (
    <Button asChild variant="outline" size="xs">
      <Link href={href}>
        <ArrowLeft aria-hidden="true" />
        {label}
      </Link>
    </Button>
  );
}

export function LayarMuatan<T>({ nama, asal, isi, galat, onUlang, children }: {
  nama: string;
  asal: AsalLayar;
  isi: T | null | undefined;
  galat: string | null;
  onUlang: () => void;
  children: (isi: T) => ReactNode;
}) {
  if (isi === undefined) {
    if (!galat) return <LayarMemuat label={`Memuat ${nama.toLowerCase()}`} />;
    return (
      <div className="mx-auto flex w-full max-w-sm flex-1 flex-col items-start justify-center gap-3 p-6">
        <GalatSederhana judul={`${nama} gagal dimuat`} pesan={galat} onUlang={onUlang} className="w-full" />
        <TombolKembali {...asal} />
      </div>
    );
  }

  if (isi === null) {
    return (
      <Empty className="flex-1">
        <EmptyHeader>
          <EmptyMedia variant="icon"><FileX2 aria-hidden="true" /></EmptyMedia>
          <EmptyTitle className="text-sm">{nama} tidak ditemukan</EmptyTitle>
        </EmptyHeader>
        <EmptyContent><TombolKembali {...asal} /></EmptyContent>
      </Empty>
    );
  }

  return (
    <>
      {galat && (
        <GalatSederhana
          judul="Gagal memperbarui, yang tampil adalah data terakhir"
          pesan={galat}
          onUlang={onUlang}
          className="m-3 w-auto shrink-0"
        />
      )}
      {children(isi)}
    </>
  );
}
