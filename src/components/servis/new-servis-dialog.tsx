"use client";

import { useCallback } from "react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ServisForm } from "@/components/servis/servis-form";

export function NewServisDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  onCreated?: () => void;
}) {
  const handleSuccess = useCallback(() => {
    onOpenChange(false);
    toast.success("Servis baru tersimpan");
    onCreated?.();
  }, [onCreated, onOpenChange]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto scrollbar-none sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Tambah Servis</DialogTitle>
          <DialogDescription>Catat servis gadget baru.</DialogDescription>
        </DialogHeader>
        <ServisForm onSuccess={handleSuccess} onCancel={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}
