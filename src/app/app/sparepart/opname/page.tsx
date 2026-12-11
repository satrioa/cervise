import { redirect } from "next/navigation";

/** Alias lama: opname sparepart kini menjadi tab di halaman Sparepart. */
export default function Page() {
  redirect("/app/sparepart?tab=opname");
}
