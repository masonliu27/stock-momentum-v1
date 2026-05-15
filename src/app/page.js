import ScreenerTable from '@/components/ScreenerTable';
import RiskRewardCalc from '@/components/RiskRewardCalc';
import './page.css';

export const metadata = {
  title: '台股動能選股 | Taiwan Stock Momentum Screener',
  description: '找出台股市場中最強勢的多頭排列標的，並快速計算風險報酬比。',
};

export default function Home() {
  return (
    <main className="dashboard">
      <header className="dashboard-header glass">
        <div className="header-content">
          <h1>🚀 台股動能選股系統</h1>
          <p>Taiwan Stock Momentum Screener</p>
        </div>
      </header>
      
      <div className="dashboard-content">
        <div className="main-panel">
          <section className="info-section">
            <h2>每日成交額前 30 大熱門股</h2>
            <p>系統自動抓取台股成交金額最高的標的，為您過濾出多頭排列及靠近關鍵均線的機會。</p>
          </section>
          <ScreenerTable />
        </div>
        
        <aside className="sidebar">
          <RiskRewardCalc />
          
          <div className="strategy-card glass animate-fade-in" style={{ animationDelay: '0.2s', marginTop: '1.5rem' }}>
            <h3>💡 動能交易策略提示</h3>
            <ul className="strategy-list">
              <li><strong>順勢而為：</strong> 僅在多頭排列 (5MA &gt; 10MA &gt; 20MA) 時進場。</li>
              <li><strong>買在支撐：</strong> 挑選價格剛拉回並靠近 5MA 或 10MA 的標的。</li>
              <li><strong>嚴格停損：</strong> 跌破 20MA 或前波低點必須無條件出場。</li>
              <li><strong>風險控管：</strong> 單筆虧損控制在總資金的 1% 到 2% 之間。</li>
            </ul>
          </div>
        </aside>
      </div>
    </main>
  );
}
