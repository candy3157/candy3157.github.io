from pathlib import Path
from html.parser import HTMLParser
from urllib.parse import unquote, urlsplit
import re

class Scan(HTMLParser):
    def __init__(self):
        super().__init__()
        self.images = []
        self.tables = 0

    def handle_starttag(self, tag, attrs):
        if tag == 'img':
            src = unquote(urlsplit(dict(attrs).get('src', '')).path)
            if src.startswith('/assets/images/posts/'):
                self.images.append(src)
        elif tag == 'table' and 'rouge-table' not in dict(attrs).get('class',''):
            self.tables += 1

root = Path('_site')
count = images = tables = 0
for post in Path('_posts').glob('*.md'):
    s = post.read_text()
    if not s.startswith('---') or not re.search('^notion_id:',s.split('---',2)[1],re.M):
        continue
    target = root / (post.stem[11:].lower() + '.html')
    scan = Scan()
    scan.feed(target.read_text())
    expected = re.findall(r"'(/assets/images/posts/[^']+)'",s)
    missing = set(expected)-set(scan.images)
    if missing or scan.tables < s.count('<table>'):
        raise ValueError(f'{target}: missing {missing}, rendered tables {scan.tables}, expected {s.count("<table>")}')
    for img in expected:
        assert (root / img.lstrip('/')).stat().st_size > 0
    count += 1
    images += len(expected)
    tables += s.count('<table>')
    print(target, len(expected), 'images,', s.count('<table>'), 'tables')
print('Verified',count,'posts,',images,'images,',tables,'tables')
