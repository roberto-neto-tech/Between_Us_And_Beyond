"""Gera index.html com as imagens embutidas a partir dos screenshots de `npm run visual` (mobile/test-out/visual, largura 375)."""
import base64, io, json, os, re
from PIL import Image
SRC = os.path.join(os.path.dirname(__file__), '..', '..', 'mobile', 'test-out', 'visual')
d = {}
for n in sorted(os.listdir(SRC)):
    m = re.match(r'(?:dev_ecra_)?(.+)-(linho|lilas|salvia)-(claro|escuro)-375\.png$', n)
    if not m: continue
    k = m.group(1).replace('dev_catalogo', 'catalogo')
    im = Image.open(os.path.join(SRC, n)).convert('RGB')
    im = im.resize((360, round(im.height * 360 / im.width)), Image.LANCZOS)
    b = io.BytesIO(); im.save(b, 'JPEG', quality=74, optimize=True, progressive=True)
    d[f'{k}-{m.group(2)}-{m.group(3)}'] = 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()
p = os.path.join(os.path.dirname(__file__), 'index.html')
s = open(p).read()
s = re.sub(r'const IMG=\{.*?\};\n', lambda _: 'const IMG=' + json.dumps(d, separators=(',', ':')) + ';\n', s, count=1, flags=re.S)
open(p, 'w').write(s)
print(len(d), 'imagens,', len(s) // 1024, 'KB')
