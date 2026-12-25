import { useState, type ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import { KonfirmasiBuang } from "./KonfirmasiBuang";

export function TombolBuangIsian({
  judul, isian, labelBuang, onBuang, ...tombol
}: Omit<ComponentProps<typeof Button>, "onClick" | "type"> & {
  judul: string;
  isian: readonly string[];
  labelBuang?: string;
  onBuang: () => void;
}) {
  const [tanya, setTanya] = useState(false);

  return (
    <>
      <Button type="button" variant="ghost" size="xs" onClick={() => setTanya(true)} {...tombol} />
      {tanya && (
        <KonfirmasiBuang
          judul={judul}
          isian={isian}
          labelBuang={labelBuang}
          onBatal={() => setTanya(false)}
          onBuang={() => {
            setTanya(false);
            onBuang();
          }}
        />
      )}
    </>
  );
}
