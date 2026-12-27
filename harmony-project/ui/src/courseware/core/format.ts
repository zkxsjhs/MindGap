// 课件文件大小的显示格式：小于 1 MB 用 KB（至少 1 KB），其余用一位小数的 MB。
export function formatSize(bytes: number) {
  return bytes < 1048576
    ? Math.max(1, Math.round(bytes / 1024)) + ' KB'
    : (bytes / 1048576).toFixed(1) + ' MB'
}
