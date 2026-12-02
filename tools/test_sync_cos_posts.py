import os
import unittest
from unittest.mock import patch

import yaml

with patch.dict(os.environ, COS_SECRET_ID='test', COS_SECRET_KEY='test'):
    import sync_cos_posts as sync


class CuratedPostTest(unittest.TestCase):
    def test_html_reimport_preserves_curated_fields_and_refreshes_upstream_data(self):
        previous = """---
title: "手工标题：示例"
tags: [Java, "Spring: AI"]
description: |-
  第一行
  第二行
permalink: ai/original-slug/
redirect_from: [/legacy-post/]
updated: 2026-01-01
seo_keywords: ["Java 问答", "Spring AI"]
seo_long_tail:
  - "怎样搭建 Java 问答服务"
date: 2024-01-01
---
旧正文
"""
        html = ('<h1>上游标题</h1><meta name="keywords" content="上游标签">'
                '<meta name="article:published_time" content="2026-01-03">'
                '<main><p>新的正文</p></main>')
        incoming = sync.html_to_markdown_post(html, 'posts/example.html', '2026-01-01')
        result = sync.prepare_post(incoming, 'example', previous)
        header, body = sync._split_fm(result)
        old = yaml.safe_load(sync._split_fm(previous)[0])
        current = yaml.safe_load(header)
        for field in sync.EDITORIAL_FIELDS:
            self.assertEqual(current[field], old[field])
        self.assertEqual(current['redirect_from'], old['redirect_from'])
        self.assertEqual(current['updated'], old['updated'])
        self.assertEqual(current['date'].isoformat(), '2026-01-03T00:00:00')
        self.assertIn('新的正文', body)
        self.assertNotIn('旧正文', body)
        plain = sync.prepare_post('新版正文，没有头部。', 'example', previous)
        self.assertEqual(yaml.safe_load(sync._split_fm(plain)[0]), old)

    def test_new_and_unedited_posts_still_use_upstream_metadata(self):
        incoming = '---\ntitle: New\ntags: [Java]\n---\n正文'
        for old in [None, '---\ntitle: Old\npermalink: old/url/\n---\n旧内容']:
            self.assertEqual(sync.prepare_post(incoming, 'updated', old),
                             sync.normalize_frontmatter(incoming, 'updated'))


if __name__ == '__main__':
    unittest.main()
