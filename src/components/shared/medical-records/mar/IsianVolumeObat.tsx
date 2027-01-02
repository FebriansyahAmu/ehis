import { Medan } from "@/components/shared/Medan";
import { Input } from "@/components/ui/input";
import { rapikanVolume } from "../cairan/isianCairan";

interface Props {
  id: string;
  volume: string;
  galat: string | null;
  onUbah: (volume: string) => void;
}

export function IsianVolumeObat({ id, volume, galat, onUbah }: Props) {
  return (
    <Medan id={id} label="Volume cairan yang masuk, mL (opsional)" galat={galat} ket="Pelarut dan bilasannya. Dihitung di balans cairan, dan bisa diisi nanti dari Catat cairan">
      {(atribut) => (
        <Input
          {...atribut}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          value={volume}
          onChange={(e) => onUbah(rapikanVolume(e.target.value))}
          className="h-8 w-28 text-right text-xs tabular-nums md:text-xs"
        />
      )}
    </Medan>
  );
}
