export function hanyaUbahan<T extends object>(awal: T, kini: T): Partial<T> {
  const ubahan: Partial<T> = {};
  for (const kunci of Object.keys(kini) as (keyof T)[]) {
    if (!Object.is(awal[kunci], kini[kunci])) ubahan[kunci] = kini[kunci];
  }
  return ubahan;
}
