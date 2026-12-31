import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { WALLPAPERS } from './wallpapers.js'

const OUT = join(resolve(dirname(fileURLToPath(import.meta.url)), '..'), 'public/img/wallpapers')

mkdirSync(OUT, { recursive: true })
for (const [name, draw] of Object.entries(WALLPAPERS)) {
  const file = join(OUT, `${name}.svg`)
  const content = draw()
  writeFileSync(file, content)
  console.log(`${file} ${(content.length / 1024).toFixed(1)} KB`)
}
