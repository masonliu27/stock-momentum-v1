#!/bin/bash
# ╔══════════════════════════════════════════════╗
# ║   台股動能選股 - 啟動網站伺服器              ║
# ╚══════════════════════════════════════════════╝

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "================================================"
echo "  🌐 台股動能選股 - 啟動網站"
echo "================================================"
echo ""

# ── 載入 nvm 環境 ─────────────────────────────────
export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"

# ── 確認 Node 是否可用 ────────────────────────────
if ! command -v node &> /dev/null; then
  echo "❌ 找不到 Node.js，請確認 nvm 已安裝。"
  read -p "按下 Enter 鍵關閉視窗..."
  exit 1
fi

echo "✅ Node.js 版本：$(node -v)"
echo ""
echo "🚀 正在啟動網站，請稍候..."
echo ""
echo "   網址：http://localhost:3000"
echo "   按下 Ctrl + C 可停止伺服器"
echo ""
echo "================================================"
echo ""

# ── 開啟瀏覽器（延遲 2 秒等伺服器啟動）────────────
(sleep 2 && open "http://localhost:3000") &

# ── 啟動 Next.js 開發伺服器 ──────────────────────
npm run dev
