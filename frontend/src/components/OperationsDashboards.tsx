'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Activity, AlertTriangle, BatteryCharging, BrainCircuit, Gauge, RadioTower, RefreshCw, Thermometer, Waves, Zap } from 'lucide-react';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
type LivePacket = {
  source?: string; pump_id?: string; timestamp?: string; alert_state?: string; risk_score?: number;
  diagnosis?: string; diagnosis_confidence?: number; ml_prediction?: string; ml_top_candidate?: string; ml_confidence?: number; ml_model?: string; diagnosis_reason?: string; review_required?: boolean;
  sensor_data?: Record<string, number>; power_kw?: number | null; data_mode?: string;
};
type LiveResponse = { connected: boolean; latest?: LivePacket; history?: Array<Record<string, number | string>>; power_history?: Array<{ timestamp: string; power_kw: number | null }> };
type Tab = 'overview' | 'sensors' | 'alerts' | 'prediction' | 'energy';

const tabs: { id: Tab; label: string }[] = [
  { id: 'overview', label: 'Overview' }, { id: 'sensors', label: 'Live Sensors' },
  { id: 'alerts', label: 'Alerts & AI' }, { id: 'prediction', label: 'Predictive Maintenance' },
  { id: 'energy', label: 'Energy Analytics' },
];
const sensorMeta = [
  { key: 'pressure', label: 'Pressure', unit: 'bar', icon: Gauge },
  { key: 'flow', label: 'Flow', unit: 'L/s', icon: Waves },
  { key: 'temperature', label: 'Temperature', unit: '°C', icon: Thermometer },
  { key: 'vibration', label: 'Vibration', unit: 'mm/s', icon: Activity },
  { key: 'motor_current', label: 'Motor Current', unit: 'A', icon: Zap },
] as const;

function Metric({ label, value, unit, hint }: { label: string; value: string; unit?: string; hint?: string }) {
  return <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p><div className="mt-2 flex items-baseline gap-1"><strong className="text-2xl font-black text-slate-900">{value}</strong>{unit && <span className="text-xs text-slate-500">{unit}</span>}</div>{hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}</div>;
}

export function OperationsDashboards() {
  const [tab, setTab] = useState<Tab>('overview');
  const [live, setLive] = useState<LiveResponse>({ connected: false, history: [] });
  const [lastChecked, setLastChecked] = useState<Date | null>(null);
  const [apiOnline, setApiOnline] = useState(false);

  useEffect(() => {
    let active = true;
    const poll = async () => {
      try {
        const response = await fetch(`${API_BASE}/api/v1/iot/latest`, { cache: 'no-store' });
        if (!response.ok) throw new Error('API unavailable');
        const data: LiveResponse = await response.json();
        if (active) { setLive(data); setApiOnline(true); setLastChecked(new Date()); }
      } catch { if (active) { setApiOnline(false); setLive({ connected: false, history: [] }); } }
    };
    poll();
    const timer = setInterval(poll, 2500);
    return () => { active = false; clearInterval(timer); };
  }, []);

  const latest = live.latest;
  const sensors = latest?.sensor_data || {};
  const history = live.history || [];
  const powerHistory = (live.power_history || []).filter(point => point.power_kw != null);
  const risk = Math.max(0, Math.min(100, (latest?.risk_score || 0) * 100));
  const avgCurrent = useMemo(() => history.length ? history.reduce((sum, row) => sum + Number(row.motor_current || 0), 0) / history.length : 0, [history]);
  const energy = latest?.power_kw;
  const alertColor = latest?.alert_state === 'CRITICAL' ? 'rose' : latest?.alert_state === 'WARNING' ? 'amber' : 'emerald';
  const time = latest?.timestamp ? new Date(latest.timestamp).toLocaleString() : 'Waiting for first ESP packet';

  return <section className="space-y-5 rounded-2xl border border-slate-200 bg-slate-50 p-4 sm:p-6">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div><p className="text-[11px] font-bold uppercase tracking-[0.18em] text-slate-500">Industrial operations center</p><h2 className="mt-1 text-xl font-black text-slate-900">Machine Intelligence Dashboards</h2><p className="mt-1 text-xs text-slate-500">ESP telemetry · anomaly detection · predictive signals · energy visibility</p></div>
      <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs"><span className={`h-2 w-2 rounded-full ${live.connected ? 'bg-emerald-500' : 'bg-amber-500'}`} /><span className="font-semibold text-slate-700">{live.connected ? `ESP connected · ${latest?.pump_id || 'Pump'}` : apiOnline ? 'API online · waiting for ESP' : 'Backend offline'}</span><RefreshCw size={13} className="ml-1 text-slate-400" /></div>
    </div>

    <div className="flex gap-2 overflow-x-auto pb-1">{tabs.map(item => <button key={item.id} onClick={() => setTab(item.id)} className={`whitespace-nowrap rounded-lg px-3 py-2 text-xs font-bold transition ${tab === item.id ? 'bg-slate-900 text-white shadow-sm' : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-100'}`}>{item.label}</button>)}</div>

    {tab === 'overview' && <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4"><Metric label="Machine state" value={live.connected ? 'ONLINE' : 'OFFLINE'} hint={live.connected ? 'Receiving accepted ESP packets' : 'No live packet received yet'} /><Metric label="Risk score" value={live.connected ? risk.toFixed(0) : '—'} unit={live.connected ? '/ 100' : ''} hint="Diagnostic risk index, not failure probability" /><Metric label="Top model signal" value={live.connected ? (latest?.ml_prediction || latest?.diagnosis || 'Unknown').replaceAll('_', ' ') : '—'} hint={live.connected ? `Model confidence ${(100 * (latest?.ml_confidence || 0)).toFixed(0)}%` : 'Awaiting sensor readings'} /><Metric label="Current alerts" value={live.connected ? (latest?.alert_state || 'NORMAL') : '—'} hint={time} /></div>
      <div className="grid gap-4 lg:grid-cols-[1.5fr_1fr]"><div className="rounded-xl border border-slate-200 bg-white p-4"><div className="flex items-center gap-2"><RadioTower size={17} className="text-sky-600"/><h3 className="font-bold text-slate-900">Live sensor snapshot</h3></div><div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">{sensorMeta.map(s => <div key={s.key} className="rounded-lg bg-slate-50 p-3"><s.icon size={16} className="text-slate-500"/><p className="mt-2 text-[11px] text-slate-500">{s.label}</p><p className="mt-1 text-lg font-black text-slate-900">{live.connected && sensors[s.key] != null ? Number(sensors[s.key]).toFixed(2) : '—'}<span className="ml-1 text-[10px] font-medium text-slate-400">{s.unit}</span></p></div>)}</div></div><div className="rounded-xl border border-slate-200 bg-white p-4"><h3 className="font-bold text-slate-900">System readiness</h3><div className="mt-4 space-y-3 text-xs"><div className="flex justify-between"><span className="text-slate-500">Backend API</span><b className={apiOnline ? 'text-emerald-600' : 'text-rose-600'}>{apiOnline ? 'Online' : 'Offline'}</b></div><div className="flex justify-between"><span className="text-slate-500">ESP data stream</span><b className={live.connected ? 'text-emerald-600' : 'text-amber-600'}>{live.connected ? 'Receiving' : 'Not received'}</b></div><div className="flex justify-between"><span className="text-slate-500">Prediction engine</span><b className="text-slate-700">Ready for packet</b></div><div className="flex justify-between"><span className="text-slate-500">Energy meter input</span><b className="text-slate-700">{energy == null ? 'Not configured' : 'Available'}</b></div></div></div></div>
    </div>}

    {tab === 'sensors' && <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">{sensorMeta.map(s => <div key={s.key} className="rounded-xl border border-slate-200 bg-white p-4"><s.icon className="text-slate-500" size={18}/><p className="mt-3 text-xs text-slate-500">{s.label}</p><p className="mt-1 text-2xl font-black text-slate-900">{live.connected && sensors[s.key] != null ? Number(sensors[s.key]).toFixed(2) : '—'} <span className="text-xs font-medium text-slate-400">{s.unit}</span></p><p className="mt-2 text-[10px] text-slate-400">Latest accepted ESP reading</p></div>)}</div>}

    {tab === 'alerts' && <div className="grid gap-4 lg:grid-cols-2"><div className={`rounded-xl border bg-white p-5 ${alertColor === 'rose' ? 'border-rose-200' : alertColor === 'amber' ? 'border-amber-200' : 'border-emerald-200'}`}><div className="flex items-center gap-2"><AlertTriangle size={18} className={alertColor === 'rose' ? 'text-rose-600' : alertColor === 'amber' ? 'text-amber-600' : 'text-emerald-600'}/><h3 className="font-bold text-slate-900">Highest-priority alert</h3></div><p className="mt-4 text-2xl font-black text-slate-900">{live.connected ? latest?.alert_state : 'NO LIVE DATA'}</p><p className="mt-2 text-sm text-slate-600">{live.connected ? `${latest?.diagnosis?.replaceAll('_', ' ')} · ${latest?.diagnosis_reason || ''}` : 'Connect the ESP32 and send a valid telemetry packet to populate live alerts.'}</p><p className="mt-4 text-xs text-slate-400">{time}</p></div><div className="rounded-xl border border-slate-200 bg-white p-5"><h3 className="font-bold text-slate-900">Model assessment</h3><p className="mt-4 text-sm text-slate-700">{live.connected ? `${latest?.ml_model || 'ML model'}: ${(latest?.ml_prediction || 'unknown').replaceAll('_', ' ')}. Top candidate: ${(latest?.ml_top_candidate || 'unknown').replaceAll('_', ' ')} (${(100 * (latest?.ml_confidence || 0)).toFixed(1)}% model score). ${latest?.diagnosis_reason || ''}` : 'The project classifier is trained from the included labeled dataset when the first ESP packet arrives.'}</p><div className="mt-4 h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-slate-800" style={{ width: `${live.connected ? risk : 0}%` }}/></div><p className="mt-2 text-xs text-slate-500">Risk index: {live.connected ? `${risk.toFixed(1)} / 100` : '—'}</p></div></div>}

    {tab === 'prediction' && <div className="grid gap-4 lg:grid-cols-3"><div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2"><div className="flex items-center gap-2"><BrainCircuit size={18} className="text-violet-600"/><h3 className="font-bold text-slate-900">Predictive maintenance · model candidate</h3></div><p className="mt-4 text-2xl font-black capitalize text-slate-900">{live.connected ? (latest?.ml_prediction || latest?.diagnosis)?.replaceAll('_', ' ') : 'Waiting for ESP telemetry'}</p><p className="mt-2 text-sm text-slate-600">{live.connected ? latest?.diagnosis_reason : 'Once the ESP sends readings, the backend compares them with the healthy reference profile and runs the project diagnostic engine.'}</p><div className="mt-4 grid grid-cols-2 gap-3"><Metric label="Diagnostic confidence" value={live.connected ? `${(100 * (latest?.diagnosis_confidence || 0)).toFixed(1)}%` : '—'} /><Metric label="Human review" value={live.connected ? (latest?.review_required ? 'Required' : 'Not flagged') : '—'} /></div></div><div className="rounded-xl border border-violet-100 bg-violet-50 p-5"><h3 className="font-bold text-violet-950">Prediction boundary</h3><p className="mt-3 text-xs leading-5 text-violet-900">This panel reports the trained classifier's top fault-class candidate plus the explainable diagnostic risk index. The displayed class confidence is not a calibrated probability of failure, and the system does not claim a verified time-to-failure estimate from one packet. Remaining useful life requires a sufficiently long, time-ordered sensor history.</p></div></div>}

    {tab === 'energy' && <div className="grid gap-4 lg:grid-cols-3"><div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-2"><div className="flex items-center gap-2"><BatteryCharging size={18} className="text-amber-600"/><h3 className="font-bold text-slate-900">Electrical energy consumption</h3></div><div className="mt-5 grid grid-cols-2 gap-3"><Metric label="Measured power" value={energy == null ? '—' : Number(energy).toFixed(2)} unit="kW" hint="Requires voltage_v or power_kw from the ESP packet"/><Metric label="Average motor current" value={history.length ? avgCurrent.toFixed(2) : '—'} unit="A" hint="Average over received sample window"/></div><div className="mt-4 rounded-lg bg-amber-50 p-3 text-xs leading-5 text-amber-900">{energy == null ? 'Energy breakdown is not available yet. Send voltage_v (line voltage for the configured three-phase calculation) and power_factor, or send a calibrated power_kw value. Add separate submeters to attribute consumption to individual machines or production areas.' : 'Power is calculated from the supplied voltage, current and power factor, or accepted directly from power_kw. Energy over one hour equals the measured kW value in kWh.'}</div><div className="mt-5"><p className="mb-2 text-xs font-bold text-slate-600">Power spikes · latest received samples</p>{powerHistory.length ? <div className="flex h-28 items-end gap-1 rounded-lg bg-slate-50 px-3 py-2">{powerHistory.slice(-36).map((point, index) => { const max = Math.max(0.1, ...powerHistory.slice(-36).map(item => Number(item.power_kw || 0))); const height = Math.max(4, (Number(point.power_kw || 0) / max) * 100); return <div key={`${point.timestamp}-${index}`} title={`${Number(point.power_kw).toFixed(2)} kW`} className="flex-1 rounded-t-sm bg-amber-500/80" style={{ height: `${height}%` }} />; })}</div> : <div className="flex h-28 items-center justify-center rounded-lg bg-slate-50 text-xs text-slate-400">No measured power history yet</div>}</div></div><div className="rounded-xl border border-slate-200 bg-white p-5"><h3 className="font-bold text-slate-900">Consumption attribution</h3><p className="mt-3 text-xs leading-5 text-slate-500">To show where energy is going across machines, lines or process stages, each area needs its own meter or a reliable submeter feed. This dashboard will not invent a breakdown from one motor-current sensor.</p></div></div>}

    <div className="flex flex-col gap-1 border-t border-slate-200 pt-3 text-[10px] text-slate-400 sm:flex-row sm:justify-between"><span>Data source: {live.connected ? 'Live ESP packet' : 'No live ESP packet — no simulated values displayed here'}</span><span>Last poll: {lastChecked ? lastChecked.toLocaleTimeString() : '—'}</span></div>
  </section>;
}
