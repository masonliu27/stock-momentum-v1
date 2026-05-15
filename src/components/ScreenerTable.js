'use client';
import { useState, useEffect } from 'react';
import './ScreenerTable.css';

// ── 工具函式 ────────────────────────────────────────────────────────────────
function formatTradeValue(val) {
  if (!val) return '-';
  if (val >= 1e9) return `${(val / 1e9).toFixed(1)} 億`;
  if (val >= 1e6) return `${(val / 1e6).toFixed(0)} 百萬`;
  return val.toLocaleString();
}

function formatChipNum(n) {
  if (n === 0) return '-';
  const abs = Math.abs(n);
  const str = abs >= 1e6 ? `${(abs / 1e6).toFixed(1)}萬張`
            : abs >= 1000 ? `${(abs / 1000).toFixed(0)}千股`
            : `${abs}股`;
  return (n > 0 ? '▲' : '▼') + str;
}

// ── 小元件 ──────────────────────────────────────────────────────────────────
function DiffBadge({ diff }) {
  if (diff == null) return null;
  const pos = diff >= 0;
  return <span className={`diff-badge ${pos ? 'positive' : 'negative'}`}>{pos ? '+' : ''}{diff}%</span>;
}

function ChangeBadge({ change }) {
  const num = parseFloat(change);
  if (isNaN(num)) return <span>-</span>;
  return <span className={`change-badge ${num >= 0 ? 'up' : 'down'}`}>{num >= 0 ? '▲' : '▼'} {Math.abs(num).toFixed(2)}</span>;
}

function SummaryCard({ label, value, color }) {
  return (
    <div className="summary-card glass">
      <span className="summary-value" style={{ color }}>{value}</span>
      <span className="summary-label">{label}</span>
    </div>
  );
}

/** 籌碼 mini 趨勢條 */
function ChipMiniBar({ nets }) {
  if (!nets || nets.length === 0) return null;
  const max = Math.max(...nets.map(Math.abs), 1);
  return (
    <div className="chip-mini-bar">
      {[...nets].reverse().map((n, i) => (
        <div key={i}
          className={`chip-bar-cell ${n > 0 ? 'buy' : n < 0 ? 'sell' : 'flat'}`}
          style={{ height: `${Math.max(Math.abs(n) / max * 100, 10)}%` }}
          title={formatChipNum(n)}
        />
      ))}
    </div>
  );
}

/** 籌碼標籤（連買N日/初次買進/買轉賣/連賣N日）*/
function ChipSignals({ chip, key_ }) {
  const d = chip?.[key_];
  if (!d) return null;
  return (
    <div className="chip-signals">
      {d.consec_buy >= 2  && <span className="chip-tag buy"   title={`連買${d.consec_buy}日`}>買×{d.consec_buy}</span>}
      {d.consec_buy === 1 && !d.first_buy && <span className="chip-tag buy-1">買超</span>}
      {d.first_buy        && <span className="chip-tag first">初買</span>}
      {d.turned_sell      && <span className="chip-tag sell-turn">買轉賣</span>}
      {d.consec_sell >= 2 && <span className="chip-tag sell" title={`連賣${d.consec_sell}日`}>賣×{d.consec_sell}</span>}
    </div>
  );
}

/** 展開式籌碼面板 */
function ChipPanel({ chip, tradingDates }) {
  if (!chip) return null;
  const rows = [
    { key: 'fini',   icon: '🏦' },
    { key: 'site',   icon: '🏢' },
    { key: 'dealer', icon: '🏛️' },
    { key: 'total',  icon: '📊' },
  ];

  const fmtDate = d => `${d.slice(4,6)}/${d.slice(6,8)}`;

  return (
    <div className="chip-panel">
      <table className="chip-table">
        <thead>
          <tr>
            <th>法人</th>
            <th>今日</th>
            <th>5日合計</th>
            {tradingDates.map(d => <th key={d}>{fmtDate(d)}</th>)}
            <th>趨勢</th>
            <th>訊號</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ key, icon }) => {
            const d = chip[key];
            if (!d) return null;
            return (
              <tr key={key}>
                <td className="chip-inst-name">{icon} {d.label}</td>
                <td className={`chip-num ${d.today > 0 ? 'buy-num' : d.today < 0 ? 'sell-num' : ''}`}>
                  {formatChipNum(d.today)}
                </td>
                <td className={`chip-num ${d.total_5d > 0 ? 'buy-num' : d.total_5d < 0 ? 'sell-num' : ''}`}>
                  {formatChipNum(d.total_5d)}
                </td>
                {d.nets.map((n, i) => (
                  <td key={i} className={`chip-num ${n > 0 ? 'buy-num' : n < 0 ? 'sell-num' : ''}`}>
                    {formatChipNum(n)}
                  </td>
                ))}
                <td><ChipMiniBar nets={d.nets} /></td>
                <td><ChipSignals chip={chip} key_={key} /></td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ── 主元件 ──────────────────────────────────────────────────────────────────
const FILTERS = [
  { key: 'new_entry',    label: '🆕 新上榜',        fn: s => s.is_new_entry },
  { key: 'bullish',      label: '📈 多頭排列',       fn: s => s.is_bullish },
  { key: 'ma5',          label: '靠近 5MA',          fn: s => s.close_to_ma5 },
  { key: 'ma10',         label: '靠近 10MA',         fn: s => s.close_to_ma10 },
  { key: 'ma20',         label: '靠近 20MA',         fn: s => s.close_to_ma20 },
  { key: 'fini_buy',     label: '🏦 外資連買2日+',   fn: s => s.chip?.fini?.consec_buy >= 2 },
  { key: 'site_buy',     label: '🏢 投信連買2日+',   fn: s => s.chip?.site?.consec_buy >= 2 },
  { key: 'three_buy',    label: '📊 三大法人連買3日+',fn: s => s.chip?.total?.consec_buy >= 3 },
  { key: 'first_fini',   label: '🏦 外資初買',       fn: s => s.chip?.fini?.first_buy },
  { key: 'first_site',   label: '🏢 投信初買',       fn: s => s.chip?.site?.first_buy },
  { key: 'fini_sell',    label: '⚠️ 外資買轉賣',     fn: s => s.chip?.fini?.turned_sell },
];

export default function ScreenerTable() {
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);
  const [activeFilters, setActiveFilters] = useState({});
  const [sortKey, setSortKey] = useState('trade_value');
  const [sortDir, setSortDir] = useState('desc');
  const [expandedRow, setExpandedRow] = useState(null);

  useEffect(() => {
    fetch('/api/stocks').then(r => r.json())
      .then(json => { if (json.success) setData(json); else setError(json.error || '載入失敗'); })
      .catch(e => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  const toggleFilter = key => setActiveFilters(p => ({ ...p, [key]: !p[key] }));
  const handleSort   = key => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('desc'); }
  };

  const stocks = data?.stocks ?? [];
  const filtered = stocks.filter(s => FILTERS.every(f => !activeFilters[f.key] || f.fn(s)));
  const sorted = [...filtered].sort((a, b) => {
    const va = a[sortKey] ?? 0, vb = b[sortKey] ?? 0;
    return sortDir === 'asc' ? va - vb : vb - va;
  });
  const SortIcon = ({ col }) => <span className="sort-icon">{sortKey === col ? (sortDir === 'asc' ? '↑' : '↓') : '⇅'}</span>;

  return (
    <div className="screener-container animate-fade-in">

      {data?.updated_at && (
        <p className="update-time">📅 更新時間：{new Date(data.updated_at).toLocaleString('zh-TW')} 　共 {data.total} 支標的</p>
      )}

      {/* ── 統計摘要卡片 ── */}
      {data?.summary && (
        <div className="summary-row">
          <SummaryCard label="多頭排列"   value={data.summary.bullish_count}   color="var(--success)" />
          <SummaryCard label="🆕 新上榜"  value={data.summary.new_entry_count} color="#ff6b35" />
          <SummaryCard label="🏦 外資買超" value={data.summary.fini_buy_count}  color="var(--primary)" />
          <SummaryCard label="🏢 投信買超" value={data.summary.site_buy_count}  color="var(--accent)" />
          <SummaryCard label="靠近 5MA"   value={data.summary.near_ma5_count}  color="var(--warning)" />
        </div>
      )}

      {/* ── 篩選器 ── */}
      <div className="filters glass">
        <span className="filter-title">篩選</span>
        <div className="filter-options">
          {FILTERS.map(f => (
            <button key={f.key} id={`filter-${f.key}`}
              className={`filter-btn ${activeFilters[f.key] ? 'active' : ''}`}
              onClick={() => toggleFilter(f.key)}>
              {f.label}
            </button>
          ))}
        </div>
        <span className="filter-result-count">顯示 {sorted.length} / {stocks.length} 支</span>
      </div>

      {/* ── 表格 ── */}
      <div className="table-wrapper glass">
        {loading ? (
          <div className="loading-state"><div className="spinner" /><p>載入資料中...</p></div>
        ) : error ? (
          <div className="error-state"><p>⚠️ {error}</p><small>請先執行 <code>每日更新資料.command</code></small></div>
        ) : (
          <table className="screener-table">
            <thead>
              <tr>
                <th>#</th>
                <th>代號 / 名稱</th>
                <th className="sortable" onClick={() => handleSort('price')}>最新價 <SortIcon col="price" /></th>
                <th>漲跌</th>
                <th className="sortable" onClick={() => handleSort('trade_value')}>成交額 <SortIcon col="trade_value" /></th>
                <th className="sortable" onClick={() => handleSort('ma5_diff')}>5MA距離 <SortIcon col="ma5_diff" /></th>
                <th className="sortable" onClick={() => handleSort('ma10_diff')}>10MA距離 <SortIcon col="ma10_diff" /></th>
                <th className="sortable" onClick={() => handleSort('ma20_diff')}>20MA距離 <SortIcon col="ma20_diff" /></th>
                <th>外資</th>
                <th>投信</th>
                <th>自營商</th>
                <th>狀態</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {sorted.length > 0 ? sorted.map((s, idx) => (
                <>
                  <tr key={s.symbol} className={`table-row ${expandedRow === s.symbol ? 'expanded' : ''}`}>
                    <td className="rank">#{idx + 1}</td>
                    <td className="stock-id">
                      <div className="stock-id-inner">
                        {s.is_new_entry && <span className="new-badge">NEW</span>}
                        <span className="symbol">{s.symbol}</span>
                        <span className="name">{s.name}</span>
                      </div>
                    </td>
                    <td className="price">{s.price.toFixed(1)}</td>
                    <td><ChangeBadge change={s.change} /></td>
                    <td className="trade-value">{formatTradeValue(s.trade_value)}</td>
                    <td><div className="ma-cell"><span className="ma-value">{s.ma5}</span><DiffBadge diff={s.ma5_diff} /></div></td>
                    <td><div className="ma-cell"><span className="ma-value">{s.ma10}</span><DiffBadge diff={s.ma10_diff} /></div></td>
                    <td><div className="ma-cell"><span className="ma-value">{s.ma20}</span><DiffBadge diff={s.ma20_diff} /></div></td>
                    {/* 外資 */}
                    <td className="chip-col">
                      <div className={`chip-today ${s.chip?.fini?.today > 0 ? 'buy-num' : s.chip?.fini?.today < 0 ? 'sell-num' : ''}`}>
                        {formatChipNum(s.chip?.fini?.today)}
                      </div>
                      <ChipSignals chip={s.chip} key_="fini" />
                    </td>
                    {/* 投信 */}
                    <td className="chip-col">
                      <div className={`chip-today ${s.chip?.site?.today > 0 ? 'buy-num' : s.chip?.site?.today < 0 ? 'sell-num' : ''}`}>
                        {formatChipNum(s.chip?.site?.today)}
                      </div>
                      <ChipSignals chip={s.chip} key_="site" />
                    </td>
                    {/* 自營商 */}
                    <td className="chip-col">
                      <div className={`chip-today ${s.chip?.dealer?.today > 0 ? 'buy-num' : s.chip?.dealer?.today < 0 ? 'sell-num' : ''}`}>
                        {formatChipNum(s.chip?.dealer?.today)}
                      </div>
                    </td>
                    {/* 狀態標籤 */}
                    <td className="tags">
                      {s.is_bullish    && <span className="tag tag-bullish">多頭</span>}
                      {s.close_to_ma5  && <span className="tag tag-ma5">近5MA</span>}
                      {s.close_to_ma10 && <span className="tag tag-ma10">近10MA</span>}
                      {s.close_to_ma20 && <span className="tag tag-ma20">近20MA</span>}
                    </td>
                    {/* 展開按鈕 */}
                    <td>
                      <button className={`expand-btn ${expandedRow === s.symbol ? 'open' : ''}`}
                        onClick={() => setExpandedRow(expandedRow === s.symbol ? null : s.symbol)}>
                        籌碼 {expandedRow === s.symbol ? '▲' : '▼'}
                      </button>
                    </td>
                  </tr>
                  {expandedRow === s.symbol && (
                    <tr key={`${s.symbol}-chip`} className="chip-expand-row">
                      <td colSpan="13">
                        <ChipPanel chip={s.chip} tradingDates={data?.trading_dates ?? []} />
                      </td>
                    </tr>
                  )}
                </>
              )) : (
                <tr><td colSpan="13" className="empty-state">沒有符合條件的標的</td></tr>
              )}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
