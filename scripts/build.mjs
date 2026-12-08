import { mkdir, copyFile } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const output = new URL('dist/', root);
await mkdir(output, { recursive: true });
for (const file of ['index.html', 'styles.css', 'share.css', 'app.mjs', 'core.mjs', 'views.mjs', 'share.mjs', 'config.mjs', 'icon.svg']) {
  await copyFile(new URL(file, root), new URL(file, output));
}
await mkdir(new URL('vendor/', output), { recursive: true });
await mkdir(new URL('assets/', output), { recursive: true });
await copyFile(new URL('assets/story-sample.jpg', root), new URL('assets/story-sample.jpg', output));
for (const file of ['qrcode.js', 'qrcode-LICENSE']) await copyFile(new URL(`vendor/${file}`, root), new URL(`vendor/${file}`, output));
await copyFile(new URL('.nojekyll', root), new URL('.nojekyll', output));
console.log('已生成 GitHub Pages 静态网站：dist/');
