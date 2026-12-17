# AXEL LAB 网站部署指南

## 当前正式站

- 域名：https://axellab.org
- GitHub：https://github.com/majianglong500-sketch/axellab-web
- 托管：Cloudflare Pages / Workers（连接上述仓库）
- 本地源码：`F:\AXEL LAB\axellab-git`（与仓库同步）

## 更新双语网站

1. 修改根目录对应的中英文 HTML。项目图片与视频保存在 `media/`，字体保存在 `fonts/`。增加项目时同步更新项目索引、相关页和 `sitemap.xml`。保留旧地址的跳转页。
2. 刻影正式发布时在 `keying-release.js` 填入 HTTPS 下载地址及版本号。AXEL 报价软件继续使用独立的更新清单。
3. 运行 `python build.py`，检查 `public/` 并将它和源文件一起提交。仅修改媒体文件或下载配置时也要运行这一步。

旧版 `content/` 文案与模板保留作存档。双语版直接使用根目录完整页面，构建时同时复制现有后台、软件更新文件和旧媒体。

## 为什么是 public/（重要）

不要把仓库根目录当 assets 目录。根目录含 `.git`，用 `wrangler deploy` 时会把 `.git/objects/pack/*.pack`（常超过 25 MiB）一并上传，导致 Workers 单文件超限失败。

`wrangler.toml` 里 `[assets] directory = "./public"`，构建/部署只扫 `public/`，`.git` 再大也碰不到。

`public/` **已提交进仓库**（由 `build.py` 组装：html / css / js / `assets/`）。因此 Cloudflare 部署命令只需：

```bash
npx wrangler deploy
```

不必改 Dashboard 的 Build command / output directory；点 **Retry deployment** 即可。不必删除旧部署。

本地改完内容后请先 `python build.py` 再 push，保证 `public/` 与源内容一致。

## wrangler 直传

仓库含 `wrangler.toml`，`[assets] directory = "./public"`。本机已登录 Cloudflare 时：

```bash
python build.py
npx wrangler deploy
```

不要再使用：

```bash
npx wrangler pages deploy .  # 会带上 .git / content 等无关文件
npx wrangler deploy          # 若 assets 仍指向仓库根，同样会扫到 .git
```

（在本仓库当前配置下，`npx wrangler deploy` 已安全，因为只读 `./public`。）


## 内容后台（Decap CMS）

- 地址：https://axellab.org/admin/（所见即所得编辑器，旧 Decap 在 /admin/old-cms.html）
- 说明：仓库根目录《怎么用后台.md》
- OAuth：Worker `worker/oauth.js` 处理 `/api/auth` 与 `/api/callback`
- Cloudflare Secrets：`GITHUB_CLIENT_ID`、`GITHUB_CLIENT_SECRET`
- 注册 OAuth App 步骤：`scripts/oauth-setup.md`
- 保存内容后由 `.github/workflows/build-site.yml` 跑 `python build.py` 更新 `public/`

`wrangler.toml` 现含 `main = "./worker/oauth.js"`，静态资源仍来自 `./public`。部署：

```bash
python build.py   # 或 .venv/bin/python build.py
npx wrangler deploy
```

首次上线后台前务必配置好两个 Secrets，否则登录会失败。

可选变量（Cloudflare → Worker → Settings → Variables，或 `wrangler.toml` 的 `[vars]`）：

| 变量 | 默认 | 说明 |
|---|---|---|
| `GITHUB_OAUTH_SCOPE` | `repo` | 本仓库是公开的，已在 `wrangler.toml` 的 `[vars]` 设为 `public_repo`：登录令牌只能改公开仓库，碰不到私有仓库（比如报价软件源码）。仓库改成私有时要改回 `repo` |
| `GITHUB_REPO` | `majianglong500-sketch/axellab-web` | `/api/github` 代理只放行这个仓库和 `/user`；仓库改名时要同步改 |

## 本地测试（改了 worker/ 之后跑一下）

```bash
node scripts/test-worker.mjs        # 登录 / 代理 / 在线心跳 / 序列号，全部本地模拟，不联网
node scripts/test-axel-license.mjs  # 旧的序列号测试（旁边有报价软件仓库时还会核对两端算法一致）
```

GitHub Action 每次构建前也会自动跑这两个测试，没通过就不会更新 `public/`。

## AXEL 在线汇报（管理页）

- 管理页：https://axellab.org/axel/admin.html
- API：`POST/GET /api/axel-presence`（Worker 内，见 `worker/axel-presence.js`）
- 配置说明：`scripts/axel-presence.md`
- Secrets：`AXEL_ADMIN_TOKEN`（`wrangler secret put AXEL_ADMIN_TOKEN`）
- KV：绑定名 `AXEL_PRESENCE`（先 `wrangler kv namespace create`，再改 `wrangler.toml` 里的 id）
- 本地：复制 `.dev.vars.example` → `.dev.vars`

