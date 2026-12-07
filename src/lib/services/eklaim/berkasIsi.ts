// Pemeriksaan isi berkas unggahan (C-A26) — MURNI (diuji berkasIsi.test.ts).

/** Jenis berkas dari byte awal — tidak percaya nama berkas / Content-Type kiriman klien. */
export function mimeDariIsi(b: Uint8Array): { mime: string; ext: string } | null {
  if (b.length >= 5 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2d) return { mime: "application/pdf", ext: "pdf" };
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { mime: "image/jpeg", ext: "jpg" };
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a)
    return { mime: "image/png", ext: "png" };
  return null;
}

/** Nama berkas tampilan: tanpa jalur/karakter kendali, ekstensi disesuaikan isi sebenarnya. */
export function namaBerkasAman(nama: string, ext: string): string {
  const dasar = (nama.split(/[\\/]/).pop() ?? "")
    .replace(/[\u0000-\u001f\u007f<>:"|?*]/g, "")
    .replace(/\.[A-Za-z0-9]{1,5}$/, "")
    .trim()
    .slice(0, 150);
  return `${dasar || "berkas"}.${ext}`;
}
