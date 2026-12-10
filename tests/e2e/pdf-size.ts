/** Ukuran halaman (pt) dari PDF hasil page.pdf(): baca setiap /MediaBox [x0 y0 x1 y1]. A4 = 595.92 × 842.88 pt. */
export function pdfPageSizes(pdf: Buffer): { w: number; h: number }[] {
  const text = pdf.toString('latin1');
  return [...text.matchAll(/\/MediaBox\s*\[\s*([\d.-]+)\s+([\d.-]+)\s+([\d.-]+)\s+([\d.-]+)\s*\]/g)].map((m) => ({
    w: Number(m[3]) - Number(m[1]),
    h: Number(m[4]) - Number(m[2]),
  }));
}

/** A4 = 210 × 297 mm ≈ 595 × 842 pt (toleransi 2 pt untuk pembulatan Chromium). */
export function isA4(s: { w: number; h: number }, orientation: 'portrait' | 'landscape'): boolean {
  const [w, h] = orientation === 'portrait' ? [595.28, 841.89] : [841.89, 595.28];
  return Math.abs(s.w - w) <= 2 && Math.abs(s.h - h) <= 2;
}
