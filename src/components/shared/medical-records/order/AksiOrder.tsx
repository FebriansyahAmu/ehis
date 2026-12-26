import { useState } from "react";
import { Ban, Copy } from "lucide-react";
import { TOMBOL_BAHAYA } from "@/components/antrean/shared/antreanUi";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/ui/utils";

interface Props {
  onSalin?: () => void;
  onBatal?: () => Promise<void>;
}

export function AksiOrder({ onSalin, onBatal }: Props) {
  const [bertanya, setBertanya] = useState(false);
  const [memproses, setMemproses] = useState(false);

  async function batalkan() {
    if (memproses || !onBatal) return;
    setMemproses(true);
    await onBatal();
    setMemproses(false);
    setBertanya(false);
  }

  if (bertanya) {
    return (
      <div role="group" aria-label="Batalkan order ini?" className="flex shrink-0 items-center gap-1.5">
        <span className="text-[11px] font-medium text-rose-700">Batalkan?</span>
        <Button type="button" autoFocus variant="outline" size="xs" className={SENTUH} aria-disabled={memproses} onClick={() => !memproses && setBertanya(false)}>
          Tidak
        </Button>
        <Button type="button" size="xs" className={cn(SENTUH, TOMBOL_BAHAYA)} aria-disabled={memproses} onClick={() => void batalkan()}>
          {memproses && <Spinner aria-hidden="true" />}
          Ya, batalkan
        </Button>
      </div>
    );
  }

  return (
    <div className="flex shrink-0 items-center gap-1.5">
      {onSalin && (
        <Button type="button" variant="outline" size="xs" className={SENTUH} onClick={onSalin}>
          <Copy aria-hidden="true" />
          Salin
        </Button>
      )}
      {onBatal && (
        <Button type="button" variant="outline" size="xs" className={cn(SENTUH, "text-rose-700 hover:text-rose-800")} onClick={() => setBertanya(true)}>
          <Ban aria-hidden="true" />
          Batalkan
        </Button>
      )}
    </div>
  );
}
