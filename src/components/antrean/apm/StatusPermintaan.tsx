import { CircleAlert } from "lucide-react";
import { Spinner } from "@/components/ui/spinner";

export function PesanGalat({ pesan }: { pesan: string | undefined }) {
  return (
    <div role="alert" className="shrink-0">
      {pesan && (
        <p className="border-b border-rose-200 bg-rose-50 px-6 py-4 text-lg leading-snug font-medium text-rose-900">
          <span className="mx-auto flex max-w-5xl items-start gap-3">
            <CircleAlert className="mt-0.5 size-6 shrink-0 text-rose-700" aria-hidden />
            {pesan}
          </span>
        </p>
      )}
    </div>
  );
}

export function Memproses({ aktif }: { aktif: boolean }) {
  return (
    <div role="status" className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
      {aktif && (
        <p className="flex animate-in items-center gap-3 rounded-2xl bg-foreground px-6 py-4 text-lg font-medium text-background shadow-lg delay-200 fill-mode-both fade-in-0">
          <Spinner role="presentation" aria-label={undefined} className="size-6" />
          Mohon tunggu sebentar
        </p>
      )}
    </div>
  );
}
