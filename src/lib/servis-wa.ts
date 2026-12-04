export type ServisBaruWaInput = {
  serviceNumber: string;
  device: string;
  complaint: string;
  customerName: string;
  trackingUrl?: string | null;
};

export function buildServisBaruWaMessage(input: ServisBaruWaInput): string {
  const lines = [
    `Halo ${input.customerName}, servis Anda telah tercatat di Kaggo.`,
    "",
    `Nomor Servis: *${input.serviceNumber}*`,
    `Device: ${input.device}`,
    `Keluhan: ${input.complaint}`,
  ];
  if (input.trackingUrl) lines.push(`Lacak progres: ${input.trackingUrl}`);
  return lines.join("\n");
}

export function buildServisBaruWaUrl(phone: string | null | undefined, input: ServisBaruWaInput): string | null {
  const digits = (phone ?? "").replace(/\D/g, "");
  if (!digits) return null;
  const normalized = digits.startsWith("0") ? `62${digits.slice(1)}` : digits;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(buildServisBaruWaMessage(input))}`;
}
