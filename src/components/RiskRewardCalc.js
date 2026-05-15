'use client';
import { useState } from 'react';
import './RiskRewardCalc.css';

export default function RiskRewardCalc() {
  const [entry, setEntry] = useState('');
  const [stopLoss, setStopLoss] = useState('');
  const [target, setTarget] = useState('');
  const [capital, setCapital] = useState('100000'); // Default capital: 100k
  const [riskPercent, setRiskPercent] = useState('1'); // Default risk: 1%

  const calculate = () => {
    const e = parseFloat(entry);
    const sl = parseFloat(stopLoss);
    const t = parseFloat(target);
    const c = parseFloat(capital);
    const r = parseFloat(riskPercent);

    if (!e || !sl || !t || e <= sl || t <= e) return null;

    const riskPerShare = e - sl;
    const rewardPerShare = t - e;
    const rrRatio = (rewardPerShare / riskPerShare).toFixed(2);
    
    const maxRiskAmount = c * (r / 100);
    const positionSize = Math.floor(maxRiskAmount / riskPerShare);
    const totalCost = positionSize * e;

    return { rrRatio, positionSize, totalCost, maxRiskAmount };
  };

  const result = calculate();

  return (
    <div className="rr-calc glass animate-fade-in">
      <h3 className="calc-title">📊 風險報酬比計算機</h3>
      
      <div className="calc-grid">
        <div className="input-group">
          <label>總資金 (Capital)</label>
          <input type="number" value={capital} onChange={e => setCapital(e.target.value)} placeholder="e.g. 100000" />
        </div>
        <div className="input-group">
          <label>單筆風險 % (Risk %)</label>
          <input type="number" step="0.1" value={riskPercent} onChange={e => setRiskPercent(e.target.value)} placeholder="e.g. 1" />
        </div>
        <div className="input-group">
          <label>進場價 (Entry)</label>
          <input type="number" step="0.1" value={entry} onChange={e => setEntry(e.target.value)} placeholder="預計進場點位" />
        </div>
        <div className="input-group">
          <label>停損價 (Stop Loss)</label>
          <input type="number" step="0.1" value={stopLoss} onChange={e => setStopLoss(e.target.value)} placeholder="防守點位" />
        </div>
        <div className="input-group full-width">
          <label>目標價 (Take Profit)</label>
          <input type="number" step="0.1" value={target} onChange={e => setTarget(e.target.value)} placeholder="預期獲利點位" />
        </div>
      </div>

      {result && (
        <div className="calc-result">
          <div className={`rr-badge ${result.rrRatio >= 2 ? 'good' : 'warning'}`}>
            R/R Ratio: {result.rrRatio}
          </div>
          <p>建議買進股數：<strong>{result.positionSize.toLocaleString()} 股</strong></p>
          <p>總投入金額：<strong>${result.totalCost.toLocaleString()}</strong></p>
          <p>預計承受風險：<strong className="text-danger">-${result.maxRiskAmount.toLocaleString()}</strong></p>
          
          {result.rrRatio < 2 && (
            <p className="calc-warning">⚠️ 風險報酬比小於 2，不建議進場。</p>
          )}
        </div>
      )}
    </div>
  );
}
