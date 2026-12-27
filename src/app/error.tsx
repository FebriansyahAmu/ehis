"use client";

import { RotateCcw, ServerCrash } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";

export default function HalamanGalat({ reset }: { reset: () => void }) {
  const router = useRouter();
  const [memuat, mulai] = useTransition();

  const cobaLagi = () =>
    mulai(() => {
      router.refresh();
      reset();
    });

  return (
    <main data-accent="emerald" className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-slate-50 p-6 text-center">
      <span className="flex size-11 items-center justify-center rounded-full bg-rose-50 text-rose-700">
        <ServerCrash aria-hidden="true" className="size-5" />
      </span>
      <div role="alert" className="max-w-sm space-y-1">
        <h1 className="text-base font-semibold text-slate-900">Halaman ini belum bisa dibuka</h1>
        <p className="text-sm text-slate-600">
          Ada gangguan saat memuatnya. Tunggu sebentar, lalu tekan Coba lagi. Anda tidak perlu masuk ulang.
        </p>
      </div>
      <Button size="xs" onClick={cobaLagi} disabled={memuat}>
        {memuat ? <Spinner aria-hidden="true" /> : <RotateCcw aria-hidden="true" />}
        Coba lagi
      </Button>
    </main>
  );
}
