// Pagefind 默认只按“单个最高权重命中”选择页面小节，标题命中会压过正文中的完整命令。
// 例如搜索 "git clone" 时，标题 "Git 常用命令" 的权重更高，结果会指向页面开头，
// 而不是包含命令的「初始化与克隆」小节。
//
// 这里通过 vitepress-plugin-pagefind 公开的配置做一次覆盖度排序：
// 1. customSearchQuery 记录当前查询词，供 sort 使用；
// 2. pageResultCount 让每页先产出足够多的小节候选；
// 3. sort 优先展示覆盖更多查询词的小节，filter 保留每页的第一条。
//
// 注意：插件会把回调的源码序列化到浏览器端，函数必须自包含，
// 不能引用本模块外部的变量或导入。

export const searchResultPageCount = 100

export function customSearchQuery(input) {
  const segmenter = new Intl.Segmenter('zh-CN', { granularity: 'word' })
  const terms = []
  for (const part of segmenter.segment(input)) {
    if (part.isWordLike) terms.push(part.segment)
  }
  globalThis.__pagefindQueryTerms = terms
    .map((term) => term.replace(/^[\p{P}\p{S}]+|[\p{P}\p{S}]+$/gu, '').trim().toLowerCase())
    .filter(Boolean)
  return terms.join(' ')
}

export function sort(a, b) {
  const terms = globalThis.__pagefindQueryTerms || []
  if (terms.length < 2) return 0

  const scoreOf = (x) => {
    if (typeof x.__pagefindCoverage !== 'number') {
      const text = ((x.meta.title || []).join(' ') + ' ' + (x.meta.description || ''))
        .replace(/<[^>]+>/g, '')
        .toLowerCase()
      x.__pagefindCoverage = terms.reduce((count, term) => count + (text.includes(term) ? 1 : 0), 0)
    }
    return x.__pagefindCoverage
  }

  return scoreOf(b) - scoreOf(a)
}

export function filter(item, idx, array) {
  const pageOf = (candidate) => candidate.result?.url || candidate.route.split('#')[0]
  const page = pageOf(item)
  return array.findIndex((candidate) => pageOf(candidate) === page) === idx
}
