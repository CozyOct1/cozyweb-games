# 2048 上游来源

- 原作者 Gabriele Cirulli。上游仓库 [gabrielecirulli/2048](https://github.com/gabrielecirulli/2048)。
- 固定版本为 [478b6ec346e3787f589e4af751378d06ded4cbbc](https://github.com/gabrielecirulli/2048/tree/478b6ec346e3787f589e4af751378d06ded4cbbc)。
- 保留上游 [MIT 许可文件](LICENSE.txt)。原作的玩法和版面源自该提交。玩法灵感来自 Veewo Studio 的《1024》和 Asher Vollmer 的《Threes》。

CozyWeb 版本加入简体中文、语义化按钮和平台存档。页面由静态文件组成，无需构建。字体使用系统字体。

页面从平台载入 `/game-saves.js`，完成 `CozyGameSaves.open("2048")` 后初始化。此游戏有两个存档键。

- `bestScore` 保存为十进制字符串，在刷新最高分时写入。
- `gameState` 保存继承自上游的 JSON，包含棋盘、分数、胜负状态和继续游戏标记。新局、每次有效移动和点击「继续游戏」后更新。终局可跨设备恢复，点击「再玩一次」会替换棋盘并保留最高分。

存档上传、登录检查和返回大厅由平台存档脚本负责。
