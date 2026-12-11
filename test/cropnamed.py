# 4칸짜리 가로 띠 캡처를 칸별 카드 그림으로 자른다: python3 cropnamed.py 띠.png 키1 키2 키3 키4
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGB'); W, H = im.size; names = sys.argv[2:]; cw = W / len(names)
for i, n in enumerate(names):
    if n == '-': continue
    c = im.crop((int(i * cw + cw * .025), int(H * .02), int((i + 1) * cw - cw * .025), int(H * .98))).resize((300, 400), Image.LANCZOS)
    c.save(f'/home/claude/cardbattle/assets/cardfx/n-{n}.webp', quality=84)
print('ok', W, H)
