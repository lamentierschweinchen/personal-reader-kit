import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, readFile } from 'node:fs/promises';
import { buildShowcase } from './build.mjs';
import { serve } from './serve.mjs';

const hosted = process.env.SHOWCASE_BASE_URL;
if (!hosted && !process.argv.includes('--skip-build')) await buildShowcase();
const playwright = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const expectedBytes = await readFile(new URL('../examples/darwin-wallace/edition/library.json', import.meta.url));
const [edition] = JSON.parse(expectedBytes);
const results = new URL('../test-results/showcase/darwin-wallace/', import.meta.url);
await mkdir(results, { recursive: true });

for (const engine of ['chromium', 'webkit']) {
  const server = hosted ? null : await serve();
  const origin = hosted ?? `http://127.0.0.1:${server.address().port}`;
  const root = `${origin}/darwin-wallace/`;
  const executablePath = process.env[engine === 'chromium' ? 'CHROME_PATH' : 'WEBKIT_PATH'];
  const browser = await playwright[engine].launch({ headless: true, ...(executablePath ? { executablePath } : {}) });
  let stopped = false;
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: 'reduce' });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(`${origin}/library/`);
    const entry = page.locator('[data-edition="darwin-wallace"]');
    await entry.locator('[data-preview]').click();
    await page.locator('dialog[open]').getByRole('link', { name: /Read this edition/ }).click();
    await page.waitForURL(root);
    const license = page.locator('#dialog[open]');
    await license.getByText('About this transcription', { exact: true }).waitFor();
    await license.getByText('Full Project Gutenberg license', { exact: true }).click();
    assert.match(await license.locator('pre').textContent(), /1\.E\.9\./);
    await license.getByRole('button', { name: 'Continue to the reader' }).click();
    await license.waitFor({ state: 'hidden' });
    assert.deepEqual(await (await page.request.get(root + 'library.json')).body(), expectedBytes);
    await page.reload();
    await page.getByRole('button', { name: /^Read$/ }).click();
    const surface = page.locator('#reading-text[data-position-ready="true"]');
    await surface.waitFor();
    const note = edition.sections[0].blocks.find(block => block.kind === 'note');
    await page.getByRole('button', { name: 'Original footnote on printed page 45' }).click();
    assert.equal(await page.locator('#journal-note-text [data-block]').textContent(), note.text);
    await page.keyboard.press('Escape');
    await license.waitFor({ state: 'hidden' });
    const readingRoute = new URL(page.url()).hash;
    await page.getByRole('link', { name: 'Compare', exact: true }).click();
    await page.getByRole('heading', { name: 'An island dog and two horses' }).waitFor();
    const horses = page.locator('[data-action="journal-jump"][data-reading="horses"]');
    await horses.click();
    assert.equal(await page.evaluate(() => document.activeElement?.id), 'study-reading-horses');
    await page.locator('[data-action="journal-context"][data-reading="horses"]').click();
    await page.locator('#context-text[data-location-ready="true"]').waitFor();
    await page.keyboard.press('Escape');
    await license.waitFor({ state: 'hidden' });
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.getByRole('link', { name: /What survives the bad season/ }).first().click();
    await page.getByRole('heading', { name: 'What survives the bad season?' }).waitFor();
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.getByRole('button', { name: /Return to your book/ }).click();
    await surface.waitFor();
    assert.equal(new URL(page.url()).hash, readingRoute);
    await page.locator('#offline-status').getByText(/Available offline/).waitFor();
    assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.ready).scope), root);
    if (server) {
      await new Promise(resolve => { server.close(resolve); server.closeAllConnections(); });
      stopped = true;
      await assert.rejects(() => page.request.get(root + 'network-negative-control', { timeout: 2000 }));
      await page.reload();
      await surface.waitFor();
      await page.getByRole('button', { name: 'Sources', exact: true }).click();
      await page.getByRole('button', { name: 'Project Gutenberg license', exact: true }).click();
      await page.getByText('Full Project Gutenberg license', { exact: true }).click();
      assert.match(await page.locator('#dialog pre').textContent(), /Section 5\./);
    }
    assert.deepEqual(errors, []);
    await page.screenshot({ path: new URL(`${hosted ? 'hosted' : 'local'}-${engine}.png`, results).pathname });
    console.log(JSON.stringify({ engine, hosted: Boolean(hosted), exactEdition: true, comparison: true, originalFootnote: true, licenseOnce: true, stoppedOriginReload: stopped }));
  } finally {
    await browser.close();
    if (server && !stopped) await new Promise(resolve => server.close(resolve));
  }
}
