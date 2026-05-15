# 台股動能選股 — AI 助手背景說明

> 這份文件是寫給 AI 助手看的。請在開始任何工作前，先完整閱讀此文件。

---

## 專案概覽

**名稱**：台股動能選股 (Taiwan Stock Momentum Screener)  
**GitHub**：https://github.com/masonliu27/stock-momentum-v1  
**用途**：每日自動抓取台股成交額前 100 名股票，計算均線（5/10/20MA）與三大法人籌碼，透過網頁介面進行技術分析與篩選。  
**使用者**：個人交易者，在台灣，使用繁體中文。

---

## 技術架構

| 層級 | 技術 |
|---|---|
| 前端框架 | Next.js (App Router) |
| 樣式 | Vanilla CSS（無 Tailwind） |
| 資料擷取 | Python 3 + 永豐金 Shioaji API |
| 外部 API | TWSE openapi、TWSE 歷史日K、TWSE T86（三大法人） |
| 資料格式 | JSON 靜態檔案，存於 `public/data/stocks.json` |

---

## 目錄結構

```
momentum-screener/
├── scripts/
│   └── fetch_stocks.py       ← 主要資料擷取腳本（Python）
├── src/
│   ├── app/
│   │   ├── api/stocks/       ← Next.js API Route，讀取 stocks.json
│   │   ├── page.js           ← 首頁
│   │   ├── layout.js
│   │   └── globals.css
│   └── components/
│       ├── ScreenerTable.js  ← 主要選股表格元件（最複雜）
│       ├── ScreenerTable.css
│       ├── RiskRewardCalc.js ← 風險報酬計算機
│       └── RiskRewardCalc.css
├── public/data/
│   └── stocks.json           ← 每日更新的股票資料（由 Python 腳本產生）
├── fetch_data.sh             ← macOS：執行 Python 腳本的 shell
├── start_server.sh           ← macOS：啟動 Next.js 的 shell
├── 啟動網站.command           ← macOS 雙擊啟動（呼叫 start_server.sh）
├── 每日更新資料.command        ← macOS 雙擊更新（呼叫 fetch_data.sh）
├── 啟動網站.bat              ← Windows 雙擊啟動
└── 每日更新資料.bat           ← Windows 雙擊更新
```

---

## stocks.json 資料格式

```json
{
  "updated_at": "2024-05-15T15:30:00",
  "total": 98,
  "trading_dates": ["20240515", "20240514", ...],
  "summary": {
    "bullish_count": 42,
    "near_ma5_count": 18,
    "near_ma10_count": 22,
    "near_ma20_count": 15,
    "new_entry_count": 7,
    "fini_buy_count": 30,
    "site_buy_count": 12
  },
  "stocks": [
    {
      "symbol": "2330",
      "name": "台積電",
      "price": 850.0,
      "open": 845.0,
      "high": 855.0,
      "low": 842.0,
      "change": "5.0",
      "volume": 25000000,
      "trade_value": 21250000000,
      "ma5": 845.2,
      "ma10": 840.5,
      "ma20": 830.1,
      "ma5_diff": 0.57,
      "ma10_diff": 1.13,
      "ma20_diff": 2.40,
      "is_bullish": true,
      "close_to_ma5": false,
      "close_to_ma10": false,
      "close_to_ma20": false,
      "is_new_entry": false,
      "chip": {
        "fini": {
          "label": "外資",
          "nets": [5000, -2000, 3000, 1000, 4000],
          "dates": ["20240515", ...],
          "consec_buy": 1,
          "consec_sell": 0,
          "first_buy": false,
          "turned_sell": false,
          "total_5d": 11000,
          "today": 5000
        },
        "site": { ... },
        "dealer": { ... },
        "total": { ... }
      }
    }
  ]
}
```

---

## Python 腳本說明（fetch_stocks.py）

**執行方式**：
```bash
python3 scripts/fetch_stocks.py --api-key KEY --secret-key SECRET
```

**四個步驟**：
1. `get_top_volume_stocks()` — TWSE openapi 取得當日成交額前 100 名
2. Shioaji 帳戶驗證（只做驗證，不做交易；失敗也繼續跑）
3. `analyze_stock_ma()` — 對每支股票呼叫 TWSE 歷史 API，計算 5/10/20MA
4. `fetch_chip_data()` — TWSE T86 取三大法人近 5 個交易日籌碼

**重要參數**：
- `MA_PROXIMITY_THRESHOLD = 0.02`：靠近均線定義為 ±2%
- `TOP_N = 100`：選股池大小
- `CHIP_DAYS = 5`：籌碼觀察天數

**輸出**：`public/data/stocks.json`

**永豐金 API Key**（已寫死在 .sh / .bat 中）：
- API Key：`GLM9UrCC3UPcWAZka3Pm9zTTNExdxPdxpFCNjkkTJt3F`
- Secret Key：`33ZcK9j5FdzWdP596KbMgBp9yZz7DTGLzimZbwdE96Ez`

---

## 前端元件說明（ScreenerTable.js）

**篩選功能**（FILTERS 陣列，可多選，取交集）：
- 新上榜、多頭排列（price > MA5 > MA10 > MA20）
- 靠近 5/10/20MA（±2%）
- 外資連買2日+、投信連買2日+、三大法人連買3日+
- 外資初買、投信初買（今日買、昨日非買）
- 外資買轉賣（警示用）

**排序**：點擊表頭可排序，支援最新價、成交額、5/10/20MA距離

**籌碼展開面板**：點擊「籌碼 ▼」展開詳細三大法人明細表格

---

## 已知問題與注意事項

1. **TWSE API 限速**：批次抓取 100 支股票均線需 1～2 分鐘，中間有 delay 避免被封
2. **非交易日執行**：`fetch_stocks.py` 會得到空資料，`stocks.json` 不會更新
3. **Shioaji 登入失敗**：不影響主流程，只是驗證用；可正常繼續跑
4. **Windows 上的 python 指令**：Windows 通常是 `python`，不是 `python3`（.bat 已處理）
5. **資料更新頻率**：每天收盤後（15:00 後）手動執行一次

---

## 開發環境需求

| 軟體 | 版本 |
|---|---|
| Node.js | 18+ |
| Python | 3.8+ |
| pip 套件 | `shioaji`, `requests` |

**安裝套件**：
```bash
npm install          # Node 套件
pip install shioaji  # Python 套件（requests 通常內建）
```

**啟動開發伺服器**：
```bash
npm run dev          # http://localhost:3000
```

---

## Next.js 版本注意事項

<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->
