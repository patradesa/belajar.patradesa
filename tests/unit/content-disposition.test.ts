/** Nama unduhan PDF materi diambil dari judul: ASCII aman di `filename`, UTF-8 utuh di `filename*`. */
import { describe, expect, it } from 'vitest';
import { contentDisposition } from '../../apps/api/src/lib/http';

describe('contentDisposition', () => {
  it('judul biasa → nama berkas sesuai judul', () => {
    expect(contentDisposition('Modul 1 Perencanaan Desa', 'pdf')).toBe(
      `inline; filename="Modul-1-Perencanaan-Desa.pdf"; filename*=UTF-8''Modul%201%20Perencanaan%20Desa.pdf`,
    );
  });

  it('huruf beraksen & simbol: fallback ASCII tanpa karakter berbahaya, UTF-8 tetap utuh', () => {
    const h = contentDisposition('Bab 2: Café "Desa" / Ekonomi (APBDes)*', 'pdf');
    const ascii = /filename="([^"]*)"/.exec(h)![1]!;
    expect(ascii).toBe('Bab-2-Cafe-Desa-Ekonomi-APBDes.pdf');
    expect(ascii).toMatch(/^[A-Za-z0-9._-]+$/);
    const star = /filename\*=UTF-8''(.*)$/.exec(h)![1]!;
    expect(star).not.toMatch(/[\s"'()*;]/);
    expect(decodeURIComponent(star)).toBe('Bab 2 Café Desa Ekonomi (APBDes).pdf');
  });

  it('judul kosong / non-Latin / CRLF tidak memecah header', () => {
    expect(contentDisposition('   ', 'pdf')).toBe(`inline; filename="materi.pdf"; filename*=UTF-8''materi.pdf`);
    const h = contentDisposition('ꦥꦠꦿ\r\nSet-Cookie: x=1', 'pdf');
    expect(h).not.toMatch(/[\r\n]/);
    expect(h).toContain('filename="Set-Cookie-x-1.pdf"');
    expect(contentDisposition('ꦥꦠꦿ', 'pdf')).toContain('filename="materi.pdf"');
  });

  it('judul sangat panjang dipotong', () => {
    const h = contentDisposition('a'.repeat(500), 'pdf');
    expect(/filename="([^"]*)"/.exec(h)![1]!.length).toBeLessThanOrEqual(84);
  });
});
