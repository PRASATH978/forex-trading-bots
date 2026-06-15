import React,{useState,useEffect,useCallback,useRef} from 'react';
import {Toaster,toast} from 'react-hot-toast';
import {LineChart,Line,BarChart,Bar,XAxis,YAxis,CartesianGrid,Tooltip,ResponsiveContainer} from 'recharts';

// ── Constants ─────────────────────────────────────────────────
const USD_INR=83.5;
const BASE='http://localhost:5001';
const fINR=(n,s=false)=>(s&&n>0?'+':'')+' ₹'+Math.abs(Math.round(n||0)).toLocaleString('en-IN');
const TABS=['Dashboard','ICT Signals','Killzones','Strategy','Journal','Calculator','Positions','Settings','Guide'];
const PAIRS=['XAUUSD','GBPUSD','EURUSD','USDJPY'];
const api={
  get:url=>fetch(BASE+url).then(r=>r.json()).catch(()=>({})),
  post:(url,d)=>fetch(BASE+url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)}).then(r=>r.json()).catch(()=>({})),
  del:url=>fetch(BASE+url,{method:'DELETE'}).then(r=>r.json()).catch(()=>({})),
};

// ── CSS ───────────────────────────────────────────────────────
const css=`
:root{--bg:#080a0d;--s1:#0f1117;--s2:#151820;--b1:#1e2333;--b2:#263047;
  --t1:#f0f2fa;--t2:#7b88a8;--t3:#3d4a6a;
  --green:#00e090;--gdim:rgba(0,224,144,.1);--gbrd:rgba(0,224,144,.22);
  --red:#ff3d5e;--rdim:rgba(255,61,94,.1);--rbrd:rgba(255,61,94,.22);
  --amber:#ffba1a;--adim:rgba(255,186,26,.1);--abrd:rgba(255,186,26,.25);
  --blue:#3d8bff;--bdim:rgba(61,139,255,.1);--bbrd:rgba(61,139,255,.25);
  --purple:#9d7dff;--pdim:rgba(157,125,255,.1);--pbrd:rgba(157,125,255,.25);
  --gold:#FFD700;--goldim:rgba(255,215,0,.1);--goldbrd:rgba(255,215,0,.25);
  --r:8px;--rs:5px;}
*{box-sizing:border-box;margin:0;padding:0}
html,body,#root{height:100%;overflow:hidden}
body{background:var(--bg);color:var(--t1);font-family:-apple-system,'Segoe UI',sans-serif;font-size:13px}
.app{display:flex;flex-direction:column;height:100vh}
.app-body{display:flex;flex:1;overflow:hidden}
.topbar{height:48px;background:var(--s1);border-bottom:1px solid var(--b1);display:flex;align-items:center;padding:0 16px;gap:10px;flex-shrink:0}
.logo{font-size:14px;font-weight:700;display:flex;align-items:center;gap:7px}
.pulse{width:7px;height:7px;border-radius:50%;animation:glow 2s infinite}
@keyframes glow{0%,100%{box-shadow:0 0 0 0 rgba(0,224,144,.7)}60%{box-shadow:0 0 0 5px rgba(0,224,144,0)}}
.sidebar{width:240px;background:var(--s1);border-right:1px solid var(--b1);overflow-y:auto;flex-shrink:0}
.sb-inner{padding:12px}
.sb-hd{font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:var(--t3);margin-bottom:8px;padding-bottom:5px;border-bottom:1px solid var(--b1)}
.sb-sec{margin-bottom:16px}
.conn-row{display:flex;align-items:center;gap:6px;padding:5px 8px;background:var(--s2);border-radius:5px;margin-bottom:8px;border:1px solid var(--b1)}
.main-area{flex:1;display:flex;flex-direction:column;overflow:hidden}
.tabs-bar{background:var(--s1);border-bottom:1px solid var(--b1);display:flex;padding:0 12px;gap:1px;overflow-x:auto;flex-shrink:0}
.tabs-bar::-webkit-scrollbar{height:0}
.tab-btn{padding:10px 13px;font-size:11px;font-weight:600;color:var(--t3);border:none;background:transparent;border-bottom:2px solid transparent;cursor:pointer;white-space:nowrap}
.tab-btn.act{color:var(--gold);border-bottom-color:var(--gold)}
.page-wrap{flex:1;overflow-y:auto;padding:14px}
.card{background:var(--s1);border:1px solid var(--b1);border-radius:var(--r);padding:12px;margin-bottom:10px}
.card-hd{font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.07em;color:var(--t3);margin-bottom:10px;display:flex;align-items:center;justify-content:space-between}
.g2{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px}
.g3{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:10px}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(108px,1fr));gap:8px;margin-bottom:10px}
.stat{background:var(--s2);border:1px solid var(--b1);border-radius:var(--rs);padding:10px 12px}
.stat-l{font-size:9px;color:var(--t3);text-transform:uppercase;letter-spacing:.04em;margin-bottom:3px}
.stat-v{font-size:17px;font-weight:700;letter-spacing:-.3px}
.stat-s{font-size:10px;color:var(--t2);margin-top:2px}
.g{color:var(--green)}.r{color:var(--red)}.a{color:var(--amber)}.b{color:var(--blue)}.go{color:var(--gold)}.w{color:var(--t1)}.p{color:var(--purple)}
.field{margin-bottom:8px}
.field label{font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:var(--t3);display:block;margin-bottom:3px}
.field input,.field select,.field textarea{width:100%;background:var(--s2);border:1px solid var(--b1);border-radius:var(--rs);color:var(--t1);font-size:11px;padding:6px 9px;outline:none}
.field input:focus,.field select:focus{border-color:var(--blue)}
.field select option{background:var(--s2)}
.btn{border:none;border-radius:var(--rs);font-size:11px;font-weight:700;cursor:pointer;padding:8px 14px;transition:all .15s}
.btn-gold{background:var(--gold);color:#000}.btn-gold:hover{filter:brightness(1.1)}
.btn-gold:disabled{background:var(--b1);color:var(--t3);cursor:not-allowed}
.btn-red{background:var(--rdim);color:var(--red);border:1px solid var(--rbrd)}.btn-red:disabled{opacity:.4;cursor:not-allowed}
.btn-blue{background:var(--bdim);color:var(--blue);border:1px solid var(--bbrd)}
.btn-ghost{background:transparent;color:var(--t2);border:1px solid var(--b1)}
.badge{display:inline-block;font-size:9px;font-weight:700;padding:2px 7px;border-radius:20px}
.bg{background:var(--gdim);color:var(--green)}.br{background:var(--rdim);color:var(--red)}
.ba{background:var(--adim);color:var(--amber)}.bb{background:var(--bdim);color:var(--blue)}
.bgold{background:var(--goldim);color:var(--gold);border:1px solid var(--goldbrd)}
.bp{background:var(--pdim);color:var(--purple)}
.tbl{width:100%;border-collapse:collapse}
.tbl th{font-size:9px;color:var(--t3);font-weight:700;text-transform:uppercase;padding:7px 9px;border-bottom:1px solid var(--b1);text-align:left;white-space:nowrap}
.tbl td{padding:7px 9px;border-bottom:1px solid var(--b1);font-size:11px;vertical-align:middle}
.tbl tr:last-child td{border-bottom:none}
.tbl tr:hover td{background:var(--s2)}
.prog{height:3px;background:var(--s2);border-radius:2px;margin:8px 0}
.prog-fill{height:3px;border-radius:2px;transition:width .3s}
.toggle-row{display:flex;align-items:center;justify-content:space-between;padding:5px 0;border-bottom:.5px solid var(--b1)}
.toggle-row:last-child{border-bottom:none}
.toggle-lbl{font-size:11px;color:var(--t2)}
.tog{width:30px;height:16px;background:var(--b2);border-radius:8px;cursor:pointer;position:relative;flex-shrink:0;border:none;transition:.2s}
.tog.on{background:var(--gold)}
.tog::after{content:'';position:absolute;width:12px;height:12px;background:#fff;border-radius:50%;top:2px;left:2px;transition:.2s}
.tog.on::after{left:16px}
.log-box{background:var(--bg);border:1px solid var(--b1);border-radius:var(--rs);padding:8px 10px;font-family:monospace;font-size:10px;max-height:200px;overflow-y:auto;line-height:1.9}
.sb-active{background:var(--goldim);border:1px solid var(--goldbrd);border-radius:var(--r);padding:10px 14px;font-size:12px;color:var(--gold);font-weight:700;text-align:center;animation:pulse-gold 1.5s infinite}
@keyframes pulse-gold{0%,100%{box-shadow:0 0 0 0 rgba(255,215,0,.4)}50%{box-shadow:0 0 0 6px rgba(255,215,0,0)}}
.kz-row{display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:.5px solid var(--b1)}
.kz-row:last-child{border-bottom:none}
.kz-dot{width:7px;height:7px;border-radius:50%;flex-shrink:0}
::-webkit-scrollbar{width:4px;height:4px}::-webkit-scrollbar-thumb{background:var(--b2);border-radius:2px}
@media(max-width:768px){.sidebar{display:none}.g2{grid-template-columns:1fr}}
`;

// ── Sidebar ───────────────────────────────────────────────────
function Sidebar({bs,onStart,onStop,loading,cfg,setCfg,onSave,mt5Ok,tgOk,onTestMT5,onTestTg,tm5,ttg}){
  return(<div className="sidebar"><div className="sb-inner">
    <div className="sb-sec">
      <div className="sb-hd">MT5 Connection</div>
      <div className="conn-row">
        <div style={{width:6,height:6,borderRadius:'50%',background:mt5Ok?'var(--green)':'var(--t3)',boxShadow:mt5Ok?'0 0 5px var(--green)':'none',flexShrink:0}}/>
        <span style={{fontSize:10,fontWeight:600,color:mt5Ok?'var(--green)':'var(--t3)'}}>{mt5Ok?'Connected — Demo':'Not connected'}</span>
      </div>
      <div className="field"><label>Account #</label><input value={cfg.mt5_login||''} onChange={e=>setCfg(p=>({...p,mt5_login:e.target.value}))} type="number" placeholder="108250997"/></div>
      <div className="field"><label>Password</label><input value={cfg.mt5_password||''} onChange={e=>setCfg(p=>({...p,mt5_password:e.target.value}))} type="password"/></div>
      <div className="field"><label>Server</label>
        <select value={cfg.mt5_server||'MetaQuotes-Demo'} onChange={e=>setCfg(p=>({...p,mt5_server:e.target.value}))}>
          <option>MetaQuotes-Demo</option><option>Exness-MT5Trial</option><option>ICMarketsSC-Demo</option>
        </select>
      </div>
      <button className="btn btn-blue" style={{width:'100%',marginBottom:6}} onClick={onTestMT5} disabled={tm5}>{tm5?'Testing...':'Test MT5'}</button>
    </div>
    <div className="sb-sec">
      <div className="sb-hd">Active pairs</div>
      {PAIRS.map(p=>(
        <div key={p} className="toggle-row">
          <span className="toggle-lbl">{p}</span>
          <button className={`tog ${cfg.pairs?.[p]?'on':''}`} onClick={()=>setCfg(pv=>({...pv,pairs:{...pv.pairs,[p]:!pv.pairs?.[p]}}))}/>
        </div>
      ))}
    </div>
    <div className="sb-sec">
      <div className="sb-hd">Telegram</div>
      <div className="conn-row">
        <div style={{width:6,height:6,borderRadius:'50%',background:tgOk?'var(--green)':'var(--t3)',boxShadow:tgOk?'0 0 5px var(--green)':'none',flexShrink:0}}/>
        <span style={{fontSize:10,fontWeight:600,color:tgOk?'var(--green)':'var(--t3)'}}>{tgOk?'Connected':'Not configured'}</span>
      </div>
      <div className="field"><label>Bot token</label><input value={cfg.tg_token||''} onChange={e=>setCfg(p=>({...p,tg_token:e.target.value}))} type="password" placeholder="From @BotFather"/></div>
      <div className="field"><label>Chat ID</label><input value={cfg.tg_chat_id||''} onChange={e=>setCfg(p=>({...p,tg_chat_id:e.target.value}))} placeholder="8283638918"/></div>
      <button className="btn btn-blue" style={{width:'100%',marginBottom:6}} onClick={onTestTg} disabled={ttg}>{ttg?'Sending...':'Test Telegram'}</button>
    </div>
    <div className="sb-sec">
      <div className="sb-hd">Risk</div>
      <div style={{display:'flex',justifyContent:'space-between',marginBottom:3}}>
        <span style={{fontSize:9,color:'var(--t3)',textTransform:'uppercase',letterSpacing:'.05em'}}>Risk/trade</span>
        <span style={{fontSize:11,fontWeight:700,color:'var(--gold)'}}>{cfg.risk_pct||1}%</span>
      </div>
      <input type="range" min="0.5" max="2" step="0.5" value={cfg.risk_pct||1} onChange={e=>setCfg(p=>({...p,risk_pct:+e.target.value}))} style={{width:'100%',accentColor:'var(--gold)',marginBottom:8}}/>
      <div className="field"><label>Balance (₹)</label><input type="number" value={cfg.account_balance_inr||83000} onChange={e=>setCfg(p=>({...p,account_balance_inr:+e.target.value}))}/></div>
      <div className="field"><label>Max trades/day</label>
        <select value={cfg.max_trades||3} onChange={e=>setCfg(p=>({...p,max_trades:+e.target.value}))}>
          {[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}
        </select>
      </div>
      <div className="field"><label>Daily loss limit</label>
        <select value={cfg.daily_limit||3} onChange={e=>setCfg(p=>({...p,daily_limit:+e.target.value}))}>
          {[2,3,5].map(n=><option key={n} value={n}>{n}%</option>)}
        </select>
      </div>
      <div className="field"><label>OTE R:R ratio</label>
        <select value={cfg.ote_rr||5} onChange={e=>setCfg(p=>({...p,ote_rr:+e.target.value}))}>
          <option value={3}>1 : 3</option><option value={4}>1 : 4</option><option value={5}>1 : 5 (OTE standard)</option>
        </select>
      </div>
    </div>
    <div className="sb-sec">
      <div className="sb-hd">Bot Control</div>
      <div className="field"><label>Scan interval</label>
        <select value={cfg.scan_interval||30} onChange={e=>setCfg(p=>({...p,scan_interval:+e.target.value}))}>
          <option value={15}>15 seconds</option><option value={30}>30 seconds</option><option value={60}>60 seconds</option>
        </select>
      </div>
      <button className="btn btn-blue" style={{width:'100%',marginBottom:6}} onClick={onSave}>Save settings</button>
      <button className="btn btn-gold" style={{width:'100%',marginBottom:6}} onClick={onStart} disabled={bs.running||loading||!mt5Ok}>{loading?'Starting...':'▶ Start ICT Bot'}</button>
      <button className="btn btn-red" style={{width:'100%'}} onClick={onStop} disabled={!bs.running||loading}>■ Stop bot</button>
    </div>
  </div></div>);
}

// ── Dashboard page ────────────────────────────────────────────
function PageDashboard({dash,bs}){
  const d=dash||{}; const prices=bs.last_price||{}; const acct=d.account||bs.account||{};
  const eqData=(d.equity_curve||[]).map((v,i)=>({t:i===0?'Start':'T'+i,v:Math.round(v)}));
  const checks=bs.last_checks||{};
  const checkLabels={bias:'HTF Bias (D1+H4)',killzone:'In Killzone window',amd:'AMD phase (not Asian)',pdh_pdl:'PDH/PDL swept',silver_bullet:'Silver Bullet window',ote:'OTE zone (62-79%)',fvg:'FVG / entry zone',displacement:'Displacement candle',news_ok:'News filter clear'};
  const passed=Object.values(checks).filter(Boolean).length;
  const total=Object.keys(checks).length||9;
  return(<div>
    {/* Silver Bullet Alert */}
    {bs.sb_active&&(
      <div className="sb-active" style={{marginBottom:10}}>
        🎯 SILVER BULLET WINDOW ACTIVE — {bs.sb_name} — HIGHEST PROBABILITY SETUPS NOW
      </div>
    )}
    {/* News block alert */}
    {bs.news_blocked&&(
      <div style={{background:'var(--rdim)',border:'1px solid var(--rbrd)',borderRadius:'var(--r)',padding:'8px 14px',fontSize:11,color:'var(--red)',marginBottom:10,fontWeight:700}}>
        📰 NEWS BLOCK: {bs.news_reason} — Bot pausing trades
      </div>
    )}
    {/* Price ticker */}
    <div style={{display:'flex',gap:8,marginBottom:12,flexWrap:'wrap'}}>
      {Object.entries(prices).map(([sym,p])=>(
        <div key={sym} style={{background:'var(--s2)',border:'.5px solid var(--b1)',borderRadius:'var(--rs)',padding:'6px 12px',minWidth:100}}>
          <div style={{fontSize:9,color:'var(--t3)',textTransform:'uppercase',letterSpacing:'.04em',marginBottom:2}}>{sym}</div>
          <div style={{fontSize:13,fontWeight:700,color:'var(--gold)',fontVariantNumeric:'tabular-nums'}}>${p>100?Number(p).toFixed(2):Number(p).toFixed(4)}</div>
        </div>
      ))}
      {acct.balance>0&&(
        <div style={{background:'var(--gdim)',border:'.5px solid var(--gbrd)',borderRadius:'var(--rs)',padding:'6px 12px'}}>
          <div style={{fontSize:9,color:'var(--green)',textTransform:'uppercase',letterSpacing:'.04em',marginBottom:2}}>MT5 Balance</div>
          <div style={{fontSize:13,fontWeight:700,color:'var(--green)'}}>${acct.balance?.toFixed(2)}</div>
        </div>
      )}
    </div>
    <div className="stats">
      <div className="stat"><div className="stat-l">Equity</div><div className="stat-v b">{fINR(d.equity||83000)}</div><div className="stat-s">Demo</div></div>
      <div className="stat"><div className="stat-l">Total P&L</div><div className={`stat-v ${(d.total_pnl||0)>=0?'g':'r'}`}>{fINR(d.total_pnl,true)}</div><div className="stat-s">{(d.total_pnl_pct||0).toFixed(1)}%</div></div>
      <div className="stat"><div className="stat-l">Win rate</div><div className={`stat-v ${(d.win_rate||0)>=55?'g':'a'}`}>{d.win_rate!=null?d.win_rate+'%':'—'}</div><div className="stat-s">{d.wins||0}W / {d.losses||0}L</div></div>
      <div className="stat"><div className="stat-l">Profit factor</div><div className={`stat-v ${(d.profit_factor||0)>=1.5?'g':'a'}`}>{d.profit_factor||'—'}</div><div className="stat-s">Target 2.0+</div></div>
      <div className="stat"><div className="stat-l">Total trades</div><div className="stat-v w">{d.total_trades||0}</div></div>
      <div className="stat"><div className="stat-l">Signals taken</div><div className="stat-v g">{bs.signals_taken||0}</div><div className="stat-s">of {bs.signals_total||0}</div></div>
      <div className="stat"><div className="stat-l">Killzone</div><div className="stat-v go">{bs.current_killzone||'Closed'}</div></div>
      <div className="stat"><div className="stat-l">AMD Phase</div><div className="stat-v p">{bs.current_amd||'—'}</div><div className="stat-s">{bs.current_amd==='A'?'Wait':bs.current_amd==='M'?'Fake move':bs.current_amd==='D'?'Real move':'—'}</div></div>
    </div>
    <div className="g2">
      <div className="card">
        <div className="card-hd">Equity curve</div>
        <ResponsiveContainer width="100%" height={160}>
          <LineChart data={eqData}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)"/>
            <XAxis dataKey="t" tick={{fontSize:9,fill:'#3d4a6a'}} tickLine={false}/>
            <YAxis tick={{fontSize:9,fill:'#3d4a6a'}} tickLine={false} tickFormatter={v=>'₹'+Math.round(v/1000)+'k'}/>
            <Tooltip contentStyle={{background:'#151820',border:'1px solid #1e2333',fontSize:11}} formatter={v=>['₹'+Math.round(v).toLocaleString('en-IN'),'Equity']}/>
            <Line type="monotone" dataKey="v" stroke={(d.total_pnl||0)>=0?'#FFD700':'#ff3d5e'} strokeWidth={2} dot={eqData.length<=12}/>
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="card">
        <div className="card-hd">ICT context</div>
        <div style={{fontSize:11,color:'var(--t2)',lineHeight:2}}>
          <div>Status: <b style={{color:bs.running?'var(--green)':'var(--red)'}}>{bs.running?'Running':'Stopped'}</b></div>
          <div>Killzone: <b style={{color:bs.current_killzone?'var(--gold)':'var(--t3)'}}>{bs.current_killzone||'Not active'}</b></div>
          <div>AMD: <b style={{color:bs.current_amd==='D'?'var(--green)':bs.current_amd==='M'?'var(--amber)':'var(--t3)'}}>{bs.current_amd==='A'?'Accumulation (Asian — wait)':bs.current_amd==='M'?'Manipulation (fake move — watch)':bs.current_amd==='D'?'Distribution (real move — trade!)':'Unknown'}</b></div>
          <div>Silver Bullet: <b style={{color:bs.sb_active?'var(--gold)':'var(--t3)'}}>{bs.sb_active?`ACTIVE — ${bs.sb_name}`:'Not active'}</b></div>
          <div>News block: <b style={{color:bs.news_blocked?'var(--red)':'var(--green)'}}>{bs.news_blocked?bs.news_reason:'Clear — safe to trade'}</b></div>
          <div>PDH: <b style={{color:'var(--amber)'}}>{bs.pdh?`$${bs.pdh?.toFixed(2)}`:'—'}</b></div>
          <div>PDL: <b style={{color:'var(--amber)'}}>{bs.pdl?`$${bs.pdl?.toFixed(2)}`:'—'}</b></div>
          {bs.asian_range&&(<div>CBDR: <b style={{color:'var(--purple)'}}>H:{bs.asian_range.high?.toFixed(2)} L:{bs.asian_range.low?.toFixed(2)}</b></div>)}
        </div>
      </div>
    </div>
    <div className="card">
      <div className="card-hd">Real-time ICT scan — {passed}/{total}</div>
      {Object.entries(checkLabels).map(([k,lbl])=>(
        <div key={k} style={{display:'flex',alignItems:'center',padding:'5px 0',borderBottom:'.5px solid var(--b1)'}}>
          <span style={{fontSize:13,marginRight:8}}>{checks[k]?'✅':'❌'}</span>
          <span style={{flex:1,fontSize:11,color:'var(--t1)'}}>{lbl}</span>
          <span style={{fontSize:10,fontWeight:700,color:checks[k]?'var(--gold)':'var(--red)'}}>{checks[k]?'✓':'—'}</span>
        </div>
      ))}
      <div className="prog"><div className="prog-fill" style={{width:`${passed/total*100}%`,background:passed>=7?'var(--gold)':passed>=5?'var(--amber)':'var(--red)'}}/></div>
      <div style={{fontSize:11,fontWeight:700,textAlign:'center',padding:'7px',borderRadius:'var(--rs)',marginTop:4,background:passed>=7?'var(--goldim)':passed>=5?'var(--adim)':'var(--s2)',color:passed>=7?'var(--gold)':passed>=5?'var(--amber)':'var(--t3)'}}>
        {passed>=7?'🎯 HIGH CONFLUENCE — Signal firing!':passed>=5?`${passed}/${total} — Building confluence`:passed>=3?`${passed}/${total} — ${bs.last_skip||'Waiting'}`:`${passed}/${total} — ${bs.last_skip||'Waiting for setup'}`}
      </div>
    </div>
    {(bs.open_positions||[]).length>0&&(
      <div className="card">
        <div className="card-hd">Open positions (MT5)</div>
        <div style={{overflowX:'auto'}}><table className="tbl">
          <thead><tr><th>Ticket</th><th>Symbol</th><th>Type</th><th>Vol</th><th>Open</th><th>Current</th><th>SL</th><th>TP</th><th>P&L $</th><th>P&L ₹</th></tr></thead>
          <tbody>{(bs.open_positions||[]).map(p=>(
            <tr key={p.ticket}>
              <td style={{fontFamily:'monospace',color:'var(--t3)'}}>#{p.ticket}</td>
              <td><span className="badge bb">{p.symbol}</span></td>
              <td><span className={`badge ${p.type==='BUY'?'bg':'br'}`}>{p.type}</span></td>
              <td>{p.volume}</td>
              <td style={{fontFamily:'monospace'}}>${p.open?.toFixed(2)}</td>
              <td style={{fontFamily:'monospace',color:'var(--gold)'}}>${p.current?.toFixed(2)}</td>
              <td style={{color:'var(--red)',fontFamily:'monospace'}}>${p.sl?.toFixed(2)}</td>
              <td style={{color:'var(--green)',fontFamily:'monospace'}}>${p.tp?.toFixed(2)}</td>
              <td style={{fontWeight:700,color:p.profit>=0?'var(--green)':'var(--red)'}}>{p.profit>=0?'+':''}${p.profit?.toFixed(2)}</td>
              <td style={{fontWeight:700,color:p.profit>=0?'var(--green)':'var(--red)'}}>{fINR((p.profit||0)*USD_INR,true)}</td>
            </tr>
          ))}</tbody>
        </table></div>
      </div>
    )}
    <div className="card">
      <div className="card-hd">Activity log</div>
      <div className="log-box">
        {[...(bs.alerts||[])].reverse().slice(0,30).map((a,i)=>(
          <div key={i} style={{color:a.type==='trade'?'var(--gold)':a.type==='error'?'var(--red)':a.type==='warn'?'var(--amber)':'var(--t2)'}}>
            [{a.time}] {a.msg}
          </div>
        ))}
      </div>
    </div>
  </div>);
}

// ── Killzones page ────────────────────────────────────────────
function PageKillzones({bs}){
  const u=new Date(); const utcM=u.getUTCHours()*60+u.getUTCMinutes();
  const kzones=[
    {name:'Gold Killzone',utc:'7:00–8:30 AM',ist:'12:30–2:00 PM',s:420,e:510,desc:'Best for XAUUSD. First London move. Sweep PDH/PDL then reverse.',color:'var(--gold)'},
    {name:'London Killzone',utc:'7:00–9:30 AM',ist:'12:30–3:00 PM',s:420,e:570,desc:'EUR/GBP/Gold. London opens, hunts Asian highs/lows first.',color:'var(--green)'},
    {name:'NY Killzone',utc:'12:00–2:00 PM',ist:'5:30–7:30 PM',s:720,e:840,desc:'USD pairs. Most volatile session. High volume moves.',color:'var(--blue)'},
    {name:'Silver Bullet 1',utc:'2:00–3:00 AM',ist:'7:30–8:30 AM',s:120,e:180,desc:'ICT specific window. Find FVG after manipulation phase.',color:'var(--purple)'},
    {name:'Silver Bullet 2',utc:'7:00–8:00 AM',ist:'12:30–1:30 PM',s:420,e:480,desc:'London Silver Bullet. Highest win rate window of the day.',color:'var(--purple)'},
    {name:'Silver Bullet 3',utc:'1:00–2:00 PM',ist:'6:30–7:30 PM',s:780,e:840,desc:'NY Silver Bullet. FVG setups in NY open.',color:'var(--purple)'},
    {name:'Asian (avoid gold)',utc:'0:00–5:00 AM',ist:'5:30–10:30 AM',s:0,e:300,desc:'Low volume. Gold/EUR/GBP avoid. JPY pairs only.',color:'var(--red)'},
  ];
  return(<div>
    <div style={{padding:'10px 14px',background:'var(--goldim)',border:'1px solid var(--goldbrd)',borderRadius:'var(--r)',fontSize:11,color:'var(--gold)',marginBottom:12,lineHeight:1.6}}>
      <b>ICT Killzone rule:</b> Only enter trades INSIDE a killzone window. Trades taken outside killzones have 30% lower win rate. The bot automatically enforces this.
    </div>
    {kzones.map((kz,i)=>{
      const act=utcM>=kz.s&&utcM<kz.e;
      return(<div key={i} className="card" style={{borderColor:act?kz.color:'var(--b1)',boxShadow:act?`0 0 10px rgba(255,215,0,.1)`:'none'}}>
        <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:6}}>
          <div style={{width:8,height:8,borderRadius:'50%',background:kz.color,boxShadow:act?`0 0 6px ${kz.color}`:'none',flexShrink:0}}/>
          <span style={{fontSize:12,fontWeight:700,color:act?kz.color:'var(--t1)'}}>{kz.name}</span>
          {act&&<span className="bgold" style={{marginLeft:'auto'}}>ACTIVE NOW</span>}
          {!act&&<span style={{marginLeft:'auto',fontSize:9,color:'var(--t3)'}}>CLOSED</span>}
        </div>
        <div style={{display:'flex',gap:20,fontSize:11,color:'var(--t2)',marginBottom:4}}>
          <span>UTC: <b style={{color:'var(--t1)'}}>{kz.utc}</b></span>
          <span>IST: <b style={{color:'var(--gold)'}}>{kz.ist}</b></span>
        </div>
        <div style={{fontSize:11,color:'var(--t3)',lineHeight:1.5}}>{kz.desc}</div>
      </div>);
    })}
    <div className="card">
      <div className="card-hd">Power of 3 — AMD today</div>
      {[
        {p:'A — Accumulation',t:'Asian session (5:30–11 AM IST)',d:'Price moves sideways building energy. Do NOT trade. Mark the Asian high and low (CBDR). These levels will be swept in London.',c:'var(--t3)'},
        {p:'M — Manipulation',t:'First 30–60 min of London (12:30–1:30 PM IST)',d:'Price FAKES in one direction first — sweeping Asian highs or lows to grab stop losses. This is the TRAP. Wait for this fake move to complete.',c:'var(--amber)'},
        {p:'D — Distribution',t:'Rest of London + NY (1:30 PM – 7:30 PM IST)',d:'Price moves in the REAL direction after manipulation. This is where Silver Bullet and OTE setups fire. This is when the bot places trades.',c:'var(--green)'},
      ].map((ph,i)=>(
        <div key={i} style={{display:'flex',gap:12,padding:'10px 0',borderBottom:'.5px solid var(--b1)'}}>
          <div style={{width:22,height:22,borderRadius:'50%',background:'var(--s2)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:12,fontWeight:700,color:ph.c,flexShrink:0}}>{['A','M','D'][i]}</div>
          <div>
            <div style={{fontSize:11,fontWeight:700,color:ph.c,marginBottom:2}}>{ph.p}</div>
            <div style={{fontSize:10,color:'var(--t3)',marginBottom:3}}>{ph.t}</div>
            <div style={{fontSize:11,color:'var(--t2)',lineHeight:1.5}}>{ph.d}</div>
          </div>
        </div>
      ))}
    </div>
  </div>);
}

// ── Signals page ──────────────────────────────────────────────
function PageSignals({bs,trades}){
  const recent=[...(trades||[])].reverse().slice(0,50);
  return(<div>
    <div className="stats" style={{gridTemplateColumns:'repeat(4,1fr)'}}>
      <div className="stat"><div className="stat-l">Signals found</div><div className="stat-v w">{bs.signals_total||0}</div></div>
      <div className="stat"><div className="stat-l">Taken</div><div className="stat-v g">{bs.signals_taken||0}</div></div>
      <div className="stat"><div className="stat-l">Skipped</div><div className="stat-v a">{bs.signals_skipped||0}</div></div>
      <div className="stat"><div className="stat-l">Scans</div><div className="stat-v w">{bs.scan_count||0}</div></div>
    </div>
    <div className="card">
      <div className="card-hd">ICT signal feed</div>
      <div style={{maxHeight:400,overflowY:'auto'}}>
        {recent.length===0&&<div style={{padding:24,textAlign:'center',color:'var(--t3)',fontSize:12}}>Start bot → ICT signals appear here during killzone windows</div>}
        {recent.map((t,i)=>{
          const buy=t.direction==='LONG'||t.direction==='buy';
          const isSB=t.sb; const isOTE=t.setup?.includes('OTE');
          return(<div key={i} style={{display:'flex',gap:9,padding:'10px',borderBottom:'.5px solid var(--b1)',background:isSB?'var(--goldim)':isOTE?'var(--pdim)':'transparent'}}>
            <div style={{width:28,height:28,borderRadius:6,display:'flex',alignItems:'center',justifyContent:'center',fontSize:12,fontWeight:700,flexShrink:0,background:buy?'var(--gdim)':'var(--rdim)',border:`1px solid ${buy?'var(--gbrd)':'var(--rbrd)'}`,color:buy?'var(--green)':'var(--red)'}}>{buy?'↑':'↓'}</div>
            <div style={{flex:1}}>
              <div style={{display:'flex',gap:6,alignItems:'center',marginBottom:2}}>
                <span style={{fontSize:11,fontWeight:700,color:buy?'var(--green)':'var(--red)'}}>{t.direction} — {t.symbol}</span>
                {isSB&&<span className="bgold">Silver Bullet</span>}
                {isOTE&&<span className="bp">OTE 1:{t.rr}</span>}
              </div>
              <div style={{fontSize:10,color:'var(--t2)',marginBottom:2}}>{t.setup} | ${t.entry} | SL ${t.sl} | TP ${t.tp} | {t.confluences} conf | 1:{t.rr} | {t.killzone}</div>
              <div style={{fontSize:10,color:'var(--t3)'}}>Risk ₹{(t.risk_inr||0).toLocaleString('en-IN')} → Target +₹{(t.tp_inr||0).toLocaleString('en-IN')}</div>
            </div>
            <div style={{fontSize:9,color:'var(--t3)',paddingTop:2}}>{t.time}</div>
          </div>);
        })}
      </div>
    </div>
  </div>);
}

// ── Strategy page ─────────────────────────────────────────────
function PageStrategy({strat,setStrat,onSaveStrat}){
  const tog=k=>setStrat(p=>({...p,[k]:!p[k]}));
  const groups=[
    {t:'Core ICT filters',rules:[{k:'USE_HTF_BIAS',l:'HTF bias required (D1+H4)'},{k:'USE_PDH_PDL',l:'PDH/PDL sweep detection'},{k:'USE_AMD',l:'AMD phase filter (no Asian trades)'},{k:'USE_CBDR',l:'CBDR (Asian range) detection'},{k:'USE_WEEKLY_OPEN',l:'Weekly open level'}]},
    {t:'Entry strategies',rules:[{k:'USE_SILVER_BULLET',l:'Silver Bullet (FVG in time window)'},{k:'USE_OTE',l:'OTE — Optimal Trade Entry 62-79%'},{k:'USE_BREAKER',l:'Breaker Block detection'},{k:'USE_DISPLACEMENT',l:'Displacement candle confirmation'}]},
    {t:'Risk & filters',rules:[{k:'USE_NEWS_FILTER',l:'News filter (block 30min before/after)'}]},
  ];
  return(<div>
    <div style={{padding:'9px 12px',borderRadius:'var(--r)',fontSize:11,marginBottom:10,background:'var(--goldim)',border:'.5px solid var(--goldbrd)',color:'var(--gold)'}}>
      <b>ICT Strategy Builder</b> — All strategies work together. Silver Bullet + OTE is the most profitable combination. Win rate: 60–70%.
    </div>
    <div className="g2">
      {groups.map((g,gi)=>(
        <div key={gi} className="card">
          <div className="card-hd">{g.t}</div>
          {g.rules.map(({k,l})=>(
            <div key={k} className="toggle-row">
              <span className="toggle-lbl">{l}</span>
              <button className={`tog ${strat[k]?'on':''}`} onClick={()=>tog(k)}/>
            </div>
          ))}
        </div>
      ))}
      <div className="card">
        <div className="card-hd">OTE settings</div>
        <div className="field"><label>OTE entry Fib (%)</label>
          <select value={(strat.OTE_ENTRY_FIB||0.705)*100} onChange={e=>setStrat(p=>({...p,OTE_ENTRY_FIB:+e.target.value/100}))}>
            <option value={62}>62% (aggressive)</option><option value={70.5}>70.5% (recommended)</option><option value={79}>79% (conservative)</option>
          </select>
        </div>
        <div className="field"><label>Min confluences</label>
          <select value={strat.MIN_CONFLUENCES||3} onChange={e=>setStrat(p=>({...p,MIN_CONFLUENCES:+e.target.value}))}>
            <option value={2}>2</option><option value={3}>3 (recommended)</option><option value={4}>4 (strict)</option><option value={5}>5 (Silver Bullet only)</option>
          </select>
        </div>
        <div className="field"><label>News block (minutes)</label>
          <select value={strat.NEWS_BLOCK_MINS||30} onChange={e=>setStrat(p=>({...p,NEWS_BLOCK_MINS:+e.target.value}))}>
            <option value={15}>15 mins</option><option value={30}>30 mins (recommended)</option><option value={60}>60 mins</option>
          </select>
        </div>
        <div className="field"><label>Silver Bullet FVG min pips</label>
          <select value={strat.SB_FVG_MIN_PIPS||3} onChange={e=>setStrat(p=>({...p,SB_FVG_MIN_PIPS:+e.target.value}))}>
            <option value={2}>2 pips</option><option value={3}>3 pips (recommended)</option><option value={5}>5 pips</option>
          </select>
        </div>
      </div>
    </div>
    <button className="btn btn-gold" onClick={onSaveStrat}>Save strategy to bot</button>
  </div>);
}

// ── Journal page ──────────────────────────────────────────────
function PageJournal({trades,onAdd,onDelete}){
  const [form,setForm]=useState({date:new Date().toISOString().slice(0,10),symbol:'XAUUSD',setup:'ICT Silver Bullet SB2',direction:'SHORT',entry:'',sl:'',tp:'',lot:'0.01',rr:'3',result:'win',pnl_inr:'',notes:''});
  const submit=async()=>{
    if(!form.entry||!form.sl||!form.tp){toast.error('Fill entry, SL, TP');return;}
    await onAdd({...form,time:new Date().toTimeString().slice(0,8),source:'manual'});
    setForm(p=>({...p,entry:'',sl:'',tp:'',pnl_inr:'',notes:''}));
    toast.success('Saved');
  };
  const wins=(trades||[]).filter(t=>t.result==='win').length;
  const losses=(trades||[]).filter(t=>t.result==='loss').length;
  const pnl=(trades||[]).reduce((a,t)=>a+(t.pnl_inr||0),0);
  return(<div>
    <div className="stats">
      <div className="stat"><div className="stat-l">Trades</div><div className="stat-v w">{(trades||[]).length}</div></div>
      <div className="stat"><div className="stat-l">Wins</div><div className="stat-v g">{wins}</div></div>
      <div className="stat"><div className="stat-l">Losses</div><div className="stat-v r">{losses}</div></div>
      <div className="stat"><div className="stat-l">P&L</div><div className={`stat-v ${pnl>=0?'g':'r'}`}>{fINR(pnl,true)}</div></div>
    </div>
    <div className="card">
      <div className="card-hd">Log trade</div>
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(130px,1fr))',gap:8,marginBottom:10}}>
        <div className="field"><label>Date</label><input type="date" value={form.date} onChange={e=>setForm(p=>({...p,date:e.target.value}))}/></div>
        <div className="field"><label>Symbol</label><select value={form.symbol} onChange={e=>setForm(p=>({...p,symbol:e.target.value}))}>{PAIRS.map(p=><option key={p}>{p}</option>)}</select></div>
        <div className="field"><label>Setup</label><select value={form.setup} onChange={e=>setForm(p=>({...p,setup:e.target.value}))}>
          {['ICT Silver Bullet SB1','ICT Silver Bullet SB2','ICT Silver Bullet SB3','ICT OTE 70.5%','ICT PDH/PDL Sweep','ICT Breaker Block','ICT Displacement','ICT Killzone FVG'].map(s=><option key={s}>{s}</option>)}
        </select></div>
        <div className="field"><label>Direction</label><select value={form.direction} onChange={e=>setForm(p=>({...p,direction:e.target.value}))}><option>LONG</option><option>SHORT</option></select></div>
        <div className="field"><label>Entry</label><input type="number" value={form.entry} onChange={e=>setForm(p=>({...p,entry:e.target.value}))} placeholder="4210.00"/></div>
        <div className="field"><label>SL</label><input type="number" value={form.sl} onChange={e=>setForm(p=>({...p,sl:e.target.value}))} placeholder="4225.00"/></div>
        <div className="field"><label>TP</label><input type="number" value={form.tp} onChange={e=>setForm(p=>({...p,tp:e.target.value}))} placeholder="4165.00"/></div>
        <div className="field"><label>Lot</label><input type="number" value={form.lot} onChange={e=>setForm(p=>({...p,lot:e.target.value}))} step="0.01"/></div>
        <div className="field"><label>R:R</label><input type="number" value={form.rr} onChange={e=>setForm(p=>({...p,rr:e.target.value}))} step="0.5"/></div>
        <div className="field"><label>Result</label><select value={form.result} onChange={e=>setForm(p=>({...p,result:e.target.value}))}><option value="win">Win</option><option value="loss">Loss</option><option value="be">Breakeven</option><option value="open">Open</option></select></div>
        <div className="field"><label>P&L (₹)</label><input type="number" value={form.pnl_inr} onChange={e=>setForm(p=>({...p,pnl_inr:e.target.value}))} placeholder="+5000 or -1000"/></div>
      </div>
      <div className="field"><label>Notes</label><textarea value={form.notes} onChange={e=>setForm(p=>({...p,notes:e.target.value}))} rows={2} placeholder="Killzone, AMD phase, confluence details..."/></div>
      <div style={{display:'flex',gap:8,marginTop:8}}>
        <button className="btn btn-gold" onClick={submit}>Save trade</button>
        <button className="btn btn-ghost" onClick={()=>window.open(BASE+'/api/trades/export','_blank')}>Export CSV</button>
      </div>
    </div>
    <div className="card">
      <div className="card-hd">All trades — {(trades||[]).length}</div>
      <div style={{overflowX:'auto'}}><table className="tbl">
        <thead><tr><th>#</th><th>Date</th><th>Symbol</th><th>Setup</th><th>Dir</th><th>Entry</th><th>SL</th><th>TP</th><th>RR</th><th>Killzone</th><th>Result</th><th>P&L ₹</th><th>Source</th><th/></tr></thead>
        <tbody>
          {(trades||[]).length===0&&<tr><td colSpan={14} style={{textAlign:'center',color:'var(--t3)',padding:24}}>No trades yet</td></tr>}
          {[...(trades||[])].reverse().map((t,i)=>(
            <tr key={t.id||i}>
              <td style={{color:'var(--t3)'}}>{(trades?.length||0)-i}</td>
              <td style={{fontSize:10}}>{t.date}</td>
              <td><span className="badge bb">{t.symbol}</span></td>
              <td style={{fontSize:10,maxWidth:120,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{t.setup}</td>
              <td><span className={`badge ${t.direction==='LONG'||t.direction==='buy'?'bg':'br'}`}>{t.direction}</span></td>
              <td style={{fontFamily:'monospace',fontSize:10}}>${t.entry}</td>
              <td style={{color:'var(--red)',fontFamily:'monospace',fontSize:10}}>${t.sl}</td>
              <td style={{color:'var(--green)',fontFamily:'monospace',fontSize:10}}>${t.tp}</td>
              <td style={{color:'var(--gold)',fontWeight:700}}>1:{t.rr}</td>
              <td style={{fontSize:10,color:'var(--t2)'}}>{t.killzone||'—'}</td>
              <td><span className={`badge ${t.result==='win'?'bg':t.result==='loss'?'br':t.result==='open'?'ba':'bc'}`}>{t.result?.toUpperCase()}</span></td>
              <td style={{fontWeight:700,color:(t.pnl_inr||0)>=0?'var(--green)':'var(--red)'}}>{fINR(t.pnl_inr||0,true)}</td>
              <td><span className={`badge ${t.source==='bot'?'bb':'ba'}`}>{t.source}</span></td>
              <td><span style={{color:'var(--red)',cursor:'pointer'}} onClick={()=>onDelete(t.id)}>✕</span></td>
            </tr>
          ))}
        </tbody>
      </table></div>
    </div>
  </div>);
}

// ── Calculator page ───────────────────────────────────────────
function PageCalculator(){
  const [bal,setBal]=useState(83000);
  const [tpm,setTpm]=useState(12);
  const [wr,setWr]=useState(62);
  const [rr,setRr]=useState(3);
  const [rsk,setRsk]=useState(1);
  const exp=wr/100*rr-(1-wr/100);
  const mo=Math.round(exp*bal*(rsk/100)*tpm);
  const pct=(mo/bal*100).toFixed(1);
  return(<div className="g2">
    <div className="card">
      <div className="card-hd">ICT monthly projection</div>
      <div style={{padding:'8px 12px',background:'var(--goldim)',border:'.5px solid var(--goldbrd)',borderRadius:'var(--rs)',fontSize:10,color:'var(--gold)',marginBottom:12}}>ICT Silver Bullet typical: 62% WR + 1:3 RR = +1.47R expectancy per trade</div>
      <div className="field"><label>Capital (₹)</label><input type="number" value={bal} onChange={e=>setBal(+e.target.value)}/></div>
      <div className="field"><label>Trades/month</label><input type="number" value={tpm} onChange={e=>setTpm(+e.target.value)}/></div>
      <div className="field"><label>Win rate (%)</label><input type="number" value={wr} onChange={e=>setWr(+e.target.value)}/></div>
      <div className="field"><label>R:R ratio</label><input type="number" value={rr} step="0.5" onChange={e=>setRr(+e.target.value)}/></div>
      <div className="field"><label>Risk % per trade</label><input type="number" value={rsk} step="0.5" onChange={e=>setRsk(+e.target.value)}/></div>
      <div style={{background:'var(--s2)',border:'.5px solid var(--b1)',borderRadius:'var(--rs)',padding:12,marginTop:6}}>
        {[['Expectancy',exp.toFixed(2)+'R',exp>0?'var(--gold)':'var(--red)'],['Monthly profit',fINR(mo,true),mo>=0?'var(--green)':'var(--red)'],['Monthly return',(+pct>0?'+':'')+pct+'%',mo>=0?'var(--green)':'var(--red)'],['3 months',fINR(Math.round(bal*Math.pow(1+mo/bal,3))),'var(--t1)'],['6 months',fINR(Math.round(bal*Math.pow(1+mo/bal,6))),'var(--t1)'],['12 months',fINR(Math.round(bal*Math.pow(1+mo/bal,12))),'var(--gold)']].map(([l,v,c])=>(
          <div key={l} style={{display:'flex',justifyContent:'space-between',padding:'6px 0',borderBottom:'.5px solid var(--b1)',fontSize:12}}>
            <span style={{color:'var(--t2)'}}>{l}</span><b style={{color:c}}>{v}</b>
          </div>
        ))}
      </div>
    </div>
    <div className="card">
      <div className="card-hd">Why ICT has higher win rate</div>
      {[['Silver Bullet','60–70% WR','Specific time windows = institutional participation confirmed'],['OTE 62-79%','65–75% WR','Tightest SL, best RR — enters at institutional price'],['PDH/PDL Sweep','55–65% WR','Sweep + reverse = predictable pattern every day'],['Displacement','60%+ WR','Large candle = institutional order confirmed'],['CBDR breakout','55% WR','Asian range break = daily direction set']].map(([s,w,d])=>(
        <div key={s} style={{display:'flex',gap:10,padding:'8px 0',borderBottom:'.5px solid var(--b1)'}}>
          <div style={{minWidth:110}}><b style={{fontSize:11,color:'var(--gold)'}}>{s}</b></div>
          <div style={{minWidth:70}}><span style={{fontSize:11,color:'var(--green)',fontWeight:700}}>{w}</span></div>
          <div style={{fontSize:10,color:'var(--t3)'}}>{d}</div>
        </div>
      ))}
    </div>
  </div>);
}

// ── Positions page ────────────────────────────────────────────
function PagePositions(){
  const [pos,setPos]=useState([]);
  const [closing,setClosing]=useState(null);
  useEffect(()=>{
    const load=()=>api.get('/api/positions').then(p=>{if(Array.isArray(p))setPos(p);});
    load(); const t=setInterval(load,5000); return()=>clearInterval(t);
  },[]);
  const closePos=async ticket=>{
    setClosing(ticket);
    const r=await api.post(`/api/positions/${ticket}/close`,{});
    if(r.ok)toast.success(`Closed #${ticket}`); else toast.error('Failed');
    setClosing(null);
    api.get('/api/positions').then(p=>{if(Array.isArray(p))setPos(p);});
  };
  const totalPnL=pos.reduce((a,p)=>a+(p.profit||0),0);
  return(<div>
    <div className="stats">
      <div className="stat"><div className="stat-l">Open</div><div className="stat-v w">{pos.length}</div></div>
      <div className="stat"><div className="stat-l">P&L ($)</div><div className={`stat-v ${totalPnL>=0?'g':'r'}`}>{totalPnL>=0?'+':''}${totalPnL.toFixed(2)}</div></div>
      <div className="stat"><div className="stat-l">P&L (₹)</div><div className={`stat-v ${totalPnL>=0?'g':'r'}`}>{fINR(totalPnL*USD_INR,true)}</div></div>
    </div>
    <div className="card">
      <div className="card-hd">MT5 open positions <span style={{fontSize:10,color:'var(--t3)',fontWeight:400}}>auto-refresh 5s</span></div>
      {pos.length===0&&<div style={{padding:24,textAlign:'center',color:'var(--t3)',fontSize:12}}>No open positions</div>}
      {pos.length>0&&<div style={{overflowX:'auto'}}><table className="tbl">
        <thead><tr><th>Ticket</th><th>Symbol</th><th>Type</th><th>Vol</th><th>Open</th><th>Current</th><th>SL</th><th>TP</th><th>P&L $</th><th>P&L ₹</th><th>Action</th></tr></thead>
        <tbody>{pos.map(p=>(
          <tr key={p.ticket}>
            <td style={{fontFamily:'monospace',color:'var(--t3)'}}>#{p.ticket}</td>
            <td><span className="badge bb">{p.symbol}</span></td>
            <td><span className={`badge ${p.type==='BUY'?'bg':'br'}`}>{p.type}</span></td>
            <td>{p.volume}</td>
            <td style={{fontFamily:'monospace'}}>${p.open?.toFixed(2)}</td>
            <td style={{fontFamily:'monospace',color:'var(--gold)',fontWeight:700}}>${p.current?.toFixed(2)}</td>
            <td style={{color:'var(--red)',fontFamily:'monospace'}}>${p.sl?.toFixed(2)}</td>
            <td style={{color:'var(--green)',fontFamily:'monospace'}}>${p.tp?.toFixed(2)}</td>
            <td style={{fontWeight:700,color:p.profit>=0?'var(--green)':'var(--red)'}}>{p.profit>=0?'+':''}${p.profit?.toFixed(2)}</td>
            <td style={{fontWeight:700,color:p.profit>=0?'var(--green)':'var(--red)'}}>{fINR((p.profit||0)*USD_INR,true)}</td>
            <td><button className="btn btn-red" style={{padding:'4px 10px',fontSize:10}} onClick={()=>closePos(p.ticket)} disabled={closing===p.ticket}>{closing===p.ticket?'Closing...':'Close'}</button></td>
          </tr>
        ))}</tbody>
      </table></div>}
    </div>
  </div>);
}

// ── Settings page ─────────────────────────────────────────────
function PageSettings({cfg,setCfg,onSave}){
  return(<div className="g2">
    <div className="card">
      <div className="card-hd">Settings</div>
      <div className="field"><label>Balance (₹)</label><input type="number" value={cfg.account_balance_inr||83000} onChange={e=>setCfg(p=>({...p,account_balance_inr:+e.target.value}))}/></div>
      <div className="field"><label>Risk per trade (%)</label><input type="number" value={cfg.risk_pct||1} step="0.5" onChange={e=>setCfg(p=>({...p,risk_pct:+e.target.value}))}/></div>
      <div className="field"><label>Max trades/day</label><input type="number" value={cfg.max_trades||3} onChange={e=>setCfg(p=>({...p,max_trades:+e.target.value}))}/></div>
      <div className="field"><label>Daily loss limit (%)</label><input type="number" value={cfg.daily_limit||3} onChange={e=>setCfg(p=>({...p,daily_limit:+e.target.value}))}/></div>
      <div className="field"><label>Min R:R</label><select value={cfg.min_rr||2} onChange={e=>setCfg(p=>({...p,min_rr:+e.target.value}))}><option value={2}>1:2</option><option value={2.5}>1:2.5</option><option value={3}>1:3</option></select></div>
      <div className="field"><label>OTE R:R</label><select value={cfg.ote_rr||5} onChange={e=>setCfg(p=>({...p,ote_rr:+e.target.value}))}><option value={3}>1:3</option><option value={4}>1:4</option><option value={5}>1:5</option></select></div>
      <div className="field"><label>Partial close</label><select value={cfg.partial_close||50} onChange={e=>setCfg(p=>({...p,partial_close:+e.target.value}))}><option value={50}>50%</option><option value={0}>Disabled</option></select></div>
      <div className="field"><label>Scan interval</label><select value={cfg.scan_interval||30} onChange={e=>setCfg(p=>({...p,scan_interval:+e.target.value}))}><option value={15}>15s</option><option value={30}>30s</option><option value={60}>60s</option></select></div>
      <button className="btn btn-gold" style={{width:'100%',marginTop:8}} onClick={onSave}>Save settings</button>
    </div>
    <div className="card">
      <div className="card-hd">Active pairs</div>
      {PAIRS.map(p=>(<div key={p} className="toggle-row"><span className="toggle-lbl">{p}</span><button className={`tog ${cfg.pairs?.[p]?'on':''}`} onClick={()=>setCfg(pv=>({...pv,pairs:{...pv.pairs,[p]:!pv.pairs?.[p]}}))} /></div>))}
    </div>
  </div>);
}

// ── Guide page ────────────────────────────────────────────────
function PageGuide(){
  return(<div>
    <div style={{padding:'10px 14px',background:'var(--goldim)',border:'1px solid var(--goldbrd)',borderRadius:'var(--r)',fontSize:11,color:'var(--gold)',marginBottom:14,lineHeight:1.6}}>
      <b>ICT Silver Bullet Bot</b> — Runs on port 5001 (different from SMC bot on 5000). Both bots can run simultaneously.
    </div>
    {[
      {n:1,t:'Start the server',b:'cd ict_bot/backend\npython server.py\n\nRuns on http://localhost:5001'},
      {n:2,t:'Start the dashboard',b:'cd ict_bot/frontend\nnpm install\nnpm start\n\nOpens http://localhost:3001'},
      {n:3,t:'Connect MT5',b:'Enter account number + password + server\nClick "Test MT5" → green Connected\nGold symbol: XAUUSD'},
      {n:4,t:'Configure Telegram',b:'Enter bot token + chat ID\nClick "Test Telegram"\nCheck phone for confirmation'},
      {n:5,t:'Best trading windows (IST)',b:'Silver Bullet 2: 12:30 PM – 1:30 PM (BEST)\nGold Killzone:   12:30 PM – 2:00 PM\nNY Killzone:     5:30 PM – 7:30 PM\nSilver Bullet 3: 6:30 PM – 7:30 PM'},
      {n:6,t:'What to watch',b:'1. AMD phase — wait for D phase before trading\n2. Check if PDH/PDL was swept\n3. Silver Bullet window active = highest priority\n4. OTE zone = best entry, 1:5 RR possible'},
    ].map(s=>(
      <div key={s.n} style={{display:'flex',gap:14,padding:'12px 0',borderBottom:'.5px solid var(--b1)'}}>
        <div style={{width:26,height:26,borderRadius:'50%',background:'var(--goldim)',border:'1px solid var(--goldbrd)',color:'var(--gold)',fontSize:11,fontWeight:700,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>{s.n}</div>
        <div>
          <div style={{fontSize:12,fontWeight:700,color:'var(--t1)',marginBottom:5}}>{s.t}</div>
          <div style={{background:'var(--bg)',border:'.5px solid var(--b1)',borderRadius:'var(--rs)',padding:'8px 12px',fontFamily:'monospace',fontSize:10,color:'#7dd3fc',lineHeight:1.9,whiteSpace:'pre-wrap'}}>{s.b}</div>
        </div>
      </div>
    ))}
  </div>);
}

// ── Main App ──────────────────────────────────────────────────
export default function App(){
  const [tab,setTab]=useState(0);
  const [dash,setDash]=useState(null);
  const [bs,setBs]=useState({running:false,connected_mt5:false,connected_tg:false,scan_count:0,signals_total:0,signals_taken:0,signals_skipped:0,last_price:{XAUUSD:4210,GBPUSD:1.273,EURUSD:1.082,USDJPY:149.5},last_checks:{},last_skip:'',open_positions:[],daily_pnl:0,account:{},alerts:[],daily_trades:0,current_killzone:null,current_amd:'unknown',sb_active:false,sb_name:null,news_blocked:false,news_reason:'',asian_range:null,pdh:null,pdl:null});
  const [trades,setTrades]=useState([]);
  const [strat,setStrat]=useState({USE_AMD:true,USE_CBDR:true,USE_PDH_PDL:true,USE_OTE:true,USE_SILVER_BULLET:true,SB_FVG_MIN_PIPS:3,USE_NEWS_FILTER:true,NEWS_BLOCK_MINS:30,USE_BREAKER:true,USE_DISPLACEMENT:true,DISPLACEMENT_MULT:2.5,USE_HTF_BIAS:true,USE_WEEKLY_OPEN:true,OTE_FIB_LOW:0.62,OTE_FIB_HIGH:0.79,OTE_ENTRY_FIB:0.705,MIN_CONFLUENCES:3,HIGH_CONF_COUNT:5});
  const [cfg,setCfg]=useState({mt5_login:'108250997',mt5_password:'',mt5_server:'MetaQuotes-Demo',mt5_symbol:'XAUUSD',tg_token:'',tg_chat_id:'8283638918',risk_pct:1,max_trades:3,daily_limit:3,min_rr:2,high_conf_rr:3,ote_rr:5,partial_close:50,trail_pips:15,scan_interval:30,account_balance_inr:83000,pairs:{XAUUSD:true,GBPUSD:true,EURUSD:true,USDJPY:true}});
  const [mt5Ok,setMt5Ok]=useState(false);
  const [tgOk,setTgOk]=useState(false);
  const [loading,setLoading]=useState(false);
  const [tm5,setTm5]=useState(false);
  const [ttg,setTtg]=useState(false);
  const [clock,setClock]=useState('');
  const wsRef=useRef(null);

  useEffect(()=>{const t=setInterval(()=>{const ist=new Date(Date.now()+5.5*3600000);setClock(ist.toUTCString().slice(17,22)+' IST');},5000);return()=>clearInterval(t);},[]);

  const refresh=useCallback(async()=>{
    try{
      const [d,s,t,st]=await Promise.all([api.get('/api/dashboard'),api.get('/api/bot/status'),api.get('/api/trades'),api.get('/api/strategy')]);
      if(d&&!d.error)setDash(d);
      if(s&&!s.error){setBs(pv=>({...pv,...s}));if(s.connected_mt5)setMt5Ok(true);if(s.connected_tg)setTgOk(true);}
      if(Array.isArray(t))setTrades(t);
      if(st&&!st.error)setStrat(pv=>({...pv,...st}));
    }catch{}
  },[]);

  useEffect(()=>{
    api.get('/api/config').then(c=>{if(c&&!c.error)setCfg(p=>({...p,...c}));}).catch(()=>{});
    refresh(); const t=setInterval(refresh,8000); return()=>clearInterval(t);
  },[refresh]);

  useEffect(()=>{
    const connect=()=>{
      try{
        const ws=new WebSocket('ws://localhost:5001/socket.io/?EIO=4&transport=websocket');
        ws.onmessage=e=>{try{const raw=e.data;if(!raw.startsWith('4'))return;const d=JSON.parse(raw.slice(2));if(Array.isArray(d)&&d[0]==='update'){const s=d[1];setBs(pv=>({...pv,...s}));if(s.trades)setTrades(s.trades);refresh();}}catch{}};
        ws.onclose=()=>setTimeout(connect,4000); wsRef.current=ws;
      }catch{}
    };
    connect(); return()=>{try{wsRef.current?.close();}catch{}};
  },[refresh]);

  const onStart=async()=>{
    if(!mt5Ok){toast.error('Connect MT5 first');return;}
    setLoading(true);
    const r=await api.post('/api/bot/start',{});
    if(r.ok)toast.success('ICT Bot started!'); else toast.error(r.msg||'Start failed');
    await refresh(); setLoading(false);
  };
  const onStop=async()=>{setLoading(true);await api.post('/api/bot/stop',{});await refresh();setLoading(false);toast.success('Bot stopped');};
  const onSave=async()=>{const r=await api.post('/api/config',cfg);if(r.ok)toast.success('Saved');};
  const onSaveStrat=async()=>{const r=await api.post('/api/strategy',strat);if(r.ok)toast.success('Strategy saved!');};
  const onTestMT5=async()=>{
    setTm5(true);
    const r=await api.post('/api/mt5/test',{login:cfg.mt5_login,password:cfg.mt5_password,server:cfg.mt5_server});
    if(r.ok){setMt5Ok(true);toast.success(`MT5 Connected! $${r.balance?.toFixed(2)} | ${r.mode}`);}
    else toast.error('MT5: '+(r.error||'Failed'));
    setTm5(false);
  };
  const onTestTg=async()=>{
    setTtg(true);
    const r=await api.post('/api/telegram/test',{token:cfg.tg_token,chat_id:cfg.tg_chat_id});
    if(r.ok){setTgOk(true);toast.success('Telegram working!');}
    else toast.error('TG: '+(r.error||'Failed'));
    setTtg(false);
  };
  const onAddTrade=async t=>{const r=await api.post('/api/trades',t);if(r.id)setTrades(p=>[...p,r]);};
  const onDelTrade=async id=>{await api.del(`/api/trades/${id}`);setTrades(p=>p.filter(t=>t.id!==id));toast.success('Deleted');};

  const pnl=dash?.total_pnl||0;
  const goldPrice=(bs.last_price?.XAUUSD||4210);

  return(<>
    <style>{css}</style>
    <div className="app">
      <Toaster position="top-right" toastOptions={{style:{background:'#1a1e2a',color:'#f0f2fa',border:'1px solid #1e2333'}}}/>
      {/* Topbar */}
      <div className="topbar">
        <div className="logo">
          <div className="pulse" style={{background:bs.running?'var(--gold)':'var(--t3)'}}/>
          ICT SILVER BULLET BOT
        </div>
        <span className="bgold">XAUUSD</span>
        <span style={{fontSize:15,fontWeight:700,fontVariantNumeric:'tabular-nums'}}>${Number(goldPrice).toFixed(2)}</span>
        {bs.sb_active&&<span className="bgold">🎯 {bs.sb_name} ACTIVE</span>}
        {bs.current_killzone&&<span style={{fontSize:10,fontWeight:700,color:'var(--gold)',padding:'3px 8px',borderRadius:20,background:'var(--goldim)',border:'.5px solid var(--goldbrd)'}}>{bs.current_killzone}</span>}
        <span style={{fontSize:10,fontWeight:700,color:bs.current_amd==='D'?'var(--green)':bs.current_amd==='M'?'var(--amber)':'var(--t3)',padding:'3px 8px',borderRadius:20,background:'var(--s2)',border:'.5px solid var(--b1)'}}>AMD: {bs.current_amd||'—'}</span>
        <div style={{marginLeft:'auto',display:'flex',alignItems:'center',gap:14}}>
          <div style={{textAlign:'right'}}><div style={{fontSize:9,color:'var(--t3)',textTransform:'uppercase',letterSpacing:'.05em'}}>P&L</div><div style={{fontSize:13,fontWeight:700,color:pnl>=0?'var(--green)':'var(--red)'}}>{fINR(pnl,true)}</div></div>
          <div style={{textAlign:'right'}}><div style={{fontSize:9,color:'var(--t3)',textTransform:'uppercase',letterSpacing:'.05em'}}>Win rate</div><div style={{fontSize:13,fontWeight:700,color:(dash?.win_rate||0)>=60?'var(--green)':'var(--amber)'}}>{dash?.win_rate!=null?dash.win_rate+'%':'—'}</div></div>
          <div style={{textAlign:'right'}}><div style={{fontSize:9,color:'var(--t3)',textTransform:'uppercase',letterSpacing:'.05em'}}>Trades</div><div style={{fontSize:13,fontWeight:700}}>{trades?.length||0}</div></div>
          <div style={{display:'flex',alignItems:'center',gap:5,padding:'4px 10px',borderRadius:20,border:'.5px solid var(--b1)',fontSize:11,fontWeight:700,color:bs.running?'var(--gold)':'var(--t3)'}}>
            <div style={{width:6,height:6,borderRadius:'50%',background:bs.running?'var(--gold)':'var(--t3)',boxShadow:bs.running?'0 0 5px var(--gold)':'none'}}/>
            {bs.running?'Running':'Stopped'}
          </div>
          <span style={{fontSize:10,color:'var(--t3)'}}>{clock}</span>
        </div>
      </div>
      <div className="app-body">
        <Sidebar bs={bs} onStart={onStart} onStop={onStop} loading={loading} cfg={cfg} setCfg={setCfg} onSave={onSave} mt5Ok={mt5Ok} tgOk={tgOk} onTestMT5={onTestMT5} onTestTg={onTestTg} tm5={tm5} ttg={ttg}/>
        <div className="main-area">
          <div className="tabs-bar">
            {TABS.map((t,i)=><button key={t} className={`tab-btn ${tab===i?'act':''}`} onClick={()=>setTab(i)}>{t}</button>)}
          </div>
          <div className="page-wrap">
            {tab===0&&<PageDashboard dash={dash} bs={bs}/>}
            {tab===1&&<PageSignals bs={bs} trades={trades}/>}
            {tab===2&&<PageKillzones bs={bs}/>}
            {tab===3&&<PageStrategy strat={strat} setStrat={setStrat} onSaveStrat={onSaveStrat}/>}
            {tab===4&&<PageJournal trades={trades} onAdd={onAddTrade} onDelete={onDelTrade}/>}
            {tab===5&&<PageCalculator/>}
            {tab===6&&<PagePositions/>}
            {tab===7&&<PageSettings cfg={cfg} setCfg={setCfg} onSave={onSave}/>}
            {tab===8&&<PageGuide/>}
          </div>
        </div>
      </div>
    </div>
  </>);
}
