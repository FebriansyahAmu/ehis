"use client";

import { useRef } from "react";

export function useFokusAsal() {
  const asal = useRef<Element | null>(null);

  return {
    onOpenAutoFocus: () => {
      asal.current = document.activeElement;
    },
    onCloseAutoFocus: () => {
      if (asal.current instanceof HTMLElement) asal.current.focus();
    },
  };
}
