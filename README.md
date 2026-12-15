# CozyWeb 游戏厅

自托管网页游戏大厅。用一个账号进入各款游戏，战绩和进度统一保存在服务端。

[访问站点](https://games.cozyweb.cloud/) · [游戏与存档](#使用说明)

## 快速开始

需要 Python 3.9+ 和 SQLite 3.35+。在仓库根目录运行以下命令。

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python app.py set-password
.venv/bin/python serve.py
```

`set-password` 会提示输入 8 至 128 个字符的密码。打开 [本地大厅](http://127.0.0.1:8074/)，用固定账号 `cozy` 和刚设置的密码登录。

应用启动后，可另开终端检查大厅和存档数据库的健康状态。

```bash
curl -fsS http://127.0.0.1:8074/api/health
```

## 使用说明

重设密码会使原有会话失效，存档仍关联账号 `cozy`。各款游戏通过同源接口将下列数据同步至服务端 SQLite。

| 游戏 | 同步内容 |
|---|---|
| 2048 | 棋盘、当前分数和最高分 |
| HexGL | 游戏设置、完赛纪录和最佳回放 |
| 星域突袭 | 静音设置、最高分、最高关卡和累计战绩 |
| 烬火守望 | 最高波次与游戏设置 |
| 麻将连消 | 当前牌局、最佳时间、每日挑战记录和游戏设置 |
| Cadenza 钢琴音游 | 曲目成绩与星级、成就和游戏设置 |
| PokéRogue | 当前对局、解锁与图鉴进度、对局记录和游戏设置 |

## 部署与维护

本地数据默认写入 `data/cozyweb.sqlite3`。改用其他访问地址时，将 `COZY_ORIGIN` 设置为浏览器访问的完整来源。

生产域名由 Caddy 提供 HTTPS，应用经 Docker 私有网络接收代理请求。随仓库提供的安装脚本依赖 CozyWeb 现有的 Linux、systemd 和 Caddy 容器布局，并会更新 systemd 服务和 Caddy 配置。在仓库根目录打包发布文件。

```bash
tar -czf cozyweb-games.tar.gz app.py serve.py requirements.txt public deploy
```

将归档和 [安装脚本](deploy/install-release.sh) 放到部署主机上的同一目录，再从该目录运行以下命令。

```bash
sudo bash install-release.sh cozyweb-games.tar.gz "$(date -u +%Y%m%dT%H%M%SZ)"
```

应用版本位于 `/opt/cozyweb-games/releases`，当前版本由 `current` 指向。账号和存档库位于 `/var/lib/cozyweb-games/cozyweb.sqlite3`。首次部署后需为生产数据库中的账号设置密码，本地开发库中的账号不会随发布包转移。在线备份用 SQLite 的 backup API，以包含 WAL 中已经提交的事务。

### 站点导航与监控

- 大厅的「站点导航」提供 CozyWeb 主站和工具箱入口。主站 Printer 主题的共享页头提供「游戏厅」回链。
- Homepage 的「公共工具」组提供「CozyWeb 游戏厅」。服务配置位于服务器的 `/opt/homelab/data/homepage/services.yaml`。
- Uptime Kuma 每 60 秒请求 `https://games.cozyweb.cloud/api/health`，以 HTTP 200 检查游戏厅及存档数据库的可用性。

## 项目结构

| 路径 | 用途 |
| --- | --- |
| `app.py` | Flask 应用、登录会话、同源校验与存档 API |
| `serve.py` | Waitress 启动入口，支持可信代理与尺寸限制 |
| `public/` | 游戏大厅页面、7 款游戏、美术资源与存档同步脚本 |
| `deploy/` | systemd 单元、Caddy 配置与发布安装脚本 |
| `vendor/` | 麻将连消等第三方依赖 |

## 上游与许可

各款游戏的版本、授权和致谢随游戏文件提供，请沿用相应条款。HexGL 含明确标注 CC BY-NC 3.0 的文件，当前用于非商业发布。

PokéRogue 使用上游 v1.12.2.8，默认简体中文。大厅版以单人模式运行，使用大厅账号保存对局和长期进度。浏览器直接向上游素材仓库读取所需文件。对应源码和构建说明随 [源码归档](public/games/pokerogue/source.tar.gz) 提供。详情见 [PokéRogue 的许可说明](public/games/pokerogue/NOTICE.md)。

- [2048](public/games/2048/UPSTREAM.md)
- [HexGL](public/games/hexgl/notices.html)
- [星域突袭](public/games/radius-raid/NOTICE.md)
- [烬火守望](public/games/cinderwatch/NOTICE.md)
- [麻将连消](public/games/mah/LICENSE)
- [Cadenza](public/games/cadenza/notices.html)
