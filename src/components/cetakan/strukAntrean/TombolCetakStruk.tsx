import type { ComponentProps } from "react";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { IsiStruk } from "./isiStruk";
import { useCetakStruk } from "./useCetakStruk";

interface Props extends Omit<ComponentProps<typeof Button>, "onClick"> {
  struk: IsiStruk;
}

export function TombolCetakStruk({ struk, children, ...tombol }: Props) {
  const { cetak, lembar } = useCetakStruk();
  return (
    <>
      <Button type="button" size="xs" variant="outline" {...tombol} onClick={() => cetak(struk)}>
        <Printer aria-hidden="true" />
        {children}
      </Button>
      {lembar}
    </>
  );
}
