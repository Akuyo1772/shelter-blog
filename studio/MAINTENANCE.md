# 写作室维护说明

日常操作见 [使用说明](README.md)。当前版本在本机运行，未连接云端。

## 复现

使用 Node.js 22 或更高版本。开发时在项目根目录运行下列命令。已有依赖时可以跳过两条安装命令。

```sh
npm --prefix lab ci
npm --prefix studio ci
node lab/build.cjs
npm run studio
```

写作室默认监听 [127.0.0.1 的 4187 端口](http://127.0.0.1:4187/)。可在启动前设置 `STUDIO_PORT`。每次启动会编译 Svelte 前端，写作室服务会缓存病房脚本和素材。修改病房程序或素材后重新启动服务，并用 `node lab/build.cjs` 重新生成已发布的病房。日常发文直接在写作室点发布即可。

- `studio/src/` 负责 Svelte 界面、Tiptap 编辑器、图片导入和风景封面。`build.mjs` 使用 esbuild 生成独立前端。
- `studio/server.mjs` 提供本机 API、登录、草稿预览和已发布病房。网页使用同源会话。可选密码记录在 `.writing-room/author.json`，会话保存在服务内存。
- `studio/store.mjs` 管理 Markdown、图片、版本和发布回退。文件相对路径决定文章编号。编辑标题不会变更编号，直接重命名文件会改变阅读地址。
- `lab/posts.cjs` 与 `lab/manuscript.cjs` 读取 YAML、渲染 Markdown、代码、公式和图片。`lab/build.cjs` 在内存中生成读者页，写作室在构建成功后才替换目标文件。发布失败时尝试还原本次写入。仍需定期把备份放在另一块磁盘。
- `/room?post=文章编号#3` 直达已发布正文。阅读时延后 3D 初始化。文稿和封面实际使用的本机图片会嵌入离线 HTML。大量照片会增加文件体积。

## 回归检查

```sh
npm --prefix studio test
npm --prefix studio run check:ui
cd lab
node visit-check.cjs && node passage-check.cjs
node dialogue-check.cjs && node curtain-check.cjs
node startup-check.cjs && node resume-check.cjs
```

服务测试使用本机随机端口。浏览器脚本用隔离的 Chromium 配置，可设置环境变量 `CHROMIUM` 指定可执行文件，设置 `OUT` 指定截图目录。写作室端到端测试使用 `studio/test/fixtures/` 的固定示例和临时文件，不读取实际稿库。旧的 lab 脚本会打开当前病房，有些断言依赖三篇示例及默认机位。

## 将来迁移到 Ubuntu

本节是准备说明，尚未在用户的云主机上执行或验收。

1. 为服务器上的写作室准备一个普通用户和私有项目目录。需要 `lab/` 当前源码、模型及 assets，`studio/` 源码、两处依赖锁文件、`src/content/posts/`、`lab/voice/lines.json` 与同目录的 `take*.wav`。需要延续私人草稿和历史时，先停旧服务，安全复制 `.writing-room/`。请勿把整个项目目录作为公开站点根目录。
2. 在 Linux 上重新安装依赖，按复现步骤构建，用进程管理器在项目根目录启动 `node studio/server.mjs`。保留回环监听，使用作者密码。Mac 上的原生依赖无法直接搬到 Linux。
3. 让本机与远端使用相同的端口，本机写作室先停掉。通过 SSH 转发后用浏览器访问本机地址。命令中的用户名和主机名需要替换。

```sh
ssh -N -L 127.0.0.1:4187:127.0.0.1:4187 user@your-host
```

4. 对外只提供已发布的 `lab/index.html` 或单独代理只读的 `/room` 路径。编辑端口、API、草稿预览、作者设置和私有文件保留在本机访问范围内。正式接入前需要确认域名、HTTPS、发布路径和异地备份。
