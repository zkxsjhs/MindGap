// 在书桌流程创建的临时用户里验证搜索和备份。截图只包含测试数据。
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'

export async function checkShell(page, visit, download, stored) {
  await visit('settings?section=data', '设置')
  const data = page.locator('#section-data')
  const exportData = async () =>
    JSON.parse((await download(data.getByRole('button', { name: '导出备份' }))).toString())
  const original = await exportData()
  assert.equal(original.stores.settings.ai.apiKey, '')
  const restore = async (backup) => {
    await data.locator('input[type=file]').setInputFiles({
      name: '复习.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(backup)),
    })
    await page.getByText('恢复到「测试同学」的书桌？', { exact: true }).waitFor()
    await page.getByRole('button', { name: '恢复备份', exact: true }).click()
    await page.getByText('备份已恢复', { exact: true }).first().waitFor()
  }
  const copy = structuredClone(original)
  const pdf = await readFile(new URL('./fixtures/structures.pdf', import.meta.url))
  const file = {
    id: 'test-pdf',
    name: '期末复习.pdf',
    type: 'pdf',
    size: pdf.length,
    pageCount: 2,
    lastPage: 1,
    lastOpenedAt: 0,
    createdAt: 1,
  }
  copy.stores.files.files = [file]
  copy.files = [{ id: file.id, mime: 'application/pdf', data: pdf.toString('base64') }]
  copy.stores.schedule.courses = Array.from({ length: 31 }, (_, i) => ({
    ...original.stores.schedule.courses[0],
    id: 'course-' + i,
    name: '期末复习 ' + (i + 1),
  }))
  Object.assign(copy.stores.snippets.snippets[0], {
    title: '期末复习',
    language: 'Python',
    tags: ['排序'],
  })
  copy.stores.notes.notes[0].title = '期末复习笔记'
  await restore(copy)
  assert.equal((await exportData()).files[0].data, copy.files[0].data)

  for (const width of [375, 768, 1280]) {
    await page.setViewportSize({ width, height: 850 })
    for (const colorScheme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme })
      await page.locator('html[data-theme="' + colorScheme + '"]').waitFor()
      await data.getByRole('button', { name: '清空当前书桌' }).click()
      await page.getByText('清空「测试同学」的书桌？', { exact: true }).waitFor()
      await screenshot('clear')
      await page.getByRole('button', { name: '取消', exact: true }).click()
      await page.keyboard.press('Control+k')
      const input = page.getByRole('combobox', { name: '搜索', exact: true })
      await input.fill('期末复习')
      const options = page.locator('#palette-list [role=option]')
      assert.equal(await options.count(), 30)
      for (const group of ['课程', '课件', '笔记', '代码'])
        await page.locator('#palette-list').getByText(group, { exact: true }).waitFor()
      await input.dispatchEvent('keydown', { key: 'Enter', isComposing: true })
      await input.press('ArrowDown')
      assert.equal(await input.getAttribute('aria-activedescendant'), 'palette-option-1')
      await input.fill('python #排序')
      assert.equal(await options.count(), 1)
      await screenshot('search')
      await input.press('Tab')
      const close = page.getByRole('button', { name: '关闭搜索' })
      assert.equal(await close.evaluate((button) => button === document.activeElement), true)
      if (width === 375) await close.click()
      else await close.press('Escape')
      await input.waitFor({ state: 'hidden' })

      async function screenshot(name) {
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        await page.screenshot({
          path: `.playwright/shell/${name}-${width}-${colorScheme}.png`,
          animations: 'disabled',
        })
      }
    }
  }
  await page.emulateMedia({ colorScheme: 'light' })
  await restore(original)
  assert.deepEqual((await stored('schedule')).courses, original.stores.schedule.courses)
}
