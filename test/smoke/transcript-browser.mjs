// Local-only transcript check. Read the host at the reviewed revision, not its working tree.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

const output = resolve(process.argv[2] ?? 'artifacts/transcript');
const host = process.env.PI_WEB_SOURCE ?? '../pi-web';
const upstream = path => execFileSync('git', ['-C', host, 'show', `57a48a4b:src/client/${path}`], { encoding: 'utf8' });
const { chromium } = await import(process.env.PI_WEB_SMOKE_PLAYWRIGHT_ROOT
  ? pathToFileURL(join(resolve(process.env.PI_WEB_SMOKE_PLAYWRIGHT_ROOT), 'index.mjs')).href : 'playwright');
const bundle = await build({
  entryPoints: ['test/smoke/transcript-fixture.mjs'], bundle: true, write: false,
  plugins: [{ name: 'host-snapshot', setup(build) {
    build.onResolve({ filter: /^\.\/(chatGroups|chatInterventions|transcriptRenderers|pluginPeer)$/ }, ({ path }) => ({ path: path.slice(2), namespace: 'host' }));
    build.onLoad({ filter: /.*/, namespace: 'host' }, ({ path }) => ({
      contents: path === 'pluginPeer' ? 'export function createPluginBackend(){ throw Error("No backend in transcript fixture"); }'
        : upstream(`src/${path === 'transcriptRenderers' ? 'plugins/' : ''}${path}.ts`),
      loader: 'ts', resolveDir: process.cwd(),
    }));
  } }],
});
const palette = upstream('index.html').match(/^\s*--pi-[\w-]+: [^;]+;/gm).join('\n');
const css = upstream('src/theme/base/uiTranscript.css');
const browser = await chromium.launch({ executablePath: process.env.PI_WEB_SMOKE_BROWSER_EXECUTABLE });
try {
  await mkdir(output, { recursive: true });
  for (const [name, width, height] of [['desktop', 1240, 900], ['narrow', 390, 844]]) {
    const page = await browser.newPage({ viewport: { width, height }, colorScheme: 'light' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/*', route => route.abort());
    await page.setContent(`<style>:root { ${palette} } ${css}
      body { margin: 0; background: var(--pi-bg); color: var(--pi-text); font: 14px system-ui; }
      main { max-width: 860px; padding: 16px; margin: auto; display: grid; gap: 12px; }
      .event { padding: 8px; }
    </style><main></main>`);
    await page.addScriptTag({ content: bundle.outputFiles[0].text });
    assert.deepEqual(errors, []);
    const cards = page.locator('.card');
    assert.equal(await cards.count(), 3);
    assert.ok(await cards.first().getByText('Checking installation examples').isVisible());
    for (const [index, action] of ['status', 'output'].entries()) {
      assert.ok(await cards.nth(index + 1).getByText(action, { exact: true }).isVisible(), action);
    }
    assert.equal(await page.locator('.activity').count(), 2);
    assert.equal(await page.locator('.card h3').filter({ hasText: 'management' }).count(), 2);
    assert.ok(await page.locator('.fallback').isVisible());
    assert.deepEqual(await page.locator('.event').allTextContents(), ['read', 'bash', 'subagent_wait']);
    for (const group of await page.locator('.activity').all()) {
      const event = group.locator('.event').first();
      assert.ok(await event.isHidden());
      await group.locator('summary').click();
      assert.ok(await event.isVisible());
      await group.locator('summary').click();
      assert.ok(await event.isHidden());
    }
    await page.mouse.move(0, 0);
    assert.ok(await cards.evaluateAll(nodes => nodes.every(node => node.checkVisibility() && node.scrollWidth <= node.clientWidth)));
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(errors, []);
    const path = join(output, `${name}.png`);
    await page.screenshot({ path, fullPage: true });
    console.log(`Passed ${name}: ${path}`);
    await page.close();
  }
} finally { await browser.close(); }
