import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { extname, join, relative, resolve } from 'node:path'

const dist = resolve('docs/.vitepress/dist')

if (!existsSync(dist)) {
  console.error('找不到 docs/.vitepress/dist，请先运行 npm run docs:build')
  process.exit(1)
}

const htmlFiles = []
const cssFiles = []
function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) walk(path)
    else if (entry.name.endsWith('.html')) htmlFiles.push(path)
    else if (entry.name.endsWith('.css')) cssFiles.push(path)
  }
}
walk(dist)

const broken = new Set()
const hrefRe = /\b(?:href|src)=["']([^"']+)["']/g
const cssUrlRe = /\burl\(\s*(?:"([^"]*)"|'([^']*)'|([^)]*?))\s*\)/gi

function checkUrl(file, url, allowPageRoutes) {
  url = url.trim()
  if (!url || url.startsWith('#') || url.startsWith('//') || /^[a-z][a-z\d+.-]*:/i.test(url)) return

  const pathname = url.split(/[?#]/)[0]
  if (!pathname) return
  const decodedPath = decodeURIComponent(pathname)
  const target = pathname.startsWith('/') ? join(dist, decodedPath) : resolve(file, '..', decodedPath)

  const candidates = [target]
  if (allowPageRoutes && !extname(target)) {
    candidates.push(target + '.html', join(target, 'index.html'))
  }

  if (!candidates.some((path) => existsSync(path) && statSync(path).isFile())) {
    broken.add(relative(dist, file) + ' -> ' + url)
  }
}

for (const file of htmlFiles) {
  const html = readFileSync(file, 'utf8')
  for (const match of html.matchAll(hrefRe)) {
    checkUrl(file, match[1], true)
  }
}

for (const file of cssFiles) {
  const css = readFileSync(file, 'utf8')
  for (const match of css.matchAll(cssUrlRe)) {
    checkUrl(file, match[1] ?? match[2] ?? match[3], false)
  }
}

if (broken.size) {
  console.error('发现 %d 个无效内部链接或资源：', broken.size)
  for (const item of [...broken].sort()) console.error('  %s', item)
  process.exit(1)
}

console.log('检查了 %d 个 HTML 文件和 %d 个 CSS 文件，内部链接和静态资源均有效。', htmlFiles.length, cssFiles.length)
