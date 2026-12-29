#!/bin/zsh
set -eu
cd "$(dirname "$0")"
export PATH="/usr/local/bin:/opt/homebrew/bin:/Applications/Ollama.app/Contents/Resources:$PATH"
export OLLAMA_HOST=127.0.0.1:11439 OLLAMA_NO_CLOUD=1
export MJ_OPEN=1
if ! node -e 'require("node:sqlite")' >/dev/null 2>&1; then
  echo '需要 Node.js 24。此电脑测试时已安装。'
  exit 1
fi
entry="$HOME/Library/Application Support/MembraneReviewDemo/打开工作台.html"
if ! curl -fsS --max-time 2 http://127.0.0.1:11439/api/tags >/dev/null 2>&1 && command -v ollama >/dev/null; then
  echo "正在本机启动 Ollama，未启用云端。"
  ollama serve > /dev/null 2>&1 &
  worker=$!
  trap 'kill "$worker" 2>/dev/null || true' EXIT
  for n in {1..24}; do
    if curl -fsS --max-time 2 http://127.0.0.1:11439/api/tags >/dev/null 2>&1; then break; fi
    sleep 1
  done
fi
if [ -f "$entry" ] && curl -fsS --max-time 2 http://127.0.0.1:41873/ 2>/dev/null | grep -q '上海湾区先进膜材概念验证中心 · 项目工作台'; then
  open "$entry"
  if [[ -n "${worker-}" ]]; then
    echo "已启动本机模型，请保留窗口。"
    wait "$worker"
  fi
  exit 0
fi
echo "请保留本窗口。从项目工作台开始，按 Control + C 停止。"
node --no-warnings server.cjs
