import React, { useState, useEffect, useMemo } from 'react';
import { DomainConfig, SafeSiteConfig } from '../types';

const MasterDomainPage: React.FC = () => {
  const [domains, setDomains] = useState<DomainConfig[]>([]);
  const [safeSites, setSafeSites] = useState<SafeSiteConfig[]>([]);
  const [editingDomain, setEditingDomain] = useState<DomainConfig | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');

  // 1. Fetch Data on Mount
  useEffect(() => {
    const loadData = async () => {
        let gatewayUrl = localStorage.getItem('cf_gateway_url');
        if (!gatewayUrl) { setIsLoading(false); return; }
        gatewayUrl = gatewayUrl.replace(/\/+$/, "");

        try {
            const dRes = await fetch(`${gatewayUrl}/api/v1/admin/domains`, {
                headers: { 'Authorization': `Bearer industrial_stealth_token` }
            });
            if (dRes.ok) {
                const dData = await dRes.json();
                setDomains(dData);
            }

            const sRes = await fetch(`${gatewayUrl}/api/v1/admin/safesites`, {
                headers: { 'Authorization': `Bearer industrial_stealth_token` }
            });
            if (sRes.ok) {
                const sData = await sRes.json();
                setSafeSites(sData);
            }
        } catch (e) {
            console.error("Failed to load registry", e);
        } finally {
            setIsLoading(false);
        }
    };
    loadData();
  }, []);

  const filteredDomains = useMemo(() => {
    return domains.filter(d => d.domainName.toLowerCase().includes(searchTerm.toLowerCase()));
  }, [domains, searchTerm]);

  const addDomain = () => {
    const newDomain: DomainConfig = {
      id: Math.random().toString(36).substr(2, 9),
      domainName: '',
      status: 'pending',
      syncStatus: 'pending',
      moneyUrl: '',
      safeUrl: '',
      botThreshold: 30,
      formula: 'standard',
      ghostReferrer: '',
      isGhostReferrerEnabled: false,
      isDeepStealth: true,
      isHoneyToken: false,
      isRadixProtection: false,
      isNoReferrer: true,
      allowedCountries: '',
      deviceLock: 'all',
      rateLimit: 60
    };
    setEditingDomain(newDomain);
  };

  const saveConfig = async (updated: DomainConfig) => {
    setDomains(prev => {
      const exists = prev.find(d => d.domainName === updated.domainName);
      const deployingState: DomainConfig = { ...updated, status: 'active', syncStatus: 'deploying' };
      if (exists) return prev.map(d => d.domainName === updated.domainName ? deployingState : d);
      return [...prev, deployingState];
    });
    setEditingDomain(null);

    let gatewayUrl = localStorage.getItem('cf_gateway_url');
    if (!gatewayUrl) {
       updateStatus(updated.id, 'error', 'Gateway URL Missing');
       return;
    }
    gatewayUrl = gatewayUrl.replace(/\/+$/, "");

    try {
      const res = await fetch(`${gatewayUrl}/api/v1/admin/config`, {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          'Authorization': `Bearer industrial_stealth_token`
        },
        body: JSON.stringify(updated)
      });

      if (!res.ok) throw new Error(`Worker Error: ${res.status}`);
      updateStatus(updated.id, 'synced');
    } catch (e: any) {
      updateStatus(updated.id, 'error', e.message);
    }
  };

  const updateStatus = (id: string, status: 'synced' | 'error', msg?: string) => {
    setDomains(prev => prev.map(d => d.id === id ? { ...d, syncStatus: status, lastSyncError: msg } : d));
  };

  return (
    <div className="space-y-8 animate-fadeIn">
      <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-6">
        <div>
          <h2 className="text-3xl font-black text-white uppercase tracking-tighter italic">Master Registry</h2>
          <p className="text-slate-500 font-bold uppercase text-[10px] tracking-widest mt-1">Full-Duplex Edge Gateways</p>
        </div>
        <div className="flex items-center gap-4 w-full lg:w-auto">
          <input 
            type="text"
            placeholder="Search Registry..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="bg-slate-900 border border-slate-800 rounded-2xl px-5 py-3 text-xs text-slate-300 font-bold uppercase tracking-widest focus:border-cyan-500 outline-none w-full md:w-64"
          />
          <button onClick={addDomain} className="px-6 py-3 bg-cyan-500 hover:bg-cyan-400 text-slate-900 font-black rounded-2xl transition-all shadow-xl flex items-center gap-2 uppercase text-xs tracking-widest">
            <i className="fas fa-plus"></i> Initialize
          </button>
        </div>
      </div>

      <div className="bg-slate-900/60 rounded-[2.5rem] border border-slate-800 overflow-hidden shadow-2xl">
        <table className="w-full text-left border-collapse">
          <thead className="bg-slate-950 text-slate-500 text-[9px] font-black uppercase tracking-widest border-b border-slate-800">
            <tr>
              <th className="px-10 py-6">Node Identity</th>
              <th className="px-10 py-6">Formula Mode</th>
              <th className="px-10 py-6">Protection</th>
              <th className="px-10 py-6">Status</th>
              <th className="px-10 py-6 text-right">Edit</th>
            </tr>
          </thead>
          <tbody className="text-[11px] font-mono">
            {isLoading ? (
              <tr><td colSpan={5} className="px-8 py-24 text-center text-slate-600 font-black animate-pulse uppercase tracking-widest">Synchronizing Database...</td></tr>
            ) : filteredDomains.length === 0 ? (
              <tr><td colSpan={5} className="px-8 py-24 text-center text-slate-700 font-black uppercase tracking-widest">No active nodes. Initialize a new gateway.</td></tr>
            ) : filteredDomains.map((domain, index) => (
              <tr key={domain.id} className={`border-b border-slate-800/30 transition-colors hover:bg-cyan-500/5 ${index % 2 === 0 ? 'bg-slate-900/40' : 'bg-transparent'}`}>
                <td className="px-10 py-6">
                  <div className="flex items-center gap-4">
                    <div className={`w-3 h-3 rounded-full ${domain.status === 'active' ? 'bg-cyan-500 shadow-[0_0_12px_#22d3ee]' : 'bg-slate-700'}`}></div>
                    <div>
                        <div className="text-white font-bold tracking-tight">{domain.domainName || 'UNLINKED_HOST'}</div>
                        <div className="text-[9px] text-slate-500 uppercase mt-1">{domain.moneyUrl.substring(0, 25)}...</div>
                    </div>
                  </div>
                </td>
                <td className="px-10 py-6">
                   <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border ${
                       domain.formula === 'google_ads' ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' :
                       domain.formula === 'fb_ads' ? 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20' :
                       domain.formula === 'tiktok_ads' ? 'bg-pink-500/10 text-pink-400 border-pink-500/20' :
                       'bg-slate-700/10 text-slate-400 border-slate-700/20'
                   }`}>
                       {domain.formula.replace('_', ' ')}
                   </span>
                </td>
                <td className="px-10 py-6">
                  <div className="flex gap-4">
                    <Indicator enabled={domain.isDeepStealth} icon="fa-user-ninja" label="Stealth" />
                    <Indicator enabled={domain.isGhostReferrerEnabled} icon="fa-ghost" label="Ref" />
                  </div>
                </td>
                <td className="px-10 py-6"><StatusBadge status={domain.syncStatus} error={domain.lastSyncError} /></td>
                <td className="px-10 py-6 text-right">
                  <button onClick={() => setEditingDomain(domain)} className="p-3 bg-slate-800 hover:bg-cyan-500 hover:text-slate-900 rounded-xl text-slate-400 transition-all shadow-lg">
                    <i className="fas fa-sliders-h"></i>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editingDomain && (
        <ConfigPopup 
          domain={editingDomain} 
          safeSites={safeSites}
          onClose={() => setEditingDomain(null)} 
          onSave={saveConfig}
        />
      )}
    </div>
  );
};

const StatusBadge: React.FC<{ status?: string, error?: string }> = ({ status, error }) => {
  if (status === 'deploying') return <Badge color="amber" icon="fa-circle-notch animate-spin" text="Deploying" />;
  if (status === 'error') return <Badge color="rose" icon="fa-exclamation-triangle" text="Sync Fail" tooltip={error} />;
  if (status === 'synced') return <Badge color="emerald" icon="fa-check-circle" text="Active" />;
  return <Badge color="slate" icon="fa-clock" text="Pending" />;
};

const Badge: React.FC<{ color: string; icon: string; text: string; tooltip?: string }> = ({ color, icon, text, tooltip }) => (
  <div className={`inline-flex items-center gap-2 px-3 py-1 border rounded-full text-[9px] font-black uppercase tracking-widest group relative cursor-help bg-${color}-500/10 border-${color}-500/20 text-${color}-500`}>
      <i className={`fas ${icon} text-[8px]`}></i> {text}
      {tooltip && <div className="absolute left-0 bottom-full mb-2 w-48 p-2 bg-rose-950 border border-rose-800 rounded-lg text-[9px] text-white hidden group-hover:block z-10">{tooltip}</div>}
  </div>
);

const Indicator: React.FC<{ enabled: boolean; icon: string; label: string }> = ({ enabled, icon, label }) => (
  <div className={`flex items-center gap-1.5 transition-all ${enabled ? 'text-cyan-400 drop-shadow-[0_0_8px_rgba(34,211,238,0.5)]' : 'text-slate-800 opacity-20'}`}>
    <i className={`fas ${icon} text-[10px]`}></i>
  </div>
);

const ConfigPopup: React.FC<{ 
    domain: DomainConfig; 
    safeSites: SafeSiteConfig[];
    onClose: () => void; 
    onSave: (d: DomainConfig) => void 
}> = ({ domain, safeSites, onClose, onSave }) => {
  const [data, setData] = useState(domain);
  const [error, setError] = useState<string | null>(null);

  const handleSave = () => {
    if (!data.domainName) { setError("Domain Name Required"); return; }
    if (!data.moneyUrl.startsWith('http')) { setError("Invalid Money URL"); return; }
    onSave(data);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/95 backdrop-blur-md overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-[2.5rem] w-full max-w-4xl shadow-2xl animate-scaleIn my-10">
        <div className="p-8 border-b border-slate-800 flex justify-between items-center bg-slate-900/50">
          <h3 className="text-xl font-black text-white uppercase tracking-tighter italic">Configure Gateway Node</h3>
          <button onClick={onClose} className="text-slate-600 hover:text-white transition-colors"><i className="fas fa-times text-lg"></i></button>
        </div>
        
        <div className="p-10 space-y-8">
          {error && <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-400 text-xs font-bold uppercase flex items-center gap-2"><i className="fas fa-ban"></i> {error}</div>}

          {/* SECTION 1: CORE IDENTITY */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Incoming Domain</label>
              <input type="text" value={data.domainName} onChange={e => setData({...data, domainName: e.target.value})} className="input-field" placeholder="shop.example.com" />
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Money Page (Target)</label>
              <input type="text" value={data.moneyUrl} onChange={e => setData({...data, moneyUrl: e.target.value})} className="input-field" placeholder="https://offer-landing.com" />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
             <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Safe Site (Mirror Origin)</label>
                <select value={data.safeUrl} onChange={e => setData({...data, safeUrl: e.target.value})} className="input-field">
                    <option value="">-- Select Configured Mirror --</option>
                    {safeSites.map(s => <option key={s.id} value={s.url}>{s.name} ({s.url})</option>)}
                    <option value="custom">Use Custom URL...</option>
                </select>
                {data.safeUrl === 'custom' && <input type="text" onChange={e => setData({...data, safeUrl: e.target.value})} className="input-field mt-2" placeholder="Custom URL" />}
             </div>
             <div className="space-y-2">
                <label className="text-[10px] font-black text-cyan-500 uppercase tracking-widest">Cloaking Formula</label>
                <select value={data.formula} onChange={e => setData({...data, formula: e.target.value as any})} className="input-field border-cyan-500/50 text-cyan-400">
                    <option value="standard">Standard Protection</option>
                    <option value="google_ads">Google Ads (Strict Linux/ASN)</option>
                    <option value="fb_ads">Facebook Ads (Strict FB ASN)</option>
                    <option value="tiktok_ads">TikTok Ads</option>
                </select>
             </div>
          </div>

          {/* SECTION 2: ADVANCED FILTERS */}
          <div className="p-6 bg-slate-950/50 rounded-2xl border border-slate-800 space-y-6">
             <h4 className="text-[10px] font-black text-cyan-500 uppercase tracking-widest border-b border-slate-800 pb-2">Traffic Filtration Rules</h4>
             <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                 <div>
                    <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-2 block">Allowed Geographies (CSV)</label>
                    <input type="text" value={data.allowedCountries} onChange={e => setData({...data, allowedCountries: e.target.value})} className="input-field" placeholder="US, CA, GB, AU" />
                 </div>
                 <div>
                    <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-2 block">Ghost Referrer Lock</label>
                    <div className="flex gap-2">
                        <div className="flex items-center h-full"><input type="checkbox" checked={data.isGhostReferrerEnabled} onChange={e => setData({...data, isGhostReferrerEnabled: e.target.checked})} className="accent-cyan-500 w-4 h-4" /></div>
                        <input type="text" value={data.ghostReferrer} onChange={e => setData({...data, ghostReferrer: e.target.value})} disabled={!data.isGhostReferrerEnabled} className="input-field disabled:opacity-50" placeholder="https://facebook.com" />
                    </div>
                 </div>
             </div>
             <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                 <div>
                    <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-2 block">Device Lock</label>
                    <div className="flex gap-2 bg-slate-900 p-1 rounded-xl border border-slate-800">
                        {['all', 'mobile', 'desktop'].map((opt) => (
                            <button key={opt} onClick={() => setData({...data, deviceLock: opt as any})} className={`flex-1 py-2 rounded-lg text-[9px] font-bold uppercase transition-all ${data.deviceLock === opt ? 'bg-cyan-500 text-slate-900' : 'text-slate-500'}`}>{opt}</button>
                        ))}
                    </div>
                 </div>
                 <div>
                    <label className="text-[9px] font-black text-slate-500 uppercase tracking-widest mb-2 block">Rate Limit</label>
                    <input type="number" value={data.rateLimit} onChange={e => setData({...data, rateLimit: parseInt(e.target.value)})} className="input-field" />
                 </div>
             </div>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
             <ToggleBtn active={data.isDeepStealth} onClick={() => setData({...data, isDeepStealth: !data.isDeepStealth})} label="Deep Stealth" icon="fa-user-ninja" />
             <ToggleBtn active={data.isNoReferrer} onClick={() => setData({...data, isNoReferrer: !data.isNoReferrer})} label="Strip Ref" icon="fa-eye-slash" />
             <ToggleBtn active={data.isHoneyToken} onClick={() => setData({...data, isHoneyToken: !data.isHoneyToken})} label="Honey Traps" icon="fa-virus" />
          </div>
        </div>
        <div className="p-8 bg-slate-950 border-t border-slate-800 flex justify-end">
          <button onClick={handleSave} className="px-12 py-5 bg-cyan-500 hover:bg-cyan-400 text-slate-900 font-black rounded-2xl transition-all shadow-xl uppercase text-xs tracking-widest">Deploy Configuration</button>
        </div>
      </div>
      <style>{`.input-field { width: 100%; background-color: #020617; border: 1px solid #1e293b; border-radius: 1rem; padding: 1rem 1.5rem; color: #e2e8f0; font-family: monospace; font-size: 0.75rem; outline: none; transition: all 0.2s; } .input-field:focus { border-color: #22d3ee; }`}</style>
    </div>
  );
};

const ToggleBtn: React.FC<{ active: boolean; onClick: () => void; label: string; icon: string }> = ({ active, onClick, label, icon }) => (
  <button onClick={onClick} className={`py-5 rounded-2xl border text-[9px] font-black uppercase tracking-widest transition-all flex flex-col items-center gap-2 ${active ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-400 shadow-lg' : 'bg-slate-950 border-slate-800 text-slate-700'}`}>
    <i className={`fas ${icon} text-xs ${active ? 'animate-pulse' : ''}`}></i>
    {label}
  </button>
);

export default MasterDomainPage;