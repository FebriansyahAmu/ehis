export type RecordDomain =
  | "observation"
  | "triase"
  | "cppt"
  | "diagnosa"
  | "asesmen"
  | "resusitasi"
  | "order"
  | "cairan"
  | "akses"
  | "lokasi";

type Listener = () => void;

const listeners = new Map<string, Set<Listener>>();
const versions = new Map<string, number>();

const keyOf = (kunjunganId: string, domain: RecordDomain): string => `${kunjunganId}:${domain}`;

export function emitRecordChange(kunjunganId: string, domain: RecordDomain): void {
  const key = keyOf(kunjunganId, domain);
  versions.set(key, (versions.get(key) ?? 0) + 1);
  listeners.get(key)?.forEach((l) => l());
}

export function subscribe(kunjunganId: string, domain: RecordDomain, listener: Listener): () => void {
  const key = keyOf(kunjunganId, domain);
  const set = listeners.get(key) ?? new Set<Listener>();
  listeners.set(key, set);
  set.add(listener);
  return () => {
    set.delete(listener);
    if (set.size === 0) listeners.delete(key);
  };
}

export const getVersion = (kunjunganId: string, domain: RecordDomain): number => versions.get(keyOf(kunjunganId, domain)) ?? 0;
