# Cascade Stable Nodes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transisi cascade tidak lagi melakukan unmount/remount overlay saat trigger berubah, sehingga aman dipakai bersama `router.refresh()`.

**Architecture:** Root overlay dan 14 panel dirender sekali. Animasi dikendalikan lewat state `transitionState` dan `motion` variants dengan `custom` index untuk stagger; tidak ada `key={trigger}`.

**Tech Stack:** React, `motion/react` (`motion.div`, variants), TypeScript, Tailwind, Vitest source-text tests.

**Spec:** `docs/superpowers/specs/2026-12-04-cascade-stable-nodes-design.md`

## Global Constraints

- Root overlay tidak boleh memiliki `key={trigger}`.
- Panel tetap `pointer-events-none`.
- Stagger tetap dihitung dari jarak ke tengah dan `isOutToIn`.
- `holdAtCovered` dan `initialCovered` perilakunya tidak berubah.
- Tidak mengubah `page-transition.tsx` atau pemanggil.

## Review Focus

- Trigger berulang tidak boleh merender ulang DOM overlay — diuji Task 1.
- Panel harus berpindah lewat variants, bukan `initial`+`animate` per render — diuji Task 1.
- Reset antar trigger harus instan (durasi 0) agar panel tidak melintang — diuji Task 1.
- Tenant reveal (`initialCovered`) tetap mulai dari covered — diuji Task 1.

---

### Task 1: Stabilkan overlay cascade

**Files:**
- Modify: `src/components/ui/CascadePageTransition.tsx`
- Test: `src/components/ui/cascade-page-transition.test.ts`

**Interfaces:**
- Consumes: `transitionState`, `trigger`, `initialCovered`, `holdAtCovered`, `getTransform`, perhitungan delay lama.
- Produces: `panelVariants` dan state baru `"enter"`.

- [ ] **Step 1: Write the failing test**

Tambah ke `src/components/ui/cascade-page-transition.test.ts`:

```ts
  it("tidak me-remount overlay saat trigger berubah", () => {
    const source = read("src/components/ui/CascadePageTransition.tsx");
    expect(source).not.toContain("key={trigger}");
    expect(source).toContain("variants={panelVariants}");
    expect(source).toContain("custom={i}");
    expect(source).toContain('transitionState === "enter"');
  });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `npx vitest run src/components/ui/cascade-page-transition.test.ts`
Expected: FAIL pada `key={trigger}`.

- [ ] **Step 3: Implement stable overlay**

Di `src/components/ui/CascadePageTransition.tsx`:

1. Tambah state `enter` pada alur timer:

```tsx
  useEffect(() => {
    if (trigger > 0) {
      setTransitionState("enter");
      const enterTimeout = setTimeout(() => setTransitionState("entering"), 0);
      // ... coverTimeout / exitTimeout / idleTimeout seperti sebelumnya
      return () => {
        clearTimeout(enterTimeout);
        clearTimeout(coverTimeout);
        if (exitTimeout) clearTimeout(exitTimeout);
        if (idleTimeout) clearTimeout(idleTimeout);
      };
    }
  }, [trigger, columns, duration, staggerDelay, holdAtCovered]);
```

2. Setelah `getTransform` didefinisikan, tambahkan helper delay dan variants:

```tsx
  const delayFor = (i: number) => {
    const centerIndex = (columns - 1) / 2;
    const distanceFromCenter = Math.abs(i - centerIndex);
    const minDistance = columns % 2 === 0 ? 0.5 : 0;
    const delayMultiplier = distanceFromCenter - minDistance;
    const maxMultiplier = Math.floor((columns - 1) / 2);
    const finalDelayMultiplier = isOutToIn
      ? maxMultiplier - delayMultiplier
      : delayMultiplier;
    return Math.max(0, finalDelayMultiplier * staggerDelay);
  };

  const panelVariants = {
    enter: { ...getTransform("enter"), transition: { duration: 0 } },
    entering: (i: number) => ({
      x: 0,
      y: 0,
      transition: { duration, ease, delay: delayFor(i) },
    }),
    covered: { x: 0, y: 0, transition: { duration: 0 } },
    exiting: (i: number) => ({
      ...getTransform("exit"),
      transition: { duration, ease, delay: delayFor(i) },
    }),
    idle: { ...getTransform("exit"), transition: { duration: 0 } },
  };
```

3. Hapus `key={trigger}` dari `<div>` root.

4. Ganti perhitungan delay/constructor `initialPos`/`targetPos` di dalam `panels.map` dengan:

```tsx
          <motion.div
            key={i}
            variants={panelVariants}
            custom={i}
            initial={false}
            animate={transitionState}
            className={cn(
              "pointer-events-none relative flex flex-1 items-center justify-center overflow-hidden",
              panelClassName,
            )}
            style={{
              backgroundColor: color,
              width: isVertical ? `calc(${100 / columns}% + 0.5px)` : "100%",
              height: isVertical ? "100%" : `calc(${100 / columns}% + 0.5px)`,
              marginLeft: isVertical && i > 0 ? "-0.2px" : "0px",
              marginTop: !isVertical && i > 0 ? "-0.2px" : "0px",
            }}
          >
```

`color` tetap `colors[i % colors.length]`; blok leading/trailing stroke tetap seperti sekarang.

- [ ] **Step 4: Run test to verify it passes**

Run: `npx vitest run src/components/ui/cascade-page-transition.test.ts src/app/app/servis/page.test.ts`
Expected: PASS.

- [ ] **Step 5: Verify full suite and build**

Run:
```
npx tsc --noEmit
npm test -- --run
npm run build
```
Expected: `tsc` exit 0, seluruh tes lulus, build sukses.

- [ ] **Step 6: Commit**

```bash
git add src/components/ui/CascadePageTransition.tsx src/components/ui/cascade-page-transition.test.ts
git commit -m "fix: cascade transition tanpa remount overlay"
```

Catatan: jangan stage file WIP milik sesi lain.
