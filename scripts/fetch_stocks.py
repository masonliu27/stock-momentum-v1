#!/usr/bin/env python3
"""
台股動能選股 - 資料擷取腳本 (含籌碼分析)
使用永豐金 Shioaji API 驗證帳戶，均線資料來自 TWSE 歷史日 K，
籌碼資料（三大法人）來自 TWSE T86 API。

使用方法：
  python3 scripts/fetch_stocks.py --api-key KEY --secret-key SECRET
"""

import json
import argparse
import sys
import time
import requests
from datetime import datetime, timedelta
from pathlib import Path

# ── 輸出路徑 ─────────────────────────────────────────────────────────────────
OUTPUT_PATH = Path(__file__).parent.parent / "public" / "data" / "stocks.json"

# ── 參數設定 ──────────────────────────────────────────────────────────────────
MA_PROXIMITY_THRESHOLD = 0.02   # 靠近均線容許範圍：±2%
TOP_N                  = 100    # 成交額前幾名作為選股池
CHIP_DAYS              = 5      # 籌碼觀察天數

def parse_args():
    parser = argparse.ArgumentParser(description="台股動能選股資料擷取腳本")
    parser.add_argument("--api-key",    required=True, help="永豐金 Shioaji API Key")
    parser.add_argument("--secret-key", required=True, help="永豐金 Shioaji Secret Key")
    return parser.parse_args()

# ═══════════════════════════════════════════════════════════════════════════════
# 1. TWSE 當日成交額排行
# ═══════════════════════════════════════════════════════════════════════════════
def get_top_volume_stocks(top_n=TOP_N):
    """從 TWSE 取得當日成交額前 N 大股票"""
    print(f"[1/4] 正在從 TWSE 取得成交額前 {top_n} 大股票...")
    url = "https://openapi.twse.com.tw/v1/exchangeReport/STOCK_DAY_ALL"
    resp = requests.get(url, timeout=15)
    resp.raise_for_status()
    data = resp.json()

    stocks = []
    for item in data:
        code = item.get("Code", "")
        trade_value = item.get("TradeValue", "0")
        try:
            tv = int(trade_value)
            if tv > 0:
                stocks.append({
                    "code":        code,
                    "name":        item.get("Name", ""),
                    "trade_value": tv,
                    "close":       float(item.get("ClosingPrice", 0) or 0),
                    "open":        float(item.get("OpeningPrice", 0) or 0),
                    "high":        float(item.get("HighestPrice", 0) or 0),
                    "low":         float(item.get("LowestPrice", 0) or 0),
                    "change":      item.get("Change", "0"),
                    "volume":      int(item.get("TradeVolume", 0) or 0),
                })
        except (ValueError, TypeError):
            continue

    stocks.sort(key=lambda x: x["trade_value"], reverse=True)
    top_stocks = stocks[:top_n]
    print(f"   ✓ 取得 {len(top_stocks)} 支，第一名：{top_stocks[0]['name']} ({top_stocks[0]['code']})")
    return top_stocks

# ═══════════════════════════════════════════════════════════════════════════════
# 2. TWSE 歷史日 K → 計算 5/10/20MA
# ═══════════════════════════════════════════════════════════════════════════════
def calc_ma(prices, period):
    if len(prices) < period:
        return None
    return round(sum(prices[-period:]) / period, 2)

def get_daily_closes(code, months=3):
    """從 TWSE 歷史 API 取得最近 N 個月的每日收盤價（升序）"""
    closes = []
    today = datetime.today()
    for i in range(months - 1, -1, -1):
        target = today.replace(day=1) - timedelta(days=30 * i)
        date_str = target.strftime("%Y%m%d")
        url = (f"https://www.twse.com.tw/rwd/zh/afterTrading/STOCK_DAY"
               f"?stockNo={code}&date={date_str}&response=json")
        try:
            resp = requests.get(url, timeout=10)
            data = resp.json()
            if data.get("stat") != "OK" or "data" not in data:
                continue
            for row in data["data"]:
                raw = row[6].replace(",", "").strip()
                if raw in ("--", ""):
                    continue
                closes.append(float(raw))
        except Exception:
            continue
    return closes

def analyze_stock_ma(stock):
    """計算個股均線資料"""
    code = stock["code"]
    try:
        closes = get_daily_closes(code, months=3)
        if len(closes) < 20:
            return None

        price = stock["close"] if stock["close"] > 0 else closes[-1]
        ma5  = calc_ma(closes, 5)
        ma10 = calc_ma(closes, 10)
        ma20 = calc_ma(closes, 20)

        if ma5 is None or ma10 is None or ma20 is None:
            return None

        def is_near(p, ma): return abs(p - ma) / ma <= MA_PROXIMITY_THRESHOLD
        def pct_diff(p, ma): return round((p - ma) / ma * 100, 2)

        return {
            "symbol":        code,
            "name":          stock["name"],
            "price":         round(price, 2),
            "open":          stock["open"],
            "high":          stock["high"],
            "low":           stock["low"],
            "change":        stock["change"],
            "volume":        stock["volume"],
            "trade_value":   stock["trade_value"],
            "ma5":           ma5,
            "ma10":          ma10,
            "ma20":          ma20,
            "ma5_diff":      pct_diff(price, ma5),
            "ma10_diff":     pct_diff(price, ma10),
            "ma20_diff":     pct_diff(price, ma20),
            "is_bullish":    (price > ma5 > ma10 > ma20),
            "close_to_ma5":  is_near(price, ma5),
            "close_to_ma10": is_near(price, ma10),
            "close_to_ma20": is_near(price, ma20),
        }
    except Exception as e:
        print(f"   ✗ {code} MA 分析失敗: {e}")
        return None

# ═══════════════════════════════════════════════════════════════════════════════
# 3. TWSE T86 三大法人籌碼
# ═══════════════════════════════════════════════════════════════════════════════
def get_past_trading_dates(n=7):
    """取得最近 n 個自然日（週一~週五）的日期字串，由新到舊"""
    dates = []
    d = datetime.today()
    while len(dates) < n:
        if d.weekday() < 5:   # Mon–Fri
            dates.append(d.strftime("%Y%m%d"))
        d -= timedelta(days=1)
    return dates

def parse_chip_num(s):
    """解析籌碼數字（含逗號，可能為負）"""
    try:
        return int(s.replace(",", "").strip())
    except Exception:
        return 0

def fetch_chip_data(date_str):
    """
    從 TWSE T86 取得三大法人買賣超資料
    欄位：[0]代號 [4]外資 [10]投信 [11]自營商合計 [18]三大法人合計
    回傳 {code: {fini, site, dealer, total}} 或 None（非交易日）
    """
    url = (f"https://www.twse.com.tw/rwd/zh/fund/T86"
           f"?date={date_str}&selectType=ALL&response=json")
    try:
        resp = requests.get(url, timeout=15)
        data = resp.json()
        if data.get("stat") != "OK" or "data" not in data:
            return None

        result = {}
        for row in data["data"]:
            code = row[0].strip()
            result[code] = {
                "fini":   parse_chip_num(row[4]),   # 外陸資買賣超（不含外資自營商）
                "site":   parse_chip_num(row[10]),  # 投信買賣超
                "dealer": parse_chip_num(row[11]),  # 自營商買賣超（合計）
                "total":  parse_chip_num(row[18]),  # 三大法人合計
            }
        return result
    except Exception as e:
        print(f"   ⚠ {date_str} 籌碼資料取得失敗: {e}")
        return None

def compute_chip_analysis(code, daily_records, trading_dates):
    """
    daily_records: list of {fini, site, dealer, total}，newest first
    trading_dates: 對應日期字串 list，newest first
    回傳完整籌碼分析 dict
    """
    institutions = [
        ("fini",   "外資"),
        ("site",   "投信"),
        ("dealer", "自營商"),
        ("total",  "三大法人"),
    ]

    chip = {}
    for key, label in institutions:
        nets = [rec.get(key, 0) for rec in daily_records]  # newest first

        # 連買天數（從今日往前算）
        consec_buy = 0
        for n in nets:
            if n > 0: consec_buy += 1
            else: break

        # 連賣天數
        consec_sell = 0
        for n in nets:
            if n < 0: consec_sell += 1
            else: break

        # 初次買進（今日買、昨日非買）
        first_buy = len(nets) >= 2 and nets[0] > 0 and nets[1] <= 0

        # 買轉賣（今日賣、昨日買）
        turned_sell = len(nets) >= 2 and nets[0] < 0 and nets[1] > 0

        # 5 日合計
        total_5d = sum(nets)

        chip[key] = {
            "label":         label,
            "nets":          nets,            # 每日買賣超股數，newest first
            "dates":         trading_dates,   # 對應日期
            "consec_buy":    consec_buy,
            "consec_sell":   consec_sell,
            "first_buy":     first_buy,
            "turned_sell":   turned_sell,
            "total_5d":      total_5d,
            "today":         nets[0] if nets else 0,
        }

    return chip

# ═══════════════════════════════════════════════════════════════════════════════
# 4. 主流程
# ═══════════════════════════════════════════════════════════════════════════════
def main():
    args = parse_args()

    # Step 1：TWSE 成交額排行
    top_stocks = get_top_volume_stocks()
    current_symbols = {s["code"] for s in top_stocks}

    # 載入上次的榜單，用於判斷「新上榜」
    prev_symbols = set()
    if OUTPUT_PATH.exists():
        try:
            with open(OUTPUT_PATH, encoding="utf-8") as f:
                prev = json.load(f)
            prev_symbols = {s["symbol"] for s in prev.get("stocks", [])}
        except Exception:
            pass

    # Step 2 (選用)：Shioaji 帳戶驗證
    print("[2/4] 驗證永豐金 Shioaji 帳戶...")
    try:
        import shioaji as sj
        api = sj.Shioaji(simulation=False)
        accounts = api.login(
            api_key=args.api_key,
            secret_key=args.secret_key,
            fetch_contract=False,
        )
        print(f"   ✓ 登入成功！帳戶數量: {len(accounts)}")
        api.logout()
    except Exception as e:
        print(f"   ⚠ Shioaji 登入警告 ({e})，繼續以 TWSE 資料計算...")

    # Step 3：TWSE 日 K → 計算均線
    print(f"[3/4] 正在計算 {len(top_stocks)} 支標的的均線（約需 1~2 分鐘）...")
    results = []
    for i, stock in enumerate(top_stocks, 1):
        print(f"   [{i:3d}/{len(top_stocks)}] {stock['code']} {stock['name']:<12s}", end="\r")
        r = analyze_stock_ma(stock)
        if r:
            r["is_new_entry"] = (stock["code"] not in prev_symbols)
            results.append(r)

    # Step 4：TWSE T86 → 籌碼資料
    print(f"\n[4/4] 正在取得近 {CHIP_DAYS} 個交易日的三大法人籌碼資料...")
    candidate_dates = get_past_trading_dates(n=14)   # 抓 14 個自然日，確保有 5 個交易日
    chip_by_date = {}    # date_str -> {code -> {fini,site,dealer,total}}
    trading_dates = []   # 有資料的交易日 (newest first)

    for date_str in candidate_dates:
        if len(trading_dates) >= CHIP_DAYS:
            break
        print(f"   取得 {date_str} 籌碼資料...", end="\r")
        day_data = fetch_chip_data(date_str)
        if day_data is not None:
            chip_by_date[date_str] = day_data
            trading_dates.append(date_str)
        time.sleep(0.3)  # 避免過快請求

    print(f"   ✓ 取得 {len(trading_dates)} 個交易日的籌碼資料: {trading_dates}")

    # 把籌碼資料附加到每支股票
    for stock in results:
        code = stock["symbol"]
        daily_records = [
            chip_by_date.get(d, {}).get(code, {"fini": 0, "site": 0, "dealer": 0, "total": 0})
            for d in trading_dates
        ]
        stock["chip"] = compute_chip_analysis(code, daily_records, trading_dates)

    # 統計摘要
    bullish_count    = sum(1 for r in results if r["is_bullish"])
    near_ma5_count   = sum(1 for r in results if r["close_to_ma5"])
    near_ma10_count  = sum(1 for r in results if r["close_to_ma10"])
    near_ma20_count  = sum(1 for r in results if r["close_to_ma20"])
    new_entry_count  = sum(1 for r in results if r["is_new_entry"])
    fini_buy_count   = sum(1 for r in results if r["chip"]["fini"]["today"] > 0)
    site_buy_count   = sum(1 for r in results if r["chip"]["site"]["today"] > 0)

    output = {
        "updated_at":    datetime.now().isoformat(),
        "total":         len(results),
        "trading_dates": trading_dates,
        "summary": {
            "bullish_count":   bullish_count,
            "near_ma5_count":  near_ma5_count,
            "near_ma10_count": near_ma10_count,
            "near_ma20_count": near_ma20_count,
            "new_entry_count": new_entry_count,
            "fini_buy_count":  fini_buy_count,
            "site_buy_count":  site_buy_count,
        },
        "stocks": results,
    }

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    with open(OUTPUT_PATH, "w", encoding="utf-8") as f:
        json.dump(output, f, ensure_ascii=False, indent=2)

    print(f"\n✅ 完成！共 {len(results)} 支標的")
    print(f"   多頭排列：{bullish_count} 支　新上榜：{new_entry_count} 支")
    print(f"   今日外資買超：{fini_buy_count} 支　投信買超：{site_buy_count} 支")
    print(f"   📄 資料已儲存至：{OUTPUT_PATH}")

if __name__ == "__main__":
    main()
