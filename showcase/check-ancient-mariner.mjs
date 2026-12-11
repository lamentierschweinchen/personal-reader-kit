import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {mkdir} from 'node:fs/promises';
import {serve} from './serve.mjs';

const playwright = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const live = process.env.REVIEW_LIVE === '1';
const name = 'The Rime of the Ancient Mariner';
const root = '/ancient-mariner/';
const editionHash = '09761c1603580ad44d2091eda694e99f5dc414e214c98eaea6a831734b1f44d6';

for (const [engine, width, executablePath] of [
  ['chromium', 1440, process.env.CHROME_PATH],
  ['webkit', 390, process.env.WEBKIT_PATH],
]) {
  const local = live ? null : await serve();
  const base = live ? 'https://newreading.app' : 'http://127.0.0.1:' + local.address().port;
  const stop = async () => {
    if (!local?.listening) return;
    const closed = new Promise(resolve => local.close(resolve));
    local.closeAllConnections();
    await closed;
  };
  const browser = await playwright[engine].launch({executablePath: executablePath || undefined});
  try {
    const page = await browser.newPage({viewport: {width, height: 900}, hasTouch: width < 600, reducedMotion: 'reduce'});
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(base + '/library/');
    await page.locator('#search').fill('Coleridge');
    const card = page.locator('[data-edition="ancient-mariner"]');
    await card.getByRole('link', {name: 'About this edition'}).click();
    const listing = page.getByRole('dialog', {name});
    await listing.getByText('The poem and its marginal gloss', {exact: true}).waitFor();
    if (process.env.REVIEW_OUTPUT) {
      await mkdir(process.env.REVIEW_OUTPUT, {recursive: true});
      await page.screenshot({path: process.env.REVIEW_OUTPUT + '/' + engine + '-library.png'});
    }
    await listing.getByRole('link', {name: 'Read this edition', exact: true}).click();
    await page.waitForURL(base + root);
    const notice = page.getByRole('dialog', {name: 'About this transcription'});
    await notice.getByText('Full Project Gutenberg license', {exact: true}).click();
    assert.match(await notice.locator('pre').textContent(), /Section 5\./);
    await notice.getByRole('button', {name: 'Continue', exact: true}).click();
    await notice.waitFor({state: 'hidden'});
    // The browser dispatches the dialog close event after hiding the element.
    await page.waitForFunction(hash => localStorage.getItem('newreading-mariner-license-' + hash) === 'shown', editionHash);
    const response = await page.request.get(base + root + 'library.json');
    assert.equal(response.status(), 200);
    assert.equal(createHash('sha256').update(await response.body()).digest('hex'), editionHash);
    const manifest = await (await page.request.get(base + root + 'manifest.webmanifest')).json();
    assert.equal(manifest.id, root);
    assert.equal(manifest.start_url, root);
    assert.equal(manifest.scope, root);
    assert.ok(manifest.icons.every(icon => icon.src.startsWith(root)));
    const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
    assert.equal(scope, base + root);
    await page.reload();
    await page.getByRole('button', {name: 'Begin reading'}).click();
    await page.locator('#reading-text[data-position-ready="true"]').waitFor();
    assert.equal(await notice.count(), 0, 'The same edition opens without repeating its notice.');
    await page.getByRole('button', {name: 'Contents', exact: true}).click();
    await page.getByRole('button', {name: 'Part IV', exact: true}).click();
    const line = page.locator('#reading-text [data-block]').filter({hasText: 'And I blessed them unaware:'});
    await line.evaluate(node => node.scrollIntoView({block: 'center'}));
    const stanza = line.locator('xpath=..');
    const summary = stanza.locator('.phone-notes summary');
    if (width < 600) await summary.press('Enter');
    const gloss = width < 600 ? stanza.locator('.phone-notes') : stanza.locator('.desktop-notes');
    await gloss.getByText('He blesseth them in his heart.', {exact: true}).waitFor();
    if (process.env.REVIEW_OUTPUT) await page.screenshot({path: process.env.REVIEW_OUTPUT + '/' + engine + '-reader.png'});
    if (width < 600) await summary.press('Enter');
    await page.getByRole('button', {name: 'Sources', exact: true}).click();
    await page.getByRole('button', {name: 'Read the Oxford editor’s apparatus', exact: true}).click();
    assert.equal(await page.locator('#dialog .linenote').count(), 108);
    await page.getByRole('button', {name: 'Back to sources', exact: true}).click();
    await page.getByRole('dialog', {name: 'Sources', exact: true}).getByRole('button', {name: 'Project Gutenberg license', exact: true}).click();
    await page.getByRole('dialog', {name: 'Project Gutenberg license'}).waitFor();
    await page.keyboard.press('Escape');
    await page.locator('#dialog').waitFor({state: 'hidden'});

    const selected = await line.evaluate(block => {
      const first = document.createTreeWalker(block, NodeFilter.SHOW_TEXT).nextNode();
      const range = new Range();
      range.setStart(first, 0);
      range.setEnd(first, Math.min(20, first.length));
      getSelection().removeAllRanges();
      getSelection().addRange(range);
      document.dispatchEvent(new Event('selectionchange'));
      return range.toString();
    });
    assert.ok(selected.length > 10);
    await page.locator('#selection-save').click();
    assert.equal(await page.locator('#dialog .dialog-quote').textContent(), selected);
    const note = 'Isolated Mariner publication check';
    await page.locator('#note-text').fill(note);
    await page.getByRole('button', {name: 'Save on this device', exact: true}).click();
    await page.locator('#dialog').waitFor({state: 'hidden'});
    if (local) {
      await page.waitForFunction(() => navigator.serviceWorker.controller);
      await stop();
      await assert.rejects(fetch(base + root));
      await page.reload();
      await page.locator('#reading-text[data-position-ready="true"]').waitFor();
      const box = await line.boundingBox();
      assert.ok(box.y < 900 && box.y + box.height >= 0);
    }
    await page.getByRole('link', {name: 'Passages', exact: true}).click();
    await page.getByText(note, {exact: true}).waitFor();
    assert.deepEqual(errors, []);
    console.log(`${engine} ${width}px: catalog, exact edition, notice, gloss, notes${live ? '' : ' and stopped-origin recovery'} passed`);
  } finally {
    await browser.close();
    await stop();
  }
}
