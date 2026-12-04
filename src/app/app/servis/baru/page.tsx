"use client";

import { useRef } from "react";
import { XIcon } from "lucide-react";
import { ServisForm } from "@/components/servis/servis-form";

export default function BaruServisPage() {
  const closeGuardRef = useRef<(() => boolean) | null>(null);

  const handleClose = () => {
    if (closeGuardRef.current && !closeGuardRef.current()) return;
    window.location.assign("/app");
  };

  return (
    <div className="min-h-svh bg-transparent text-foreground">
      <header className="sticky top-0 z-20 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="mx-auto grid h-14 max-w-3xl grid-cols-[2.5rem_1fr_2.5rem] items-center px-4">
          <div aria-hidden />
          <h1 className="text-center font-heading text-base font-semibold">Tambah Servis</h1>
          <button
            type="button"
            onClick={handleClose}
            className="inline-flex size-10 items-center justify-center justify-self-end rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
            aria-label="Tutup"
          >
            <XIcon className="size-5" />
          </button>
        </div>
      </header>
      <ServisForm closeGuardRef={closeGuardRef} />
    </div>
  );
}
