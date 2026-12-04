"use client";

/**
 * Page transition sengaja dimatikan.
 *
 * Overlay cascade terbukti membuat React tree mati saat dipicu bersamaan
 * dengan `router.refresh()` dari aksi pemanggil. Semua pemanggil tetap
 * memanggil helper di bawah, tetapi keduanya kini no-op supaya tidak perlu
 * mengubah puluhan file sekaligus.
 */

export function PageTransition() {
  return null;
}

export function playPageTransition() {}

export function beginTenantTransition() {}
