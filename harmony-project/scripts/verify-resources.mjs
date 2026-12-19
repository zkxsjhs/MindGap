// 核对原生界面的令牌来源、资源引用和字体，避免主题逐渐偏离 Web。
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url))
const css = await readFile(path.join(root, '../web-project/src/shell/styles/tokens.css'), 'utf8')
const split = css.indexOf(":root[data-theme='dark']")
const tokens = (text) =>
  new Map(
    [...text.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6});/g)].map((row) => [row[1], row[2]]),
  )
const light = tokens(css.slice(css.indexOf(':root {'), split))
const dark = new Map([...light, ...tokens(css.slice(split))])
const read = async (file) => JSON.parse(await readFile(path.join(root, file), 'utf8'))
const base = (await read('entry/src/main/resources/base/element/color.json')).color
const night = (await read('entry/src/main/resources/dark/element/color.json')).color
for (const [rows, source] of [
  [base, light],
  [night, dark],
]) {
  for (const row of rows)
    assert.equal(row.value, source.get(row.name.replaceAll('_', '-')), row.name)
}
const colors = new Set(base.map((row) => row.name))
const fonts = new Set(
  (await read('entry/src/main/resources/base/element/float.json')).float.map((row) => row.name),
)
async function inspect(folder) {
  let count = 0
  for (const entry of await readdir(folder, { withFileTypes: true })) {
    const file = path.join(folder, entry.name)
    if (entry.isDirectory()) {
      count += await inspect(file)
      continue
    }
    if (!file.endsWith('.ets')) continue
    const text = await readFile(file, 'utf8')
    assert.match(text, /^\/\/[^\n]*[\u4e00-\u9fff]/u, file)
    if (!/[/\\](pages|navpages|components)[/\\]/.test(file)) continue
    assert.doesNotMatch(text, /#[0-9a-fA-F]{3,8}\b|\.fontSize\(\d/, file)
    for (const ref of text.matchAll(/\$r\('app\.(color|float)\.([a-z_]+)'\)/g)) {
      assert.ok((ref[1] === 'color' ? colors : fonts).has(ref[2]), ref[0])
    }
    count++
  }
  return count
}
const count = await inspect(path.join(root, 'entry/src/main/ets'))
console.log('主题令牌和 ' + count + ' 个界面文件的资源检查通过。')
