export const namaObatResep = ({ namaGenerik, namaDagang, kekuatan }: { namaGenerik: string; namaDagang: string; kekuatan: string }): string =>
  [namaGenerik || namaDagang, kekuatan].filter(Boolean).join(" ");
