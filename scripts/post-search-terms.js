/* global hexo */
'use strict'

const { escapeHTML } = require('hexo-util')

// Butterfly already emits a BlogPosting. Enrich that same object so the
// structured data and the HTML metadata describe the same article.
hexo.extend.filter.register('after_render:html', function (html, locals) {
  const page = locals?.page
  if (page?.layout !== 'post' || (!page.seo_keywords && !page.seo_long_tail)) return html

  const groups = [page.seo_keywords, page.seo_long_tail]
  if (!groups.every(group => Array.isArray(group) && group.length && group.every(term => typeof term === 'string' && term.trim()))) {
    throw new Error('文章搜索词必须是非空字符串列表：' + page.source)
  }
  const keywords = [...new Set(groups.flat().map(term => term.trim()))]
  const meta = '<meta name="keywords" content="' + escapeHTML(keywords.join(', ')) + '">'
  const end = html.indexOf('</head>')
  let found = false
  const head = html.slice(0, end).replace(
    /(<script\b[^>]*\btype=["']application\/ld\+json["'][^>]*>)([\s\S]*?)(<\/script>)/gi,
    (script, opening, json, closing) => {
      const data = JSON.parse(json)
      if (data['@type'] !== 'BlogPosting') return script
      found = true
      data.keywords = keywords
      data.inLanguage = page.lang || this.config.language
      return meta + opening + JSON.stringify(data).replace(/</g, '\\u003c') + closing
    }
  )
  if (!found) throw new Error('文章缺少 BlogPosting：' + page.source)
  return head + html.slice(end)
}, 15)
