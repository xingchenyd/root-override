"""Rebuild the display subset after changing text. Raw fonts are not committed."""
from pathlib import Path
from io import BytesIO
import hashlib
from urllib.request import urlopen
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

BASE='https://raw.githubusercontent.com/google/fonts/97b86ff6f36da243cc5de16185f9e82eebec2970/ofl/notosanssc/'
here=Path(__file__).resolve().parent
folder=here/'fonts'
folder.mkdir(exist_ok=True)
def fetch(ext,name,sha):
    tmp=here.parent/'evidence'/('metro.'+ext)
    data=tmp.read_bytes() if tmp.exists() else urlopen(BASE+name,timeout=80).read()
    if hashlib.sha256(data).hexdigest()!=sha: raise RuntimeError('Font digest mismatch')
    return data
font=TTFont(BytesIO(fetch('ttf','NotoSansSC%5Bwght%5D.ttf','a3041811a78c361b1de50f953c805e0244951c21c5bd412f7232ef0d899af0da')),recalcTimestamp=False)
txt=''.join(f.read_text(encoding='utf8') for f in [here/'index.html',*here.glob('*.js')])
o=subset.Options();o.hinting=False;o.name_IDs=['*'];o.name_languages=['*']
s=subset.Subsetter(options=o)
s.populate(text=txt);s.subset(font)
instantiateVariableFont(font,{'wght':950},inplace=True)
font.flavor='woff2';font.save(folder/'metro.woff2')
(folder/'OFL-notosanssc.txt').write_bytes(fetch('txt','OFL.txt','1c05c68c34f9708415aada51f17e1b0092d2cea709bf4a94cd38114f9e73d7d9'))
print('Noto Sans SC display subset',len(font.getBestCmap()),'glyphs')
