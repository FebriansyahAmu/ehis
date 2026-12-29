import { useState, type FocusEvent } from "react";

export function useFokusButir(kode: readonly string[], terpilih: string) {
  const [terakhir, setTerakhir] = useState("");
  const perhentian = [terakhir, terpilih].find((k) => kode.includes(k)) ?? kode[0];
  const catatFokus = (e: FocusEvent<HTMLElement>) => setTerakhir(e.target.dataset.kode ?? "");
  return { perhentian, catatFokus };
}
