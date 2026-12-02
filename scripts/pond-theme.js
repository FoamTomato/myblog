/* global hexo */
'use strict'

const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')

const assets = new Map()
const renderer = '/js/pond-canvas.js'

function assetData(asset) {
  if (assets.has(asset)) return assets.get(asset)
  const directory = asset.startsWith('/img/') ? hexo.source_dir : path.join(hexo.theme_dir, 'source')
  let bytes = fs.readFileSync(path.join(directory, asset))
  if (asset === renderer) {
    const source = bytes.toString().replace(/(from ')(\.\/pond-[a-z-]+\.js)(')/g, (_, before, module, after) =>
      before + module + '?v=' + assetData(path.posix.join('/js', module)).version + after
    ).replace(/'(\/img\/pond-(?:bed|bank)\.webp)'/g, (_, image) =>
      "'" + image + '?v=' + assetData(image).version + "'"
    )
    bytes = Buffer.from(source)
  }
  const version = crypto.createHash('sha256').update(bytes).digest('hex').slice(0, 10)
  const result = { bytes, version }
  assets.set(asset, result)
  return result
}

hexo.extend.filter.register('before_generate', () => assets.clear())
hexo.extend.helper.register('pond_asset', function (asset) {
  return this.url_for(asset) + '?v=' + assetData(asset).version
})
hexo.extend.filter.register('after_generate', function () {
  // Render the same module bytes used to fingerprint the HTML entry point.
  this.route.set(renderer.slice(1), assetData(renderer).bytes)
})

hexo.extend.generator.register('pond-not-found', function () {
  return { path: '404.html', layout: 'not-found', data: { title: '页面未找到', noindex: true } }
})
