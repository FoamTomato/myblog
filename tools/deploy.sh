#!/usr/bin/env bash
# 手动发布博客到自建服务器(非 GitHub Pages)。
# 线上由 117.72.182.195 上的 nginx 静态托管,root 指向 Docker 卷 opt_hexo-public。
# 直接把本地 build 出的 public/ rsync 进该卷即可,nginx 无需 reload。
#
# 用法:  npm run deploy
# 依赖:  已配置到 root@117.72.182.195 的免密 SSH
set -euo pipefail

HOST="${DEPLOY_HOST:-117.72.182.195}"
TARGET="/var/lib/docker/volumes/opt_hexo-public/_data/"
HOME_SYNC="/opt/miaomiao-intelligence/current/scripts/sync-blog-home.py"
BAIDU_SYNC="/opt/miaomiao-intelligence/current/scripts/sync-blog-baidu-sitemap.py"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

cd "$ROOT"

echo "==> hexo clean && generate"
npx hexo clean
npx hexo generate

echo "==> 校验产物完整性(hexo-theme-butterfly 偶发并发渲染竞态会生成 0 字节 html)"
for attempt in 1 2; do
  empty_html="$(find public -name "index.html" -size 0)"
  if [ -z "$empty_html" ]; then
    break
  fi
  echo "!! 发现空文件,重新 generate 重试 (attempt ${attempt}):"
  echo "$empty_html"
  npx hexo clean
  npx hexo generate
done
empty_html="$(find public -name "index.html" -size 0)"
if [ -n "$empty_html" ]; then
  echo "!! 仍有空文件,中止发布,请手动排查:"
  echo "$empty_html"
  exit 1
fi
python3 tools/check_search_links.py --public public

echo "==> rsync public/ -> root@${HOST}:${TARGET}"
test -s public/baidusitemap.xml
ssh -o ConnectTimeout=15 "root@${HOST}" "test -r '$BAIDU_SYNC' && test -r '$HOME_SYNC'"
rsync -az --delete \
  --exclude='/index.html' --exclude='/.pond-home-*' \
  --exclude='/zh/' --exclude='/en/' --exclude='/zh-hant/' --exclude='/briefings/' --exclude='/sitemap-briefings.xml' \
  --exclude='/baidusitemap.xml' --exclude='/.baidusitemap-*' \
  -e "ssh -o ConnectTimeout=15" \
  public/ "root@${HOST}:${TARGET}"
ssh -o ConnectTimeout=15 "root@${HOST}" \
  "/usr/bin/python3 '$HOME_SYNC' '$TARGET' --template-stdin" < public/index.html
ssh -o ConnectTimeout=15 "root@${HOST}" \
  "/usr/bin/python3 '$BAIDU_SYNC' '$TARGET' --base-stdin" < public/baidusitemap.xml

echo "==> verify live"
python3 tools/check_search_links.py --live
curl -sI "https://xiaohang.site/?_cb=$(date +%s)" | grep -i last-modified || true
echo "Done."
