#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
把本轮新增/更新的文章 URL 主动推送给百度(普通收录 API)。
只推新文,不重复推历史,省配额。

用法:
  python tools/baidu_push.py                    # 读 .new-posts.txt(文件名 stem)拼 URL 推送
  python tools/baidu_push.py <url1> <url2> ...  # 直接推指定 URL
  python tools/baidu_push.py --all              # 推 _posts 下全部文章(纠偏用,注意配额)
  python tools/baidu_push.py --dry-run [...]    # 只打印将要推送的 URL,不发请求
  python tools/baidu_push.py --require-success <url>   # 接收数量不足时报错

环境变量:
  SITE              站点,默认 https://xiaohang.site
  BAIDU_PUSH_TOKEN  百度推送 token(必填,缺失则跳过不报错)
  PERMALINK         permalink 模板,默认 :year/:month/:day/:title/
                    (仅用于 front-matter 没写 permalink 的文章)
  PUSH_VERIFY       置 '0' 可关闭推送前的 HEAD 200 自检,默认开启

推送接口: http://data.zz.baidu.com/urls?site=<SITE>&token=<TOKEN>
返回 {"success":N,"remain":M} 或错误。推送失败仅告警,不让发布流程失败。
"""
import json, os, sys, re, urllib.error, urllib.parse, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
POSTS_DIR = os.path.join(ROOT, 'source', '_posts')
SITE = os.environ.get('SITE', 'https://xiaohang.site').rstrip('/')
TOKEN = os.environ.get('BAIDU_PUSH_TOKEN', '')
PERMALINK = os.environ.get('PERMALINK', ':year/:month/:day/:title/')
VERIFY = os.environ.get('PUSH_VERIFY', '1') != '0'


def parse_fm(text):
    m = re.match(r'^---\n(.*?)\n---', text, re.S)
    if not m:
        return {}
    fm = m.group(1)
    out = {}
    dm = re.search(r'^date:\s*([0-9]{4})-([0-9]{2})-([0-9]{2})', fm, re.M)
    if dm:
        out['year'], out['month'], out['day'] = dm.groups()
    tm = re.search(r'^title:\s*["\']?(.+?)["\']?\s*$', fm, re.M)
    if tm:
        out['title'] = tm.group(1).strip()
    pm = re.search(r'^permalink:\s*["\']?(.+?)["\']?\s*$', fm, re.M)
    if pm:
        out['permalink'] = pm.group(1).strip()
    return out


def url_from_stem(stem):
    """由 _posts 文件名 stem 读 front-matter,拼出与线上完全一致的 URL。

    独立静态页记为 'pages/xxx.html'(带子目录+后缀),直接映射成 /pages/xxx.html。

    URL 推导优先级(顺序不能改,详见 .harness/rules/redlines/project/push-correctness.md):
      1) front-matter 的 permalink —— 本站 91 篇里 89 篇都用它把 URL 覆盖成
         「英文分类slug/英文标题slug/」,它才是线上真实 URL;
      2) 没有 permalink 才回退到 _config.yml 的 PERMALINK 模板,且 :title 必须填
         **文件名 stem** —— hexo 的 new_post_name 是 :title.md,模板里的 :title 取的是
         文件名派生的 slug,不是 front-matter 里的 title 文本。
    曾经这里错用 front-matter title 当 slug 又忽略 permalink 覆盖,导致推给百度/Bing 的
    几乎全是 404 死链,白耗配额还伤站点信任度。
    """
    if stem.lower().endswith('.html'):
        return f'{SITE}/{stem.lstrip("/")}'
    path = os.path.join(POSTS_DIR, stem + '.md')
    if not os.path.exists(path):
        return None
    fm = parse_fm(open(path, encoding='utf-8').read())

    permalink = fm.get('permalink')
    if permalink:
        p = permalink.strip().strip('/')
    else:
        if not fm.get('year'):
            return None
        p = (PERMALINK
             .replace(':year', fm['year']).replace(':month', fm['month'])
             .replace(':day', fm['day']).replace(':title', stem))
        p = p.strip('/')
    if not p:
        return None
    # 与 scripts/sitemap-index.js 的 abs() 及主题 canonical 用同一种编码形式,
    # 三者必须逐字符一致(P-SEO-03),否则等于给搜索引擎制造重复页信号。
    return f'{SITE}/{urllib.parse.quote(p, safe="/:")}/'


def all_stems():
    """_posts 下全部 .md 的文件名 stem(纠偏全量推送用)。"""
    if not os.path.isdir(POSTS_DIR):
        return []
    return sorted(f[:-3] for f in os.listdir(POSTS_DIR) if f.endswith('.md'))


def verify(url):
    """HEAD 自检:确认 URL 真的可访问再推,宁可少推也不推死链(P-PUSH-02)。

    返回 (是否可推, 状态说明)。网络异常时放行——不能因为本地网络抖动就漏推。
    """
    req = urllib.request.Request(url, method='HEAD',
                                 headers={'User-Agent': 'foam-blog-push/1.0'})
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            return (resp.status == 200, f'HTTP {resp.status}')
    except urllib.error.HTTPError as e:
        return (False, f'HTTP {e.code}')
    except Exception as e:
        return (True, f'检测失败放行: {type(e).__name__}')


def collect_urls_from_new_posts():
    f = os.path.join(ROOT, '.new-posts.txt')
    if not os.path.exists(f):
        return []
    stems = [l.strip() for l in open(f, encoding='utf-8') if l.strip()]
    urls = []
    for s in stems:
        u = url_from_stem(s)
        if u:
            urls.append(u)
        else:
            print(f'::warning::无法为 {s} 拼出 URL,跳过')
    return urls


def push(urls, dry_run=False):
    urls = [u.strip() for u in urls if u.strip()]
    if not urls:
        print('没有要推送的 URL,跳过')
        return False
    if VERIFY:
        checked = []
        for u in urls:
            ok, why = verify(u)
            if ok:
                checked.append(u)
            else:
                print(f'::warning::{u} 自检未通过({why}),跳过不推送')
        urls = checked
        if not urls:
            print('全部 URL 自检未通过,跳过推送')
            return False
    print('待推送 URL:')
    for u in urls:
        print('  ' + u)
    if dry_run:
        print(f'--dry-run:共 {len(urls)} 条,未发送请求')
        return True
    if not TOKEN:
        print('未设置 BAIDU_PUSH_TOKEN,跳过百度推送')
        return False
    data = '\n'.join(urls).encode('utf-8')
    if not re.fullmatch(r'https?://[a-zA-Z0-9.-]+', SITE):
        print('::warning::SITE 必须与百度后台登记的站点地址一致')
        return False
    # 百度接口直接读取 site 参数。转义 :// 会触发 site init fail。
    api = 'http://data.zz.baidu.com/urls?site=' + SITE + '&token=' + urllib.parse.quote(TOKEN, safe='')
    req = urllib.request.Request(api, data=data,
                                 headers={'Content-Type': 'text/plain'})
    try:
        with urllib.request.urlopen(req, timeout=30) as response:
            reply = json.load(response)
        accepted = reply.get('success', 0)
        print(f'百度推送 {len(urls)} 条，接受 {accepted} 条，剩余配额 {reply.get("remain", "未知")}')
        return accepted == len(urls)
    except urllib.error.HTTPError as error:
        payload = error.read(4096).decode('utf-8', errors='replace')
        message = payload.replace(TOKEN, '[已隐藏]').strip()
        print(f'::warning::百度推送失败 (HTTP {error.code}): {message[:400]}')
    except (OSError, ValueError, AttributeError) as error:
        print(f'::warning::百度推送失败: {type(error).__name__}')
    return False


def urls_from_all_posts():
    """全量文章 URL(纠偏推送用)。拼不出 URL 的显式告警,不静默跳过(P-PUSH-03)。"""
    urls = []
    for s in all_stems():
        u = url_from_stem(s)
        if u:
            urls.append(u)
        else:
            print(f'::warning::无法为 {s} 拼出 URL,跳过')
    return urls


if __name__ == '__main__':
    args = sys.argv[1:]
    dry_run = '--dry-run' in args
    require_success = '--require-success' in args
    args = [a for a in args if a not in ('--dry-run', '--require-success')]
    if '--all' in args:
        urls = urls_from_all_posts()
    elif args:
        urls = args
    else:
        urls = collect_urls_from_new_posts()
    accepted = push(urls, dry_run=dry_run)
    if require_success and not accepted:
        sys.exit(1)
