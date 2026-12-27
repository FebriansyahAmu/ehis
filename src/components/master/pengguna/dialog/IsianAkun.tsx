import { useState } from "react";
import { Dices, Eye, EyeOff } from "lucide-react";
import { MEDAN_INPUT } from "@/components/registration/pasien-baru/pasienBaruShared";
import { SENTUH } from "@/components/shared/landing/Segmen";
import { Medan } from "@/components/shared/Medan";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { rapikanUsername } from "@/lib/pengguna/nama";
import { SANDI_MAKS, SANDI_MIN, buatSandi } from "@/lib/pengguna/sandi";
import { cn } from "@/lib/ui/utils";

interface Isian {
  id: string;
  nilai: string;
  galat?: string;
  onUbah: (nilai: string) => void;
}

export function IsianUsername({ id, nilai, galat, onUbah }: Isian) {
  return (
    <Medan id={id} label="Username" galat={galat} ket="Dipakai untuk masuk. Huruf kecil, angka, dan titik.">
      {(atribut) => (
        <Input
          {...atribut}
          value={nilai}
          onChange={(e) => onUbah(rapikanUsername(e.target.value))}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          className={MEDAN_INPUT}
        />
      )}
    </Medan>
  );
}

export function IsianSandi({ id, nilai, galat, onUbah }: Isian) {
  const [tampak, setTampak] = useState(false);
  const acak = () => {
    onUbah(buatSandi());
    setTampak(true);
  };
  return (
    <Medan id={id} label="Kata sandi" galat={galat} ket={`Paling sedikit ${SANDI_MIN} karakter dan tidak memuat username.`}>
      {(atribut) => (
        <div className="flex items-center gap-1.5">
          <div className="relative min-w-0 flex-1">
            <Input
              {...atribut}
              type={tampak ? "text" : "password"}
              value={nilai}
              onChange={(e) => onUbah(e.target.value)}
              maxLength={SANDI_MAKS}
              autoComplete="new-password"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              className={cn(MEDAN_INPUT, "pr-9")}
            />
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-pressed={tampak}
              aria-label="Tampilkan kata sandi"
              onClick={() => setTampak(!tampak)}
              className={cn(SENTUH, "absolute top-1/2 right-1.5 -translate-y-1/2 text-slate-500")}
            >
              {tampak ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
            </Button>
          </div>
          <Button type="button" variant="outline" size="xs" onClick={acak} className={SENTUH}>
            <Dices aria-hidden="true" />
            Buat acak
          </Button>
        </div>
      )}
    </Medan>
  );
}
