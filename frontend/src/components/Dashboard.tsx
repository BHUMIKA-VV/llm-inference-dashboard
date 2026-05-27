import React, { useState, useEffect } from 'react';
import { api } from '../api';
import { Activity, Clock, AlertTriangle, Layers } from 'lucide-react';

export default function Dashboard() {
  const [metrics, setMetrics] = useState<any>(null);

  useEffect(() => {
    loadMetrics();
    const interval = setInterval(loadMetrics, 5000);
    return () => clearInterval(interval);
  }, []);

  const loadMetrics = async () => {
    try {
      const data = await api.getMetrics();
      setMetrics(data);
    } catch (e) {
      console.error(e);
    }
  };

  if (!metrics) return <div className="dashboard">Loading metrics...</div>;

  return (
    <div className="dashboard">
      <h1 style={{fontSize: '1.5rem', marginBottom: '1rem'}}>Platform Dashboard</h1>
      <p style={{color: 'var(--text-muted)'}}>Real-time inference tracking and usage statistics.</p>

      <div className="stats-grid">
        <div className="stat-card">
          <div style={{display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-muted)'}}>
            <Layers size={18}/>
            <span className="stat-label">Total Requests</span>
          </div>
          <div className="stat-value">{metrics.total_requests}</div>
        </div>

        <div className="stat-card">
          <div style={{display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-muted)'}}>
            <Clock size={18}/>
            <span className="stat-label">Average Latency</span>
          </div>
          <div className="stat-value">{metrics.average_latency_ms.toFixed(0)} ms</div>
        </div>

        <div className="stat-card">
          <div style={{display: 'flex', alignItems: 'center', gap: '0.5rem', color: 'var(--text-muted)'}}>
            <AlertTriangle size={18}/>
            <span className="stat-label">Total Errors</span>
          </div>
          <div className="stat-value" style={{color: metrics.total_errors > 0 ? 'var(--danger)' : 'var(--text-main)'}}>
            {metrics.total_errors}
          </div>
        </div>
      </div>

      <div style={{marginTop: '3rem'}}>
        <h2 style={{fontSize: '1.2rem', marginBottom: '1rem'}}>Model Distribution</h2>
        <div style={{display: 'flex', gap: '1rem', flexWrap: 'wrap'}}>
          {Object.entries(metrics.models || {}).map(([model, count]: any) => (
            <div key={model} style={{backgroundColor: 'var(--bg-panel)', padding: '1rem', borderRadius: '8px', border: '1px solid var(--border)'}}>
              <div style={{color: 'var(--text-muted)', fontSize: '0.8rem'}}>{model}</div>
              <div style={{fontSize: '1.5rem', fontWeight: 'bold'}}>{count} reqs</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
