import React,{useState,useEffect,useCallback,useRef} from 'react';
import {Toaster,toast} from 'react-hot-toast';
import {LineChart,Line,BarChart,Bar,XAxis,YAxis,CartesianGrid,Tooltip,ResponsiveContainer} from 'recharts';
import './App.css';

// ── Constants ────────────────────────────────────────────────
const USD_INR=83.5;
const BASE='http://localhost:5000';
const fINR=(n,s=false)=>(s&&n>0?'+':'')+' ₹'+Math.abs(Math.round(n||0)).toLocaleString('en-IN');
const nowT=()=>new Date().toTimeString().slice(0,8);
const TABS=['Dashboard','Live Signals','Strategy','Journal','Checklist','Calculator','Positions','Settings','Guide'];
const PAIRS=['XAUUSD','GBPUSD','EURUSD','USDJPY'];
const PAIR_LABEL={'XAUUSD':'Gold XAUUSD','GBPUSD':'GBP/USD','EURUSD':'EUR/USD','USDJPY':'USD/JPY'};
const SETUPS=['Liq sweep + OB','FVG fill','CHoCH + FVG','OB tap','OB + BOS','HTF OB + FVG'];

// ── API ──────────────────────────────────────────────────────
const api={
  get:  url=>fetch(BASE+url).then(r=>r.json()).catch(()=>({})),
  post: (url,d)=>fetch(BASE+url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)}).then(r=>r.json()).catch(()=>({})),
  del:  url=>fetch(BASE+url,{method:'DELETE'}).then(r=>r.json()).catch(()=>({})),
};

// ── Sessions component ────────────────────────────────────────
function Sessions(){
  const m=new Date().getUTCHours()*60+new Date().getUTCMinutes();
  const sess=[
    {n:'London open',ist:'1:30–5:30 PM',s:480,e:720},
    {n:'NY open',ist:'6:30–9:30 PM',s:780,e:960},
    {n:'Overlap',ist:'6:30–8:00 PM',s:780,e:840},
    {n:'Asian (JPY)',ist:'5:30–11:00 AM',s:0,e:330},
  ];
  return sess.map((s,i)=>{
    const act=m>=s.s&&m<s.e;
    const c=act?'var(--green)':'var(--t3)';
    return(<div key={i} className="sess-row">
      <div className="sdot" style={{background:c,boxShadow:act?`0 0 5px ${c}`:'none'}}/>
      <span style={{fontSize:10,fontWeight:600,minWidth:95,color:act?'var(--t1)':'var(--t2)'}}>{s.n}</span>
      <span style={{fontSize:10,color:'var(--t3)',flex:1}}>{s.ist}</span>
      <span style={{fontSize:9,fontWeight:700,padding:'2px 7px',borderRadius:20,background:act?'var(--gdim)':'var(--s2)',color:act?'var(--green)':'var(--t3)'}}>{act?'ACTIVE':'CLOSED'}</span>
    </div>);
  });
}

// ── Sidebar ───────────────────────────────────────────────────
function Sidebar({bs,onStart,onStop,loading,cfg,setCfg,onSave,mt5Ok,tgOk,onTestMT5,onTestTg,tm5,ttg}){
  return(
  <div className="sidebar"><div className="sb-inner">

    {/* MT5 */}
    <div className="sb-sec">
      <div className="sb-hd">MT5 Connection</div>
      <div className="conn-row">
        <div className="cdot" style={{background:mt5Ok?'var(--green)':'var(--t3)',boxShadow:mt5Ok?'0 0 5px var(--green)':'none'}}/>
        <span className="clbl" style={{color:mt5Ok?'var(--green)':'var(--t3)'}}>{mt5Ok?'Connected — Demo':'Not connected'}</span>
      </div>
      <div className="field"><label>Account number</label>
        <input value={cfg.mt5_login||''} onChange={e=>setCfg(p=>({...p,mt5_login:e.target.value}))} placeholder="108250997" type="number"/>
      </div>
      <div className="field"><label>Password</label>
        <input value={cfg.mt5_password||''} onChange={e=>setCfg(p=>({...p,mt5_password:e.target.value}))} type="password" placeholder="MT5 password"/>
      </div>
      <div className="field"><label>Broker server</label>
        <select value={cfg.mt5_server||'MetaQuotes-Demo'} onChange={e=>setCfg(p=>({...p,mt5_server:e.target.value}))}>
          <option>MetaQuotes-Demo</option><option>Exness-MT5Trial</option>
          <option>ICMarketsSC-Demo</option><option>XMGlobal-Demo</option><option>Alpari-Demo</option>
        </select>
      </div>
      <div className="field"><label>Gold symbol name</label>
        <select value={cfg.mt5_symbol||'XAUUSD'} onChange={e=>setCfg(p=>({...p,mt5_symbol:e.target.value}))}>
          <option>XAUUSD</option><option>XAU/USD</option><option>XAUUSDm</option><option>GOLD</option>
        </select>
      </div>
      <button className="btn btn-blue" style={{width:'100%',marginBottom:6}} onClick={onTestMT5} disabled={tm5}>
        {tm5?'Testing...':'Test MT5 connection'}
      </button>
    </div>

    {/* Pairs */}
    <div className="sb-sec">
      <div className="sb-hd">Active pairs</div>
      {PAIRS.map(p=>(
        <div key={p} className="toggle-row">
          <span className="toggle-lbl">{PAIR_LABEL[p]}</span>
          <button className={`tog ${cfg.pairs?.[p]?'on':''}`} onClick={()=>setCfg(pv=>({...pv,pairs:{...pv.pairs,[p]:!pv.pairs?.[p]}}))}/>
        </div>
      ))}
    </div>

    {/* Telegram */}
    <div className="sb-sec">
      <div className="sb-hd">Telegram alerts</div>
      <div className="conn-row">
        <div className="cdot" style={{background:tgOk?'var(--green)':'var(--t3)',boxShadow:tgOk?'0 0 5px var(--green)':'none'}}/>
        <span className="clbl" style={{color:tgOk?'var(--green)':'var(--t3)'}}>{tgOk?'Connected':'Not configured'}</span>
      </div>
      <div className="field"><label>Bot token (from @BotFather)</label>
        <input value={cfg.tg_token||''} onChange={e=>setCfg(p=>({...p,tg_token:e.target.value}))} type="password" placeholder="7123456789:AAF..."/>
      </div>
      <div className="field"><label>Chat ID (from @userinfobot)</label>
        <input value={cfg.tg_chat_id||''} onChange={e=>setCfg(p=>({...p,tg_chat_id:e.target.value}))} placeholder="8283638918"/>
      </div>
      <button className="btn btn-blue" style={{width:'100%',marginBottom:6}} onClick={onTestTg} disabled={ttg}>
        {ttg?'Sending...':'Test Telegram'}
      </button>
    </div>

    {/* Risk */}
    <div className="sb-sec">
      <div className="sb-hd">Risk settings</div>
      <div style={{display:'flex',justifyContent:'space-between',marginBottom:3}}>
        <span style={{fontSize:9,fontWeight:700,textTransform:'uppercase',letterSpacing:'.05em',color:'var(--t3)'}}>Risk / trade</span>
        <span style={{fontSize:11,fontWeight:700,color:'var(--green)'}}>{cfg.risk_pct||1}%</span>
      </div>
      <input type="range" min="0.5" max="3" step="0.5" value={cfg.risk_pct||1} onChange={e=>setCfg(p=>({...p,risk_pct:+e.target.value}))} style={{width:'100%',accentColor:'var(--green)',marginBottom:8}}/>
      <div className="field"><label>Account balance (₹)</label>
        <input type="number" value={cfg.account_balance_inr||100000} onChange={e=>setCfg(p=>({...p,account_balance_inr:+e.target.value}))}/>
      </div>
      <div className="field"><label>Max trades / day</label>
        <select value={cfg.max_trades||3} onChange={e=>setCfg(p=>({...p,max_trades:+e.target.value}))}>
          {[1,2,3,4,5].map(n=><option key={n}>{n}</option>)}
        </select>
      </div>
      <div className="field"><label>Daily loss limit</label>
        <select value={cfg.daily_limit||3} onChange={e=>setCfg(p=>({...p,daily_limit:+e.target.value}))}>
          {[2,3,5].map(n=><option key={n} value={n}>{n}%</option>)}
        </select>
      </div>
      <div className="field"><label>Min R:R ratio</label>
        <select value={cfg.min_rr||2} onChange={e=>setCfg(p=>({...p,min_rr:+e.target.value}))}>
          <option value={2}>1 : 2</option><option value={2.5}>1 : 2.5</option><option value={3}>1 : 3</option>
        </select>
      </div>
      <div className="field"><label>Partial close at 1:1</label>
        <select value={cfg.partial_close||50} onChange={e=>setCfg(p=>({...p,partial_close:+e.target.value}))}>
          <option value={50}>50% (recommended)</option><option value={0}>Disabled</option><option value={33}>33%</option>
        </select>
      </div>
    </div>

    {/* Bot control */}
    <div className="sb-sec">
      <div className="sb-hd">Bot control</div>
      <div className="field"><label>Scan interval</label>
        <select value={cfg.scan_interval||30} onChange={e=>setCfg(p=>({...p,scan_interval:+e.target.value}))}>
          <option value={15}>15 seconds</option><option value={30}>30 seconds</option><option value={60}>60 seconds</option>
        </select>
      </div>
      <div className="field"><label>Session filter</label>
        <select value={cfg.session_filter||'both'} onChange={e=>setCfg(p=>({...p,session_filter:e.target.value}))}>
          <option value="both">London + NY</option><option value="london">London only</option>
          <option value="ny">NY only</option><option value="all">All sessions</option>
        </select>
      </div>
      <button className="btn btn-blue" style={{width:'100%',marginBottom:6}} onClick={onSave}>Save settings</button>
      <button className="btn btn-green" style={{width:'100%',marginBottom:6}} onClick={onStart} disabled={bs.running||loading||!mt5Ok}>
        {loading?'Starting...':'▶ Start bot'}
      </button>
      <button className="btn btn-red" style={{width:'100%'}} onClick={onStop} disabled={!bs.running||loading}>■ Stop bot</button>
      {!mt5Ok&&<div style={{marginTop:6,fontSize:10,color:'var(--red)',textAlign:'center'}}>Connect MT5 first</div>}
    </div>

  </div></div>);
}

// ── Page: Dashboard ───────────────────────────────────────────
function PageDashboard({dash,bs,trades}){
  const d=dash||{}, prices=bs.last_price||{}, checks=bs.last_checks||{};
  const acct=d.account||bs.account||{};
  const passed=Object.values(checks).filter(Boolean).length;
  const eqData=(d.equity_curve||[]).map((v,i)=>({t:i===0?'Start':'T'+i,v:Math.round(v)}));
  const checkLbl={bias:'HTF bias (Daily+H4)',zone:'Premium/discount zone',sweep:'Liquidity sweep',ob:'Order Block / FVG',ltf:'LTF CHoCH / BOS',sess:'Active session'};
  const checkSt={bias:checks.bias?'Bearish ✓':'Not clear',zone:checks.zone?'In zone ✓':'Not in zone',sweep:checks.sweep?'Sweep ✓':'No sweep',ob:checks.ob?'OB found ✓':'No OB/FVG',ltf:checks.ltf?'CHoCH ✓':'No confirm',sess:checks.sess?'Active ✓':'Closed'};
  return(<div>
    {/* Price ticker + MT5 account */}
    <div style={{display:'flex',gap:8,marginBottom:12,flexWrap:'wrap'}}>
      {Object.entries(prices).map(([sym,p])=>(
        <div key={sym} style={{background:'var(--s2)',border:'.5px solid var(--b1)',borderRadius:'var(--rs)',padding:'6px 12px',minWidth:100}}>
          <div style={{fontSize:9,color:'var(--t3)',textTransform:'uppercase',letterSpacing:'.04em',marginBottom:2}}>{sym}</div>
          <div style={{fontSize:13,fontWeight:700,color:'var(--amber)',fontVariantNumeric:'tabular-nums'}}>${p>100?Number(p).toFixed(2):Number(p).toFixed(5)}</div>
        </div>
      ))}
      {acct.balance>0&&(<>
        <div style={{background:'var(--gdim)',border:'.5px solid var(--gbrd)',borderRadius:'var(--rs)',padding:'6px 12px'}}>
          <div style={{fontSize:9,color:'var(--green)',textTransform:'uppercase',letterSpacing:'.04em',marginBottom:2}}>MT5 Balance</div>
          <div style={{fontSize:13,fontWeight:700,color:'var(--green)'}}>${acct.balance?.toFixed(2)}</div>
        </div>
        <div style={{background:(acct.profit||0)>=0?'var(--gdim)':'var(--rdim)',border:`.5px solid ${(acct.profit||0)>=0?'var(--gbrd)':'var(--rbrd)'}`,borderRadius:'var(--rs)',padding:'6px 12px'}}>
          <div style={{fontSize:9,color:(acct.profit||0)>=0?'var(--green)':'var(--red)',textTransform:'uppercase',letterSpacing:'.04em',marginBottom:2}}>Open P&L</div>
          <div style={{fontSize:13,fontWeight:700,color:(acct.profit||0)>=0?'var(--green)':'var(--red)'}}>{(acct.profit||0)>=0?'+':''} ${acct.profit?.toFixed(2)} / {fINR((acct.profit||0)*USD_INR,true)}</div>
        </div>
      </>)}
    </div>
    {/* Stats */}
    <div className="stats">
      <div className="stat"><div className="stat-l">Equity</div><div className="stat-v b">{fINR(d.equity||100000)}</div><div className="stat-s">Demo</div></div>
      <div className="stat"><div className="stat-l">Total P&L</div><div className={`stat-v ${(d.total_pnl||0)>=0?'g':'r'}`}>{fINR(d.total_pnl,true)}</div><div className="stat-s">{(d.total_pnl_pct||0).toFixed(1)}%</div></div>
      <div className="stat"><div className="stat-l">Win rate</div><div className={`stat-v ${(d.win_rate||0)>=50?'g':'a'}`}>{d.win_rate!=null?d.win_rate+'%':'—'}</div><div className="stat-s">{d.wins||0}W / {d.losses||0}L</div></div>
      <div className="stat"><div className="stat-l">Profit factor</div><div className={`stat-v ${(d.profit_factor||0)>=1.5?'g':'a'}`}>{d.profit_factor||'—'}</div><div className="stat-s">Target 1.5+</div></div>
      <div className="stat"><div className="stat-l">Total trades</div><div className="stat-v w">{d.total_trades||0}</div><div className="stat-s">Bot + manual</div></div>
      <div className="stat"><div className="stat-l">Signals taken</div><div className="stat-v g">{bs.signals_taken||0}</div><div className="stat-s">of {bs.signals_total||0}</div></div>
      <div className="stat"><div className="stat-l">Scan count</div><div className="stat-v w">{bs.scan_count||0}</div><div className="stat-s">Every 30s</div></div>
      <div className="stat"><div className="stat-l">Daily trades</div><div className="stat-v w">{bs.daily_trades||0}</div><div className="stat-s">of {3} max</div></div>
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
        <div className="card-hd">Sessions (IST)</div>
        <Sessions/>
        <div style={{marginTop:10,padding:'8px 10px',background:'var(--s2)',borderRadius:'var(--rs)'}}>
          <div style={{fontSize:9,color:'var(--t3)',textTransform:'uppercase',letterSpacing:'.05em',marginBottom:4}}>Daily bias</div>
          <div style={{fontSize:12,fontWeight:700,color:'var(--red)'}}>BEARISH — Daily + H4 aligned</div>
          <div style={{fontSize:10,color:'var(--t2)',marginTop:3}}>Only SHORT setups accepted</div>
        </div>
      </div>
    </div>
    <div className="g2">
      <div className="card">
        <div className="card-hd">Real-time scan — {passed}/6</div>
        {Object.entries(checkLbl).map(([k,lbl])=>(
          <div key={k} style={{display:'flex',alignItems:'center',padding:'6px 0',borderBottom:'.5px solid var(--b1)'}}>
            <span style={{fontSize:13,marginRight:8}}>{checks[k]?'✅':'❌'}</span>
            <span style={{flex:1,fontSize:11,color:'var(--t1)'}}>{lbl}</span>
            <span style={{fontSize:10,fontWeight:700,color:checks[k]?'var(--green)':'var(--red)'}}>{checkSt[k]}</span>
          </div>
        ))}
        <div className="prog"><div className="prog-fill" style={{width:`${passed/6*100}%`}}/></div>
        <div style={{fontSize:11,fontWeight:700,textAlign:'center',padding:'7px',borderRadius:'var(--rs)',marginTop:4,background:passed===6?'var(--gdim)':passed>=5?'var(--adim)':'var(--s2)',color:passed===6?'var(--green)':passed>=5?'var(--amber)':'var(--t3)'}}>
          {passed===6?'✅ SIGNAL — placing real MT5 trade':passed>=5?`${passed}/6 — almost ready`:`${passed}/6 — ${bs.last_skip||'waiting'}`}
        </div>
      </div>
      <div className="card">
        <div className="card-hd">Bot status</div>
        <div style={{fontSize:11,color:'var(--t2)',lineHeight:2}}>
          <div>Status: <b style={{color:bs.running?'var(--green)':'var(--red)'}}>{bs.running?'Running — real MT5 data':'Stopped'}</b></div>
          <div>Last scan: <b style={{color:'var(--t1)'}}>{bs.last_scan||'—'}</b></div>
          <div>MT5 balance: <b style={{color:'var(--green)'}}>${acct.balance?.toFixed(2)||'—'}</b></div>
          <div>MT5 equity: <b style={{color:'var(--green)'}}>${acct.equity?.toFixed(2)||'—'}</b></div>
          <div>Open P&L: <b style={{color:(acct.profit||0)>=0?'var(--green)':'var(--red)'}}>${acct.profit?.toFixed(2)||'0.00'}</b></div>
          <div>Signals: <b style={{color:'var(--green)'}}>{bs.signals_taken||0} taken</b> / <b style={{color:'var(--amber)'}}>{bs.signals_skipped||0} skipped</b></div>
          <div>Skip reason: <b style={{color:'var(--t1)'}}>{bs.last_skip||'—'}</b></div>
        </div>
      </div>
    </div>
    {/* Open positions */}
    {(bs.open_positions||[]).length>0&&(
      <div className="card">
        <div className="card-hd">Open positions (MT5 real)</div>
        <div style={{overflowX:'auto'}}>
          <table className="tbl">
            <thead><tr><th>Ticket</th><th>Symbol</th><th>Type</th><th>Vol</th><th>Open</th><th>Current</th><th>SL</th><th>TP</th><th>P&L $</th><th>P&L ₹</th></tr></thead>
            <tbody>{(bs.open_positions||[]).map(p=>(
              <tr key={p.ticket}>
                <td style={{color:'var(--t3)',fontFamily:'monospace'}}>#{p.ticket}</td>
                <td><span className="badge bb">{p.symbol}</span></td>
                <td><span className={`badge ${p.type==='BUY'?'bg':'br'}`}>{p.type}</span></td>
                <td>{p.volume}</td>
                <td style={{fontFamily:'monospace'}}>${p.open?.toFixed(5)}</td>
                <td style={{fontFamily:'monospace',color:'var(--amber)'}}>${p.current?.toFixed(5)}</td>
                <td style={{color:'var(--red)',fontFamily:'monospace'}}>${p.sl?.toFixed(5)}</td>
                <td style={{color:'var(--green)',fontFamily:'monospace'}}>${p.tp?.toFixed(5)}</td>
                <td style={{fontWeight:700,color:p.profit>=0?'var(--green)':'var(--red)'}}>{p.profit>=0?'+':''}${p.profit?.toFixed(2)}</td>
                <td style={{fontWeight:700,color:p.profit>=0?'var(--green)':'var(--red)'}}>{fINR((p.profit||0)*USD_INR,true)}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </div>
    )}
    {/* Recent alerts */}
    <div className="card">
      <div className="card-hd">Recent activity</div>
      <div className="log-box">
        {(bs.alerts||[]).length===0&&<span style={{color:'var(--t3)'}}>No activity yet</span>}
        {[...(bs.alerts||[])].reverse().slice(0,30).map((a,i)=>(
          <div key={i} style={{color:a.type==='trade'?'var(--green)':a.type==='error'?'var(--red)':a.type==='warn'?'var(--amber)':'var(--t2)'}}>
            [{a.time}] {a.msg}
          </div>
        ))}
      </div>
    </div>
  </div>);
}

// ── Page: Live Signals ────────────────────────────────────────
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
      <div className="card-hd">Signal feed — real SMC on MT5 candles</div>
      <div className="sig-feed">
        {recent.length===0&&<div style={{padding:24,textAlign:'center',color:'var(--t3)',fontSize:12}}>Start bot → signals appear here when SMC conditions met on real candles</div>}
        {recent.map((t,i)=>{
          const buy=t.direction==='LONG'||t.direction==='buy';
          return(<div key={i} className="sig-item">
            <div style={{width:26,height:26,borderRadius:6,display:'flex',alignItems:'center',justifyContent:'center',fontSize:11,fontWeight:700,flexShrink:0,background:buy?'var(--gdim)':'var(--rdim)',border:`1px solid ${buy?'var(--gbrd)':'var(--rbrd)'}`,color:buy?'var(--green)':'var(--red)'}}>{buy?'↑':'↓'}</div>
            <div style={{flex:1}}>
              <div style={{fontSize:11,fontWeight:700,color:buy?'var(--green)':'var(--red)'}}>{t.direction} — {t.symbol}</div>
              <div style={{fontSize:10,color:'var(--t2)',marginTop:1}}>{t.setup} | ${t.entry} | SL ${t.sl} | TP ${t.tp} | {t.confluences} conf | 1:{t.rr}</div>
              <div style={{fontSize:10,marginTop:2,color:t.result==='win'?'var(--green)':t.result==='loss'?'var(--red)':t.result==='open'?'var(--amber)':'var(--t3)'}}>
                {t.result==='open'?`🔄 OPEN — Risk ₹${(t.risk_inr||0).toLocaleString('en-IN')} | Target +₹${(t.tp_inr||0).toLocaleString('en-IN')}`:t.result==='win'?`✅ WIN ${fINR(t.pnl_inr||0,true)}`:t.result==='loss'?`❌ LOSS ${fINR(t.pnl_inr||0,true)}`:''}
              </div>
            </div>
            <div style={{fontSize:9,color:'var(--t3)',whiteSpace:'nowrap',paddingTop:2}}>{t.time}</div>
          </div>);
        })}
      </div>
    </div>
    <div className="g2">
      {PAIRS.map(sym=>{
        const pt=(trades||[]).filter(t=>t.symbol===sym||t.symbol===sym.replace('/',''));
        const pw=pt.filter(t=>t.result==='win');
        const wr=pt.length>0?Math.round(pw.length/pt.length*100):null;
        const pnl=pt.reduce((a,t)=>a+(t.pnl_inr||0),0);
        return(<div key={sym} className="card">
          <div className="card-hd">{PAIR_LABEL[sym]}</div>
          <div style={{display:'flex',justifyContent:'space-between',fontSize:12,padding:'4px 0',borderBottom:'.5px solid var(--b1)'}}><span style={{color:'var(--t2)'}}>Trades</span><b>{pt.length}</b></div>
          <div style={{display:'flex',justifyContent:'space-between',fontSize:12,padding:'4px 0',borderBottom:'.5px solid var(--b1)'}}><span style={{color:'var(--t2)'}}>Win rate</span><b style={{color:wr>=50?'var(--green)':'var(--amber)'}}>{wr!=null?wr+'%':'—'}</b></div>
          <div style={{display:'flex',justifyContent:'space-between',fontSize:12,padding:'4px 0'}}><span style={{color:'var(--t2)'}}>P&L</span><b style={{color:pnl>=0?'var(--green)':'var(--red)'}}>{fINR(pnl,true)}</b></div>
        </div>);
      })}
    </div>
  </div>);
}

// ── Page: Strategy ────────────────────────────────────────────
function PageStrategy({strat,setStrat,onSaveStrat}){
  const tog=k=>setStrat(p=>({...p,[k]:!p[k]}));
  const groups=[
    {t:'1. HTF Bias',rules:[{k:'USE_DAILY_BIAS',l:'Daily trend required'},{k:'USE_H4_BIAS',l:'H4 must agree with Daily'},{k:'SKIP_RANGING',l:'Skip choppy/ranging markets'}]},
    {t:'2. Premium/Discount zone',rules:[{k:'USE_ZONE_FILTER',l:'Only buy discount / sell premium'}]},
    {t:'3. Liquidity sweep',rules:[{k:'USE_SWEEP',l:'Require liquidity sweep before entry'},{k:'EQUAL_HIGHS_LOWS',l:'Detect equal highs/lows (stop clusters)'}]},
    {t:'4. Order Block + FVG',rules:[{k:'USE_OB',l:'Detect Order Blocks on H1'},{k:'USE_FVG',l:'Detect Fair Value Gaps'},{k:'REQUIRE_BOTH',l:'Require BOTH OB + FVG (stricter)'}]},
    {t:'5. LTF Confirmation',rules:[{k:'USE_CHOCH',l:'Require CHoCH on M15'},{k:'USE_BOS',l:'Accept BOS as confirmation'}]},
    {t:'6. Confluences',rules:[{k:'USE_FIBONACCI',l:'Fibonacci 38/50/62/70% levels'},{k:'USE_ROUND_NUMBERS',l:'Round number confluence'}]},
    {t:'7. Sessions',rules:[{k:'LONDON',l:'London open (1:30–5:30 PM IST)'},{k:'NY',l:'New York open (6:30–9:30 PM IST)'},{k:'BLOCK_ASIAN',l:'Block Asian session (gold/EUR/GBP)'}]},
  ];
  const totalOn=Object.values(strat).filter(v=>v===true).length;
  return(<div>
    <div className="alert-box alert-green"><b>{totalOn} rules active</b> — {totalOn>=12?'✅ Full profitable trader setup':totalOn>=8?'Good setup — add more rules':'Minimum rules — add more for higher win rate'}</div>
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
        <div className="card-hd">Thresholds</div>
        <div className="field"><label>Min confluences to trade</label>
          <select value={strat.MIN_CONFLUENCES||3} onChange={e=>setStrat(p=>({...p,MIN_CONFLUENCES:+e.target.value}))}>
            <option value={2}>2</option><option value={3}>3 (recommended)</option><option value={4}>4 (strict)</option>
          </select>
        </div>
        <div className="field"><label>High confidence count (use 1:3 RR)</label>
          <select value={strat.HIGH_CONF_COUNT||4} onChange={e=>setStrat(p=>({...p,HIGH_CONF_COUNT:+e.target.value}))}>
            <option value={3}>3+</option><option value={4}>4+ (recommended)</option><option value={5}>5+</option>
          </select>
        </div>
        <div className="field"><label>LTF timeframe for CHoCH/BOS</label>
          <select value={strat.LTF_TF||'M15'} onChange={e=>setStrat(p=>({...p,LTF_TF:e.target.value}))}>
            <option value="M5">M5 (more signals)</option><option value="M15">M15 (recommended)</option><option value="M30">M30 (cleaner)</option>
          </select>
        </div>
        <div className="field"><label>Sweep wick ratio (%)</label>
          <select value={(strat.WICK_RATIO||0.6)*100} onChange={e=>setStrat(p=>({...p,WICK_RATIO:+e.target.value/100}))}>
            <option value={50}>50% (more signals)</option><option value={60}>60% (recommended)</option><option value={70}>70% (strict)</option>
          </select>
        </div>
        <div className="field"><label>Zone midpoint (%)</label>
          <select value={strat.ZONE_MIDPOINT||50} onChange={e=>setStrat(p=>({...p,ZONE_MIDPOINT:+e.target.value}))}>
            <option value={50}>50% (standard)</option><option value={62}>62% (Fibonacci)</option><option value={70}>70% (conservative)</option>
          </select>
        </div>
        <div className="field"><label>OB min move (pips)</label>
          <select value={strat.OB_MIN_MOVE||15} onChange={e=>setStrat(p=>({...p,OB_MIN_MOVE:+e.target.value}))}>
            <option value={10}>10 pips</option><option value={15}>15 pips (recommended)</option><option value={20}>20 pips</option>
          </select>
        </div>
      </div>
    </div>
    <button className="btn btn-green" onClick={onSaveStrat}>Save strategy to bot</button>
  </div>);
}

// ── Page: Journal ─────────────────────────────────────────────
function PageJournal({trades,onAdd,onDelete}){
  const [form,setForm]=useState({date:new Date().toISOString().slice(0,10),symbol:'XAUUSD',setup:SETUPS[0],direction:'SHORT',entry:'',sl:'',tp:'',lot:'0.01',rr:'2',result:'win',pnl_inr:'',notes:''});
  const submit=async()=>{
    if(!form.entry||!form.sl||!form.tp){toast.error('Fill entry, SL and TP');return;}
    await onAdd({...form,time:nowT(),checklist:'6/6',session:'Manual',source:'manual'});
    setForm(p=>({...p,entry:'',sl:'',tp:'',pnl_inr:'',notes:''}));
    toast.success('Trade saved');
  };
  const totalPnL=(trades||[]).reduce((a,t)=>a+(t.pnl_inr||0),0);
  const wins=(trades||[]).filter(t=>t.result==='win').length;
  const losses=(trades||[]).filter(t=>t.result==='loss').length;
  const wr=wins+losses>0?Math.round(wins/(wins+losses)*100):null;
  return(<div>
    <div className="stats">
      <div className="stat"><div className="stat-l">Total trades</div><div className="stat-v w">{(trades||[]).length}</div></div>
      <div className="stat"><div className="stat-l">Wins</div><div className="stat-v g">{wins}</div></div>
      <div className="stat"><div className="stat-l">Losses</div><div className="stat-v r">{losses}</div></div>
      <div className="stat"><div className="stat-l">Win rate</div><div className={`stat-v ${(wr||0)>=50?'g':'a'}`}>{wr!=null?wr+'%':'—'}</div></div>
      <div className="stat"><div className="stat-l">Total P&L</div><div className={`stat-v ${totalPnL>=0?'g':'r'}`}>{fINR(totalPnL,true)}</div></div>
    </div>
    <div className="card">
      <div className="card-hd">Log manual trade</div>
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(130px,1fr))',gap:8,marginBottom:10}}>
        <div className="field"><label>Date</label><input type="date" value={form.date} onChange={e=>setForm(p=>({...p,date:e.target.value}))}/></div>
        <div className="field"><label>Symbol</label><select value={form.symbol} onChange={e=>setForm(p=>({...p,symbol:e.target.value}))}>{PAIRS.map(p=><option key={p}>{p}</option>)}</select></div>
        <div className="field"><label>Setup</label><select value={form.setup} onChange={e=>setForm(p=>({...p,setup:e.target.value}))}>{SETUPS.map(s=><option key={s}>{s}</option>)}</select></div>
        <div className="field"><label>Direction</label><select value={form.direction} onChange={e=>setForm(p=>({...p,direction:e.target.value}))}><option>LONG</option><option>SHORT</option></select></div>
        <div className="field"><label>Entry ($)</label><input type="number" value={form.entry} onChange={e=>setForm(p=>({...p,entry:e.target.value}))} placeholder="3321.41"/></div>
        <div className="field"><label>SL ($)</label><input type="number" value={form.sl} onChange={e=>setForm(p=>({...p,sl:e.target.value}))} placeholder="3340.00"/></div>
        <div className="field"><label>TP ($)</label><input type="number" value={form.tp} onChange={e=>setForm(p=>({...p,tp:e.target.value}))} placeholder="3285.00"/></div>
        <div className="field"><label>Lot size</label><input type="number" value={form.lot} onChange={e=>setForm(p=>({...p,lot:e.target.value}))} step="0.01"/></div>
        <div className="field"><label>R:R</label><input type="number" value={form.rr} onChange={e=>setForm(p=>({...p,rr:e.target.value}))} step="0.5"/></div>
        <div className="field"><label>Result</label><select value={form.result} onChange={e=>setForm(p=>({...p,result:e.target.value}))}><option value="win">Win</option><option value="loss">Loss</option><option value="be">Breakeven</option><option value="open">Open</option></select></div>
        <div className="field"><label>P&L (₹)</label><input type="number" value={form.pnl_inr} onChange={e=>setForm(p=>({...p,pnl_inr:e.target.value}))} placeholder="+2000 or -1000"/></div>
      </div>
      <div className="field"><label>Notes</label><textarea value={form.notes} onChange={e=>setForm(p=>({...p,notes:e.target.value}))} rows={2} placeholder="What you saw, why you entered..."/></div>
      <div style={{display:'flex',gap:8,marginTop:8}}>
        <button className="btn btn-green" onClick={submit}>Save trade</button>
        <button className="btn btn-ghost" onClick={()=>window.open(BASE+'/api/trades/export','_blank')}>Export CSV</button>
      </div>
    </div>
    <div className="card">
      <div className="card-hd">All trades — {(trades||[]).length} total</div>
      <div style={{overflowX:'auto'}}>
        <table className="tbl">
          <thead><tr><th>#</th><th>Date</th><th>Symbol</th><th>Setup</th><th>Dir</th><th>Entry</th><th>SL</th><th>TP</th><th>Lot</th><th>RR</th><th>Result</th><th>P&L ₹</th><th>Risk ₹</th><th>Source</th><th>Ticket</th><th/></tr></thead>
          <tbody>
            {(trades||[]).length===0&&<tr><td colSpan={16} style={{textAlign:'center',color:'var(--t3)',padding:24}}>No trades yet — bot auto-logs real MT5 trades here</td></tr>}
            {[...(trades||[])].reverse().map((t,i)=>(
              <tr key={t.id||i}>
                <td style={{color:'var(--t3)'}}>{(trades?.length||0)-i}</td>
                <td style={{whiteSpace:'nowrap',fontSize:10}}>{t.date}</td>
                <td><span className="badge bb">{t.symbol}</span></td>
                <td style={{fontSize:10,maxWidth:110,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{t.setup}</td>
                <td><span className={`badge ${t.direction==='LONG'||t.direction==='buy'?'bg':'br'}`}>{t.direction}</span></td>
                <td style={{fontFamily:'monospace',fontSize:10}}>${t.entry}</td>
                <td style={{color:'var(--red)',fontFamily:'monospace',fontSize:10}}>${t.sl}</td>
                <td style={{color:'var(--green)',fontFamily:'monospace',fontSize:10}}>${t.tp}</td>
                <td>{t.lot}</td>
                <td style={{color:'var(--amber)',fontWeight:700}}>1:{t.rr}</td>
                <td><span className={`badge ${t.result==='win'?'bg':t.result==='loss'?'br':t.result==='be'?'ba':t.result==='open'?'bc':'bg'}`}>{t.result?.toUpperCase()}</span></td>
                <td style={{fontWeight:700,color:(t.pnl_inr||0)>=0?'var(--green)':'var(--red)'}}>{fINR(t.pnl_inr||0,true)}</td>
                <td style={{color:'var(--red)',fontSize:10}}>{t.risk_inr?fINR(t.risk_inr):'—'}</td>
                <td><span className={`badge ${t.source==='bot'?'bb':'ba'}`}>{t.source}</span></td>
                <td style={{color:'var(--t3)',fontFamily:'monospace',fontSize:10}}>{t.ticket?'#'+t.ticket:'—'}</td>
                <td><span style={{color:'var(--red)',cursor:'pointer',fontSize:11}} onClick={()=>onDelete(t.id)}>✕</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  </div>);
}

// ── Page: Checklist ───────────────────────────────────────────
function PageChecklist(){
  const CHECKS=[
    {t:'1. HTF bias (Daily + H4)',s:'Both Daily and H4 must show same direction. Daily bearish = SHORT only. Never fight this.'},
    {t:'2. Price in discount or premium',s:'Draw Fib on last swing. Buy below 50% (discount). Sell above 50% (premium). Eliminates 40% of bad trades.'},
    {t:'3. Liquidity sweep on H1',s:'Price wicked above swing high (for short) or below swing low (for long) then closed back. 60%+ wick ratio required.'},
    {t:'4. Order Block or FVG at entry',s:'OB = last opposing candle before 15-pip move. FVG = 3-candle gap. Price must tap this zone.'},
    {t:'5. LTF CHoCH or BOS on M15',s:'After price taps OB/FVG, M15 must break structure in your direction. This is your actual entry trigger.'},
    {t:'6. Active session',s:'London 1:30–5:30 PM IST | NY 6:30–9:30 PM IST. Never trade gold in Asian session.'},
  ];
  const [ck,setCk]=useState(Array(6).fill(false));
  const tog=i=>setCk(p=>{const n=[...p];n[i]=!n[i];return n;});
  const count=ck.filter(Boolean).length;
  const [bal,setBal]=useState(100000);
  const [risk,setRisk]=useState(1);
  const [sl,setSl]=useState(20);
  const [rr,setRr]=useState(2);
  const riskINR=bal*(risk/100); const lot=Math.max(0.01,Math.floor(riskINR/USD_INR/sl*100)/100);
  return(<div className="g2">
    <div className="card">
      <div className="card-hd">Pre-trade checklist</div>
      {CHECKS.map((c,i)=>(
        <div key={i} className="chk-row" onClick={()=>tog(i)}>
          <span style={{fontSize:14,marginTop:1}}>{ck[i]?'✅':'⬜'}</span>
          <div><div style={{fontSize:11,fontWeight:600,color:'var(--t1)'}}>{c.t}</div><div style={{fontSize:10,color:'var(--t3)',marginTop:1,lineHeight:1.4}}>{c.s}</div></div>
        </div>
      ))}
      <div className="prog"><div className="prog-fill" style={{width:`${count/6*100}%`}}/></div>
      <div style={{fontSize:11,fontWeight:700,textAlign:'center',padding:'8px',borderRadius:'var(--rs)',marginTop:4,background:count===6?'var(--gdim)':count>=5?'var(--adim)':'var(--s2)',color:count===6?'var(--green)':count>=5?'var(--amber)':'var(--t3)'}}>
        {count===6?'✅ Enter the trade':count>=5?'5/6 — Marginal, be very careful':`${count}/6 — Skip this trade`}
      </div>
      <button className="btn btn-ghost" style={{width:'100%',marginTop:8}} onClick={()=>setCk(Array(6).fill(false))}>Reset</button>
    </div>
    <div className="card">
      <div className="card-hd">Position size calculator (XAU/USD)</div>
      <div className="field"><label>Balance (₹)</label><input type="number" value={bal} onChange={e=>setBal(+e.target.value)}/></div>
      <div className="field"><label>Risk % per trade</label><input type="number" value={risk} onChange={e=>setRisk(+e.target.value)} step="0.5"/></div>
      <div className="field"><label>SL (pips)</label><input type="number" value={sl} onChange={e=>setSl(+e.target.value)}/></div>
      <div className="field"><label>R:R ratio</label><input type="number" value={rr} onChange={e=>setRr(+e.target.value)} step="0.5"/></div>
      <div style={{background:'var(--s2)',border:'.5px solid var(--b1)',borderRadius:'var(--rs)',padding:12,marginTop:6}}>
        {[['Risk (₹)',fINR(riskINR),'var(--red)'],['Risk ($)','$'+(riskINR/USD_INR).toFixed(2),'var(--red)'],['Lot size',lot.toFixed(2)+' lots','var(--amber)'],['TP pips',(sl*rr)+' pips','var(--green)'],['Profit (₹)',fINR(riskINR*rr),'var(--green)']].map(([l,v,c])=>(
          <div key={l} style={{display:'flex',justifyContent:'space-between',padding:'5px 0',borderBottom:'.5px solid var(--b1)',fontSize:12}}>
            <span style={{color:'var(--t2)'}}>{l}</span><b style={{color:c}}>{v}</b>
          </div>
        ))}
      </div>
      <div className="alert-box alert-amber" style={{marginTop:8,marginBottom:0}}>XAU/USD: $1 per pip per 0.01 lot. Verify with your broker.</div>
    </div>
  </div>);
}

// ── Page: Calculator ──────────────────────────────────────────
function PageCalculator(){
  const [bal,setBal]=useState(100000);
  const [tpm,setTpm]=useState(16);
  const [wr,setWr]=useState(50);
  const [rr,setRr]=useState(2);
  const [rsk,setRsk]=useState(1);
  const exp=wr/100*rr-(1-wr/100);
  const mo=Math.round(exp*bal*(rsk/100)*tpm);
  const pct=(mo/bal*100).toFixed(1);
  const m3=Math.round(bal*Math.pow(1+mo/bal,3));
  const m6=Math.round(bal*Math.pow(1+mo/bal,6));
  const m12=Math.round(bal*Math.pow(1+mo/bal,12));
  const moData=[0,1,2,3,4,5,6,7,8,9,10,11,12].map(i=>({m:`M${i}`,v:Math.round(bal*Math.pow(1+mo/bal,i))}));
  return(<div>
    <div className="g2">
      <div className="card">
        <div className="card-hd">Monthly projection</div>
        <div className="field"><label>Starting capital (₹)</label><input type="number" value={bal} onChange={e=>setBal(+e.target.value)}/></div>
        <div className="field"><label>Trades per month</label><input type="number" value={tpm} onChange={e=>setTpm(+e.target.value)}/></div>
        <div className="field"><label>Win rate (%)</label><input type="number" value={wr} onChange={e=>setWr(+e.target.value)}/></div>
        <div className="field"><label>R:R ratio</label><input type="number" value={rr} step="0.5" onChange={e=>setRr(+e.target.value)}/></div>
        <div className="field"><label>Risk % per trade</label><input type="number" value={rsk} step="0.5" onChange={e=>setRsk(+e.target.value)}/></div>
        <div style={{background:'var(--s2)',border:'.5px solid var(--b1)',borderRadius:'var(--rs)',padding:12,marginTop:6}}>
          {[['Expectancy',exp.toFixed(2)+'R',exp>0?'var(--green)':'var(--red)'],['Monthly profit',fINR(mo,true),mo>=0?'var(--green)':'var(--red)'],['Monthly return',(+pct>0?'+':'')+pct+'%',mo>=0?'var(--green)':'var(--red)'],['3 months',fINR(m3),'var(--t1)'],['6 months',fINR(m6),'var(--t1)'],['12 months',fINR(m12),'var(--green)']].map(([l,v,c])=>(
            <div key={l} style={{display:'flex',justifyContent:'space-between',padding:'6px 0',borderBottom:'.5px solid var(--b1)',fontSize:12}}>
              <span style={{color:'var(--t2)'}}>{l}</span><b style={{color:c}}>{v}</b>
            </div>
          ))}
        </div>
      </div>
      <div className="card">
        <div className="card-hd">12-month growth</div>
        <ResponsiveContainer width="100%" height={280}>
          <BarChart data={moData}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)"/>
            <XAxis dataKey="m" tick={{fontSize:9,fill:'#3d4a6a'}}/>
            <YAxis tick={{fontSize:9,fill:'#3d4a6a'}} tickFormatter={v=>'₹'+Math.round(v/1000)+'k'}/>
            <Tooltip contentStyle={{background:'#151820',border:'1px solid #1e2333',fontSize:11}} formatter={v=>['₹'+Math.round(v).toLocaleString('en-IN'),'Equity']}/>
            <Bar dataKey="v" fill={mo>=0?'#00e090':'#ff3d5e'} radius={[3,3,0,0]}/>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
    <div className="alert-box alert-amber"><b>Honest reality:</b> These numbers need 100% rule discipline. Real results vary in first 3 months. Demo for 3 months first → then live with ₹15,000–₹25,000 → then scale.</div>
  </div>);
}

// ── Page: Positions ───────────────────────────────────────────
function PagePositions({bs}){
  const [positions,setPositions]=useState([]);
  const [closing,setClosing]=useState(null);
  useEffect(()=>{
    const load=()=>api.get('/api/positions').then(p=>{ if(Array.isArray(p)) setPositions(p); });
    load(); const t=setInterval(load,5000); return()=>clearInterval(t);
  },[]);
  const closePos=async(ticket)=>{
    setClosing(ticket);
    const r=await api.post(`/api/positions/${ticket}/close`,{});
    if(r.ok) toast.success(`Position #${ticket} closed`);
    else toast.error('Close failed');
    setClosing(null);
    api.get('/api/positions').then(p=>{if(Array.isArray(p)) setPositions(p);});
  };
  const totalPnL=positions.reduce((a,p)=>a+(p.profit||0),0);
  return(<div>
    <div className="stats">
      <div className="stat"><div className="stat-l">Open positions</div><div className="stat-v w">{positions.length}</div></div>
      <div className="stat"><div className="stat-l">Total P&L ($)</div><div className={`stat-v ${totalPnL>=0?'g':'r'}`}>{totalPnL>=0?'+':''}${totalPnL.toFixed(2)}</div></div>
      <div className="stat"><div className="stat-l">Total P&L (₹)</div><div className={`stat-v ${totalPnL>=0?'g':'r'}`}>{fINR(totalPnL*USD_INR,true)}</div></div>
    </div>
    <div className="card">
      <div className="card-hd">Open positions — real MT5 <span style={{fontSize:10,color:'var(--t3)',fontWeight:400}}>Auto-refreshes every 5s</span></div>
      {positions.length===0&&<div style={{padding:24,textAlign:'center',color:'var(--t3)',fontSize:12}}>No open positions. Bot places trades automatically when all 6 SMC conditions pass.</div>}
      {positions.length>0&&<div style={{overflowX:'auto'}}>
        <table className="tbl">
          <thead><tr><th>Ticket</th><th>Symbol</th><th>Type</th><th>Volume</th><th>Open price</th><th>Current</th><th>SL</th><th>TP</th><th>P&L ($)</th><th>P&L (₹)</th><th>Action</th></tr></thead>
          <tbody>{positions.map(p=>(
            <tr key={p.ticket}>
              <td style={{fontFamily:'monospace',color:'var(--t3)'}}>#{p.ticket}</td>
              <td><span className="badge bb">{p.symbol}</span></td>
              <td><span className={`badge ${p.type==='BUY'?'bg':'br'}`}>{p.type}</span></td>
              <td>{p.volume}</td>
              <td style={{fontFamily:'monospace'}}>${p.open?.toFixed(5)}</td>
              <td style={{fontFamily:'monospace',color:'var(--amber)',fontWeight:700}}>${p.current?.toFixed(5)}</td>
              <td style={{color:'var(--red)',fontFamily:'monospace'}}>${p.sl?.toFixed(5)}</td>
              <td style={{color:'var(--green)',fontFamily:'monospace'}}>${p.tp?.toFixed(5)}</td>
              <td style={{fontWeight:700,color:p.profit>=0?'var(--green)':'var(--red)'}}>{p.profit>=0?'+':''}${p.profit?.toFixed(2)}</td>
              <td style={{fontWeight:700,color:p.profit>=0?'var(--green)':'var(--red)'}}>{fINR((p.profit||0)*USD_INR,true)}</td>
              <td><button className="btn btn-red" style={{padding:'4px 10px',fontSize:10}} onClick={()=>closePos(p.ticket)} disabled={closing===p.ticket}>{closing===p.ticket?'Closing...':'Close'}</button></td>
            </tr>
          ))}</tbody>
        </table>
      </div>}
    </div>
    <div className="alert-box alert-amber">
      The bot automatically manages positions: partial close at 1:1 RR, SL moves to breakeven, trailing stop every 15 pips. You can also manually close positions here.
    </div>
  </div>);
}

// ── Page: Settings ────────────────────────────────────────────
function PageSettings({cfg,setCfg,onSave}){
  return(<div className="g2">
    <div className="card">
      <div className="card-hd">All settings</div>
      <div className="field"><label>Account balance (₹)</label><input type="number" value={cfg.account_balance_inr||100000} onChange={e=>setCfg(p=>({...p,account_balance_inr:+e.target.value}))}/></div>
      <div className="field"><label>Risk per trade (%)</label><input type="number" value={cfg.risk_pct||1} step="0.5" onChange={e=>setCfg(p=>({...p,risk_pct:+e.target.value}))}/></div>
      <div className="field"><label>Max trades per day</label><input type="number" value={cfg.max_trades||3} onChange={e=>setCfg(p=>({...p,max_trades:+e.target.value}))}/></div>
      <div className="field"><label>Daily loss limit (%)</label><input type="number" value={cfg.daily_limit||3} onChange={e=>setCfg(p=>({...p,daily_limit:+e.target.value}))}/></div>
      <div className="field"><label>Weekly loss limit (%)</label><input type="number" value={cfg.weekly_limit||5} onChange={e=>setCfg(p=>({...p,weekly_limit:+e.target.value}))}/></div>
      <div className="field"><label>Min R:R ratio</label>
        <select value={cfg.min_rr||2} onChange={e=>setCfg(p=>({...p,min_rr:+e.target.value}))}>
          <option value={2}>1 : 2</option><option value={2.5}>1 : 2.5</option><option value={3}>1 : 3</option>
        </select>
      </div>
      <div className="field"><label>High-confluence R:R (4+ confluences)</label>
        <select value={cfg.high_conf_rr||3} onChange={e=>setCfg(p=>({...p,high_conf_rr:+e.target.value}))}>
          <option value={2.5}>1 : 2.5</option><option value={3}>1 : 3</option><option value={3.5}>1 : 3.5</option>
        </select>
      </div>
      <div className="field"><label>Partial close at 1:1</label>
        <select value={cfg.partial_close||50} onChange={e=>setCfg(p=>({...p,partial_close:+e.target.value}))}>
          <option value={50}>50% (recommended)</option><option value={0}>Disabled</option><option value={33}>33%</option>
        </select>
      </div>
      <div className="field"><label>Trailing stop (pips)</label>
        <select value={cfg.trail_pips||15} onChange={e=>setCfg(p=>({...p,trail_pips:+e.target.value}))}>
          <option value={10}>10 pips</option><option value={15}>15 pips (recommended)</option><option value={20}>20 pips</option>
        </select>
      </div>
      <div className="field"><label>Scan interval</label>
        <select value={cfg.scan_interval||30} onChange={e=>setCfg(p=>({...p,scan_interval:+e.target.value}))}>
          <option value={15}>15 seconds</option><option value={30}>30 seconds</option><option value={60}>60 seconds</option>
        </select>
      </div>
      <div className="field"><label>Session filter</label>
        <select value={cfg.session_filter||'both'} onChange={e=>setCfg(p=>({...p,session_filter:e.target.value}))}>
          <option value="both">London + NY</option><option value="london">London only</option><option value="ny">NY only</option><option value="all">All sessions</option>
        </select>
      </div>
      <button className="btn btn-green" style={{width:'100%',marginTop:8}} onClick={onSave}>Save all settings</button>
    </div>
    <div>
      <div className="card">
        <div className="card-hd">Active pairs</div>
        {PAIRS.map(p=>(
          <div key={p} className="toggle-row">
            <span className="toggle-lbl">{PAIR_LABEL[p]}</span>
            <button className={`tog ${cfg.pairs?.[p]?'on':''}`} onClick={()=>setCfg(pv=>({...pv,pairs:{...pv.pairs,[p]:!pv.pairs?.[p]}}))}/>
          </div>
        ))}
      </div>
      <div className="card">
        <div className="card-hd">Important notes</div>
        <div style={{fontSize:11,color:'var(--t2)',lineHeight:1.8}}>
          <p style={{marginBottom:8}}>• After saving settings, stop and restart the bot to apply all changes.</p>
          <p style={{marginBottom:8}}>• Account balance in ₹ is used for P&L display. The bot reads actual USD balance from MT5.</p>
          <p style={{marginBottom:8}}>• Never set risk above 2% on a small account. 1% is the professional standard.</p>
          <p>• Your settings save to the Flask server and persist while the server is running.</p>
        </div>
      </div>
    </div>
  </div>);
}

// ── Page: Guide ───────────────────────────────────────────────
function PageGuide(){
  const steps=[
    {n:1,t:'Start the Python server',b:'Open PowerShell/CMD in the smc_fullstack/backend folder:\n\npython server.py\n\nKeep this window open. You will see:\n"SMC PRO BOT — Server starting"\n"http://localhost:5000"'},
    {n:2,t:'Start the React dashboard',b:'Open a SECOND PowerShell in smc_fullstack/frontend:\n\nnpm install   (first time only)\nnpm start\n\nBrowser opens at http://localhost:3000'},
    {n:3,t:'Open MetaTrader5 + login to demo',b:'Open MT5 → login to your demo account\nAccount #: 108250997\nServer: MetaQuotes-Demo\nMT5 must show "Connected" at the bottom bar'},
    {n:4,t:'Fill in sidebar credentials',b:'Account number: 108250997\nPassword: your MT5 password\nBroker server: MetaQuotes-Demo\nGold symbol: XAU/USD (check your exact symbol in MT5 Market Watch)\n\nClick "Test MT5 connection" → should show green Connected'},
    {n:5,t:'Configure Telegram',b:'Bot token: paste from @BotFather\nChat ID: 8283638918\n\nClick "Test Telegram" → check your phone for a message'},
    {n:6,t:'Set risk and save',b:'Risk per trade: 1%\nMax trades: 3 per day\nDaily loss limit: 3%\nSession filter: London + NY\n\nClick "Save settings"'},
    {n:7,t:'Click ▶ Start bot',b:'Bot starts scanning real MT5 candles every 30 seconds.\nTelegram message: "Bot Started"\n\nActive hours:\nLondon: 1:30 PM – 5:30 PM IST\nNY: 6:30 PM – 9:30 PM IST\n\nWhen all 6 SMC conditions pass → real order placed in MT5 → Telegram alert sent'},
  ];
  return(<div>
    <div className="alert-box alert-green" style={{marginBottom:14}}>Full setup guide — follow all 7 steps in order. MT5 must be open before you start the bot.</div>
    {steps.map(s=>(
      <div key={s.n} style={{display:'flex',gap:14,padding:'12px 0',borderBottom:'.5px solid var(--b1)'}}>
        <div style={{width:26,height:26,borderRadius:'50%',background:'var(--gdim)',border:'1px solid var(--gbrd)',color:'var(--green)',fontSize:11,fontWeight:700,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0,marginTop:2}}>{s.n}</div>
        <div style={{flex:1}}>
          <div style={{fontSize:12,fontWeight:700,color:'var(--t1)',marginBottom:5}}>{s.t}</div>
          <div style={{background:'var(--bg)',border:'.5px solid var(--b1)',borderRadius:'var(--rs)',padding:'8px 12px',fontFamily:'monospace',fontSize:10,color:'#7dd3fc',lineHeight:1.9,whiteSpace:'pre-wrap'}}>{s.b}</div>
        </div>
      </div>
    ))}
    <div className="alert-box alert-amber" style={{marginTop:14}}>
      <b>Gold symbol issue:</b> If "XAU/USD" doesn't work, open MT5 → Market Watch → right-click → Show All → find the exact gold symbol name your broker uses → update it in the sidebar Gold Symbol dropdown.
    </div>
  </div>);
}

// ── Main App ──────────────────────────────────────────────────
export default function App(){
  const [tab,setTab]=useState(0);
  const [dash,setDash]=useState(null);
  const [bs,setBs]=useState({running:false,connected_mt5:false,connected_tg:false,scan_count:0,signals_total:0,signals_taken:0,signals_skipped:0,last_price:{'XAUUSD':4210.0,GBPUSD:1.273,EURUSD:1.082,USDJPY:149.5},last_checks:{},last_skip:'',open_positions:[],daily_pnl:0,account:{},alerts:[],daily_trades:0});
  const [trades,setTrades]=useState([]);
  const [strat,setStrat]=useState({USE_DAILY_BIAS:true,USE_H4_BIAS:true,SKIP_RANGING:true,USE_ZONE_FILTER:true,ZONE_MIDPOINT:50,USE_SWEEP:true,WICK_RATIO:0.6,SWEEP_LOOKBACK:5,USE_OB:true,OB_MIN_MOVE:15,USE_FVG:true,FVG_MIN_GAP:5,REQUIRE_BOTH:false,USE_CHOCH:true,USE_BOS:true,LTF_TF:'M15',USE_FIBONACCI:true,USE_ROUND_NUMBERS:true,MIN_CONFLUENCES:3,HIGH_CONF_COUNT:4,EQUAL_HIGHS_LOWS:true});
  const [cfg,setCfg]=useState({mt5_login:'108250997',mt5_password:'',mt5_server:'MetaQuotes-Demo',mt5_symbol:'XAUUSD',tg_token:'',tg_chat_id:'8283638918',risk_pct:1,max_trades:3,daily_limit:3,weekly_limit:5,min_rr:2,high_conf_rr:3,partial_close:50,trail_pips:15,sl_buffer_pips:5,scan_interval:30,session_filter:'both',account_balance_inr:100000,pairs:{'XAUUSD':true,GBPUSD:true,EURUSD:true,USDJPY:true}});
  const [mt5Ok,setMt5Ok]=useState(false);
  const [tgOk,setTgOk]=useState(false);
  const [loading,setLoading]=useState(false);
  const [tm5,setTm5]=useState(false);
  const [ttg,setTtg]=useState(false);
  const [clock,setClock]=useState('');
  const wsRef=useRef(null);

  useEffect(()=>{const t=setInterval(()=>{const ist=new Date(Date.now()+5.5*3600000);setClock(ist.toUTCString().slice(17,22)+' IST');},5000);setClock(new Date(Date.now()+5.5*3600000).toUTCString().slice(17,22)+' IST');return()=>clearInterval(t);},[]);

  const refresh=useCallback(async()=>{
    try{
      const [d,s,t,st]=await Promise.all([api.get('/api/dashboard'),api.get('/api/bot/status'),api.get('/api/trades'),api.get('/api/strategy')]);
      if(d&&!d.error) setDash(d);
      if(s&&!s.error){ setBs(prev=>({...prev,...s})); if(s.connected_mt5) setMt5Ok(true); if(s.connected_tg) setTgOk(true); }
      if(Array.isArray(t)) setTrades(t);
      if(st&&!st.error) setStrat(prev=>({...prev,...st}));
    }catch{}
  },[]);

  useEffect(()=>{
    api.get('/api/config').then(c=>{if(c&&!c.error) setCfg(p=>({...p,...c}));}).catch(()=>{});
    refresh();
    const t=setInterval(refresh,8000);
    return()=>clearInterval(t);
  },[refresh]);

  // WebSocket
  useEffect(()=>{
    const connect=()=>{
      try{
        const ws=new WebSocket('ws://localhost:5000/socket.io/?EIO=4&transport=websocket');
        ws.onmessage=e=>{
          try{
            const raw=e.data; if(!raw.startsWith('4')) return;
            const d=JSON.parse(raw.slice(2));
            if(Array.isArray(d)&&d[0]==='update'){
              const s=d[1]; setBs(prev=>({...prev,...s}));
              if(s.trades) setTrades(s.trades);
              if(s.connected_mt5) setMt5Ok(true);
              refresh();
            }
          }catch{}
        };
        ws.onclose=()=>setTimeout(connect,4000);
        wsRef.current=ws;
      }catch{}
    };
    connect();
    return()=>{try{wsRef.current?.close();}catch{}};
  },[refresh]);

  const onStart=async()=>{
    if(!mt5Ok){toast.error('Connect MT5 first — click Test MT5');return;}
    setLoading(true);
    const r=await api.post('/api/bot/start',{});
    if(r.ok){toast.success('Bot started! Scanning real MT5 candles...');}
    else{toast.error(r.msg||'Start failed — is server.py running?');}
    await refresh(); setLoading(false);
  };
  const onStop=async()=>{setLoading(true);const r=await api.post('/api/bot/stop',{});if(r.ok)toast.success('Bot stopped');await refresh();setLoading(false);};
  const onSave=async()=>{const r=await api.post('/api/config',cfg);if(r.ok)toast.success('Settings saved');else toast.error('Save failed');};
  const onSaveStrat=async()=>{const r=await api.post('/api/strategy',strat);if(r.ok)toast.success('Strategy saved to bot!');else toast.error('Save failed');};
  const onTestMT5=async()=>{
    setTm5(true);
    const r=await api.post('/api/mt5/test',{login:cfg.mt5_login,password:cfg.mt5_password,server:cfg.mt5_server});
    if(r.ok){setMt5Ok(true);toast.success(`✅ MT5 Connected! Balance: $${r.balance?.toFixed(2)} | ${r.mode}`);}
    else toast.error('MT5: '+(r.error||'Failed — check credentials'));
    setTm5(false);
  };
  const onTestTg=async()=>{
    setTtg(true);
    const r=await api.post('/api/telegram/test',{token:cfg.tg_token,chat_id:cfg.tg_chat_id});
    if(r.ok){setTgOk(true);toast.success('Telegram working! Check your phone.');}
    else toast.error('TG: '+(r.error||'Failed'));
    setTtg(false);
  };
  const onAddTrade=async t=>{const r=await api.post('/api/trades',t);if(r.id) setTrades(p=>[...p,r]);};
  const onDelTrade=async id=>{await api.del(`/api/trades/${id}`);setTrades(p=>p.filter(t=>t.id!==id));toast.success('Deleted');};

  const prices=bs.last_price||{};
  const pnl=dash?.total_pnl||0;
  const goldPrice=prices['XAUUSD']||prices['XAU/USD']||3321;

  return(<div className="app">
    <Toaster position="top-right" toastOptions={{style:{background:'#1a1e2a',color:'#f0f2fa',border:'1px solid #1e2333'}}}/>

    {/* Topbar */}
    <div className="topbar">
      <div className="logo">
        <div className="pulse" style={{background:bs.running?'var(--green)':'var(--t3)'}}/>
        SMC PRO BOT
      </div>
      <span style={{fontSize:10,fontWeight:700,padding:'3px 8px',borderRadius:20,background:'var(--adim)',color:'var(--amber)',border:'.5px solid var(--abrd)'}}>XAU/USD</span>
      <span style={{fontSize:15,fontWeight:700,fontVariantNumeric:'tabular-nums'}}>${Number(goldPrice).toFixed(2)}</span>
      <span style={{fontSize:10,fontWeight:700,color:'var(--red)'}}>▼ BEARISH</span>
      {Object.entries(prices).filter(([k])=>k!=='XAUUSD'&&k!=='XAU/USD').map(([sym,p])=>(
        <span key={sym} style={{fontSize:10,color:'var(--t2)',fontVariantNumeric:'tabular-nums'}}>{sym}: {Number(p).toFixed(4)}</span>
      ))}
      <div style={{marginLeft:'auto',display:'flex',alignItems:'center',gap:14}}>
        <div style={{textAlign:'right'}}><div style={{fontSize:9,color:'var(--t3)',textTransform:'uppercase',letterSpacing:'.05em'}}>P&L</div><div style={{fontSize:13,fontWeight:700,color:pnl>=0?'var(--green)':'var(--red)'}}>{fINR(pnl,true)}</div></div>
        <div style={{textAlign:'right'}}><div style={{fontSize:9,color:'var(--t3)',textTransform:'uppercase',letterSpacing:'.05em'}}>Win rate</div><div style={{fontSize:13,fontWeight:700,color:(dash?.win_rate||0)>=50?'var(--green)':'var(--amber)'}}>{dash?.win_rate!=null?dash.win_rate+'%':'—'}</div></div>
        <div style={{textAlign:'right'}}><div style={{fontSize:9,color:'var(--t3)',textTransform:'uppercase',letterSpacing:'.05em'}}>Trades</div><div style={{fontSize:13,fontWeight:700}}>{trades?.length||0}</div></div>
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
          {tab===0 && <PageDashboard dash={dash} bs={bs} trades={trades}/>}
          {tab===1 && <PageSignals bs={bs} trades={trades}/>}
          {tab===2 && <PageStrategy strat={strat} setStrat={setStrat} onSaveStrat={onSaveStrat}/>}
          {tab===3 && <PageJournal trades={trades} onAdd={onAddTrade} onDelete={onDelTrade}/>}
          {tab===4 && <PageChecklist/>}
          {tab===5 && <PageCalculator/>}
          {tab===6 && <PagePositions bs={bs}/>}
          {tab===7 && <PageSettings cfg={cfg} setCfg={setCfg} onSave={onSave}/>}
          {tab===8 && <PageGuide/>}
        </div>
      </div>
    </div>
  </div>);
}
