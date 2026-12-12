# 游戏字体与来源

字体取自 [Google Fonts 固定版本](https://github.com/google/fonts/tree/97b86ff6f36da243cc5de16185f9e82eebec2970/ofl)，均按 SIL OFL 1.1 分发。
本目录包含原版许可和游戏使用的 WOFF2 子集。构建时删除字体微调指令，并将 Noto Serif SC 固定在 800 字重。

## Ma Shan Zheng 400

[字体原件](https://raw.githubusercontent.com/google/fonts/97b86ff6f36da243cc5de16185f9e82eebec2970/ofl/mashanzheng/MaShanZheng-Regular.ttf) · [原始许可](https://raw.githubusercontent.com/google/fonts/97b86ff6f36da243cc5de16185f9e82eebec2970/ofl/mashanzheng/OFL.txt) · [随附许可](OFL-mashanzheng.txt)

- `ma-shan-zheng-400.woff2` 覆盖 563 个码位。
- Copyright 2018 The Ma Shan Zheng Project Authors (https://github.com/googlefonts/mashanzheng)
- 子集 SHA-256 `f0ced1c727994a6905c4491d7ca9e2b15b62885257073af36a31b7435ab08527`

手写字库未收录的字符「·↑→↓▼✓〇戲遊開」由 Noto Serif SC 补齐。

## Noto Serif SC 800

[字体原件](https://raw.githubusercontent.com/google/fonts/97b86ff6f36da243cc5de16185f9e82eebec2970/ofl/notoserifsc/NotoSerifSC%5Bwght%5D.ttf) · [原始许可](https://raw.githubusercontent.com/google/fonts/97b86ff6f36da243cc5de16185f9e82eebec2970/ofl/notoserifsc/OFL.txt) · [随附许可](OFL-notoserifsc.txt)

- `noto-serif-sc-800.woff2` 覆盖 573 个码位。
- Copyright 2012 Google Inc. All Rights Reserved.
- 子集 SHA-256 `ff158888e5a0c64bffb97149de9058c9c840ccd540b18592f14474e82e25974c`

## Barlow Condensed 700 Italic

[字体原件](https://raw.githubusercontent.com/google/fonts/97b86ff6f36da243cc5de16185f9e82eebec2970/ofl/barlowcondensed/BarlowCondensed-BoldItalic.ttf) · [原始许可](https://raw.githubusercontent.com/google/fonts/97b86ff6f36da243cc5de16185f9e82eebec2970/ofl/barlowcondensed/OFL.txt) · [随附许可](OFL-barlowcondensed.txt)

- `barlow-condensed-700-italic.woff2` 覆盖 95 个码位。
- Copyright 2017 The Barlow Project Authors (https://github.com/jpt/barlow)
- 子集 SHA-256 `14bf1d7bcd3e5e14cd3ff22c271aa24b0be125ddaf9241f2109659b485f07b37`

## Barlow Condensed 800 Italic

[字体原件](https://raw.githubusercontent.com/google/fonts/97b86ff6f36da243cc5de16185f9e82eebec2970/ofl/barlowcondensed/BarlowCondensed-ExtraBoldItalic.ttf) · [原始许可](https://raw.githubusercontent.com/google/fonts/97b86ff6f36da243cc5de16185f9e82eebec2970/ofl/barlowcondensed/OFL.txt) · [随附许可](OFL-barlowcondensed.txt)

- `barlow-condensed-800-italic.woff2` 覆盖 95 个码位。
- Copyright 2017 The Barlow Project Authors (https://github.com/jpt/barlow)
- 子集 SHA-256 `149f97562de259d0a5c47f21164a620ba61e6e94fa556a905e02d362c8dabfd5`

## 更新字库

中文集合含 573 个码位，来自 index.html、src/*.js 中的非 ASCII 字符和脚本预留文案。Barlow Condensed 只保留 U+0020 至 U+007E 的 95 个可打印字符。
修改中文文案后，使用 Python 3.13 在项目根目录执行以下命令。脚本联网获取原件并核对 SHA-256，重新读取输出文件检查字重、斜体标记和字符覆盖。

```sh
python -m pip install fonttools==4.60.1 brotli==1.2.0
python -X utf8 tools/fonts.py
```
