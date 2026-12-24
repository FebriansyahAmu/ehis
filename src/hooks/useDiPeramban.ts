import { useSyncExternalStore } from "react";

const tanpaLangganan = () => () => {};

export const useDiPeramban = (): boolean =>
  useSyncExternalStore(
    tanpaLangganan,
    () => true,
    () => false,
  );
