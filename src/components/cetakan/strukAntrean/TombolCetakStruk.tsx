import { useEffect, useState, type ComponentProps } from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAturanApm } from "@/lib/antrean/apm/aturApmStore";
import { useRsProfil } from "@/lib/master/rsProfilClient";
import { StrukAntrean } from "./StrukAntrean";

interface Props extends Omit<ComponentProps<typeof Button>, "onClick"> {
  struk: Omit<ComponentProps<typeof StrukAntrean>, "lebar">;
}

export function TombolCetakStruk({ struk, children, ...tombol }: Props) {
  const { lebar } = useAturanApm();
  const [mencetak, setMencetak] = useState(false);
  useRsProfil();

  useEffect(() => {
    if (!mencetak) return;
    const selesai = () => setMencetak(false);
    window.addEventListener("afterprint", selesai);
    window.print();
    return () => window.removeEventListener("afterprint", selesai);
  }, [mencetak]);

  return (
    <>
      <Button type="button" size="xs" variant="outline" {...tombol} onClick={() => setMencetak(true)}>
        <Printer aria-hidden="true" />
        {children}
      </Button>
      {mencetak && <StrukAntrean {...struk} lebar={lebar} />}
    </>
  );
}
