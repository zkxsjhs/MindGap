// 阅读页和页锚点笔记共用的导航参数，避免页面相互依赖。
export interface ReaderRoute {
  fileId?: string
  page?: number
}

export interface NoteRoute extends ReaderRoute {
  text?: string
}
