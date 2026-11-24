// 两端使用 shared 中同一份固定快照，各领域在首次访问时复制自己的数据。
import data from '../../../shared/mock/seed.json'
import type { StudySeed } from '../types/models'
export const seed: StudySeed = data
