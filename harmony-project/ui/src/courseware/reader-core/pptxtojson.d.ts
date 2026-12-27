// 发布包的 main 指向 UMD；显式选择带命名导出的 ESM，并复用上游的声明。
declare module 'pptxtojson/dist/index.js' {
  export { parse } from 'pptxtojson'
}
