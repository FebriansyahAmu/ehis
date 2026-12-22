import { spawnSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, createWriteStream, existsSync, mkdirSync, renameSync, rmSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";

const WINDOWS = process.platform === "win32";
const AKAR = join(dirname(fileURLToPath(import.meta.url)), "..");
const FOLDER = join(AKAR, ".piper");
const FOLDER_SUARA = join(FOLDER, "suara");
const PYTHON = join(FOLDER, "venv", WINDOWS ? "Scripts/python.exe" : "bin/python");
const PAKET = "piper-tts[http]==1.9.2";
const PORT = process.env.PIPER_PORT ?? "5000";
const MAKS_UNDUH = 20;
const JEDA_UNDUH_MS = 2_000;

const SUARA = "id_ID-news_tts-medium.onnx";
const ASAL = "https://huggingface.co/rhasspy/piper-voices/resolve/main/id/id_ID/news_tts/medium/";
const BERKAS = [
  { nama: SUARA, sha256: "8c57c071ceef15308b56d7a6860b096d4c85d18195ad62fb118bfa7e7e48163f" },
  { nama: `${SUARA}.json`, sha256: "aaf5db003f2cfcd478340b52abe7cdea2f68dbdfe503c677f03470fa4f90b8fd" },
];

function gagal(pesan) {
  console.error(pesan);
  process.exit(1);
}

function jalankan(perintah, argumen) {
  const { status, error } = spawnSync(perintah, argumen, { stdio: "inherit" });
  if (error || status !== 0) gagal(`Gagal menjalankan ${perintah}: ${error?.message ?? `kode ${status}`}`);
}

function cariPython() {
  const calon = WINDOWS ? [["py", "-3"]] : [["python3"]];
  if (process.env.PIPER_PYTHON) calon.unshift([process.env.PIPER_PYTHON]);
  const cukup = "import sys; sys.exit(sys.version_info < (3, 9))";
  const ada = calon.find(([perintah, ...awal]) => spawnSync(perintah, [...awal, "-c", cukup]).status === 0);
  return ada ?? gagal("Python 3.9 atau lebih baru tidak ditemukan. Pasang dari python.org, atau isi PIPER_PYTHON dengan lokasinya.");
}

async function sidik(lokasi) {
  const hash = createHash("sha256");
  await pipeline(createReadStream(lokasi), hash);
  return hash.digest("hex");
}

async function lanjutkanUnduhan(nama, sementara) {
  const awal = existsSync(sementara) ? statSync(sementara).size : 0;
  const jawaban = await fetch(ASAL + nama, { headers: awal > 0 ? { Range: `bytes=${awal}-` } : {} });
  if (jawaban.status === 416) return;
  if (!jawaban.ok || !jawaban.body) throw new Error(`status ${jawaban.status}`);
  const sambung = jawaban.status === 206;
  await pipeline(Readable.fromWeb(jawaban.body), createWriteStream(sementara, { flags: sambung ? "a" : "w" }));
}

async function unduh({ nama, sha256 }) {
  const tujuan = join(FOLDER_SUARA, nama);
  if (existsSync(tujuan) && (await sidik(tujuan)) === sha256) return;
  const sementara = `${tujuan}.unduh`;
  for (let ke = 1; ke <= MAKS_UNDUH; ke += 1) {
    try {
      await lanjutkanUnduhan(nama, sementara);
      if ((await sidik(sementara)) === sha256) return renameSync(sementara, tujuan);
      rmSync(sementara);
      throw new Error("isi berkas tidak cocok");
    } catch (e) {
      console.log(`${nama}: ${e.message}, mencoba lagi (${ke}/${MAKS_UNDUH})`);
      await new Promise((selesai) => setTimeout(selesai, JEDA_UNDUH_MS));
    }
  }
  gagal(`${nama} gagal diunduh. Jalankan lagi, unduhan dilanjutkan dari bagian terakhir.`);
}

async function pasang() {
  mkdirSync(FOLDER_SUARA, { recursive: true });
  if (!existsSync(PYTHON)) {
    const [perintah, ...awal] = cariPython();
    jalankan(perintah, [...awal, "-m", "venv", join(FOLDER, "venv")]);
  }
  jalankan(PYTHON, ["-m", "pip", "install", "--disable-pip-version-check", PAKET]);
  for (const berkas of BERKAS) await unduh(berkas);
  console.log(`
Piper terpasang di .piper. Jalankan dengan: npm run suara:jalan
Isi .env aplikasi: PIPER_URL=http://127.0.0.1:${PORT}

Lisensi: Piper GPL-3.0-or-later. Suara ${SUARA} dilatih dari data berlisensi
CC BY-NC-SA 4.0 (nonkomersial). Pastikan pemakaiannya boleh sebelum dipasang di rumah sakit.`);
}

function jalan() {
  const model = join(FOLDER_SUARA, SUARA);
  if (!existsSync(PYTHON) || !existsSync(model)) gagal("Piper belum terpasang. Jalankan: npm run suara:pasang");
  const argumen = ["-m", "piper_tts.http_server", "--host", "127.0.0.1", "--port", PORT, "-m", model, "--data-dir", FOLDER_SUARA];
  const server = spawn(PYTHON, argumen, { stdio: "inherit" });
  server.on("exit", (kode) => process.exit(kode ?? 0));
  for (const sinyal of ["SIGINT", "SIGTERM"]) process.on(sinyal, () => server.kill(sinyal));
}

const perintah = { pasang, jalan }[process.argv[2]];
if (!perintah) gagal("Pemakaian: node scripts/suara-piper.mjs pasang|jalan");
await perintah();
