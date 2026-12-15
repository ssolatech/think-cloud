import { defineConfig } from 'vite'
import fs from 'node:fs'
import path from 'node:path'

// 배포용 빌드에만 넣는 보안 정책(CSP). 이 앱 자신의 파일 말고는 스크립트 실행과 외부 통신을 모두 막는다.
// 작성한 생각은 폰(브라우저 저장소)에만 있고 어디로도 보내지 않는다. 글꼴도 앱 안에 들어 있다.
// 개발 서버는 인라인 스크립트(HMR)를 써야 해서 넣지 않는다.
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ')

const cspPlugin = {
  name: 'csp',
  apply: 'build',
  transformIndexHtml: (html) =>
    html.replace('<meta charset="UTF-8" />', `<meta charset="UTF-8" />
    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`),
}

// 체험판(데모) 빌드: 홈 화면 설치·서비스 워커 파일을 빼고, 검색엔진에 안 올라가게 noindex를 넣는다.
function demoPlugin() {
  let outDir = 'dist'
  return {
    name: 'demo',
    apply: 'build',
    configResolved: (c) => {
      outDir = path.resolve(c.root, c.build.outDir)
    },
    transformIndexHtml: (html) =>
      html
        .replace(/\n\s*<link rel="manifest"[^>]*>/, '')
        .replace('<meta charset="UTF-8" />', '<meta charset="UTF-8" />\n    <meta name="robots" content="noindex, nofollow" />'),
    closeBundle() {
      for (const f of ['sw.js', 'manifest.webmanifest']) fs.rmSync(path.join(outDir, f), { force: true })
    },
  }
}

export default defineConfig(({ mode }) => ({
  plugins: [cspPlugin, ...(mode === 'demo' ? [demoPlugin()] : [])],
  base: './',
  server: { port: 5178 },
  preview: { port: 5178 },
}))
