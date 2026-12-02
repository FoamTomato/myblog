/* global hexo */
'use strict'

const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')

const assets = new Map()
const pondModule = /^\/js\/pond-[\w-]+\.js$/

function assetData(asset) {
  if (assets.has(asset)) return assets.get(asset)
  const directory = asset.startsWith('/img/') ? hexo.source_dir : path.join(hexo.theme_dir, 'source')
  let bytes = fs.readFileSync(path.join(directory, asset))
  if (pondModule.test(asset)) {
    // Both module imports and the classic scripts' lazy renderer URLs share this cache key.
    const source = bytes.toString().replace(/(['"])((?:\.\/|\/js\/)pond-[\w-]+\.js)\1/g, (_, quote, url) => {
      const location = path.posix.resolve('/js', url)
      return quote + url + '?v=' + assetData(location).version + quote
    })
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
  const directory = path.join(hexo.theme_dir, 'source', 'js')
  for (const name of fs.readdirSync(directory)) {
    const asset = '/js/' + name
    if (pondModule.test(asset)) this.route.set(asset.slice(1), assetData(asset).bytes)
  }
})

hexo.extend.generator.register('pond-icon-aliases', function () {
  return [
    { path: 'favicon.ico', data: assetData('/img/favicon.ico').bytes },
    { path: 'apple-touch-icon.png', data: assetData('/img/favicon.png').bytes }
  ]
})

hexo.extend.generator.register('pond-not-found', function () {
  return { path: '404.html', layout: 'not-found', data: { title: '页面未找到', noindex: true } }
})
