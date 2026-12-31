export const MAKS_TAB = 8;
export const MAKS_KLINIS = 4;

export interface PasienTab {
  nama?: string;
  noRm: string;
}

export interface TabKerja {
  id: string;
  kunci: readonly string[];
  url: string;
  dibuka: number;
  pasien?: PasienTab;
}

const PASIEN = /^\/ehis-registration\/pasien\/([^/]+)/;
const KLINIS = /^\/ehis-care\/(igd|rawat-inap|intensif|rawat-jalan|farmasi|laboratorium|radiologi)\/(?!konsultasi\/)([^/]+)/;
const MODUL = /^\/ehis-([a-z]+)(?:\/|$)/;
const HALAMAN_KUNJUNGAN: ReadonlySet<string> = new Set(["igd", "rawat-inap", "intensif", "rawat-jalan"]);

const tanpaParam = (url: string): string => url.split(/[?#]/, 1)[0];

const kunciPasien = (sebutan: string): string => `pasien:${encodeURIComponent(sebutan)}`;

export function kunciAlamat(url: string): string | null {
  const alamat = tanpaParam(url);
  const pasien = PASIEN.exec(alamat)?.[1];
  if (pasien) return `pasien:${pasien}`;
  const klinis = KLINIS.exec(alamat);
  if (klinis) return `klinis:${HALAMAN_KUNJUNGAN.has(klinis[1]) ? "kunjungan" : klinis[1]}/${klinis[2]}`;
  const modul = MODUL.exec(alamat)?.[1];
  return modul ? `modul:${modul}` : null;
}

export const unitKlinis = ({ url }: Pick<TabKerja, "url">): string | null => KLINIS.exec(tanpaParam(url))?.[1] ?? null;

export const tabKlinis = (tab: TabKerja): boolean => unitKlinis(tab) !== null;

const terakhirDibuka = (tabs: readonly TabKerja[]): TabKerja => tabs.reduce((a, b) => (b.dibuka > a.dibuka ? b : a));

function tutupTerlama(tabs: readonly TabKerja[], kelebihan: number, bolehTutup: (tab: TabKerja) => boolean): readonly TabKerja[] {
  if (kelebihan <= 0) return tabs;
  const ditutup = tabs
    .slice(0, -1)
    .filter(bolehTutup)
    .sort((a, b) => a.dibuka - b.dibuka)
    .slice(0, kelebihan);
  return tabs.filter((t) => !ditutup.includes(t));
}

function batasi(tabs: readonly TabKerja[], berdraf: ReadonlySet<string>): readonly TabKerja[] {
  const tanpaDraf = (t: TabKerja) => !t.kunci.some((k) => berdraf.has(k));
  const klinis = tabs.filter(tabKlinis).length;
  const sisa = tutupTerlama(tabs, klinis - MAKS_KLINIS, (t) => tabKlinis(t) && tanpaDraf(t));
  return tutupTerlama(sisa, sisa.length - MAKS_TAB, tanpaDraf);
}

const TANPA_DRAF: ReadonlySet<string> = new Set();

export function catatAlamat(
  tabs: readonly TabKerja[],
  url: string,
  waktu: number,
  berdraf: ReadonlySet<string> = TANPA_DRAF,
): readonly TabKerja[] {
  const kunci = kunciAlamat(url);
  if (!kunci) return tabs;
  const lama = tabs.find((t) => t.kunci.includes(kunci));
  if (!lama) return batasi([...tabs, { id: kunci, kunci: [kunci], url, dibuka: waktu }], berdraf);
  return tabs.map((t) => (t === lama ? { ...t, url, dibuka: waktu } : t));
}

export function kenaliPasien(tabs: readonly TabKerja[], pasienId: string, pasien: PasienTab): readonly TabKerja[] {
  const sebutan = [kunciPasien(pasienId), kunciPasien(pasien.noRm)];
  const milik = tabs.filter((t) => t.kunci.some((k) => sebutan.includes(k)));
  if (milik.length === 0) return tabs;
  const [pertama] = milik;
  const { url, dibuka } = terakhirDibuka(milik);
  const kunci = [...new Set([...milik.flatMap((t) => t.kunci), ...sebutan])];
  return tabs
    .filter((t) => t === pertama || !milik.includes(t))
    .map((t) => (t === pertama ? { id: t.id, kunci, url, dibuka, pasien } : t));
}

export function namaiTab(tabs: readonly TabKerja[], url: string, pasien: PasienTab): readonly TabKerja[] {
  const kunci = kunciAlamat(url);
  const tab = tabs.find((t) => kunci !== null && t.kunci.includes(kunci));
  if (!tab || (tab.pasien?.nama === pasien.nama && tab.pasien?.noRm === pasien.noRm)) return tabs;
  return tabs.map((t) => (t === tab ? { ...t, pasien } : t));
}

export function buangTab(tabs: readonly TabKerja[], id: string): readonly TabKerja[] {
  return tabs.length > 1 ? tabs.filter((t) => t.id !== id) : tabs;
}

export function tabPengganti(tabs: readonly TabKerja[], id: string): TabKerja | null {
  const sisa = tabs.filter((t) => t.id !== id);
  return sisa.length > 0 ? terakhirDibuka(sisa) : null;
}

export function tulisSimpanan(tabs: readonly TabKerja[]): string {
  return JSON.stringify(
    tabs.map(({ id, kunci, url, dibuka, pasien }) => ({
      id, kunci, url: tanpaParam(url), dibuka, pasien: pasien && { noRm: pasien.noRm },
    })),
  );
}

function pasienSah(isi: unknown): isi is PasienTab | undefined {
  return isi === undefined || (typeof isi === "object" && isi !== null && typeof (isi as PasienTab).noRm === "string");
}

function tabSah(isi: unknown): isi is TabKerja {
  if (typeof isi !== "object" || isi === null) return false;
  const { id, kunci, url, dibuka, pasien } = isi as Record<string, unknown>;
  const alamat = typeof url === "string" ? kunciAlamat(url) : null;
  return (
    alamat !== null &&
    typeof id === "string" &&
    typeof dibuka === "number" &&
    pasienSah(pasien) &&
    Array.isArray(kunci) &&
    kunci.every((k) => typeof k === "string") &&
    kunci.includes(alamat)
  );
}

export function bacaSimpanan(teks: string | null): readonly TabKerja[] {
  if (!teks) return [];
  try {
    const isi: unknown = JSON.parse(teks);
    return Array.isArray(isi) ? isi.filter(tabSah).slice(0, MAKS_TAB) : [];
  } catch {
    return [];
  }
}
