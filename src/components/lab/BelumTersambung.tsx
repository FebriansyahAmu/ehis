import { CloudOff } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export function BelumTersambung({ isi }: { isi: string }) {
  return (
    <Alert role="note" className="border-0 bg-amber-50 p-3 text-amber-950">
      <CloudOff aria-hidden />
      <AlertTitle className="text-xs font-semibold">Belum tersambung ke server</AlertTitle>
      <AlertDescription className="text-xs text-current">{isi}</AlertDescription>
    </Alert>
  );
}
