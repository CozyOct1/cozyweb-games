# CozyWeb 游戏厅

CozyWeb 自托管网页游戏大厅。使用同一账号进入各款游戏，通过同源接口把战绩和进度同步到服务端 SQLite。

[![打开游戏厅](https://img.shields.io/badge/CozyWeb-游戏厅-176B58)](https://games.cozyweb.cloud/)

## 本地运行

需要 Python 3.9+ 和 SQLite 3.35+。

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python app.py set-password
.venv/bin/python serve.py
```

大厅使用固定账号 `cozy`。设置密码后，原有会话失效，存档仍关联原账号。

打开 [本地大厅](http://127.0.0.1:8074/)。本地数据默认写入 `data/cozyweb.sqlite3`。改用其他地址时，将 `COZY_ORIGIN` 设置为浏览器访问的完整来源。

应用启动后，可另开终端检查大厅和存档数据库的健康状态。

```bash
curl -fsS http://127.0.0.1:8074/api/health
```

## 游戏与同步内容

| 游戏 | 同步内容 |
|---|---|
| 2048 | 棋盘、当前分数和最高分 |
| HexGL | 游戏设置、完赛纪录和最佳回放 |
| 星域突袭 | 静音设置、最高分、最高关卡和累计战绩 |
| 烬火守望 | 最高波次与游戏设置 |
| 麻将连消 | 当前牌局、最佳时间、每日挑战记录和游戏设置 |
| Cadenza 钢琴音游 | 曲目成绩与星级、成就和游戏设置 |
| PokéRogue | 当前对局、解锁与图鉴进度、对局记录和游戏设置 |

## 部署

生产域名由 Caddy 提供 HTTPS，应用经 Docker 私有网络接收代理请求。发包时包含 `app.py`、`serve.py`、`requirements.txt`、`public` 和 `deploy`。上传后执行 `sudo bash install-release.sh <归档路径> <YYYYMMDDTHHMMSSZ>`。

应用版本位于 `/opt/cozyweb-games/releases`，当前版本由 `current` 指向。账号和存档库位于 `/var/lib/cozyweb-games/cozyweb.sqlite3`。在线备份用 SQLite 的 backup API，以包含 WAL 中已经提交的事务。

## 站点导航与监控

- 大厅的「站点导航」提供 CozyWeb 主站和工具箱入口。主站 Printer 主题的共享页头提供「游戏厅」回链。
- Homepage 的「公共工具」组提供「CozyWeb 游戏厅」。服务配置位于服务器的 `/opt/homelab/data/homepage/services.yaml`。
- Uptime Kuma 每 60 秒请求 `https://games.cozyweb.cloud/api/health`，以 HTTP 200 检查游戏厅及存档数据库的可用性。

## 第三方游戏与许可

各款游戏的版本、授权和致谢随游戏文件提供，请沿用相应条款。HexGL 含明确标注 CC BY-NC 3.0 的文件，当前用于非商业发布。

PokéRogue 使用上游 v1.12.2.8，默认简体中文。大厅版以单人模式运行，使用大厅账号保存对局和长期进度。浏览器直接向上游素材仓库读取所需文件。对应源码和构建说明随 [源码归档](public/games/pokerogue/source.tar.gz) 提供。详情见 [PokéRogue 的许可说明](public/games/pokerogue/NOTICE.md)。

- [2048](public/games/2048/UPSTREAM.md)
- [HexGL](public/games/hexgl/notices.html)
- [星域突袭](public/games/radius-raid/NOTICE.md)
- [烬火守望](public/games/cinderwatch/NOTICE.md)
- [麻将连消](public/games/mah/LICENSE)
- [Cadenza](public/games/cadenza/notices.html)
