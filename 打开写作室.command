#!/bin/zsh
set -eu
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"

if ! command -v node >/dev/null || ! node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 22 ? 0 : 1)'; then
  print '请先安装 Node.js 22 或更高版本，然后重新打开写作室。'
  read -r '?按回车关闭窗口。'
  exit 1
fi
for folder in lab studio; do
  if [[ ! -d "$folder/node_modules" ]] || ! (cd "$folder" && node -e 'const fs=require("node:fs"); process.exit(Object.keys(require("./package.json").dependencies).every(name=>fs.existsSync("node_modules/"+name+"/package.json"))?0:1)'); then
    print "正在准备 $folder 所需的组件，首次安装需要联网。"
    (cd "$folder" && npm ci --no-audit --no-fund)
  fi
done
if [[ ! -f lab/index.html ]]; then
  node lab/build.cjs
fi
exec node studio/server.mjs --open
