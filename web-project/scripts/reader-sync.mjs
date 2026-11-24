// 只写入固定的 rawfile/reader。已有资源若经人工修改，整批同步会在写入前停止。
import { createHash } from 'node:crypto'
import { access, lstat, mkdir, readFile, readdir, rename, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = fileURLToPath(new URL('../../', import.meta.url))
const source = path.join(root, 'web-project/dist-reader')
const target = path.join(root, 'harmony-project/entry/src/main/resources/rawfile/reader')
const manifestName = 'studydock-reader-manifest.json'
const digest = (bytes) => createHash('sha256').update(bytes).digest('hex')

async function optionalInfo(file) {
  try {
    return await lstat(file)
  } catch (error) {
    if (error.code === 'ENOENT') return undefined
    throw error
  }
}

async function checkPath(file) {
  const relative = path.relative(root, file)
  if (!relative || relative.startsWith('..') || path.isAbsolute(relative))
    throw new Error('目标超出项目目录')
  let current = root
  for (const part of relative.split(path.sep)) {
    current = path.join(current, part)
    if ((await optionalInfo(current))?.isSymbolicLink())
      throw new Error('同步目标包含符号链接：' + relative)
  }
}

async function getAssets() {
  await access(path.join(source, 'study-reader.js')).catch(() => {
    throw new Error('请先运行 npm run build:reader 生成离线资源')
  })
  const names = [
    'viewer.html',
    'study-reader.js',
    'pdf.worker.min.mjs',
    'reader-resources/THIRD_PARTY_NOTICES.txt',
  ]
  for (const group of ['cmaps', 'standard_fonts']) {
    const folder = 'reader-resources/' + group
    for (const entry of await readdir(path.join(source, folder), { withFileTypes: true })) {
      if (entry.isFile() && /^(?:[\w.-]+\.(?:bcmap|pfb|ttf)|LICENSE[\w-]*)$/.test(entry.name))
        names.push(folder + '/' + entry.name)
    }
  }
  return names.sort()
}

async function loadManifest() {
  const manifest = path.join(target, manifestName)
  await checkPath(manifest)
  if (!(await optionalInfo(manifest))) return {}
  const parsed = JSON.parse(await readFile(manifest, 'utf8'))
  if (
    parsed.generator !== 'StudyDock Reader' ||
    parsed.version !== 1 ||
    typeof parsed.files !== 'object' ||
    !parsed.files
  ) {
    throw new Error('目标中已有其他来源的资源清单，请手工合并后重试')
  }
  return parsed.files
}

async function planCopy(names, previous) {
  const files = {}
  const changed = []
  for (const name of names) {
    const output = path.join(target, name)
    await checkPath(output)
    const bytes = await readFile(path.join(source, name))
    files[name] = digest(bytes)
    const exists = await optionalInfo(output)
    const old = exists ? digest(await readFile(output)) : undefined
    if (old === files[name]) continue
    if (old && old !== previous[name]) throw new Error('检测到人工或外部资源，未执行同步：' + name)
    changed.push({ output, bytes, exists: Boolean(exists) })
  }
  return { files, changed }
}

async function writeAsset({ output, bytes, exists }) {
  await mkdir(path.dirname(output), { recursive: true })
  if (!exists) {
    await writeFile(output, bytes, { flag: 'wx' })
    return
  }
  const temp = output + '.studydock-' + process.pid + '.tmp'
  await writeFile(temp, bytes, { flag: 'wx' })
  await rename(temp, output)
}

async function main() {
  const names = await getAssets()
  const previous = await loadManifest()
  const { files, changed } = await planCopy(names, previous)
  for (const asset of changed) await writeAsset(asset)
  const output = path.join(target, manifestName)
  const bytes = Buffer.from(
    JSON.stringify({ generator: 'StudyDock Reader', version: 1, files }, null, 2) + '\n',
  )
  const exists = Boolean(await optionalInfo(output))
  if (!exists || !(await readFile(output)).equals(bytes))
    await writeAsset({ output, bytes, exists })
  process.stdout.write('离线资源 ' + names.length + ' 项，更新 ' + changed.length + ' 项。\n')
}
main().catch((error) => {
  process.stderr.write(error.message + '\n')
  process.exitCode = 1
})
