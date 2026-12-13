import { readFile, writeFile } from 'node:fs/promises'

// The only external file in the production page is Vite's bundled ES module.
// Inline it for file:// use without changing the normal HTTP build.
const html = await readFile('dist/index.html', 'utf8')
const module = /<script type="module"[^>]* src="\.\/(assets\/[^"]+\.js)"><\/script>/
const src = html.match(module)?.[1]
if (!src) throw Error('Missing Vite entry bundle')
const js = await readFile('dist/' + src, 'utf8')
const license = await readFile('node_modules/three/LICENSE', 'utf8')
const file = html.replace(
  module,
  () =>
    '<script type="module">\n/*\n' + license + '*/\n' + js.replace(/<\/script/gi, '<\\/script') + '\n</script>'
)
await writeFile('dist/Tiny-Planet-Moto.html', file)
// Keep previous local bookmarks working after the vehicle change.
await writeFile('dist/Tiny-Planet-BMX.html', file)
