// pages/index.js
import { useState, useEffect, useRef } from 'react';
import Head from 'next/head';

const FIELD_LABELS = [
  { key: 'hmProduction', label: 'HM Production', pair: true, bold: true, unit: 'THM' },
  { key: 'poolPit', label: 'Pool Pit', pair: true, bold: false, unit: '' },
  { key: 'hmToPcm', label: 'HM to PCM', pair: true, bold: false, unit: '' },
  { key: 'cokeRate', label: 'Coke Rate', pair: true, bold: true, unit: 'kg/thm' },
  { key: 'ncRate', label: 'NC Rate', pair: true, bold: true, unit: 'kg/thm' },
  { key: 'feCRatio', label: 'Fe/C Ratio', pair: false, bold: false, unit: '' },
  { key: 'oCRatio', label: 'O/C Ratio', pair: true, bold: false, unit: '' },
  { key: 'hmSi', label: 'HM Si', pair: true, bold: true, unit: '%' },
  { key: 'hmS', label: 'HM S', pair: true, bold: true, unit: '%' },
  { key: 'hmt', label: 'HMT', pair: true, bold: false, unit: '°C' },
  { key: 'hbt', label: 'HBT', pair: true, bold: true, unit: '°C' },
  { key: 'snpomrp', label: 'SN/P/O/MRP', pair: false, bold: false, unit: '%' },
  { key: 'slagRate', label: 'Slag Rate', pair: true, bold: true, unit: 'kg/thm' },
  { key: 'fluxRate', label: 'Flux Rate', pair: true, bold: true, unit: 'kg/thm' },
  { key: 'feBearing', label: 'Fe Bearing', pair: true, bold: false, unit: 'kg/thm' },
  { key: 'freshSinter', label: '% Fresh Sinter', pair: false, bold: true, unit: '%' },
  { key: 'pLoads', label: 'P ≥ 0.190', pair: false, bold: false, unit: 'HM loads' },
];

function getValue(report, field) {
  const v = report[field.key];
  if (field.key === 'pLoads') {
    return v?.actual ? `${v.actual}/${v.total}` : 'N/A';
  }
  if (field.key === 'cdqCoke') {
    if (!v) return 'N/A';
    return v.breakdown && v.breakdown !== 'N/A' ? `${v.total} (${v.breakdown})` : (v.total || 'N/A');
  }
  if (field.pair && v && typeof v === 'object') {
    return `${v.actual || 'N/A'}/${v.target || 'N/A'}`;
  }
  return typeof v === 'string' ? v : 'N/A';
}

function StatusBadge({ val }) {
  if (val === 'N/A' || val === 'Not reported') {
    return <span style={{ background: '#fef3c7', color: '#92400e', borderRadius: 4, padding: '2px 8px', fontSize: 12, fontWeight: 600 }}>Missing</span>;
  }
  return null;
}

export default function Home() {
  const [tab, setTab] = useState('upload');
  const [report, setReport] = useState(null);
  const [rawText, setRawText] = useState('');
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('');
  const [statusType, setStatusType] = useState('info');
  const [sendEmail, setSendEmail] = useState(false);
  const [sendWA, setSendWA] = useState(false);
  const [useAI, setUseAI] = useState(true);
  const [deliveryLoading, setDeliveryLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const fileRef = useRef();

  useEffect(() => {
    fetch('/api/report').then(r => r.json()).then(d => {
      if (d.report) setReport(d.report);
    }).catch(() => {});
  }, []);

  const showStatus = (msg, type = 'info') => {
    setStatus(msg);
    setStatusType(type);
    setTimeout(() => setStatus(''), 5000);
  };

  async function handleFileUpload(e) {
    e.preventDefault();
    const file = fileRef.current?.files?.[0];
    if (!file) return showStatus('Please select a .txt file first.', 'warn');
    setLoading(true);
    const fd = new FormData();
    fd.append('file', file);
    fd.append('sendEmail', String(sendEmail));
    fd.append('sendWhatsApp', String(sendWA));
    fd.append('useAI', String(useAI));
    try {
      const res = await fetch('/api/parse', { method: 'POST', body: fd });
      const data = await res.json();
      if (data.success) {
        setReport(data.report);
        setTab('dashboard');
        const d = data.delivery;
        const msgs = [];
        if (d?.email?.success) msgs.push('✉️ Email sent');
        if (d?.whatsapp?.success) msgs.push('📱 WhatsApp sent');
        showStatus('Report parsed successfully! ' + msgs.join(' · '), 'success');
      } else {
        showStatus('Error: ' + (data.error || 'Unknown error'), 'error');
      }
    } catch (err) {
      showStatus('Network error: ' + err.message, 'error');
    }
    setLoading(false);
  }

  async function handleTextParse(e) {
    e.preventDefault();
    if (!rawText.trim()) return showStatus('Please paste the WhatsApp message first.', 'warn');
    setLoading(true);
    try {
      const res = await fetch('/api/parse-text', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: rawText, sendEmail, sendWhatsApp: sendWA, useAI }),
      });
      const data = await res.json();
      if (data.success) {
        setReport(data.report);
        setTab('dashboard');
        showStatus('Report parsed successfully!', 'success');
      } else {
        showStatus('Error: ' + data.error, 'error');
      }
    } catch (err) {
      showStatus('Network error: ' + err.message, 'error');
    }
    setLoading(false);
  }

  async function handleDeliver(channels) {
    setDeliveryLoading(true);
    try {
      const res = await fetch('/api/deliver', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channels }),
      });
      const data = await res.json();
      const msgs = [];
      if (data.results?.email?.success) msgs.push('✉️ Email sent!');
      else if (data.results?.email) msgs.push('✉️ Email failed: ' + data.results.email.reason);
      if (data.results?.whatsapp?.success) msgs.push('📱 WhatsApp sent!');
      else if (data.results?.whatsapp) msgs.push('📱 WhatsApp failed: ' + data.results.whatsapp.reason);
      showStatus(msgs.join(' · ') || 'Delivered!', 'success');
    } catch (e) {
      showStatus('Delivery error: ' + e.message, 'error');
    }
    setDeliveryLoading(false);
  }

  function buildFormattedText() {
    if (!report) return '';
    const p = (obj) => {
      if (typeof obj === 'string') return obj;
      if (!obj) return 'N/A';
      return `${obj.actual || 'N/A'}/${obj.target || 'N/A'}`;
    };
    const cdqStr = report.cdqCoke?.breakdown && report.cdqCoke.breakdown !== 'N/A'
      ? `${report.cdqCoke.total} (${report.cdqCoke.breakdown})`
      : (report.cdqCoke?.total || 'N/A');
    const pStr = report.pLoads?.actual ? `${report.pLoads.actual}/${report.pLoads.total}` : 'N/A';
    let t = `*Blast furnace:*\nDate: ${report.date || 'N/A'}\n`;
    t += `1. HM Production: *${p(report.hmProduction)}*\n`;
    t += `2. Pool pit : ${p(report.poolPit)}\n`;
    t += `3. HM to PCM: ${p(report.hmToPcm)}\n`;
    t += `4. Coke rate : *${p(report.cokeRate)}*\n`;
    t += `5. NC rate: *${p(report.ncRate)}*\n`;
    t += `6. Fe/C ratio: ${report.feCRatio || 'N/A'}\n`;
    t += `7. O/C ratio: ${p(report.oCRatio)}\n`;
    t += `8. HM Si: *${p(report.hmSi)}*\n`;
    t += `9. HM S:*${p(report.hmS)}*\n`;
    t += `10. HMT:  ${p(report.hmt)}\n`;
    t += `11. HBT: *${p(report.hbt)}*\n`;
    t += `12. SN/P/O/MRP: ${report.snpomrp || 'N/A'}\n`;
    t += `13. Slag rate: *${p(report.slagRate)}*\n`;
    t += `14. Flux rate: *${p(report.fluxRate)}*\n`;
    t += `15. Fe bearing: ${p(report.feBearing)}\n`;
    t += `16. %CDQ Coke: *${cdqStr}*\n`;
    t += `17. % Fresh Sinter: *${report.freshSinter || 'N/A'}*\n`;
    t += `18. P >= 0.190 :  ${pStr} HM loads.\n`;
    t += `\n*Reasons for Coke rate deviation wrt previous day:*\n`;
    (report.cokeRateReasons?.length > 0 ? report.cokeRateReasons : ['Not reported']).forEach((r, i) => {
      t += `${i + 1}. *${r}*\n`;
    });
    t += `\nConcerns:\n`;
    (report.concerns?.length > 0 ? report.concerns : ['No concerns reported']).forEach((c, i) => {
      t += `${i + 1}.  ${c}\n`;
    });
    return t;
  }

  const formattedReport = buildFormattedText();

  const statusColors = {
    success: { bg: '#f0fdf4', border: '#bbf7d0', text: '#166534' },
    error: { bg: '#fef2f2', border: '#fecaca', text: '#991b1b' },
    warn: { bg: '#fffbeb', border: '#fde68a', text: '#92400e' },
    info: { bg: '#eff6ff', border: '#bfdbfe', text: '#1e40af' },
  };
  const sc = statusColors[statusType] || statusColors.info;

  return (
    <>
      <Head>
        <title>Blast Furnace Report System</title>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600&family=Syne:wght@400;600;800&display=swap" rel="stylesheet" />
      </Head>

      <style>{`
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        :root {
          --bg: #0e0e14;
          --surface: #16161f;
          --surface2: #1e1e2c;
          --border: #2a2a3d;
          --accent: #ff6b35;
          --accent2: #ffd166;
          --text: #e8e8f0;
          --muted: #7a7a9a;
          --green: #06d6a0;
          --red: #ef476f;
          --blue: #118ab2;
        }
        body {
          font-family: 'Syne', sans-serif;
          background: var(--bg);
          color: var(--text);
          min-height: 100vh;
        }
        .mono { font-family: 'JetBrains Mono', monospace; }

        /* Header */
        .header {
          background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
          border-bottom: 1px solid var(--border);
          padding: 0 24px;
        }
        .header-inner {
          max-width: 1200px;
          margin: 0 auto;
          display: flex;
          align-items: center;
          gap: 16px;
          padding: 16px 0;
        }
        .logo {
          width: 44px; height: 44px;
          background: var(--accent);
          border-radius: 10px;
          display: flex; align-items: center; justify-content: center;
          font-size: 22px; flex-shrink: 0;
        }
        .header h1 { font-size: 20px; font-weight: 800; letter-spacing: -0.5px; }
        .header h1 span { color: var(--accent); }
        .header-sub { font-size: 12px; color: var(--muted); margin-top: 2px; }

        /* Tabs */
        .tabs {
          display: flex;
          gap: 4px;
          margin-left: auto;
        }
        .tab-btn {
          padding: 8px 16px;
          border-radius: 8px;
          border: 1px solid transparent;
          cursor: pointer;
          font-family: 'Syne', sans-serif;
          font-size: 13px;
          font-weight: 600;
          transition: all 0.15s;
          background: transparent;
          color: var(--muted);
        }
        .tab-btn.active {
          background: var(--accent);
          color: #fff;
          border-color: var(--accent);
        }
        .tab-btn:hover:not(.active) {
          background: var(--surface2);
          color: var(--text);
        }

        /* Main */
        .main {
          max-width: 1200px;
          margin: 0 auto;
          padding: 32px 24px;
        }

        /* Status bar */
        .status-bar {
          padding: 12px 16px;
          border-radius: 10px;
          border: 1px solid;
          margin-bottom: 24px;
          font-size: 14px;
          font-weight: 600;
        }

        /* Cards */
        .card {
          background: var(--surface);
          border: 1px solid var(--border);
          border-radius: 16px;
          padding: 24px;
          margin-bottom: 20px;
        }
        .card-title {
          font-size: 14px;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 1px;
          color: var(--accent);
          margin-bottom: 16px;
          display: flex;
          align-items: center;
          gap: 8px;
        }

        /* Upload zone */
        .upload-zone {
          border: 2px dashed var(--border);
          border-radius: 12px;
          padding: 40px;
          text-align: center;
          cursor: pointer;
          transition: all 0.2s;
          background: var(--surface2);
        }
        .upload-zone:hover {
          border-color: var(--accent);
          background: rgba(255, 107, 53, 0.05);
        }
        .upload-icon { font-size: 40px; margin-bottom: 12px; }
        .upload-label { font-size: 16px; font-weight: 600; margin-bottom: 4px; }
        .upload-sub { font-size: 13px; color: var(--muted); }

        /* Inputs */
        textarea {
          width: 100%;
          background: var(--surface2);
          border: 1px solid var(--border);
          border-radius: 10px;
          color: var(--text);
          font-family: 'JetBrains Mono', monospace;
          font-size: 12px;
          padding: 14px;
          resize: vertical;
          min-height: 180px;
          line-height: 1.7;
          outline: none;
          transition: border-color 0.15s;
        }
        textarea:focus { border-color: var(--accent); }
        textarea::placeholder { color: var(--muted); }

        /* Toggles */
        .toggle-row {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 10px 0;
          border-bottom: 1px solid var(--border);
        }
        .toggle-row:last-child { border-bottom: none; }
        .toggle-label { font-size: 14px; flex: 1; }
        .toggle-desc { font-size: 12px; color: var(--muted); margin-top: 2px; }
        .toggle {
          position: relative;
          width: 42px;
          height: 24px;
          flex-shrink: 0;
        }
        .toggle input { opacity: 0; width: 0; height: 0; position: absolute; }
        .toggle-track {
          position: absolute;
          inset: 0;
          background: var(--border);
          border-radius: 12px;
          cursor: pointer;
          transition: background 0.2s;
        }
        .toggle input:checked + .toggle-track { background: var(--accent); }
        .toggle-thumb {
          position: absolute;
          top: 3px; left: 3px;
          width: 18px; height: 18px;
          background: #fff;
          border-radius: 50%;
          transition: transform 0.2s;
          pointer-events: none;
        }
        .toggle input:checked ~ .toggle-thumb { transform: translateX(18px); }

        /* Buttons */
        .btn {
          padding: 12px 24px;
          border-radius: 10px;
          border: none;
          cursor: pointer;
          font-family: 'Syne', sans-serif;
          font-size: 14px;
          font-weight: 700;
          letter-spacing: 0.3px;
          transition: all 0.15s;
          display: inline-flex;
          align-items: center;
          gap: 8px;
        }
        .btn-primary {
          background: var(--accent);
          color: #fff;
        }
        .btn-primary:hover { background: #e55a25; transform: translateY(-1px); }
        .btn-primary:disabled { opacity: 0.5; cursor: not-allowed; transform: none; }
        .btn-secondary {
          background: var(--surface2);
          color: var(--text);
          border: 1px solid var(--border);
        }
        .btn-secondary:hover { background: var(--border); }
        .btn-green { background: var(--green); color: #0a2a22; }
        .btn-green:hover { background: #04bfa0; }
        .btn-blue { background: var(--blue); color: #fff; }
        .btn-blue:hover { background: #0e7a9e; }

        /* Dashboard grid */
        .report-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          margin-bottom: 24px;
          flex-wrap: wrap;
          gap: 12px;
        }
        .report-date {
          font-size: 28px;
          font-weight: 800;
        }
        .report-date span { color: var(--accent); }

        .metrics-grid {
          display: grid;
          grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
          gap: 12px;
          margin-bottom: 20px;
        }
        .metric-card {
          background: var(--surface2);
          border: 1px solid var(--border);
          border-radius: 12px;
          padding: 14px 16px;
          position: relative;
          overflow: hidden;
        }
        .metric-card::before {
          content: '';
          position: absolute;
          top: 0; left: 0; right: 0;
          height: 3px;
          background: var(--accent);
          opacity: 0;
          transition: opacity 0.2s;
        }
        .metric-card.bold::before { opacity: 1; }
        .metric-no { font-size: 11px; color: var(--muted); mono: true; font-family: 'JetBrains Mono', monospace; }
        .metric-label { font-size: 13px; font-weight: 600; margin: 4px 0; color: var(--text); }
        .metric-value {
          font-family: 'JetBrains Mono', monospace;
          font-size: 16px;
          font-weight: 600;
          color: var(--accent2);
          margin-top: 6px;
        }
        .metric-value.bold { color: var(--accent); font-size: 17px; }
        .metric-unit { font-size: 10px; color: var(--muted); margin-top: 2px; }
        .metric-missing { color: var(--red); font-size: 12px; margin-top: 4px; }

        /* Sections */
        .section-title {
          font-size: 13px;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 1.2px;
          color: var(--accent);
          margin-bottom: 12px;
          padding-bottom: 8px;
          border-bottom: 1px solid var(--border);
        }
        .reason-item, .concern-item {
          display: flex;
          gap: 12px;
          padding: 10px 14px;
          background: var(--surface2);
          border-radius: 8px;
          margin-bottom: 8px;
          font-size: 14px;
          line-height: 1.5;
          border-left: 3px solid var(--accent);
        }
        .concern-item { border-left-color: var(--red); }
        .item-no {
          font-family: 'JetBrains Mono', monospace;
          font-size: 12px;
          color: var(--muted);
          flex-shrink: 0;
          padding-top: 1px;
        }

        /* Raw report textarea */
        .raw-report {
          background: var(--surface2);
          border: 1px solid var(--border);
          border-radius: 10px;
          padding: 20px;
          font-family: 'JetBrains Mono', monospace;
          font-size: 12px;
          line-height: 1.9;
          white-space: pre-wrap;
          color: var(--text);
          max-height: 500px;
          overflow-y: auto;
        }
        .raw-report b { color: var(--accent2); font-weight: 600; }

        /* Two column layout */
        .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
        @media (max-width: 768px) {
          .two-col { grid-template-columns: 1fr; }
          .header-inner { flex-direction: column; align-items: flex-start; }
          .tabs { margin-left: 0; }
          .report-header { flex-direction: column; }
        }

        /* Spinner */
        @keyframes spin { to { transform: rotate(360deg); } }
        .spinner {
          width: 16px; height: 16px;
          border: 2px solid rgba(255,255,255,0.3);
          border-top-color: #fff;
          border-radius: 50%;
          animation: spin 0.7s linear infinite;
          display: inline-block;
        }

        /* Empty state */
        .empty-state {
          text-align: center;
          padding: 60px 20px;
          color: var(--muted);
        }
        .empty-icon { font-size: 48px; margin-bottom: 16px; }
        .empty-title { font-size: 18px; font-weight: 700; color: var(--text); margin-bottom: 8px; }
        .empty-desc { font-size: 14px; }

        .btn-row {
          display: flex;
          gap: 10px;
          flex-wrap: wrap;
          margin-top: 16px;
        }

        .cdq-card {
          grid-column: 1 / -1;
        }
        .badge {
          display: inline-block;
          padding: 2px 8px;
          border-radius: 6px;
          font-size: 11px;
          font-weight: 700;
          background: rgba(255,107,53,0.15);
          color: var(--accent);
          border: 1px solid rgba(255,107,53,0.3);
          margin-left: 8px;
        }
      `}</style>

      {/* Header */}
      <header className="header">
        <div className="header-inner">
          <div className="logo">🔥</div>
          <div>
            <h1>Blast Furnace <span>Report System</span></h1>
            <div className="header-sub">Auto-extract · Parse · Deliver · Dashboard</div>
          </div>
          <div className="tabs">
            <button className={`tab-btn ${tab === 'upload' ? 'active' : ''}`} onClick={() => setTab('upload')}>
              ⬆ Upload
            </button>
            <button className={`tab-btn ${tab === 'dashboard' ? 'active' : ''}`} onClick={() => setTab('dashboard')}>
              📊 Dashboard
            </button>
            <button className={`tab-btn ${tab === 'raw' ? 'active' : ''}`} onClick={() => setTab('raw')}>
              📋 Report
            </button>
            <button className={`tab-btn ${tab === 'guide' ? 'active' : ''}`} onClick={() => setTab('guide')}>
              📖 Setup Guide
            </button>
          </div>
        </div>
      </header>

      <main className="main">
        {/* Status bar */}
        {status && (
          <div className="status-bar" style={{ background: sc.bg, borderColor: sc.border, color: sc.text }}>
            {status}
          </div>
        )}

        {/* ============ UPLOAD TAB ============ */}
        {tab === 'upload' && (
          <div>
            <div className="two-col">
              {/* File Upload */}
              <div className="card">
                <div className="card-title">📁 Upload WhatsApp Export</div>
                <div
                  className="upload-zone"
                  onClick={() => fileRef.current?.click()}
                >
                  <div className="upload-icon">📱</div>
                  <div className="upload-label">Click to select .txt file</div>
                  <div className="upload-sub">Export from WhatsApp: Chat → ··· → Export Chat (without media)</div>
                </div>
                <input ref={fileRef} type="file" accept=".txt" style={{ display: 'none' }}
                  onChange={(e) => e.target.files[0] && showStatus('File selected: ' + e.target.files[0].name, 'info')} />
                <div style={{ marginTop: 16 }}>
                  <button className="btn btn-primary" style={{ width: '100%' }}
                    onClick={handleFileUpload} disabled={loading}>
                    {loading ? <><span className="spinner" /> Parsing...</> : '⚡ Parse & Extract Report'}
                  </button>
                </div>
              </div>

              {/* Paste Text */}
              <div className="card">
                <div className="card-title">✏️ Paste Message Directly</div>
                <textarea
                  value={rawText}
                  onChange={e => setRawText(e.target.value)}
                  placeholder={`Paste the WhatsApp BF report message here...\n\nExample:\n*Blast furnace:*\nDate: 25.03.2026\n1. HM Production: *3760/73250*\n...`}
                />
                <div style={{ marginTop: 12 }}>
                  <button className="btn btn-primary" style={{ width: '100%' }}
                    onClick={handleTextParse} disabled={loading}>
                    {loading ? <><span className="spinner" /> Parsing...</> : '⚡ Parse Pasted Text'}
                  </button>
                </div>
              </div>
            </div>

            {/* Options */}
            <div className="card">
              <div className="card-title">⚙️ Options & Delivery</div>
              <div className="toggle-row">
                <div className="toggle">
                  <input type="checkbox" checked={useAI} onChange={e => setUseAI(e.target.checked)} id="t-ai" />
                  <label className="toggle-track" htmlFor="t-ai"></label>
                  <div className="toggle-thumb"></div>
                </div>
                <div>
                  <div className="toggle-label">🤖 AI-Powered Parsing (Recommended)</div>
                  <div className="toggle-desc">Uses Claude AI for better accuracy with messy/inconsistent messages. Requires ANTHROPIC_API_KEY in settings. Falls back to rule-based parser if not set.</div>
                </div>
              </div>
              <div className="toggle-row">
                <div className="toggle">
                  <input type="checkbox" checked={sendEmail} onChange={e => setSendEmail(e.target.checked)} id="t-email" />
                  <label className="toggle-track" htmlFor="t-email"></label>
                  <div className="toggle-thumb"></div>
                </div>
                <div>
                  <div className="toggle-label">✉️ Send via Email after parsing</div>
                  <div className="toggle-desc">Requires EMAIL_FROM, EMAIL_PASSWORD, EMAIL_TO in environment variables.</div>
                </div>
              </div>
              <div className="toggle-row">
                <div className="toggle">
                  <input type="checkbox" checked={sendWA} onChange={e => setSendWA(e.target.checked)} id="t-wa" />
                  <label className="toggle-track" htmlFor="t-wa"></label>
                  <div className="toggle-thumb"></div>
                </div>
                <div>
                  <div className="toggle-label">📱 Send via WhatsApp after parsing</div>
                  <div className="toggle-desc">Requires CALLMEBOT_PHONE and CALLMEBOT_APIKEY in environment variables. Free service.</div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============ DASHBOARD TAB ============ */}
        {tab === 'dashboard' && (
          <div>
            {!report ? (
              <div className="empty-state">
                <div className="empty-icon">📊</div>
                <div className="empty-title">No report data yet</div>
                <div className="empty-desc">Upload or paste a WhatsApp BF report to see the dashboard.</div>
                <button className="btn btn-primary" style={{ marginTop: 20 }} onClick={() => setTab('upload')}>
                  Go to Upload ⬆
                </button>
              </div>
            ) : (
              <>
                <div className="report-header">
                  <div>
                    <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 4 }}>BLAST FURNACE DAILY REPORT</div>
                    <div className="report-date">📅 <span>Date: {report.date || 'Not specified'}</span></div>
                    {report.savedAt && (
                      <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>
                        Parsed at {new Date(report.savedAt).toLocaleString('en-IN')}
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                    <button className="btn btn-green" onClick={() => handleDeliver(['email'])} disabled={deliveryLoading}>
                      ✉️ Email
                    </button>
                    <button className="btn btn-blue" onClick={() => handleDeliver(['whatsapp'])} disabled={deliveryLoading}>
                      📱 WhatsApp
                    </button>
                    <button className="btn btn-secondary" onClick={() => handleDeliver(['email', 'whatsapp'])} disabled={deliveryLoading}>
                      {deliveryLoading ? <span className="spinner" /> : '🚀 Send Both'}
                    </button>
                  </div>
                </div>

                {/* Metrics Grid */}
                <div className="metrics-grid">
                  {FIELD_LABELS.map((field, i) => {
                    const val = getValue(report, field);
                    const isMissing = val === 'N/A' || val === 'Not reported';
                    return (
                      <div key={field.key} className={`metric-card ${field.bold ? 'bold' : ''}`}>
                        <div className="metric-no mono">{String(i + 1).padStart(2, '0')}</div>
                        <div className="metric-label">{field.label}</div>
                        <div className={`metric-value ${field.bold ? 'bold' : ''}`}>
                          {isMissing ? <span style={{ color: 'var(--red)', fontSize: 13 }}>Missing</span> : val}
                        </div>
                        {field.unit && !isMissing && <div className="metric-unit">{field.unit}</div>}
                      </div>
                    );
                  })}

                  {/* CDQ Coke */}
                  <div className="metric-card bold cdq-card">
                    <div className="metric-no mono">16</div>
                    <div className="metric-label">% CDQ Coke</div>
                    <div className="metric-value bold">
                      {report.cdqCoke?.total || 'N/A'}
                      {report.cdqCoke?.breakdown && report.cdqCoke.breakdown !== 'N/A' && (
                        <span style={{ fontSize: 13, color: 'var(--muted)', fontWeight: 400, marginLeft: 8 }}>
                          ({report.cdqCoke.breakdown})
                        </span>
                      )}
                    </div>
                    <div className="metric-unit">%</div>
                  </div>
                </div>

                {/* Reasons + Concerns */}
                <div className="two-col">
                  <div className="card">
                    <div className="section-title">📉 Coke Rate Deviation Reasons</div>
                    {report.cokeRateReasons?.length > 0 ? (
                      report.cokeRateReasons.map((r, i) => (
                        <div key={i} className="reason-item">
                          <span className="item-no">{i + 1}.</span>
                          <span>{r}</span>
                        </div>
                      ))
                    ) : (
                      <div style={{ color: 'var(--muted)', fontSize: 14 }}>Not reported</div>
                    )}
                  </div>
                  <div className="card">
                    <div className="section-title">⚠️ Concerns</div>
                    {report.concerns?.length > 0 ? (
                      report.concerns.map((c, i) => (
                        <div key={i} className="concern-item">
                          <span className="item-no">{i + 1}.</span>
                          <span>{c}</span>
                        </div>
                      ))
                    ) : (
                      <div style={{ color: 'var(--muted)', fontSize: 14 }}>No concerns reported</div>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {/* ============ RAW REPORT TAB ============ */}
        {tab === 'raw' && (
          <div>
            {!report ? (
              <div className="empty-state">
                <div className="empty-icon">📋</div>
                <div className="empty-title">No report generated yet</div>
                <div className="empty-desc">Upload or paste a report first.</div>
              </div>
            ) : (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20, flexWrap: 'wrap', gap: 12 }}>
                  <div>
                    <div style={{ fontSize: 20, fontWeight: 800 }}>📋 Formatted Report</div>
                    <div style={{ fontSize: 13, color: 'var(--muted)', marginTop: 4 }}>Ready to share on WhatsApp or copy-paste</div>
                  </div>
                  <button className="btn btn-primary" onClick={() => {
                    navigator.clipboard.writeText(formattedReport);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}>
                    {copied ? '✅ Copied!' : '📋 Copy Report'}
                  </button>
                </div>
                <div className="card">
                  <div className="raw-report"
                    dangerouslySetInnerHTML={{
                      __html: formattedReport
                        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
                        .replace(/\*(.+?)\*/g, '<b>$1</b>')
                    }}
                  />
                </div>
                <div className="btn-row">
                  <button className="btn btn-green" onClick={() => handleDeliver(['email'])}>✉️ Send Email</button>
                  <button className="btn btn-blue" onClick={() => handleDeliver(['whatsapp'])}>📱 Send WhatsApp</button>
                </div>
              </>
            )}
          </div>
        )}

        {/* ============ GUIDE TAB ============ */}
        {tab === 'guide' && (
          <div>
            <div className="card">
              <div className="card-title">🚀 Quick Setup Guide</div>
              <div style={{ lineHeight: 1.8, fontSize: 14 }}>
                <h3 style={{ color: 'var(--accent2)', marginBottom: 8 }}>Step 1 — Deploy to Vercel (Free)</h3>
                <ol style={{ paddingLeft: 20, marginBottom: 20 }}>
                  <li>Upload this entire project folder to GitHub (github.com → New repository)</li>
                  <li>Go to <strong>vercel.com</strong>, sign in with GitHub, click <strong>Add New Project</strong></li>
                  <li>Select your GitHub repo → Click <strong>Deploy</strong></li>
                  <li>Done! Your URL will be something like <code style={{ background: 'var(--surface2)', padding: '2px 6px', borderRadius: 4 }}>https://bf-report.vercel.app</code></li>
                </ol>

                <h3 style={{ color: 'var(--accent2)', marginBottom: 8 }}>Step 2 — Set Environment Variables in Vercel</h3>
                <p style={{ marginBottom: 8 }}>In Vercel dashboard → Your Project → Settings → Environment Variables, add:</p>
                <div className="raw-report" style={{ fontSize: 11, marginBottom: 20 }}>
{`ANTHROPIC_API_KEY    = sk-ant-...        (from console.anthropic.com)
EMAIL_FROM           = you@gmail.com     (your Gmail address)
EMAIL_PASSWORD       = xxxx xxxx xxxx    (Gmail App Password — NOT your real password)
EMAIL_TO             = boss@company.com  (where to send daily report)
CALLMEBOT_PHONE      = +911234567890     (your WhatsApp number with country code)
CALLMEBOT_APIKEY     = 1234567           (from callmebot.com setup)`}
                </div>

                <h3 style={{ color: 'var(--accent2)', marginBottom: 8 }}>Step 3 — Gmail App Password Setup</h3>
                <ol style={{ paddingLeft: 20, marginBottom: 20 }}>
                  <li>Go to <strong>myaccount.google.com</strong> → Security → 2-Step Verification (enable it)</li>
                  <li>Then search for <strong>"App passwords"</strong> → Create one → Select "Mail"</li>
                  <li>Copy the 16-character password → Use as EMAIL_PASSWORD in Vercel</li>
                </ol>

                <h3 style={{ color: 'var(--accent2)', marginBottom: 8 }}>Step 4 — WhatsApp via CallMeBot (Free)</h3>
                <ol style={{ paddingLeft: 20, marginBottom: 20 }}>
                  <li>Add this number to WhatsApp contacts: <strong>+34 644 59 81 00</strong></li>
                  <li>Send this message: <code style={{ background: 'var(--surface2)', padding: '2px 6px', borderRadius: 4 }}>I allow callmebot to send me messages</code></li>
                  <li>You will receive your API key in ~2 minutes</li>
                  <li>Use it as CALLMEBOT_APIKEY in Vercel</li>
                </ol>

                <h3 style={{ color: 'var(--accent2)', marginBottom: 8 }}>Step 5 — Daily Use (Takes 30 seconds)</h3>
                <ol style={{ paddingLeft: 20, marginBottom: 20 }}>
                  <li>Open your Vercel URL on phone or computer</li>
                  <li>Export WhatsApp group chat as .txt file (or copy-paste the message)</li>
                  <li>Upload it and click Parse</li>
                  <li>Report auto-fills, dashboard updates, email/WhatsApp sent!</li>
                </ol>

                <h3 style={{ color: 'var(--accent2)', marginBottom: 8 }}>Step 6 — How WhatsApp Export Works</h3>
                <p style={{ marginBottom: 8 }}>On Android or iPhone:</p>
                <ol style={{ paddingLeft: 20, marginBottom: 20 }}>
                  <li>Open the WhatsApp group → Tap the group name at top</li>
                  <li>Scroll down → <strong>Export Chat</strong> → <strong>Without Media</strong></li>
                  <li>Share the .txt file to yourself → Upload here</li>
                </ol>

                <h3 style={{ color: 'var(--accent2)', marginBottom: 8 }}>About AI Parsing</h3>
                <p>The system uses Claude AI (when you add your API key) to understand even badly formatted messages. For example, it handles variations like "coke rate: 520/525", "CR: 520 / 525", or "Coke Rate =520". If no API key is set, it falls back to a smart rule-based parser that handles most standard formats.</p>
              </div>
            </div>
          </div>
        )}
      </main>
    </>
  );
}
