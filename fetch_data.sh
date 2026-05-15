#!/bin/bash
# ╔══════════════════════════════════════════════╗
# ║   台股動能選股 - 每日資料更新                ║
# ║   每日收盤後 (15:00 之後) 執行一次           ║
# ╚══════════════════════════════════════════════╝

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

echo "================================================"
echo "  🚀 台股動能選股 - 資料更新"
echo "  $(date '+%Y-%m-%d %H:%M:%S')"
echo "================================================"
echo ""

# ── 永豐金 Shioaji API 憑證 ───────────────────────
# 請至 https://www.sinotrade.com.tw → 登入 → API 管理 申請
SJ_API_KEY="GLM9UrCC3UPcWAZka3Pm9zTTNExdxPdxpFCNjkkTJt3F"
SJ_SECRET_KEY="33ZcK9j5FdzWdP596KbMgBp9yZz7DTGLzimZbwdE96Ez"

# ── 執行 Python 資料擷取腳本 ─────────────────────
echo "📡 正在連線永豐金並抓取台股資料..."
echo ""

python3 scripts/fetch_stocks.py --api-key "$SJ_API_KEY" --secret-key "$SJ_SECRET_KEY"

EXIT_CODE=$?

echo ""
if [ $EXIT_CODE -eq 0 ]; then
  echo "✅ 資料更新成功！"
  echo "   資料已儲存到 public/data/stocks.json"
  echo "   請刷新瀏覽器以查看最新資料。"
else
  echo "❌ 資料更新失敗，請檢查 API Key 或網路連線。"
fi

echo ""
echo "================================================"
read -p "按下 Enter 鍵關閉視窗..."
