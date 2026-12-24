const ABJAD = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
const PANJANG = 3;
const SEBUTAN = /^(poliklinik|poli|klinik)\s+/i;

function* calonKode(nama: string): Generator<string> {
  const kata = nama.trim().replace(SEBUTAN, "").toUpperCase().match(/[A-Z]+/g) ?? [];
  const huruf = [...kata.join("")];
  if (kata.length === PANJANG) yield kata.map((k) => k[0]).join("");
  yield huruf.slice(0, PANJANG).join("");
  for (let i = 1; i < huruf.length; i += 1) {
    for (let j = i + 1; j < huruf.length; j += 1) yield huruf[0] + huruf[i] + huruf[j];
  }
  const dasar = huruf.slice(0, PANJANG - 1).join("");
  for (const a of ABJAD) yield dasar + a;
  for (const a of ABJAD) for (const b of ABJAD) for (const c of ABJAD) yield a + b + c;
}

export function kodePoliBaru(nama: string, terpakai: ReadonlySet<string>): string {
  for (const kode of calonKode(nama)) {
    if (kode.length === PANJANG && !terpakai.has(kode)) return kode;
  }
  throw new Error("Semua kode poliklinik sudah terpakai");
}
