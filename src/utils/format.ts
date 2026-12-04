/** Fungsi bantu umum (pembatas angka, ringkasan pemakaian). */

export const clampNumber = (raw: string | number, min: number, max: number): number => {
  const n = Number(raw);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
};

export const usageText = (parts: [number, string][]): string =>
  parts
    .filter(([n]) => n > 0)
    .map(([n, label]) => `${n} ${label}`)
    .join(', ');
