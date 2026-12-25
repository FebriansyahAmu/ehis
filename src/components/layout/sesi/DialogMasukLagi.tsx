import { useRef, useState, type FormEvent } from "react";
import { Eye, EyeOff, LockKeyhole } from "lucide-react";
import { KonfirmasiBuang } from "@/components/shared/draf/KonfirmasiBuang";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogOverlay, DialogPortal, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Spinner } from "@/components/ui/spinner";
import { login, type SessionDTO } from "@/lib/api/auth";
import { ApiError } from "@/lib/api/client";
import { useDaftarDraf } from "@/lib/draf/simpananDraf";
import { akhiriSesi, lanjutkanSesi } from "@/lib/sesi/gantiSesi";

const tahan = (e: Event) => e.preventDefault();

export function DialogMasukLagi({
  username, namaTampil, onMasuk,
}: {
  username: string;
  namaTampil: string;
  onMasuk: (sesi: SessionDTO) => void;
}) {
  const draf = useDaftarDraf();
  const sandi = useRef<HTMLInputElement>(null);
  const [terlihat, setTerlihat] = useState(false);
  const [berjalan, setBerjalan] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [tanyaKeluar, setTanyaKeluar] = useState(false);

  async function kirim(e: FormEvent) {
    e.preventDefault();
    if (berjalan || !sandi.current) return;
    setBerjalan(true);
    setGalat(null);
    try {
      const sesi = await login(username, sandi.current.value);
      onMasuk(sesi);
      lanjutkanSesi(sesi.userId);
    } catch (gagal) {
      setGalat(gagal instanceof ApiError ? gagal.message : "Server tidak terjangkau");
      setBerjalan(false);
      sandi.current?.select();
    }
  }

  return (
    <Dialog open>
      <DialogPortal>
        <DialogOverlay className="z-80 bg-slate-900/40 backdrop-blur-lg" />
      </DialogPortal>
      <DialogContent
        data-accent="emerald"
        showCloseButton={false}
        onEscapeKeyDown={tahan}
        onInteractOutside={tahan}
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          sandi.current?.focus();
        }}
        className="z-80 gap-4 p-5 sm:max-w-sm"
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-sm text-slate-900">
            <LockKeyhole aria-hidden="true" className="size-4 text-emerald-700" />
            Masuk lagi untuk melanjutkan
          </DialogTitle>
          <DialogDescription className="text-xs/relaxed">
            Sesi {namaTampil} berakhir. Halaman dan isian di layar ini tetap ada.
          </DialogDescription>
        </DialogHeader>
        <form id="masuk-lagi" onSubmit={kirim} className="grid gap-3">
          {galat && (
            <Alert variant="destructive" className="py-2">
              <AlertDescription className="text-xs">{galat}</AlertDescription>
            </Alert>
          )}
          <div className="grid gap-1.5">
            <Label htmlFor="masuk-username" className="text-xs">Username</Label>
            <Input id="masuk-username" name="username" autoComplete="username" value={username} readOnly className="bg-slate-100" />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="masuk-password" className="text-xs">Password</Label>
            <div className="relative">
              <Input
                ref={sandi}
                id="masuk-password"
                name="password"
                type={terlihat ? "text" : "password"}
                autoComplete="current-password"
                enterKeyHint="go"
                spellCheck={false}
                autoCapitalize="none"
                required
                className="pr-10"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon-xs"
                aria-label="Tampilkan password"
                aria-pressed={terlihat}
                onClick={() => setTerlihat((t) => !t)}
                className="absolute top-1/2 right-1.5 -translate-y-1/2 text-slate-600"
              >
                {terlihat ? <EyeOff aria-hidden="true" /> : <Eye aria-hidden="true" />}
              </Button>
            </div>
          </div>
        </form>
        <DialogFooter className="sm:justify-between">
          <Button variant="ghost" size="sm" onClick={() => (draf.length > 0 ? setTanyaKeluar(true) : akhiriSesi())}>
            Ganti akun
          </Button>
          <Button type="submit" form="masuk-lagi" size="sm" disabled={berjalan} className="bg-emerald-700 text-white hover:bg-emerald-800">
            {berjalan && <Spinner />}
            {berjalan ? "Memeriksa" : "Masuk"}
          </Button>
        </DialogFooter>
        {tanyaKeluar && (
          <KonfirmasiBuang
            judul="Ganti akun?"
            isian={draf.map((d) => d.nama)}
            labelBuang="Buang isian dan keluar"
            onBuang={akhiriSesi}
            onBatal={() => setTanyaKeluar(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
