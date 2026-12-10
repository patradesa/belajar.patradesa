/**
 * Cetak halaman materi: A4 tegak, semua bagian accordion ikut tercetak, panel progres/AI & tombol tidak tampil.
 * (Sertifikat tetap A4 mendatar — diuji di certificates.spec.ts.) Unduhan PDF materi bernama sesuai judul.
 */
import { expect, test, type Page } from '@playwright/test';
import { isA4, pdfPageSizes } from './pdf-size';

const ORIGIN = 'http://localhost:8787';

async function devLogin(page: Page, email: string, roles: string[] = []) {
  const r = await page.request.post('/api/v1/auth/dev-login', { headers: { origin: ORIGIN }, data: { email, name: email.split('@')[0], roles } });
  expect(r.status()).toBe(200);
  const me = await (await page.request.get('/api/v1/me')).json();
  return { origin: ORIGIN, 'x-csrf-token': me.csrfToken as string };
}

test('cetak materi: A4 tegak, semua bagian terbuka, tanpa aside/tombol; unduhan PDF bernama judul', async ({ browser, page }) => {
  const stamp = Date.now();
  const adminCtx = await browser.newContext();
  const admin = await adminCtx.newPage();
  const ah = await devLogin(admin, `admin-cetak-${stamp}@contoh.test`, ['admin']);
  const course = await (await admin.request.post('/api/v1/admin/courses', { headers: ah, data: { slug: `cetak-${stamp}`, title: 'Kelas Cetak E2E', visibility: 'public' } })).json();
  const panjang = Array.from({ length: 12 }, (_, i) => `Paragraf isi ke-${i + 1} yang cukup panjang untuk mengisi halaman cetak materi desa.`).join('\n\n');
  const src = `Pengantar materi cetak.\n\n## Bagian Satu\n\n${panjang}\n\n## Bagian Dua\n\nIsi khusus bagian dua.\n\n## Bagian Tiga\n\nIsi khusus bagian tiga.`;
  const lesson = await (
    await admin.request.post(`/api/v1/admin/courses/${course.id}/lessons`, {
      headers: ah,
      data: { title: 'Bacaan Cetak', contentType: 'html', contentSource: src, requiredActiveSeconds: 0 },
    })
  ).json();
  const pdfLesson = await (
    await admin.request.post(`/api/v1/admin/courses/${course.id}/lessons`, {
      headers: ah,
      data: { title: 'Modul 2: Perencanaan Désa', contentType: 'pdf', requiredActiveSeconds: 0 },
    })
  ).json();
  const put = await admin.request.put(`/api/v1/admin/lessons/${pdfLesson.id}/file`, {
    headers: { ...ah, 'content-type': 'application/pdf' },
    data: Buffer.from('%PDF-1.4\n% dokumen uji fiktif\n%%EOF'),
  });
  expect(put.status()).toBe(200);
  expect((await admin.request.post(`/api/v1/admin/courses/${course.id}/publish`, { headers: ah })).status()).toBe(200);
  await adminCtx.close();

  const lh = await devLogin(page, `peserta-cetak-${stamp}@contoh.test`);
  expect((await page.request.post(`/api/v1/courses/${course.id}/enroll`, { headers: lh })).status()).toBeLessThan(300);

  await page.goto(`/materi/${lesson.id}`);
  await expect(page.getByRole('button', { name: /Bagian Satu/ })).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByRole('button', { name: /Bagian Tiga/ })).toHaveAttribute('aria-expanded', 'false');
  await expect(page.getByText('Isi khusus bagian tiga.')).toHaveCount(0); // panel tertutup belum dipasang

  // Cetak sungguhan (printToPDF memicu beforeprint): A4 tegak.
  const sizes = pdfPageSizes(await page.pdf({ preferCSSPageSize: true }));
  expect(sizes.length).toBeGreaterThan(0);
  for (const s of sizes) expect(isA4(s, 'portrait'), JSON.stringify(s)).toBe(true);
  // beforeprint telah memasang semua panel; status layar tidak berubah.
  await expect(page.getByText('Isi khusus bagian tiga.')).toHaveCount(1);
  await expect(page.getByRole('button', { name: /Bagian Tiga/ })).toHaveAttribute('aria-expanded', 'false');

  // Tampilan media cetak: semua bagian tampil, aside/tombol tersembunyi.
  await page.emulateMedia({ media: 'print' });
  await expect(page.getByText('Isi khusus bagian dua.')).toBeVisible();
  await expect(page.getByText('Isi khusus bagian tiga.')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Progres belajar' })).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Pendamping AI' })).toBeHidden();
  await expect(page.getByRole('button', { name: /Buka semua bagian|Tutup semua bagian/ })).toBeHidden();
  await expect(page.getByRole('button', { name: 'Lanjut ke bagian berikutnya' })).toBeHidden();
  await expect(page.getByRole('link', { name: /Kembali ke kelas/ })).toBeHidden();
  await page.emulateMedia({ media: 'screen' });

  // Unduhan PDF materi: nama dari judul (ASCII aman + UTF-8).
  const f = await page.request.get(`/api/v1/lessons/${pdfLesson.id}/file`);
  expect(f.status()).toBe(200);
  const cd = f.headers()['content-disposition'];
  expect(cd).toContain('filename="Modul-2-Perencanaan-Desa.pdf"');
  expect(cd).toContain(`filename*=UTF-8''${encodeURIComponent('Modul 2 Perencanaan Désa.pdf')}`);
});

test('cetak: dokumen yang memuat .cert-sheet tetap A4 mendatar (halaman bernama sertifikat)', async ({ page }) => {
  // Tanpa Studio: pasang lembar sertifikat minimal di halaman aplikasi (CSS sama dengan CertificatePage).
  await page.goto('/');
  await page.evaluate(() => {
    const sheet = document.createElement('article');
    sheet.className = 'cert-sheet';
    const inner = sheet.appendChild(document.createElement('div'));
    inner.className = 'cert-sheet-inner';
    inner.appendChild(document.createElement('h1')).textContent = 'Sertifikat Kelulusan';
    document.querySelector('main')!.replaceChildren(sheet);
  });
  const sizes = pdfPageSizes(await page.pdf({ preferCSSPageSize: true }));
  expect(sizes.length).toBeGreaterThan(0);
  for (const s of sizes) expect(isA4(s, 'landscape'), JSON.stringify(s)).toBe(true);
});
