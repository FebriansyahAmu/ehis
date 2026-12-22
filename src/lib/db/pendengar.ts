import { Client } from "pg";

const JEDA_AWAL_MS = 1_000;
const JEDA_MAKS_MS = 30_000;
const BATAS_JAWAB_MS = 10_000;
const PERIKSA_MS = 30_000;

export interface Pendengar {
  onTersambung: () => void;
  onPesan: () => void;
}

export function dengarkan(saluran: string, { onTersambung, onPesan }: Pendengar): () => void {
  let kini: Client | null = null;
  let ulang: ReturnType<typeof setTimeout> | undefined;
  let periksa: ReturnType<typeof setInterval> | undefined;
  let jeda = JEDA_AWAL_MS;

  function lepaskan(klien: Client) {
    kini = null;
    clearInterval(periksa);
    void klien.end().catch(() => undefined);
  }

  function sambungUlang(klien: Client, sebab: string) {
    if (kini !== klien) return;
    lepaskan(klien);
    console.error(`[siaran] koneksi ${saluran} terputus, mencoba lagi dalam ${jeda / 1000} detik: ${sebab}`);
    ulang = setTimeout(() => void sambung(), jeda);
    jeda = Math.min(jeda * 2, JEDA_MAKS_MS);
  }

  async function sambung() {
    const klien = new Client({
      connectionString: process.env.DATABASE_URL,
      connectionTimeoutMillis: BATAS_JAWAB_MS,
      query_timeout: BATAS_JAWAB_MS,
      keepAlive: true,
      application_name: "ehis-siaran",
    });
    kini = klien;
    klien.on("error", (e) => sambungUlang(klien, e.message));
    klien.on("end", () => sambungUlang(klien, "ditutup server"));
    klien.on("notification", () => {
      if (kini === klien) onPesan();
    });
    try {
      await klien.connect();
      await klien.query(`LISTEN ${klien.escapeIdentifier(saluran)}`);
    } catch (e) {
      sambungUlang(klien, (e as Error).message);
      return;
    }
    if (kini !== klien) return;
    jeda = JEDA_AWAL_MS;
    periksa = setInterval(() => {
      klien.query("SELECT 1").catch((e: Error) => sambungUlang(klien, e.message));
    }, PERIKSA_MS);
    onTersambung();
  }

  void sambung();

  return () => {
    clearTimeout(ulang);
    if (kini) lepaskan(kini);
  };
}
