export const SANDI_MIN = 8;
export const SANDI_MAKS = 200;

const HURUF = "abcdefghjkmnpqrstuvwxyzACDEFGHJKLMNPQRTUVWXY34679";
const KELOMPOK = 3;
const PER_KELOMPOK = 4;
const USERNAME_DIPERIKSA = 3;

export function galatSandi(sandi: string, username: string): string | null {
  if (sandi.length < SANDI_MIN) return `Kata sandi paling sedikit ${SANDI_MIN} karakter`;
  const nama = username.trim().toLowerCase();
  if (nama.length >= USERNAME_DIPERIKSA && sandi.toLowerCase().includes(nama)) return "Kata sandi tidak boleh memuat username";
  return null;
}

function hurufAcak(): string {
  const batas = 256 - (256 % HURUF.length);
  const wadah = new Uint8Array(1);
  do {
    crypto.getRandomValues(wadah);
  } while (wadah[0] >= batas);
  return HURUF[wadah[0] % HURUF.length];
}

export const buatSandi = (): string =>
  Array.from({ length: KELOMPOK }, () => Array.from({ length: PER_KELOMPOK }, hurufAcak).join("")).join("-");
