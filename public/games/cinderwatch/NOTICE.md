# 烬火守望（Cinderwatch）

原作作者为 kevintngo，采用 MIT 许可证。本站版本基于上游提交 [`6640b81286df8b1fd2e5a745b48211c4a9323f83`](https://github.com/kevintngo/cinderwatch/tree/6640b81286df8b1fd2e5a745b48211c4a9323f83)。[原作许可](LICENSE) · [原版试玩](https://kevintngo.github.io/cinderwatch/)

游戏内的模型、纹理与音效沿用原作的程序生成方案。本站翻译简体中文界面并将原有的最高波次、静音设置接入 CozyWeb 账号。战场状态保留在当前页面。

- Three.js r170 由 three.js 作者开发，随游戏内联，遵循 [MIT 许可证](vendor/LICENSE-three.txt)。
- `fonts/cinder-cjk.woff2` 是 Noto Sans CJK SC Bold 2.004 的字形子集。Copyright © 2014–2021 Adobe。依据 [SIL Open Font License 1.1](fonts/LICENSE.txt) 分发。[原始字体](https://github.com/notofonts/noto-cjk/blob/Sans2.004/Sans/OTF/SimplifiedChinese/NotoSansCJKsc-Bold.otf)

在本目录运行 `python3 tools/build.py` 重新生成 `index.html`，由 CozyWeb 大厅提供游戏入口与账号存档接口。
