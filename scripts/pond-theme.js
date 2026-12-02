/* global hexo */
'use strict'

const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')

const versions = new Map()
hexo.extend.filter.register('before_generate', () => versions.clear())
hexo.extend.helper.register('pond_asset', function (asset) {
  if (!versions.has(asset)) {
    const bytes = fs.readFileSync(path.join(hexo.theme_dir, 'source', asset))
    versions.set(asset, crypto.createHash('sha256').update(bytes).digest('hex').slice(0, 10))
  }
  return this.url_for(asset) + '?v=' + versions.get(asset)
})

hexo.extend.generator.register('pond-not-found', function () {
  return { path: '404.html', layout: 'not-found', data: { title: '页面未找到', noindex: true } }
})
