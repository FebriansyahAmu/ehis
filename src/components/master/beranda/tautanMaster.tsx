import type { ReactNode } from "react";
import Link from "next/link";
import { useCan } from "@/components/auth/Can";
import { masterNav, navItemVisible } from "@/lib/navigation";
import { cn } from "@/lib/ui/utils";

const HALAMAN = masterNav.flatMap(({ items }) => items);

export function useBolehBuka(): (href: string) => boolean {
  const can = useCan();
  return (href) => {
    const [alamat] = href.split("?");
    const halaman = HALAMAN.find((item) => item.href === alamat);
    return halaman !== undefined && navItemVisible(halaman, can);
  };
}

export function TautanBila({ href, boleh, className, kelasTautan, children }: {
  href: string;
  boleh: boolean;
  className?: string;
  kelasTautan: string;
  children: ReactNode;
}) {
  if (!boleh) return <div className={className}>{children}</div>;
  return (
    <Link href={href} className={cn(className, kelasTautan)}>
      {children}
    </Link>
  );
}

export const TAUTAN_BARIS =
  "group transition-colors outline-none hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-solid focus-visible:outline-offset-1 focus-visible:outline-emerald-600";
