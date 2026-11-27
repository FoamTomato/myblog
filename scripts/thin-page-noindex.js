/* global hexo */
'use strict'

/*
 * 给薄聚合页注入 <meta name="robots" content="noindex,follow">。
 *
 * 为什么不用 robots.txt 的 Disallow:
 *   Disallow = 爬虫不抓这个页面 = 页面上的全部出链对爬虫等同不存在,
 *   聚合页恰恰是"把权重传给文章"的通道,屏蔽掉等于连发现路径一起切断。
 *   noindex,follow 才是想要的语义:允许抓、允许顺着链接爬、但不进索引。
 *   依据见 .harness/wiki/seo-google.md(元标记)与 .harness/wiki/seo-bing.md 第 7 节。
 *
 * 为什么这些页面该 noindex:
 *   本站 297 个标签页对应 91 篇文章,其中 225 个只挂 1 篇(75.8%),
 *   与文章页内容高度重合,属典型薄内容;聚合页:正文页 ≈ 3.9:1。
 *   它们大量占用抓取配额,并贡献 GSC「已抓取-尚未编入索引」。
 *
 * 命中范围(只挑真正薄的,不碰要参与排名的页):
 *   ✅ 单个标签页 /tags/<name>/ 及其分页
 *   ✅ 归档年/月页 /archives/<year>/[<month>/] 及其分页
 *   ✅ 各类列表页的分页 /page/N/、/categories/<slug>/page/N/、/archives/page/N/
 *   ❌ 首页、文章页、9 个分类页首页、/archives/ 首页、/tags/ 与 /categories/ 索引页、
 *      /about/ —— 这些要参与排名,且都在 sitemap 内
 *   ❌ scripts/redirect-alias.js 产的老 URL 跳转桩 —— 它们靠 canonical 把权重
 *      合并到新 URL,加 noindex 会干扰合并,绝对不能碰
 */

const META = '<meta name="robots" content="noindex,follow">'

// data.path 形如 'tags/Java/index.html'、'archives/2022/page/2/index.html'
const PATTERNS = [
  /^tags\/[^/]+\/(page\/\d+\/)?index\.html$/,          // 单个标签页 + 其分页
  /^archives\/\d{4}\/(\d{2}\/)?(page\/\d+\/)?index\.html$/, // 归档年/月页 + 其分页
  /^archives\/page\/\d+\/index\.html$/,                // 归档列表分页
  /^categories\/[^/]+\/page\/\d+\/index\.html$/,       // 分类分页(分类首页不含)
  /^page\/\d+\/index\.html$/                           // 首页分页
]

const shouldNoindex = (p) => PATTERNS.some((re) => re.test(p))

hexo.extend.filter.register('after_render:html', function (str, data) {
  const p = String((data && data.path) || '').replace(/^\/+/, '')
  if (!p || !shouldNoindex(p)) return str
  // 幂等:主题将来若自己输出了 robots meta,就不再叠加一份
  if (/<meta\s+name=["']robots["']/i.test(str)) return str
  return str.replace(/<head>/i, '<head>' + META)
})
