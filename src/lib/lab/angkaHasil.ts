export function normalAngka(nilai: string | undefined): string | undefined {
  const rapi = nilai?.trim();
  return rapi ? rapi.replace(/^(-?\d+),(\d+)$/, "$1.$2") : rapi;
}

export function angkaHasil(nilai: string | null | undefined): number | null {
  const rapi = normalAngka(nilai ?? undefined);
  return rapi && /^-?\d+(\.\d+)?$/.test(rapi) ? Number(rapi) : null;
}
