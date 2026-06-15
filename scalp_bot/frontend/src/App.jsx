import React,{useState,useEffect,useCallback,useRef} from 'react';
import {Toaster,toast} from 'react-hot-toast';
import {LineChart,Line,BarChart,Bar,XAxis,YAxis,CartesianGrid,Tooltip,ResponsiveContainer,PieChart,Pie,Cell} from 'recharts';

const USD_INR=83.5;
const BASE='http://localhost:5002';
const fINR=(n,s=false)=>(s&&n>0?'+':'')+' ₹'+Math.abs(Math.round(n||0)).toLocaleString('en-IN');
const TABS=['Dashboard','Live Signals','Strategies','Indicators','Journal','Calculator','Positions','Settings','Guide'];
const PAIRS=['XAUUSD','GBPUSD','EURUSD','USDJPY'];
const STRAT_COLORS={'EMA Scalp':'#3d8bff','RSI+EMA':'#9d7dff','London Breakout':'#00d4ff','SMC Fast':'#00e090'};
const STRAT_EMOJI={'EMA Scalp':'📈','RSI+EMA':'📊','London Breakout':'🇬🇧','SMC Fast':'🎯'};
const api={
  get:url=>fetch(BASE+url).then(r=>r.json()).catch(()=>({})),
  post:(url,d)=>fetch(BASE+url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)}).then(r=>r.json()).catch(()=>({})),
  del:url=>fetch(BASE+url,{method:'DELETE'}).then(r=>r.json()).catch(()=>({})),
};

const css=`
:root{--bg:#080a0d;--s1:#0f1117;--s2:#151820;--b1:#1e2333;--b2:#263047;
  --t1:#f0f2fa;--t2:#7b88a8;--t3:#3d4a6a;
  --green:#00e090;--gdim:rgba(0,224,144,.1);--gbrd:rgba(0,224,144,.22);
  --red:#ff3d5e;--rdim:rgba(255,61,94,.1);--rbrd:rgba(255,61,94,.22);
  --amber:#ffba1a;--adim:rgba(255,186,26,.1);--abrd:rgba(255,186,26,.25);
  --blue:#3d8bff;--bdim:rgba(61,139,255,.1);--bbrd:rgba(61,139,255,.25);
  --purple:#9d7dff;--pdim:rgba(157,125,255,.1);
  --cyan:#00d4ff;--cdim:rgba(0,212,255,.1);
  --r:8px;--rs:5px;}
*{box-sizing:border-box;margin:0;padding:0}
html,body,#root{height:100%;overflow:hidden}
body{background:var(--bg);color:var(--t1);font-family:-apple-system,'Segoe UI',sans-serif;font-size:13px}
.app{display:flex;flex-direction:column;height:100vh}
.app-body{display:flex;flex:1;overflow:hidden}
.topbar{height:48px;background:var(--s1);border-bottom:1px solid var(--b1);display:flex;align-items:center;padding:0 16px;gap:10px;flex-shrink:0}
.logo{font-size:13px;font-weight:700;display:flex;align-items:center;gap:7px}
.pulse{width:7px;height:7px;border-radius:50%}
.sidebar{width:235px;background:var(--s1);border-right:1px solid var(--b1);overflow-y:auto;flex-shrink:0}
.sb-inner{padding:12px}
.sb-hd{font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:var(--t3);margin-bottom:8px;padding-bottom:5px;border-bottom:1px solid var(--b1)}
.sb-sec{margin-bottom:14px}
.conn-row{display:flex;align-items:center;gap:6px;padding:5px 8px;background:var(--s2);border-radius:5px;margin-bottom:8px;border:1px solid var(--b1)}
.main-area{flex:1;display:flex;flex-direction:column;overflow:hidden}
.tabs-bar{background:var(--s1);border-bottom:1px solid var(--b1);display:flex;padding:0 12px;gap:1px;overflow-x:auto;flex-shrink:0}
.tabs-bar::-webkit-scrollbar{height:0}
.tab-btn{padding:9px 12px;font-size:11px;font-weight:600;color:var(--t3);border:none;background:transparent;border-bottom:2px solid transparent;cursor:pointer;white-space:nowrap}
.tab-btn.act{color:var(--green);border-bottom-color:var(--green)}
.page-wrap{flex:1;overflow-y:auto;padding:14px}
.card{background:var(--s1);border:1px solid var(--b1);border-radius:var(--r);padding:12px;margin-bottom:10px}
.card-hd{font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.07em;color:var(--t3);margin-bottom:10px;display:flex;align-items:center;justify-content:space-between}
.g2{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px}
.g3{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:10px}
.g4{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-bottom:10px}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(105px,1fr));gap:8px;margin-bottom:10px}
.stat{background:var(--s2);border:1px solid var(--b1);border-radius:var(--rs);padding:10px 12px}
.stat-l{font-size:9px;color:var(--t3);text-transform:uppercase;letter-spacing:.04em;margin-bottom:3px}
.stat-v{font-size:17px;font-weight:700;letter-spacing:-.3px}
.stat-s{font-size:10px;color:var(--t2);margin-top:2px}
.g{color:var(--green)}.r{color:var(--red)}.a{color:var(--amber)}.b{color:var(--blue)}.c{color:var(--cyan)}.p{color:var(--purple)}.w{color:var(--t1)}
.field{margin-bottom:8px}
.field label{font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:var(--t3);display:block;margin-bottom:3px}
.field input,.field select,.field textarea{width:100%;background:var(--s2);border:1px solid var(--b1);border-radius:var(--rs);color:var(--t1);font-size:11px;padding:6px 9px;outline:none}
.field input:focus,.field select:focus{border-color:var(--blue)}
.btn{border:none;border-radius:var(--rs);font-size:11px;font-weight:700;cursor:pointer;padding:8px 14px}
.btn-green{background:var(--green);color:#000}.btn-green:disabled{background:var(--b1);color:var(--t3);cursor:not-allowed}
.btn-red{background:var(--rdim);color:var(--red);border:1px solid var(--rbrd)}.btn-red:disabled{opacity:.4;cursor:not-allowed}
.btn-blue{background:var(--bdim);color:var(--blue);border:1px solid var(--bbrd)}
.btn-ghost{background:transparent;color:var(--t2);border:1px solid var(--b1)}
.badge{display:inline-block;font-size:9px;font-weight:700;padding:2px 7px;border-radius:20px}
.bg{background:var(--gdim);color:var(--green)}.br{background:var(--rdim);color:var(--red)}
.ba{background:var(--adim);color:var(--amber)}.bb{background:var(--bdim);color:var(--blue)}
.bp{background:var(--pdim);color:var(--purple)}.bc{background:var(--cdim);color:var(--cyan)}
.tbl{width:100%;border-collapse:collapse}
.tbl th{font-size:9px;color:var(--t3);font-weight:700;text-transform:uppercase;padding:7px 9px;border-bottom:1px solid var(--b1);text-align:left;white-space:nowrap}
.tbl td{padding:7px 9px;border-bottom:1px solid var(--b1);font-size:11px;vertical-align:middle}
.tbl tr:last-child td{border-bottom:none}
.tbl tr:hover td{background:var(--s2)}
.toggle-row{display:flex;align-items:center;justify-content:space-between;padding:5px 0;border-bottom:.5px solid var(--b1)}
.toggle-row:last-child{border-bottom:none}
.toggle-lbl{font-size:11px;color:var(--t2)}
.tog{width:30px;height:16px;background:var(--b2);border-radius:8px;cursor:pointer;position:relative;flex-shrink:0;border:none;transition:.2s}
.tog.on{background:var(--green)}
.tog::after{content:'';position:absolute;width:12px;height:12px;background:#fff;border-radius:50%;top:2px;left:2px;transition:.2s}
.tog.on::after{left:16px}
.log-box{background:var(--bg);border:1px solid var(--b1);border-radius:var(--rs);padding:8px 10px;font-family:monospace;font-size:10px;max-height:200px;overflow-y:auto;line-height:1.9}
.sig-item{display:flex;gap:9px;padding:9px;border-bottom:.5px solid var(--b1)}
.sig-item:hover{background:var(--s2)}
::-webkit-scrollbar{width:4px;height:4px}::-webkit-scrollbar-thumb{background:var(--b2);border-radius:2px}
@media(max-width:768px){.sidebar{display:none}.g2,.g3,.g4{grid-template-columns:1fr}}
`;

// ── Sidebar ───────────────────────────────────────────────────
function Sidebar({bs,onStart,onStop,loading,cfg,setCfg,onSave,mt5Ok,tgOk,onTestMT5,onTestTg,tm5,ttg}){
  const strats=cfg.strategies||{};
  return(<div className="sidebar"><div className="sb-inner">
    <div className="sb-sec">
      <div className="sb-hd">MT5 Connection</div>
      <div className="conn-row">
        <div style={{width:6,height:6,borderRadius:'50%',background:mt5Ok?'var(--green)':'var(--t3)',boxShadow:mt5Ok?'0 0 5px var(--green)':'none',flexShrink:0}}/>
        <span style={{fontSize:10,fontWeight:600,color:mt5Ok?'var(--green)':'var(--t3)'}}>{mt5Ok?'Connected':'Not connected'}</span>
      </div>
      <div className="field"><label>Account #</label><input value={cfg.mt5_login||''} onChange={e=>setCfg(p=>({...p,mt5_login:e.target.value}))} type="number"/></div>
      <div className="field"><label>Password</label><input value={cfg.mt5_password||''} onChange={e=>setCfg(p=>({...p,mt5_password:e.target.value}))} type="password"/></div>
      <div className="field"><label>Server</label>
        <select value={cfg.mt5_server||'MetaQuotes-Demo'} onChange={e=>setCfg(p=>({...p,mt5_server:e.target.value}))}>
          <option>MetaQuotes-Demo</option><option>Exness-MT5Trial</option><option>ICMarketsSC-Demo</option>
        </select>
      </div>
      <button className="btn btn-blue" style={{width:'100%',marginBottom:6}} onClick={onTestMT5} disabled={tm5}>{tm5?'Testing...':'Test MT5'}</button>
    </div>
    <div className="sb-sec">
      <div className="sb-hd">Active strategies</div>
      {[['EMA_SCALP','📈 EMA Scalp'],['RSI_EMA','📊 RSI+EMA'],['LONDON_BREAKOUT','🇬🇧 London Breakout'],['SMC_FAST','🎯 SMC Fast']].map(([k,l])=>(
        <div key={k} className="toggle-row">
          <span className="toggle-lbl" style={{fontSize:10}}>{l}</span>
          <button className={`tog ${strats[k]?'on':''}`} onClick={()=>setCfg(p=>({...p,strategies:{...p.strategies,[k]:!p.strategies?.[k]}}))}/>
        </div>
      ))}
    </div>
    <div className="sb-sec">
      <div className="sb-hd">Active pairs</div>
      {PAIRS.map(p=>(
        <div key={p} className="toggle-row">
          <span className="toggle-lbl" style={{fontSize:10}}>{p}</span>
          <button className={`tog ${cfg.pairs?.[p]?'on':''}`} onClick={()=>setCfg(pv=>({...pv,pairs:{...pv.pairs,[p]:!pv.pairs?.[p]}}))}/>
        </div>
      ))}
    </div>
    <div className="sb-sec">
      <div className="sb-hd">Telegram</div>
      <div className="conn-row">
        <div style={{width:6,height:6,borderRadius:'50%',background:tgOk?'var(--green)':'var(--t3)',flexShrink:0}}/>
        <span style={{fontSize:10,fontWeight:600,color:tgOk?'var(--green)':'var(--t3)'}}>{tgOk?'Connected':'Not set'}</span>
      </div>
      <div className="field"><label>Bot token</label><input value={cfg.tg_token||''} onChange={e=>setCfg(p=>({...p,tg_token:e.target.value}))} type="password"/></div>
      <div className="field"><label>Chat ID</label><input value={cfg.tg_chat_id||''} onChange={e=>setCfg(p=>({...p,tg_chat_id:e.target.value}))}/></div>
      <button className="btn btn-blue" style={{width:'100%',marginBottom:6}} onClick={onTestTg} disabled={ttg}>{ttg?'Sending...':'Test Telegram'}</button>
    </div>
    <div className="sb-sec">
      <div className="sb-hd">Risk</div>
      <div style={{display:'flex',justifyContent:'space-between',marginBottom:3}}>
        <span style={{fontSize:9,color:'var(--t3)',textTransform:'uppercase',letterSpacing:'.05em'}}>Risk/trade</span>
        <span style={{fontSize:11,fontWeight:700,color:'var(--green)'}}>{cfg.risk_pct||1}%</span>
      </div>
      <input type="range" min="0.5" max="2" step="0.5" value={cfg.risk_pct||1} onChange={e=>setCfg(p=>({...p,risk_pct:+e.target.value}))} style={{width:'100%',accentColor:'var(--green)',marginBottom:8}}/>
      <div className="field"><label>Balance (₹)</label><input type="number" value={cfg.account_balance_inr||83000} onChange={e=>setCfg(p=>({...p,account_balance_inr:+e.target.value}))}/></div>
      <div className="field"><label>Max trades/day</label>
        <select value={cfg.max_trades||15} onChange={e=>setCfg(p=>({...p,max_trades:+e.target.value}))}>
          {[5,8,10,12,15,20].map(n=><option key={n}>{n}</option>)}
        </select>
      </div>
      <div className="field"><label>Scan interval</label>
        <select value={cfg.scan_interval||15} onChange={e=>setCfg(p=>({...p,scan_interval:+e.target.value}))}>
          <option value={10}>10 seconds (fastest)</option>
          <option value={15}>15 seconds (recommended)</option>
          <option value={30}>30 seconds</option>
        </select>
      </div>
    </div>
    <div className="sb-sec">
      <button className="btn btn-blue" style={{width:'100%',marginBottom:6}} onClick={onSave}>Save settings</button>
      <button className="btn btn-green" style={{width:'100%',marginBottom:6}} onClick={onStart} disabled={bs.running||loading||!mt5Ok}>{loading?'Starting...':'▶ Start bot'}</button>
      <button className="btn btn-red" style={{width:'100%'}} onClick={onStop} disabled={!bs.running||loading}>■ Stop bot</button>
    </div>
  </div></div>);
}

// ── Dashboard ─────────────────────────────────────────────────
function PageDashboard({dash,bs,trades}){
  const d=dash||{}; const prices=bs.last_price||{}; const acct=d.account||bs.account||{};
  const ss=bs.strategy_stats||{};
  const eqData=(d.equity_curve||[]).map((v,i)=>({t:i===0?'Start':'T'+i,v:Math.round(v)}));
  // Strategy pie data
  const pieData=Object.entries(ss).filter(([,v])=>v.taken>0).map(([k,v])=>({name:k,value:v.taken,color:STRAT_COLORS[k]||'#fff'}));
  return(<div>
    {/* Price ticker */}
    <div style={{display:'flex',gap:8,marginBottom:12,flexWrap:'wrap'}}>
      {Object.entries(prices).map(([sym,p])=>(
        <div key={sym} style={{background:'var(--s2)',border:'.5px solid var(--b1)',borderRadius:'var(--rs)',padding:'6px 12px',minWidth:95}}>
          <div style={{fontSize:9,color:'var(--t3)',textTransform:'uppercase',letterSpacing:'.04em',marginBottom:2}}>{sym}</div>
          <div style={{fontSize:13,fontWeight:700,color:'var(--amber)',fontVariantNumeric:'tabular-nums'}}>${p>100?Number(p).toFixed(2):Number(p).toFixed(4)}</div>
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
      <div className="stat"><div className="stat-l">Win rate</div><div className={`stat-v ${(d.win_rate||0)>=52?'g':'a'}`}>{d.win_rate!=null?d.win_rate+'%':'—'}</div><div className="stat-s">{d.wins||0}W/{d.losses||0}L</div></div>
      <div className="stat"><div className="stat-l">Profit factor</div><div className={`stat-v ${(d.profit_factor||0)>=1.3?'g':'a'}`}>{d.profit_factor||'—'}</div></div>
      <div className="stat"><div className="stat-l">Total trades</div><div className="stat-v w">{d.total_trades||0}</div><div className="stat-s">Today: {bs.daily_trades||0}</div></div>
      <div className="stat"><div className="stat-l">Signals taken</div><div className="stat-v g">{bs.signals_taken||0}</div><div className="stat-s">of {bs.signals_total||0}</div></div>
      <div className="stat"><div className="stat-l">Scan count</div><div className="stat-v w">{bs.scan_count||0}</div><div className="stat-s">Every 15s</div></div>
      <div className="stat"><div className="stat-l">Skip reason</div><div style={{fontSize:9,fontWeight:700,color:'var(--amber)',marginTop:4,lineHeight:1.4,wordBreak:'break-word'}}>{bs.last_skip||'—'}</div></div>
    </div>
    {/* Strategy performance cards */}
    <div className="g4">
      {Object.entries(ss).map(([name,v])=>{
        const wr=v.taken>0?Math.round((v.wins/v.taken)*100):null;
        const c=STRAT_COLORS[name]||'var(--green)';
        return(<div key={name} className="stat" style={{borderColor:c}}>
          <div style={{fontSize:9,color:c,textTransform:'uppercase',letterSpacing:'.04em',marginBottom:3}}>{STRAT_EMOJI[name]} {name}</div>
          <div style={{fontSize:16,fontWeight:700,color:'var(--t1)'}}>{v.taken} trades</div>
          <div style={{fontSize:10,color:wr>=52?'var(--green)':'var(--amber)',marginTop:2}}>{wr!=null?wr+'% WR':'No trades yet'}</div>
        </div>);
      })}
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
            <Line type="monotone" dataKey="v" stroke={(d.total_pnl||0)>=0?'#00e090':'#ff3d5e'} strokeWidth={2} dot={eqData.length<=12}/>
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="card">
        <div className="card-hd">Strategy breakdown</div>
        {pieData.length>0?(
          <ResponsiveContainer width="100%" height={160}>
            <PieChart>
              <Pie data={pieData} cx="50%" cy="50%" innerRadius={40} outerRadius={65} dataKey="value" label={({name,value})=>`${name}: ${value}`} labelLine={false} fontSize={9}>
                {pieData.map((e,i)=><Cell key={i} fill={e.color}/>)}
              </Pie>
              <Tooltip contentStyle={{background:'#151820',border:'1px solid #1e2333',fontSize:11}}/>
            </PieChart>
          </ResponsiveContainer>
        ):<div style={{height:160,display:'flex',alignItems:'center',justifyContent:'center',color:'var(--t3)',fontSize:12}}>No trades yet</div>}
      </div>
    </div>
    {/* Open positions */}
    {(bs.open_positions||[]).length>0&&(
      <div className="card">
        <div className="card-hd">Open positions ({(bs.open_positions||[]).length})</div>
        <div style={{overflowX:'auto'}}><table className="tbl">
          <thead><tr><th>Ticket</th><th>Symbol</th><th>Strategy</th><th>Type</th><th>Vol</th><th>Open</th><th>SL</th><th>TP</th><th>P&L $</th><th>P&L ₹</th></tr></thead>
          <tbody>{(bs.open_positions||[]).map(p=>(
            <tr key={p.ticket}>
              <td style={{fontFamily:'monospace',color:'var(--t3)'}}>#{p.ticket}</td>
              <td><span className="badge bb">{p.symbol}</span></td>
              <td style={{fontSize:10,color:'var(--t2)'}}>{p.comment||'—'}</td>
              <td><span className={`badge ${p.type==='BUY'?'bg':'br'}`}>{p.type}</span></td>
              <td>{p.volume}</td>
              <td style={{fontFamily:'monospace'}}>${p.open?.toFixed(2)}</td>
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
          <div key={i} style={{color:a.type==='trade'?'var(--green)':a.type==='error'?'var(--red)':a.type==='warn'?'var(--amber)':'var(--t2)'}}>
            [{a.time}] {a.msg}
          </div>
        ))}
      </div>
    </div>
  </div>);
}

// ── Live Signals ──────────────────────────────────────────────
function PageSignals({bs,trades}){
  const recent=[...(trades||[])].reverse().slice(0,60);
  const byStrat={};
  (trades||[]).forEach(t=>{
    if(!byStrat[t.strategy]) byStrat[t.strategy]={trades:[],wins:0,losses:0,pnl:0};
    byStrat[t.strategy].trades.push(t);
    if(t.result==='win') byStrat[t.strategy].wins++;
    if(t.result==='loss') byStrat[t.strategy].losses++;
    byStrat[t.strategy].pnl+=(t.pnl_inr||0);
  });
  return(<div>
    <div className="stats" style={{gridTemplateColumns:'repeat(4,1fr)'}}>
      <div className="stat"><div className="stat-l">Total signals</div><div className="stat-v w">{bs.signals_total||0}</div></div>
      <div className="stat"><div className="stat-l">Taken</div><div className="stat-v g">{bs.signals_taken||0}</div></div>
      <div className="stat"><div className="stat-l">Skipped</div><div className="stat-v a">{bs.signals_skipped||0}</div></div>
      <div className="stat"><div className="stat-l">Scans</div><div className="stat-v w">{bs.scan_count||0}</div></div>
    </div>
    <div className="g2">
      {Object.entries(byStrat).map(([name,v])=>{
        const wr=v.trades.length>0?Math.round((v.wins/v.trades.length)*100):null;
        const c=STRAT_COLORS[name]||'var(--green)';
        return(<div key={name} className="card" style={{borderColor:c}}>
          <div className="card-hd" style={{color:c}}>{STRAT_EMOJI[name]} {name}</div>
          <div style={{display:'flex',justifyContent:'space-between',fontSize:12,padding:'4px 0',borderBottom:'.5px solid var(--b1)'}}><span style={{color:'var(--t2)'}}>Trades</span><b>{v.trades.length}</b></div>
          <div style={{display:'flex',justifyContent:'space-between',fontSize:12,padding:'4px 0',borderBottom:'.5px solid var(--b1)'}}><span style={{color:'var(--t2)'}}>Win rate</span><b style={{color:wr>=52?'var(--green)':'var(--amber)'}}>{wr!=null?wr+'%':'—'}</b></div>
          <div style={{display:'flex',justifyContent:'space-between',fontSize:12,padding:'4px 0'}}><span style={{color:'var(--t2)'}}>P&L</span><b style={{color:v.pnl>=0?'var(--green)':'var(--red)'}}>{fINR(v.pnl,true)}</b></div>
        </div>);
      })}
    </div>
    <div className="card">
      <div className="card-hd">All signals ({recent.length})</div>
      <div style={{maxHeight:400,overflowY:'auto'}}>
        {recent.length===0&&<div style={{padding:24,textAlign:'center',color:'var(--t3)',fontSize:12}}>Start bot → signals appear here every 15 seconds</div>}
        {recent.map((t,i)=>{
          const buy=t.direction==='LONG'||t.direction==='buy';
          const c=STRAT_COLORS[t.strategy]||'var(--green)';
          return(<div key={i} className="sig-item">
            <div style={{width:6,height:'auto',background:c,borderRadius:3,flexShrink:0}}/>
            <div style={{width:26,height:26,borderRadius:6,display:'flex',alignItems:'center',justifyContent:'center',fontSize:12,fontWeight:700,flexShrink:0,background:buy?'var(--gdim)':'var(--rdim)',border:`1px solid ${buy?'var(--gbrd)':'var(--rbrd)'}`,color:buy?'var(--green)':'var(--red)'}}>{buy?'↑':'↓'}</div>
            <div style={{flex:1}}>
              <div style={{display:'flex',gap:6,alignItems:'center',marginBottom:2}}>
                <span style={{fontSize:9,fontWeight:700,color:c}}>{STRAT_EMOJI[t.strategy]} {t.strategy}</span>
                <span style={{fontSize:11,fontWeight:700,color:buy?'var(--green)':'var(--red)'}}>{t.direction} {t.symbol}</span>
                <span className={`badge ${t.result==='win'?'bg':t.result==='loss'?'br':t.result==='open'?'ba':'bc'}`}>{t.result?.toUpperCase()}</span>
              </div>
              <div style={{fontSize:10,color:'var(--t2)'}}>${t.entry} | SL ${t.sl} | TP ${t.tp} | 1:{t.rr} | {t.sl_pips}pips</div>
              {t.pnl_inr!==0&&<div style={{fontSize:10,fontWeight:700,color:(t.pnl_inr||0)>=0?'var(--green)':'var(--red)'}}>{fINR(t.pnl_inr||0,true)}</div>}
            </div>
            <div style={{fontSize:9,color:'var(--t3)',paddingTop:2}}>{t.time}</div>
          </div>);
        })}
      </div>
    </div>
  </div>);
}

// ── Strategies explanation ────────────────────────────────────
function PageStrategies({cfg,setCfg,onSave}){
  const strats=cfg.strategies||{};
  const info=[
    {k:'EMA_SCALP',name:'EMA Scalp',emoji:'📈',color:'var(--blue)',wr:'52-55%',trades:'5-10/day',rr:'1:1.5',how:'20 EMA crosses 50 EMA on M15. Only in direction of 200 EMA on H1. SL=10 pips, TP=15 pips. Fastest strategy — fires most signals.'},
    {k:'RSI_EMA',name:'RSI + EMA',emoji:'📊',color:'var(--purple)',wr:'55-60%',trades:'3-8/day',rr:'1:1.5',how:'RSI goes below 30 (oversold) then turns up = BUY. RSI above 70 then turns down = SELL. Only trade in direction of 200 EMA. Better accuracy than pure EMA.'},
    {k:'LONDON_BREAKOUT',name:'London Breakout',emoji:'🇬🇧',color:'var(--cyan)',wr:'60-65%',trades:'1-3/day',rr:'1:2',how:'Mark Asian session high/low (5:30-11 AM IST). At London open (1:30 PM IST), price breaks above/below Asian range. Enter on the breakout. TP = 1.5x range size. Highest win rate.'},
    {k:'SMC_FAST',name:'SMC Fast',emoji:'🎯',color:'var(--green)',wr:'50-55%',trades:'2-5/day',rr:'1:2',how:'Reduced SMC — only 3 conditions: HTF bias (Daily) + Liquidity sweep on H1 + FVG on H1. Removed zone filter, CHoCH, session filter. Much faster than full SMC bot.'},
  ];
  return(<div>
    <div style={{padding:'9px 12px',borderRadius:'var(--r)',fontSize:11,marginBottom:12,background:'var(--gdim)',border:'.5px solid var(--gbrd)',color:'var(--green)'}}>
      All 4 strategies run simultaneously. Each pair can have up to 4 signals at once (one per strategy). More strategies ON = more trades per day.
    </div>
    {info.map(s=>(
      <div key={s.k} className="card" style={{borderColor:strats[s.k]?s.color:'var(--b1)'}}>
        <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:8}}>
          <span style={{fontSize:16}}>{s.emoji}</span>
          <span style={{fontSize:13,fontWeight:700,color:s.color}}>{s.name}</span>
          <div style={{marginLeft:'auto',display:'flex',gap:8,alignItems:'center'}}>
            <span style={{fontSize:10,color:'var(--green)',fontWeight:700}}>{s.wr} WR</span>
            <span style={{fontSize:10,color:'var(--amber)'}}>{s.trades}</span>
            <span style={{fontSize:10,color:'var(--blue)'}}>{s.rr} RR</span>
            <button className={`tog ${strats[s.k]?'on':''}`} onClick={()=>setCfg(p=>({...p,strategies:{...p.strategies,[s.k]:!p.strategies?.[s.k]}}))}/>
          </div>
        </div>
        <div style={{fontSize:11,color:'var(--t2)',lineHeight:1.6}}>{s.how}</div>
      </div>
    ))}
    <button className="btn btn-green" onClick={onSave}>Save strategy settings</button>
  </div>);
}

// ── Indicators live ───────────────────────────────────────────
function PageIndicators({bs}){
  const inds=bs.indicators||{};
  return(<div>
    <div style={{padding:'9px 12px',borderRadius:'var(--r)',fontSize:11,marginBottom:12,background:'var(--bdim)',border:'.5px solid var(--bbrd)',color:'var(--blue)'}}>
      Live indicator values updated every 15 seconds from real MT5 candles.
    </div>
    <div className="g2">
      {PAIRS.map(sym=>{
        const ind=inds[sym]||{};
        const emaSignal=ind.ema_signal||'NEUTRAL';
        const rsiSignal=ind.rsi_signal||'NEUTRAL';
        const c=s=>s==='BUY'?'var(--green)':s==='SELL'?'var(--red)':'var(--t3)';
        return(<div key={sym} className="card">
          <div className="card-hd">{sym} <span style={{fontSize:10,color:'var(--amber)',fontWeight:400}}>${ind.price?.toFixed(sym==='XAUUSD'?2:4)||'—'}</span></div>
          <div style={{display:'flex',justifyContent:'space-between',padding:'5px 0',borderBottom:'.5px solid var(--b1)',fontSize:11}}>
            <span style={{color:'var(--t2)'}}>EMA 20 (M15)</span><b style={{fontFamily:'monospace'}}>{ind.ema20?.toFixed(sym==='XAUUSD'?2:5)||'—'}</b>
          </div>
          <div style={{display:'flex',justifyContent:'space-between',padding:'5px 0',borderBottom:'.5px solid var(--b1)',fontSize:11}}>
            <span style={{color:'var(--t2)'}}>EMA 50 (M15)</span><b style={{fontFamily:'monospace'}}>{ind.ema50?.toFixed(sym==='XAUUSD'?2:5)||'—'}</b>
          </div>
          <div style={{display:'flex',justifyContent:'space-between',padding:'5px 0',borderBottom:'.5px solid var(--b1)',fontSize:11}}>
            <span style={{color:'var(--t2)'}}>EMA 200 (H1)</span><b style={{fontFamily:'monospace'}}>{ind.ema200?.toFixed(sym==='XAUUSD'?2:5)||'—'}</b>
          </div>
          <div style={{display:'flex',justifyContent:'space-between',padding:'5px 0',borderBottom:'.5px solid var(--b1)',fontSize:11}}>
            <span style={{color:'var(--t2)'}}>RSI (14)</span><b style={{color:ind.rsi<30?'var(--green)':ind.rsi>70?'var(--red)':'var(--t1)'}}>{ind.rsi||'—'}</b>
          </div>
          {ind.asian_high&&(<>
            <div style={{display:'flex',justifyContent:'space-between',padding:'5px 0',borderBottom:'.5px solid var(--b1)',fontSize:11}}>
              <span style={{color:'var(--t2)'}}>Asian High</span><b style={{color:'var(--amber)',fontFamily:'monospace'}}>{ind.asian_high}</b>
            </div>
            <div style={{display:'flex',justifyContent:'space-between',padding:'5px 0',borderBottom:'.5px solid var(--b1)',fontSize:11}}>
              <span style={{color:'var(--t2)'}}>Asian Low</span><b style={{color:'var(--amber)',fontFamily:'monospace'}}>{ind.asian_low}</b>
            </div>
          </>)}
          <div style={{display:'flex',gap:8,marginTop:8}}>
            <div style={{flex:1,padding:'6px',borderRadius:'var(--rs)',background:emaSignal==='BUY'?'var(--gdim)':emaSignal==='SELL'?'var(--rdim)':'var(--s2)',border:`.5px solid ${emaSignal==='BUY'?'var(--gbrd)':emaSignal==='SELL'?'var(--rbrd)':'var(--b1)'}`,textAlign:'center'}}>
              <div style={{fontSize:9,color:'var(--t3)'}}>EMA Signal</div>
              <div style={{fontSize:11,fontWeight:700,color:c(emaSignal)}}>{emaSignal}</div>
            </div>
            <div style={{flex:1,padding:'6px',borderRadius:'var(--rs)',background:rsiSignal==='BUY'?'var(--gdim)':rsiSignal==='SELL'?'var(--rdim)':'var(--s2)',border:`.5px solid ${rsiSignal==='BUY'?'var(--gbrd)':rsiSignal==='SELL'?'var(--rbrd)':'var(--b1)'}`,textAlign:'center'}}>
              <div style={{fontSize:9,color:'var(--t3)'}}>RSI Signal</div>
              <div style={{fontSize:11,fontWeight:700,color:c(rsiSignal)}}>{rsiSignal}</div>
            </div>
          </div>
        </div>);
      })}
    </div>
  </div>);
}

// ── Journal ───────────────────────────────────────────────────
function PageJournal({trades,onAdd,onDelete}){
  const [form,setForm]=useState({date:new Date().toISOString().slice(0,10),symbol:'XAUUSD',strategy:'EMA Scalp',direction:'SHORT',entry:'',sl:'',tp:'',lot:'0.01',rr:'1.5',result:'win',pnl_inr:'',notes:''});
  const submit=async()=>{
    if(!form.entry||!form.sl||!form.tp){toast.error('Fill entry, SL, TP');return;}
    await onAdd({...form,time:new Date().toTimeString().slice(0,8),source:'manual'});
    setForm(p=>({...p,entry:'',sl:'',tp:'',pnl_inr:'',notes:''}));
    toast.success('Saved');
  };
  const pnl=(trades||[]).reduce((a,t)=>a+(t.pnl_inr||0),0);
  const wins=(trades||[]).filter(t=>t.result==='win').length;
  const losses=(trades||[]).filter(t=>t.result==='loss').length;
  return(<div>
    <div className="stats">
      <div className="stat"><div className="stat-l">Trades</div><div className="stat-v w">{(trades||[]).length}</div></div>
      <div className="stat"><div className="stat-l">Wins</div><div className="stat-v g">{wins}</div></div>
      <div className="stat"><div className="stat-l">Losses</div><div className="stat-v r">{losses}</div></div>
      <div className="stat"><div className="stat-l">P&L</div><div className={`stat-v ${pnl>=0?'g':'r'}`}>{fINR(pnl,true)}</div></div>
    </div>
    <div className="card">
      <div className="card-hd">Log manual trade</div>
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(120px,1fr))',gap:8,marginBottom:10}}>
        <div className="field"><label>Date</label><input type="date" value={form.date} onChange={e=>setForm(p=>({...p,date:e.target.value}))}/></div>
        <div className="field"><label>Symbol</label><select value={form.symbol} onChange={e=>setForm(p=>({...p,symbol:e.target.value}))}>{PAIRS.map(p=><option key={p}>{p}</option>)}</select></div>
        <div className="field"><label>Strategy</label><select value={form.strategy} onChange={e=>setForm(p=>({...p,strategy:e.target.value}))}>{['EMA Scalp','RSI+EMA','London Breakout','SMC Fast'].map(s=><option key={s}>{s}</option>)}</select></div>
        <div className="field"><label>Direction</label><select value={form.direction} onChange={e=>setForm(p=>({...p,direction:e.target.value}))}><option>LONG</option><option>SHORT</option></select></div>
        <div className="field"><label>Entry</label><input type="number" value={form.entry} onChange={e=>setForm(p=>({...p,entry:e.target.value}))}/></div>
        <div className="field"><label>SL</label><input type="number" value={form.sl} onChange={e=>setForm(p=>({...p,sl:e.target.value}))}/></div>
        <div className="field"><label>TP</label><input type="number" value={form.tp} onChange={e=>setForm(p=>({...p,tp:e.target.value}))}/></div>
        <div className="field"><label>Lot</label><input type="number" value={form.lot} onChange={e=>setForm(p=>({...p,lot:e.target.value}))} step="0.01"/></div>
        <div className="field"><label>Result</label><select value={form.result} onChange={e=>setForm(p=>({...p,result:e.target.value}))}><option value="win">Win</option><option value="loss">Loss</option><option value="be">Breakeven</option><option value="open">Open</option></select></div>
        <div className="field"><label>P&L (₹)</label><input type="number" value={form.pnl_inr} onChange={e=>setForm(p=>({...p,pnl_inr:e.target.value}))}/></div>
      </div>
      <div className="field"><label>Notes</label><textarea value={form.notes} onChange={e=>setForm(p=>({...p,notes:e.target.value}))} rows={2}/></div>
      <div style={{display:'flex',gap:8,marginTop:8}}>
        <button className="btn btn-green" onClick={submit}>Save</button>
        <button className="btn btn-ghost" onClick={()=>window.open(BASE+'/api/trades/export','_blank')}>Export CSV</button>
      </div>
    </div>
    <div className="card">
      <div className="card-hd">All trades ({(trades||[]).length})</div>
      <div style={{overflowX:'auto'}}><table className="tbl">
        <thead><tr><th>#</th><th>Time</th><th>Symbol</th><th>Strategy</th><th>Dir</th><th>Entry</th><th>SL</th><th>TP</th><th>RR</th><th>Pips</th><th>Result</th><th>P&L ₹</th><th/></tr></thead>
        <tbody>
          {(trades||[]).length===0&&<tr><td colSpan={13} style={{textAlign:'center',color:'var(--t3)',padding:20}}>No trades yet</td></tr>}
          {[...(trades||[])].reverse().map((t,i)=>(
            <tr key={t.id||i}>
              <td style={{color:'var(--t3)'}}>{(trades?.length||0)-i}</td>
              <td style={{fontSize:10,whiteSpace:'nowrap'}}>{t.time}</td>
              <td><span className="badge bb">{t.symbol}</span></td>
              <td style={{fontSize:9,color:STRAT_COLORS[t.strategy]||'var(--t2)',fontWeight:700}}>{STRAT_EMOJI[t.strategy]} {t.strategy}</td>
              <td><span className={`badge ${t.direction==='LONG'||t.direction==='buy'?'bg':'br'}`}>{t.direction}</span></td>
              <td style={{fontFamily:'monospace',fontSize:10}}>${t.entry}</td>
              <td style={{color:'var(--red)',fontFamily:'monospace',fontSize:10}}>${t.sl}</td>
              <td style={{color:'var(--green)',fontFamily:'monospace',fontSize:10}}>${t.tp}</td>
              <td style={{color:'var(--amber)',fontWeight:700}}>1:{t.rr}</td>
              <td style={{fontSize:10}}>{t.sl_pips}</td>
              <td><span className={`badge ${t.result==='win'?'bg':t.result==='loss'?'br':t.result==='open'?'ba':'bc'}`}>{t.result?.toUpperCase()}</span></td>
              <td style={{fontWeight:700,color:(t.pnl_inr||0)>=0?'var(--green)':'var(--red)'}}>{fINR(t.pnl_inr||0,true)}</td>
              <td><span style={{color:'var(--red)',cursor:'pointer'}} onClick={()=>onDelete(t.id)}>✕</span></td>
            </tr>
          ))}
        </tbody>
      </table></div>
    </div>
  </div>);
}

// ── Calculator ────────────────────────────────────────────────
function PageCalculator(){
  const [bal,setBal]=useState(83000);
  const [tpd,setTpd]=useState(10);
  const [wr,setWr]=useState(53);
  const [rr,setRr]=useState(1.5);
  const [rsk,setRsk]=useState(1);
  const exp=wr/100*rr-(1-wr/100);
  const mo=Math.round(exp*bal*(rsk/100)*tpd*22);
  const pct=(mo/bal*100).toFixed(1);
  return(<div className="g2">
    <div className="card">
      <div className="card-hd">Scalping monthly projection</div>
      <div style={{padding:'8px 12px',background:'var(--gdim)',border:'.5px solid var(--gbrd)',borderRadius:'var(--rs)',fontSize:10,color:'var(--green)',marginBottom:12}}>Scalping: more trades = more compounding. 10 trades/day × 22 days = 220 trades/month</div>
      <div className="field"><label>Capital (₹)</label><input type="number" value={bal} onChange={e=>setBal(+e.target.value)}/></div>
      <div className="field"><label>Trades per day</label><input type="number" value={tpd} onChange={e=>setTpd(+e.target.value)}/></div>
      <div className="field"><label>Win rate (%)</label><input type="number" value={wr} onChange={e=>setWr(+e.target.value)}/></div>
      <div className="field"><label>R:R ratio</label><input type="number" value={rr} step="0.5" onChange={e=>setRr(+e.target.value)}/></div>
      <div className="field"><label>Risk % per trade</label><input type="number" value={rsk} step="0.5" onChange={e=>setRsk(+e.target.value)}/></div>
      <div style={{background:'var(--s2)',border:'.5px solid var(--b1)',borderRadius:'var(--rs)',padding:12,marginTop:6}}>
        {[['Monthly trades',tpd+'×22 = '+(tpd*22),'var(--t1)'],['Expectancy',exp.toFixed(2)+'R',exp>0?'var(--green)':'var(--red)'],['Monthly profit',fINR(mo,true),mo>=0?'var(--green)':'var(--red)'],['Monthly return',(+pct>0?'+':'')+pct+'%',mo>=0?'var(--green)':'var(--red)'],['3 months',fINR(Math.round(bal*Math.pow(1+mo/bal,3))),'var(--t1)'],['12 months',fINR(Math.round(bal*Math.pow(1+mo/bal,12))),'var(--green)']].map(([l,v,c])=>(
          <div key={l} style={{display:'flex',justifyContent:'space-between',padding:'6px 0',borderBottom:'.5px solid var(--b1)',fontSize:12}}>
            <span style={{color:'var(--t2)'}}>{l}</span><b style={{color:c}}>{v}</b>
          </div>
        ))}
      </div>
    </div>
    <div className="card">
      <div className="card-hd">Strategy comparison</div>
      {[['EMA Scalp','52-55%','1:1.5','5-10/day','var(--blue)'],['RSI+EMA','55-60%','1:1.5','3-8/day','var(--purple)'],['London Breakout','60-65%','1:2','1-3/day','var(--cyan)'],['SMC Fast','50-55%','1:2','2-5/day','var(--green)']].map(([n,w,r,t,c])=>(
        <div key={n} style={{display:'flex',alignItems:'center',gap:10,padding:'7px 0',borderBottom:'.5px solid var(--b1)'}}>
          <div style={{width:8,height:8,borderRadius:'50%',background:c,flexShrink:0}}/>
          <span style={{fontSize:11,fontWeight:600,color:c,minWidth:120}}>{n}</span>
          <span style={{fontSize:10,color:'var(--green)',minWidth:55}}>{w}</span>
          <span style={{fontSize:10,color:'var(--amber)',minWidth:45}}>{r}</span>
          <span style={{fontSize:10,color:'var(--t3)'}}>{t}</span>
        </div>
      ))}
      <div style={{marginTop:10,padding:'8px 10px',background:'var(--adim)',border:'.5px solid var(--abrd)',borderRadius:'var(--rs)',fontSize:10,color:'var(--amber)',lineHeight:1.6}}>
        Scalping note: More trades = more exposure to spread costs. Make sure spread is below max before trading. Bot automatically checks spread each scan.
      </div>
    </div>
  </div>);
}

// ── Positions ─────────────────────────────────────────────────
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
        <thead><tr><th>Ticket</th><th>Symbol</th><th>Strategy</th><th>Type</th><th>Vol</th><th>Open</th><th>SL</th><th>TP</th><th>P&L $</th><th>P&L ₹</th><th>Action</th></tr></thead>
        <tbody>{pos.map(p=>(
          <tr key={p.ticket}>
            <td style={{fontFamily:'monospace',color:'var(--t3)'}}>#{p.ticket}</td>
            <td><span className="badge bb">{p.symbol}</span></td>
            <td style={{fontSize:10,color:'var(--t2)'}}>{p.comment||'—'}</td>
            <td><span className={`badge ${p.type==='BUY'?'bg':'br'}`}>{p.type}</span></td>
            <td>{p.volume}</td>
            <td style={{fontFamily:'monospace'}}>${p.open?.toFixed(2)}</td>
            <td style={{color:'var(--red)',fontFamily:'monospace'}}>${p.sl?.toFixed(2)}</td>
            <td style={{color:'var(--green)',fontFamily:'monospace'}}>${p.tp?.toFixed(2)}</td>
            <td style={{fontWeight:700,color:p.profit>=0?'var(--green)':'var(--red)'}}>{p.profit>=0?'+':''}${p.profit?.toFixed(2)}</td>
            <td style={{fontWeight:700,color:p.profit>=0?'var(--green)':'var(--red)'}}>{fINR((p.profit||0)*USD_INR,true)}</td>
            <td><button className="btn btn-red" style={{padding:'4px 10px',fontSize:10}} onClick={()=>closePos(p.ticket)} disabled={closing===p.ticket}>{closing===p.ticket?'...':'Close'}</button></td>
          </tr>
        ))}</tbody>
      </table></div>}
    </div>
  </div>);
}

// ── Settings ──────────────────────────────────────────────────
function PageSettings({cfg,setCfg,onSave}){
  return(<div className="g2">
    <div className="card">
      <div className="card-hd">All settings</div>
      <div className="field"><label>Balance (₹)</label><input type="number" value={cfg.account_balance_inr||83000} onChange={e=>setCfg(p=>({...p,account_balance_inr:+e.target.value}))}/></div>
      <div className="field"><label>Risk per trade (%)</label><input type="number" value={cfg.risk_pct||1} step="0.5" onChange={e=>setCfg(p=>({...p,risk_pct:+e.target.value}))}/></div>
      <div className="field"><label>Max trades per day</label><input type="number" value={cfg.max_trades||15} onChange={e=>setCfg(p=>({...p,max_trades:+e.target.value}))}/></div>
      <div className="field"><label>Daily loss limit (%)</label><input type="number" value={cfg.daily_limit||3} onChange={e=>setCfg(p=>({...p,daily_limit:+e.target.value}))}/></div>
      <div className="field"><label>Partial close at 1:1</label>
        <select value={cfg.partial_close||50} onChange={e=>setCfg(p=>({...p,partial_close:+e.target.value}))}>
          <option value={50}>50%</option><option value={0}>Disabled</option>
        </select>
      </div>
      <div className="field"><label>Trailing stop (pips)</label>
        <select value={cfg.trail_pips||10} onChange={e=>setCfg(p=>({...p,trail_pips:+e.target.value}))}>
          <option value={5}>5 pips</option><option value={10}>10 pips</option><option value={15}>15 pips</option>
        </select>
      </div>
      <div className="field"><label>Scan interval</label>
        <select value={cfg.scan_interval||15} onChange={e=>setCfg(p=>({...p,scan_interval:+e.target.value}))}>
          <option value={10}>10 seconds</option><option value={15}>15 seconds</option><option value={30}>30 seconds</option>
        </select>
      </div>
      <button className="btn btn-green" style={{width:'100%',marginTop:8}} onClick={onSave}>Save settings</button>
    </div>
    <div className="card">
      <div className="card-hd">Pairs + strategies</div>
      <div style={{fontSize:10,fontWeight:700,color:'var(--t3)',marginBottom:6,textTransform:'uppercase',letterSpacing:'.05em'}}>Pairs</div>
      {['XAUUSD','GBPUSD','EURUSD','USDJPY'].map(p=>(<div key={p} className="toggle-row"><span className="toggle-lbl">{p}</span><button className={`tog ${cfg.pairs?.[p]?'on':''}`} onClick={()=>setCfg(pv=>({...pv,pairs:{...pv.pairs,[p]:!pv.pairs?.[p]}}))} /></div>))}
      <div style={{fontSize:10,fontWeight:700,color:'var(--t3)',margin:'10px 0 6px',textTransform:'uppercase',letterSpacing:'.05em'}}>Strategies</div>
      {[['EMA_SCALP','📈 EMA Scalp'],['RSI_EMA','📊 RSI+EMA'],['LONDON_BREAKOUT','🇬🇧 London Breakout'],['SMC_FAST','🎯 SMC Fast']].map(([k,l])=>(
        <div key={k} className="toggle-row"><span className="toggle-lbl" style={{fontSize:10}}>{l}</span><button className={`tog ${cfg.strategies?.[k]?'on':''}`} onClick={()=>setCfg(p=>({...p,strategies:{...p.strategies,[k]:!p.strategies?.[k]}}))} /></div>
      ))}
    </div>
  </div>);
}

// ── Guide ─────────────────────────────────────────────────────
function PageGuide(){
  return(<div>
    <div style={{padding:'10px 14px',background:'var(--gdim)',border:'1px solid var(--gbrd)',borderRadius:'var(--r)',fontSize:11,color:'var(--green)',marginBottom:14,lineHeight:1.6}}>
      <b>Scalp Pro Bot</b> runs on port 5002 (different from SMC bot 5000 and ICT bot 5001). All 3 bots can run at the same time.
    </div>
    {[
      {n:1,t:'Start backend (port 5002)',b:'cd scalp_bot\\backend\npython server.py'},
      {n:2,t:'Start frontend (port 3002)',b:'cd scalp_bot\\frontend\nset PORT=3002\nnpm install\nnpm start'},
      {n:3,t:'Connect MT5 + Telegram in sidebar',b:'Account: 108250997\nPassword: your MT5 password\nServer: MetaQuotes-Demo\n\nTelegram: paste token + chat ID → Test'},
      {n:4,t:'Enable strategies you want',b:'EMA Scalp ON = 5-10 trades/day\nRSI+EMA ON = 3-8 trades/day\nLondon Breakout ON = 1-3 trades/day\nSMC Fast ON = 2-5 trades/day\nAll ON = up to 15 trades/day'},
      {n:5,t:'Best time to run all strategies',b:'EMA Scalp:      All day (London + NY)\nRSI+EMA:        All day (London + NY)\nLondon Breakout: 1:30-3:30 PM IST only\nSMC Fast:       1:30-9:30 PM IST'},
    ].map(s=>(
      <div key={s.n} style={{display:'flex',gap:14,padding:'12px 0',borderBottom:'.5px solid var(--b1)'}}>
        <div style={{width:26,height:26,borderRadius:'50%',background:'var(--gdim)',border:'1px solid var(--gbrd)',color:'var(--green)',fontSize:11,fontWeight:700,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>{s.n}</div>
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
  const [bs,setBs]=useState({running:false,connected_mt5:false,connected_tg:false,scan_count:0,signals_total:0,signals_taken:0,signals_skipped:0,last_price:{XAUUSD:4300,GBPUSD:1.274,EURUSD:1.082,USDJPY:149.5},last_skip:'',open_positions:[],daily_pnl:0,account:{},alerts:[],daily_trades:0,indicators:{},strategy_stats:{'EMA Scalp':{taken:0,wins:0,losses:0},'RSI+EMA':{taken:0,wins:0,losses:0},'London Breakout':{taken:0,wins:0,losses:0},'SMC Fast':{taken:0,wins:0,losses:0}}});
  const [trades,setTrades]=useState([]);
  const [cfg,setCfg]=useState({mt5_login:'108250997',mt5_password:'',mt5_server:'MetaQuotes-Demo',tg_token:'',tg_chat_id:'8283638918',risk_pct:1,max_trades:15,daily_limit:3,partial_close:50,trail_pips:10,scan_interval:15,account_balance_inr:83000,pairs:{XAUUSD:true,GBPUSD:true,EURUSD:true,USDJPY:true},strategies:{EMA_SCALP:true,RSI_EMA:true,LONDON_BREAKOUT:true,SMC_FAST:true}});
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
      const [d,s,t]=await Promise.all([api.get('/api/dashboard'),api.get('/api/bot/status'),api.get('/api/trades')]);
      if(d&&!d.error)setDash(d);
      if(s&&!s.error){setBs(pv=>({...pv,...s}));if(s.connected_mt5)setMt5Ok(true);if(s.connected_tg)setTgOk(true);}
      if(Array.isArray(t))setTrades(t);
    }catch{}
  },[]);

  useEffect(()=>{
    api.get('/api/config').then(c=>{if(c&&!c.error)setCfg(p=>({...p,...c}));}).catch(()=>{});
    refresh(); const t=setInterval(refresh,8000); return()=>clearInterval(t);
  },[refresh]);

  useEffect(()=>{
    const connect=()=>{
      try{
        const ws=new WebSocket('ws://localhost:5002/socket.io/?EIO=4&transport=websocket');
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
    if(r.ok)toast.success('Scalp Bot started! All 4 strategies active.'); else toast.error(r.msg||'Start failed');
    await refresh(); setLoading(false);
  };
  const onStop=async()=>{setLoading(true);await api.post('/api/bot/stop',{});await refresh();setLoading(false);toast.success('Bot stopped');};
  const onSave=async()=>{const r=await api.post('/api/config',cfg);if(r.ok)toast.success('Settings saved');};
  const onTestMT5=async()=>{
    setTm5(true);
    const r=await api.post('/api/mt5/test',{login:cfg.mt5_login,password:cfg.mt5_password,server:cfg.mt5_server});
    if(r.ok){setMt5Ok(true);toast.success(`MT5 Connected! $${r.balance?.toFixed(2)}`);}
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
  const goldPrice=bs.last_price?.XAUUSD||4300;
  const activeStrats=Object.entries(cfg.strategies||{}).filter(([,v])=>v).length;

  return(<>
    <style>{css}</style>
    <div className="app">
      <Toaster position="top-right" toastOptions={{style:{background:'#1a1e2a',color:'#f0f2fa',border:'1px solid #1e2333'}}}/>
      <div className="topbar">
        <div className="logo">
          <div className="pulse" style={{background:bs.running?'var(--green)':'var(--t3)',boxShadow:bs.running?'0 0 5px var(--green)':'none'}}/>
          SCALP PRO BOT
        </div>
        <span style={{fontSize:10,fontWeight:700,padding:'3px 8px',borderRadius:20,background:'var(--adim)',color:'var(--amber)',border:'.5px solid var(--abrd)'}}>XAUUSD</span>
        <span style={{fontSize:15,fontWeight:700,fontVariantNumeric:'tabular-nums'}}>${Number(goldPrice).toFixed(2)}</span>
        <span style={{fontSize:10,padding:'3px 8px',borderRadius:20,background:'var(--gdim)',color:'var(--green)',border:'.5px solid var(--gbrd)'}}>{activeStrats} strategies</span>
        <span style={{fontSize:10,padding:'3px 8px',borderRadius:20,background:'var(--bdim)',color:'var(--blue)',border:'.5px solid var(--bbrd)'}}>Scan #{bs.scan_count||0}</span>
        <div style={{marginLeft:'auto',display:'flex',alignItems:'center',gap:14}}>
          <div style={{textAlign:'right'}}><div style={{fontSize:9,color:'var(--t3)',textTransform:'uppercase',letterSpacing:'.05em'}}>P&L</div><div style={{fontSize:13,fontWeight:700,color:pnl>=0?'var(--green)':'var(--red)'}}>{fINR(pnl,true)}</div></div>
          <div style={{textAlign:'right'}}><div style={{fontSize:9,color:'var(--t3)',textTransform:'uppercase',letterSpacing:'.05em'}}>Today</div><div style={{fontSize:13,fontWeight:700}}>{bs.daily_trades||0} trades</div></div>
          <div style={{textAlign:'right'}}><div style={{fontSize:9,color:'var(--t3)',textTransform:'uppercase',letterSpacing:'.05em'}}>Signals</div><div style={{fontSize:13,fontWeight:700,color:'var(--green)'}}>{bs.signals_taken||0}</div></div>
          <div style={{display:'flex',alignItems:'center',gap:5,padding:'4px 10px',borderRadius:20,border:'.5px solid var(--b1)',fontSize:11,fontWeight:700,color:bs.running?'var(--green)':'var(--t3)'}}>
            <div style={{width:6,height:6,borderRadius:'50%',background:bs.running?'var(--green)':'var(--t3)',boxShadow:bs.running?'0 0 5px var(--green)':'none'}}/>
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
            {tab===0&&<PageDashboard dash={dash} bs={bs} trades={trades}/>}
            {tab===1&&<PageSignals bs={bs} trades={trades}/>}
            {tab===2&&<PageStrategies cfg={cfg} setCfg={setCfg} onSave={onSave}/>}
            {tab===3&&<PageIndicators bs={bs}/>}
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
