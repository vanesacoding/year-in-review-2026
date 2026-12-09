import { mkdir, copyFile, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
const root = new URL('../', import.meta.url);
const output = new URL('dist/', root);
const modules = ['app.mjs', 'core.mjs', 'views.mjs', 'view-kit.mjs', 'guided-views.mjs', 'journey-model.mjs', 'long-image.mjs', 'share.mjs', 'share-codec.mjs', 'annual-story.mjs', 'doodles.mjs', 'review-card.mjs', 'archive-data.mjs', 'archive-ui.mjs', 'archive-canvas.mjs', 'platform.mjs', 'platform-web.mjs', 'photo-store.mjs', 'zip.mjs'];
modules.push('question-app.mjs','question-model.mjs','question-data.mjs','question-views.mjs','question-image.mjs');
const resources = [...modules, 'styles.css', 'share.css', 'heytea.css', 'card.css', 'archive.css', 'journey.css', 'questions.css', 'vendor/qrcode.js', 'assets/story-sample.jpg', 'assets/demo-walk.jpg', 'assets/demo-cake.jpg', 'assets/demo-cat.jpg'];
const files = new Map(await Promise.all(resources.map(async name => [name, await readFile(new URL(name, root))])));
// A shared content fingerprint also changes URLs when imported dependencies change.
const hash = createHash('sha256');
for (const [name, content] of files) hash.update(name).update(content);
const version = hash.digest('hex').slice(0, 12);
const versioned = name => name.replace(/\.([^.]+)$/, `.${version}.$1`);
await mkdir(output, { recursive: true });
await mkdir(new URL('vendor/', output), { recursive: true });
await mkdir(new URL('assets/', output), { recursive: true });
for (const [name, content] of files) {
  let result = content;
  if (modules.includes(name)) {
    result = content.toString('utf8');
    for (const dependency of modules) result = result.replaceAll(`'./${dependency}'`, `'./${versioned(dependency)}'`);
    for(const asset of resources.filter(n=>n.startsWith('assets/')))result=result.replaceAll(`./${asset}`,`./${versioned(asset)}`);
  }
  await writeFile(new URL(versioned(name), output), result);
}
let html = await readFile(new URL('index.html', root), 'utf8');
for (const name of resources) html = html.replaceAll(`./${name}`, `./${versioned(name)}`);
await writeFile(new URL('index.html', output), html);
for (const name of ['icon.svg', '.nojekyll', 'vendor/qrcode-LICENSE']) await copyFile(new URL(name, root), new URL(name, output));
console.log('已生成 GitHub Pages 静态网站：dist/');
