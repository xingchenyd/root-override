"""Regenerate the game fonts with Python 3.13, fonttools 4.60.1 and Brotli 1.2.0."""

from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from io import BytesIO
from pathlib import Path
from urllib.parse import quote
from urllib.request import urlopen
from time import sleep

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont


ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "fonts"
REV = "97b86ff6f36da243cc5de16185f9e82eebec2970"
BASE = f"https://raw.githubusercontent.com/google/fonts/{REV}/ofl/"
SOURCES = {
    "mashanzheng/MaShanZheng-Regular.ttf": "6d2546bb189c732a8ca29af9e22457b152387d158aa459e4ac2ce1e51788b7fb",
    "notoserifsc/NotoSerifSC[wght].ttf": "050080d9255a86808f2945bffac582b31ef32bc36411ce29563b4961670c66f9",
    "barlowcondensed/BarlowCondensed-BoldItalic.ttf": "d8694f65cd70c3e5e600ead37657aab0adb5f63b275d0c1f6f4a7046de222145",
    "barlowcondensed/BarlowCondensed-ExtraBoldItalic.ttf": "331783dae9ec0c398f4d32c9fd5a56d4c602caa0c1628c2b9cbfe93f48eb68c9",
    "mashanzheng/OFL.txt": "d7bdb1cee215b689e23c2f95672a6084c790542170648267a55114103d756a08",
    "notoserifsc/OFL.txt": "5e0da210fb04058a8c0087985d2d456b931c2579811a49655721d3cf0c36b6d6",
    "barlowcondensed/OFL.txt": "186d750eb496a4c17a76385f82be6aea2ac1cf2de074a811d63786cf374ea73f",
}
FACES = [
    ("Ma Shan Zheng", "ma-shan-zheng-400", 400, False),
    ("Noto Serif SC", "noto-serif-sc-800", 800, False),
    ("Barlow Condensed", "barlow-condensed-700-italic", 700, True),
    ("Barlow Condensed", "barlow-condensed-800-italic", 800, True),
]
EXTRA = """
权限争夺战 開始遊戲 开始入侵 继续作战 作战手册 入侵记录 选择协议 游戏设置 观测者 零号监视者 生命线 阶段
观测协议 权限封锁 内核崩解 改写法则 夺取权限 战斗暂停 重返战场 封印解除 反噬 伪造 继承 拦截 规则改写
无法取消 推演中 终局 追击 禁锢 反击 回溯 破绽 暂停 战斗记录 默认 锁定 闪避 冲刺 回响 沉没圣殿 日蚀钟楼
破碎深渊 零 壹 贰 叁 〇一二三四五六七八九十 ，。！？、“”‘’「」『』（）【】《》：；…—·　→
"""
LATIN = set(range(32, 127))


def fetch(path):
    for attempt in range(3):
        try:
            with urlopen(BASE + quote(path), timeout=90) as response:
                data = response.read()
            if sha256(data).hexdigest() != SOURCES[path]:
                raise ValueError(f"Source SHA-256 mismatch: {path}")
            return path, data
        except OSError:
            if attempt == 2:
                raise
            sleep(2 ** attempt)


def requested():
    files = [ROOT / "index.html", *sorted((ROOT / "src").glob("*.js"))]
    text = EXTRA + "".join(p.read_text(encoding="utf-8") for p in files)
    return {ord(c) for c in text if ord(c) > 127 and c != "\ufeff"}


def reduce_font(data, wanted, family, weight, italic):
    font = TTFont(BytesIO(data), recalcTimestamp=False)
    options = subset.Options()
    options.name_IDs = ["*"]  # Retain source credits and license text.
    options.name_languages = ["*"]
    options.hinting = False
    sub = subset.Subsetter(options)
    sub.populate(unicodes=wanted)
    sub.subset(font)
    if "fvar" in font:
        # Subset before pinning the weight to avoid instancing the full CJK set.
        instantiateVariableFont(font, {"wght": weight}, inplace=True, updateFontNames=True)
    font.flavor = "woff2"
    buffer = BytesIO()
    font.save(buffer)
    buffer.seek(0)
    result = TTFont(buffer)
    if (result.flavor != "woff2" or "fvar" in result
            or result["OS/2"].usWeightClass != weight
            or bool(result["OS/2"].fsSelection & 1) != italic):
        raise ValueError(f"Unexpected font metrics for {family} {weight}")
    available = set(result.getBestCmap())
    if not available <= wanted or (family != "Ma Shan Zheng" and available != wanted):
        raise ValueError(f"Unexpected cmap for {family}: {sorted(wanted ^ available)}")
    return buffer.getvalue(), available


def main():
    with ThreadPoolExecutor(max_workers=5) as pool:
        files = dict(pool.map(fetch, SOURCES))
    cjk = requested()
    credits = [
        "# 游戏字体与来源", "",
        f"字体取自 [Google Fonts 固定版本](https://github.com/google/fonts/tree/{REV}/ofl)，均按 SIL OFL 1.1 分发。",
        "本目录包含原版许可和游戏使用的 WOFF2 子集。构建时删除字体微调指令，并将 Noto Serif SC 固定在 800 字重。", "",
    ]
    assets = {}
    sources = [path for path in SOURCES if path.endswith(".ttf")]
    for source, (family, stem, weight, italic) in zip(sources, FACES, strict=True):
        wanted = LATIN if family == "Barlow Condensed" else cjk
        blob, coverage = reduce_font(files[source], wanted, family, weight, italic)
        license_path = source.split("/")[0] + "/OFL.txt"
        license_file = "OFL-" + source.split("/")[0] + ".txt"
        name = stem + ".woff2"
        assets[license_file] = files[license_path]
        assets[name] = blob
        credits += [
            f"## {family} {weight}" + (" Italic" if italic else ""), "",
            f"[字体原件]({BASE + quote(source)}) · [原始许可]({BASE + license_path}) · [随附许可]({license_file})", "",
            f"- `{name}` 覆盖 {len(coverage)} 个码位。",
            "- " + files[license_path].decode("utf-8").splitlines()[0],
            f"- 子集 SHA-256 `{sha256(blob).hexdigest()}`", "",
        ]
        if family == "Ma Shan Zheng":
            missing = "".join(map(chr, sorted(wanted - coverage)))
            if missing:
                credits += [f"手写字库未收录的字符「{missing}」由 Noto Serif SC 补齐。", ""]
        print(name, len(blob), "bytes", len(coverage), "codepoints", "fallback:", "".join(map(chr, sorted(wanted - coverage))))
    credits += [
        "## 更新字库", "",
        f"中文集合含 {len(cjk)} 个码位，来自 index.html、src/*.js 中的非 ASCII 字符和脚本预留文案。Barlow Condensed 只保留 U+0020 至 U+007E 的 95 个可打印字符。",
        "修改中文文案后，使用 Python 3.13 在项目根目录执行以下命令。脚本联网获取原件并核对 SHA-256，重新读取输出文件检查字重、斜体标记和字符覆盖。", "",
        "```sh", "python -m pip install fonttools==4.60.1 brotli==1.2.0",
        "python -X utf8 tools/fonts.py", "```", "",
    ]
    assets["README.md"] = "\n".join(credits).encode("utf-8")
    OUT.mkdir(exist_ok=True, parents=True)
    for filename, blob in assets.items():
        (OUT / filename).write_bytes(blob)


if __name__ == "__main__":
    main()
