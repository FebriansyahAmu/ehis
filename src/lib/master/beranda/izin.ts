export type Boleh = (izin: string) => boolean;

export function kunciBoleh<K extends string>(izin: Readonly<Record<K, string>>, boleh: Boleh): K[] {
  return (Object.keys(izin) as K[]).filter((kunci) => boleh(izin[kunci]));
}
