// Optional packaging only. The modular site itself requires no build.
import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const bundle = async (file, define = {}) =>
  (
    await build({
      absWorkingDir: process.cwd(),
      entryPoints: [file],
      minify: true,
      write: false,
      bundle: true,
      format: 'iife',
      target: 'es2021',
      define,
      logOverride: { 'empty-import-meta': 'silent' },
    })
  ).outputFiles[0].text
const agent = await bundle('worker.mjs')
const sounds = await bundle('synth.mjs')
const js = await bundle('main.mjs', {
  EMBEDDED_AGENT_CODE: JSON.stringify(agent),
  EMBEDDED_SOUND_CODE: JSON.stringify(sounds),
})
const read = (p) => readFileSync(p, 'utf8')
const licences = read('THREE-LICENSE.txt') + '\n' + read('RATINABOX-LICENSE.txt')
writeFileSync(
  process.argv[2] || 'Alderwick.html',
  read('index.html')
    .replace('<link rel="stylesheet" href="style.css" />', () => '<style>' + read('style.css') + '</style>')
    .replace(
      '<script type="module" src="./main.mjs"></script>',
      () => '<script>/*' + licences + '*/\n' + js.replace(/<\/script/gi, '<\\/script') + '</script>',
    ),
)
