export function uuidBaru(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bita = crypto.getRandomValues(new Uint8Array(16));
  bita[6] = (bita[6] & 0x0f) | 0x40;
  bita[8] = (bita[8] & 0x3f) | 0x80;
  const heksa = Array.from(bita, (b) => b.toString(16).padStart(2, "0")).join("");
  return [heksa.slice(0, 8), heksa.slice(8, 12), heksa.slice(12, 16), heksa.slice(16, 20), heksa.slice(20)].join("-");
}

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export const adalahUuid = (nilai: string): boolean => UUID.test(nilai);

export const uuidAtauKosong = (nilai: string | undefined): string | undefined => (nilai && adalahUuid(nilai) ? nilai : undefined);
