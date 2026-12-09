# Mah 麻将消除的维护方式

上游为 [ffalt/mah v2.1.2](https://github.com/ffalt/mah/releases/tag/v2.1.2)，固定到 [2a7717eef4ba86236d1d1649784e4ebab4743602](https://github.com/ffalt/mah/tree/2a7717eef4ba86236d1d1649784e4ebab4743602)。运行目录附 [MIT 许可](../../public/games/mah/LICENSE)和 [第三方素材说明](../../public/games/mah/CREDITS.html)。

在 Node.js 26 或上游支持的更新版本下运行 `bash vendor/mah/build.sh`。脚本下载固定版本，应用补丁，用上游锁文件安装依赖并构建游戏，最后输出一个临时发布目录。可以提供自己的空目录作为首个参数。确认构建后，用该目录的内容更新 `public/games/mah/`。

## CozyWeb 改动

- 通过 `/game-saves.js` 登录并读取存档，再初始化 Angular。标准牌局、更小的随机牌局、每日挑战和版型编辑器保留。
- 简体中文默认启用。新增的内置版型译名保留原判定 ID，移除了一个含第三方角色名称的版型。其他语言仍可在游戏设置中选用。
- 发布物只包含四张轻色及深色的牌面 SVG、一张竹子照片和须附的许可说明。系统字体取代了上游的字体文件。音乐与音效在浏览器生成。
- 资源保持同源。独立应用清单和 Kyodai 网络牌面开关已经移除。页面没有注册 Service Worker。
- 大厅封面 `public/art/mah.webp` 截取自浏览器运行中的经典龟形牌局。牌面作者与许可见游戏授权页。

## 存档键

`state` 保存棋盘、可撤销步数、计时、牌局状态和当前每日挑战。创建牌局和每次有效操作即时在浏览器内排队，网络上传由平台去抖。恢复时会展示继续按钮，棋盘加载本身不改变云端存档。

`scores` 保存按版型 ID 索引的胜负次数和时间纪录。`daily.months` 和 `daily.meta` 保存按月份划分的每日历史及聚合数据。`settings`、`boards`、`last`、`mirrorx` 与 `mirrory` 同步界面设置、自定义版型、上次所选版型和随机版型的对称偏好。
