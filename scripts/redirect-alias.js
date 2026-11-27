/* global hexo */
'use strict'

/*
 * 老 URL 跳转页生成器(URL 迁移用,静态站的"301")。
 *
 * 文章 front-matter 里声明历史路径:
 *   permalink: performance/mysql-performance-tuning/   <- 新英文规范 URL
 *   redirect_from:
 *     - "2025/08/20/0.6.1-MySQL性能优化全攻略/"          <- 老中文 URL
 *
 * 本脚本在每个老路径生成一个跳转页:
 *   <meta http-equiv="refresh" content="0; url=新URL"> + rel=canonical 指向新 URL
 * Google/百度都把 0 秒 meta refresh 当作永久重定向处理,
 * 老 URL 的收录与权重会合并到新 URL,访客/爬虫到达老链接即刻跳转。
 * 跳转页是纯 route,不进 sitemap(sitemap 只收新 URL)。
 *
 * ---- 额外产物:public/nginx-redirects.map ----
 * meta refresh 只是**兜底**:百度搜索资源平台的「改版工具」明确只收 301,
 * 非 301 跳转一律拒收;Bing/Google 虽然认 meta refresh,但要多一次 HTML 往返
 * (多耗一份抓取预算)。所以同一份映射额外导出成 nginx map 文件,
 * 由服务端 `return 301` 直接命中(套用方式见 tools/nginx-seo.README.md)。
 *
 * 两者不冲突:301 命中时请求根本到不了跳转桩,跳转桩永远不会被访问;
 * 服务端配置万一没套上(或回滚),跳转桩继续兜底,不会出现死链。
 *
 * 文件格式(nginx map 的 include 片段,每行一条):
 *   "/老路径/" "https://xiaohang.site/新路径/";
 * 每个老路径输出两行——未编码(UTF-8 原文)与 encodeURI 编码形态各一行,
 * 这样无论 map 挂在 $uri(已解码)还是 $request_uri(未解码)上都能精确命中。
 * 纯 ASCII 路径两种形态相同,只输出一行(nginx map 重复 key 会告警)。
 *
 * 注:.map 不以 / 或 .html 结尾,sitemap-index.js 的 isIndexablePage() 会排除它;
 * 且它是 generator route 而非 locals.pages 成员,根本不会进 sitemap。
 */

hexo.extend.generator.register('redirect_alias', function (locals) {
  const base = String(this.config.url || '').replace(/\/+$/, '')
  const routes = []

  // nginx map 条目:老路径(带首尾斜杠) -> 新绝对 URL
  const mapPairs = []
  const addMapEntry = (oldPath, target) => {
    // 老路径统一规范化成 /a/b/ 形态:$uri / $request_uri 都是这个形状
    const p = '/' + String(oldPath).replace(/^\/+/, '').replace(/\/+$/, '') + '/'
    // 含双引号的路径无法安全写进 nginx 配置,直接跳过(实际不会出现)
    if (p.indexOf('"') !== -1 || target.indexOf('"') !== -1) return
    mapPairs.push([p, target])
  }

  const stub = (target) =>
    '<!DOCTYPE html>\n<html lang="zh-CN">\n<head>\n<meta charset="utf-8">\n' +
    '<title>页面已迁移</title>\n' +
    '<link rel="canonical" href="' + target + '">\n' +
    '<meta http-equiv="refresh" content="0; url=' + target + '">\n' +
    '<script>location.replace("' + target + '")</script>\n' +
    '</head>\n<body>\n<p>本文已迁移至 <a href="' + target + '">' + target + '</a></p>\n' +
    '</body>\n</html>\n'

  locals.posts.forEach((post) => {
    let aliases = post.redirect_from
    if (!aliases) return
    if (!Array.isArray(aliases)) aliases = [aliases]
    // 新规范 URL(英文路径,纯 ASCII;encodeURI 兜底)
    const target = encodeURI(base + '/' + String(post.path).replace(/^\/+/, ''))
    aliases.forEach((a) => {
      const p = String(a).replace(/^\/+/, '').replace(/\/+$/, '') + '/index.html'
      routes.push({ path: p, data: stub(target) })
      addMapEntry(a, target)
    })
  })

  // 分类页:category_map 改英文 slug 后,老中文分类 URL 也补跳转
  locals.categories.forEach((cat) => {
    const newPath = String(cat.path).replace(/^\/+/, '')
    const oldPath = 'categories/' + cat.name + '/'
    if (oldPath === newPath) return
    const target = encodeURI(base + '/' + newPath)
    routes.push({ path: oldPath + 'index.html', data: stub(target) })
    addMapEntry(oldPath, target)
  })

  // ---- nginx map 片段 ----
  // 目标 URL 与跳转桩的 canonical、sitemap <loc> 用的是同一个 encodeURI(base + path),
  // 三者逐字符一致(P-SEO-03);此处不做任何额外规范化,避免引入第二种 URL 形态。
  const lines = [
    '# 由 scripts/redirect-alias.js 自动生成,请勿手改 —— 改 front-matter 的 redirect_from 后重新 hexo generate。',
    '# 用法(nginx http 上下文):  map $uri $seo_redirect { default ""; include <本文件路径>; }',
    '# 套用步骤与验证命令见仓库 tools/nginx-seo.README.md。',
    '# 每个老路径两行:未编码(UTF-8 原文)+ encodeURI 编码;两种形态相同时只输出一行。'
  ]
  const seen = new Set()
  mapPairs.forEach(([oldPath, target]) => {
    // 未编码形态匹配 $uri(nginx 已做百分号解码);编码形态匹配 $request_uri(未解码)
    ;[oldPath, encodeURI(oldPath)].forEach((key) => {
      if (seen.has(key)) return // nginx map 重复 key 会告警,去重
      seen.add(key)
      lines.push('"' + key + '" "' + target + '";')
    })
  })
  routes.push({ path: 'nginx-redirects.map', data: lines.join('\n') + '\n' })

  return routes
})
