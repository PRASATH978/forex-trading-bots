import React,{useState,useEffect,useCallback,useRef} from 'react';
import {Toaster,toast} from 'react-hot-toast';
import {LineChart,Line,BarChart,Bar,XAxis,YAxis,CartesianGrid,Tooltip,ResponsiveContainer,RadarChart,Radar,PolarGrid,PolarAngleAxis,PolarRadiusAxis} from 'recharts';

const USD_INR=83.5;
const BASE='http://localhost:5003';
const fINR=(n,s=false)=>(s&&n>0?'+':'')+' ₹'+Math.abs(Math.round(n||0)).toLocaleString('en-IN');
const TABS=['Dashboard','Signals','Indicators','Strategies','Journal','Calculator','Positions','Settings','Guide'];
const PAIRS=['XAUUSD','GBPUSD','EURUSD','USDJPY'];
const api={
  get:url=>fetch(BASE+url).then(r=>r.json()).catch(()=>({})),
  post:(url,d)=>fetch(BASE+url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)}).then(r=>r.json()).catch(()=>({})),
  del:url=>fetch(BASE+url,{method:'DELETE'}).then(r=>r.json()).catch(()=>({})),
};
const STRATS=[
  {k:"EMA_SCALP",    n:"EMA Scalp",       e:"📈",c:"#3d8bff",wr:"52-55%",t:"5-10/d",r:"1:1.5",desc:"20/50 EMA crossover + 200 EMA trend filter"},
  {k:"RSI_EMA",      n:"RSI+EMA",          e:"📊",c:"#9d7dff",wr:"55-60%",t:"3-8/d", r:"1:1.5",desc:"RSI oversold/overbought + EMA200 direction"},
  {k:"LONDON_BREAKOUT",n:"London Breakout",e:"🇬🇧",c:"#00d4ff",wr:"60-65%",t:"1-3/d", r:"1:2",  desc:"Asian range breakout at London open 1:30 PM"},
  {k:"SMC_FAST",     n:"SMC Fast",         e:"🎯",c:"#00e090",wr:"50-55%",t:"2-5/d", r:"1:2",  desc:"HTF bias + liquidity sweep + FVG (3 conditions)"},
  {k:"MACD_EMA",     n:"MACD+EMA",         e:"〽️",c:"#ffba1a",wr:"55-60%",t:"4-8/d", r:"1:1.5",desc:"MACD histogram crosses zero + EMA200 trend"},
  {k:"BOLLINGER_SQUEEZE",n:"BB Squeeze",   e:"🎸",c:"#ff6b6b",wr:"60-65%",t:"2-5/d", r:"1:2",  desc:"Band squeeze then breakout = explosive move"},
  {k:"STOCH_RSI",    n:"Stoch+RSI",        e:"🔄",c:"#51cf66",wr:"60-65%",t:"3-7/d", r:"1:1.5",desc:"Both stochastic AND RSI confirm = double strength"},
  {k:"VWAP_BOUNCE",  n:"VWAP Bounce",      e:"🏦",c:"#ffd43b",wr:"60-65%",t:"3-6/d", r:"1:1.5",desc:"Price bounces off institutional VWAP level"},
  {k:"CCI_MOMENTUM", n:"CCI Momentum",     e:"⚡",c:"#f06595",wr:"52-55%",t:"5-12/d",r:"1:1.5",desc:"CCI crosses ±100 = momentum signal"},
];

const css=`
:root{--bg:#080a0d;--s1:#0f1117;--s2:#151820;--b1:#1e2333;--b2:#263047;
  --t1:#f0f2fa;--t2:#7b88a8;--t3:#3d4a6a;
  --green:#00e090;--gdim:rgba(0,224,144,.1);--gbrd:rgba(0,224,144,.22);
  --red:#ff3d5e;--rdim:rgba(255,61,94,.1);--rbrd:rgba(255,61,94,.22);
  --amber:#ffba1a;--adim:rgba(255,186,26,.1);--abrd:rgba(255,186,26,.25);
  --blue:#3d8bff;--bdim:rgba(61,139,255,.1);--bbrd:rgba(61,139,255,.25);
  --r:8px;--rs:5px;}
*{box-sizing:border-box;margin:0;padding:0}
html,body,#root{height:100%;overflow:hidden}
body{background:var(--bg);color:var(--t1);font-family:-apple-system,'Segoe UI',sans-serif;font-size:13px}
.app{display:flex;flex-direction:column;height:100vh}
.app-body{display:flex;flex:1;overflow:hidden}
.topbar{height:48px;background:var(--s1);border-bottom:1px solid var(--b1);display:flex;align-items:center;padding:0 16px;gap:8px;flex-shrink:0}
.logo{font-size:13px;font-weight:700;display:flex;align-items:center;gap:7px}
.pulse{width:7px;height:7px;border-radius:50%}
.sidebar{width:232px;background:var(--s1);border-right:1px solid var(--b1);overflow-y:auto;flex-shrink:0}
.sb-inner{padding:10px}
.sb-hd{font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:var(--t3);margin-bottom:7px;padding-bottom:5px;border-bottom:1px solid var(--b1)}
.sb-sec{margin-bottom:13px}
.conn-row{display:flex;align-items:center;gap:6px;padding:5px 8px;background:var(--s2);border-radius:5px;margin-bottom:7px;border:1px solid var(--b1)}
.main-area{flex:1;display:flex;flex-direction:column;overflow:hidden}
.tabs-bar{background:var(--s1);border-bottom:1px solid var(--b1);display:flex;padding:0 10px;gap:1px;overflow-x:auto;flex-shrink:0}
.tabs-bar::-webkit-scrollbar{height:0}
.tab-btn{padding:9px 11px;font-size:10px;font-weight:600;color:var(--t3);border:none;background:transparent;border-bottom:2px solid transparent;cursor:pointer;white-space:nowrap}
.tab-btn.act{color:var(--green);border-bottom-color:var(--green)}
.page-wrap{flex:1;overflow-y:auto;padding:12px}
.card{background:var(--s1);border:1px solid var(--b1);border-radius:var(--r);padding:11px;margin-bottom:10px}
.card-hd{font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.07em;color:var(--t3);margin-bottom:9px;display:flex;align-items:center;justify-content:space-between}
.g2{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:10px}
.g3{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:10px}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(100px,1fr));gap:8px;margin-bottom:10px}
.stat{background:var(--s2);border:1px solid var(--b1);border-radius:var(--rs);padding:9px 11px}
.stat-l{font-size:9px;color:var(--t3);text-transform:uppercase;letter-spacing:.04em;margin-bottom:3px}
.stat-v{font-size:16px;font-weight:700;letter-spacing:-.3px}
.stat-s{font-size:9px;color:var(--t2);margin-top:2px}
.g{color:var(--green)}.r{color:var(--red)}.a{color:var(--amber)}.b{color:var(--blue)}.w{color:var(--t1)}
.field{margin-bottom:7px}
.field label{font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:var(--t3);display:block;margin-bottom:3px}
.field input,.field select,.field textarea{width:100%;background:var(--s2);border:1px solid var(--b1);border-radius:var(--rs);color:var(--t1);font-size:11px;padding:5px 8px;outline:none}
.field input:focus,.field select:focus{border-color:var(--blue)}
.btn{border:none;border-radius:var(--rs);font-size:11px;font-weight:700;cursor:pointer;padding:7px 13px}
.btn-green{background:var(--green);color:#000}.btn-green:disabled{background:var(--b1);color:var(--t3);cursor:not-allowed}
.btn-red{background:var(--rdim);color:var(--red);border:1px solid var(--rbrd)}.btn-red:disabled{opacity:.4;cursor:not-allowed}
.btn-blue{background:var(--bdim);color:var(--blue);border:1px solid var(--bbrd)}
.btn-ghost{background:transparent;color:var(--t2);border:1px solid var(--b1)}
.badge{display:inline-block;font-size:9px;font-weight:700;padding:2px 6px;border-radius:20px}
.bg{background:var(--gdim);color:var(--green)}.br{background:var(--rdim);color:var(--red)}
.ba{background:var(--adim);color:var(--amber)}.bb{background:var(--bdim);color:var(--blue)}
.tbl{width:100%;border-collapse:collapse}
.tbl th{font-size:9px;color:var(--t3);font-weight:700;text-transform:uppercase;padding:6px 8px;border-bottom:1px solid var(--b1);text-align:left;white-space:nowrap}
.tbl td{padding:6px 8px;border-bottom:1px solid var(--b1);font-size:10px;vertical-align:middle}
.tbl tr:last-child td{border-bottom:none}
.tbl tr:hover td{background:var(--s2)}
.toggle-row{display:flex;align-items:center;justify-content:space-between;padding:4px 0;border-bottom:.5px solid var(--b1)}
.toggle-row:last-child{border-bottom:none}
.toggle-lbl{font-size:10px;color:var(--t2)}
.tog{width:28px;height:15px;background:var(--b2);border-radius:8px;cursor:pointer;position:relative;flex-shrink:0;border:none;transition:.2s}
.tog.on{background:var(--green)}
.tog::after{content:'';position:absolute;width:11px;height:11px;background:#fff;border-radius:50%;top:2px;left:2px;transition:.2s}
.tog.on::after{left:15px}
.log-box{background:var(--bg);border:1px solid var(--b1);border-radius:var(--rs);padding:7px 10px;font-family:monospace;font-size:10px;max-height:180px;overflow-y:auto;line-height:1.9}
.sig-item{display:flex;gap:8px;padding:8px;border-bottom:.5px solid var(--b1)}
.sig-item:hover{background:var(--s2)}
::-webkit-scrollbar{width:4px;height:4px}::-webkit-scrollbar-thumb{background:var(--b2);border-radius:2px}
@media(max-width:768px){.sidebar{display:none}.g2,.g3{grid-template-columns:1fr}}
`;

function Sidebar({bs,onStart,onStop,loading,cfg,setCfg,onSave,mt5Ok,tgOk,onTestMT5,onTestTg,tm5,ttg}){
  const strats=cfg.strategies||{};
  const activeCount=Object.values(strats).filter(Boolean).length;
  return(<div className="sidebar"><div className="sb-inner">
    <div className="sb-sec">
      <div className="sb-hd">MT5</div>
      <div className="conn-row"><div style={{width:6,height:6,borderRadius:'50%',background:mt5Ok?'var(--green)':'var(--t3)',flexShrink:0}}/><span style={{fontSize:10,fontWeight:600,color:mt5Ok?'var(--green)':'var(--t3)'}}>{mt5Ok?'Connected':'Not connected'}</span></div>
      <div className="field"><label>Account #</label><input value={cfg.mt5_login||''} onChange={e=>setCfg(p=>({...p,mt5_login:e.target.value}))} type="number"/></div>
      <div className="field"><label>Password</label><input value={cfg.mt5_password||''} onChange={e=>setCfg(p=>({...p,mt5_password:e.target.value}))} type="password"/></div>
      <div className="field"><label>Server</label><select value={cfg.mt5_server||'MetaQuotes-Demo'} onChange={e=>setCfg(p=>({...p,mt5_server:e.target.value}))}><option>MetaQuotes-Demo</option><option>Exness-MT5Trial</option><option>ICMarketsSC-Demo</option></select></div>
      <button className="btn btn-blue" style={{width:'100%',marginBottom:6,fontSize:10}} onClick={onTestMT5} disabled={tm5}>{tm5?'Testing...':'Test MT5'}</button>
    </div>
    <div className="sb-sec">
      <div className="sb-hd">Strategies ({activeCount}/9)</div>
      {STRATS.map(s=>(
        <div key={s.k} className="toggle-row">
          <span style={{fontSize:10,color:strats[s.k]?s.c:'var(--t3)'}}>{s.e} {s.n}</span>
          <button className={`tog ${strats[s.k]?'on':''}`} onClick={()=>setCfg(p=>({...p,strategies:{...p.strategies,[s.k]:!p.strategies?.[s.k]}}))} style={strats[s.k]?{background:s.c}:{}}/>
        </div>
      ))}
    </div>
    <div className="sb-sec">
      <div className="sb-hd">Pairs</div>
      {PAIRS.map(p=>(<div key={p} className="toggle-row"><span className="toggle-lbl">{p}</span><button className={`tog ${cfg.pairs?.[p]?'on':''}`} onClick={()=>setCfg(pv=>({...pv,pairs:{...pv.pairs,[p]:!pv.pairs?.[p]}}))} /></div>))}
    </div>
    <div className="sb-sec">
      <div className="sb-hd">Telegram</div>
      <div className="conn-row"><div style={{width:6,height:6,borderRadius:'50%',background:tgOk?'var(--green)':'var(--t3)',flexShrink:0}}/><span style={{fontSize:10,fontWeight:600,color:tgOk?'var(--green)':'var(--t3)'}}>{tgOk?'Connected':'Not set'}</span></div>
      <div className="field"><label>Token</label><input value={cfg.tg_token||''} onChange={e=>setCfg(p=>({...p,tg_token:e.target.value}))} type="password"/></div>
      <div className="field"><label>Chat ID</label><input value={cfg.tg_chat_id||''} onChange={e=>setCfg(p=>({...p,tg_chat_id:e.target.value}))}/></div>
      <button className="btn btn-blue" style={{width:'100%',marginBottom:5,fontSize:10}} onClick={onTestTg} disabled={ttg}>{ttg?'Sending...':'Test Telegram'}</button>
    </div>
    <div className="sb-sec">
      <div className="sb-hd">Risk</div>
      <div style={{display:'flex',justifyContent:'space-between',marginBottom:3}}><span style={{fontSize:9,color:'var(--t3)',textTransform:'uppercase'}}>Risk/trade</span><span style={{fontSize:11,fontWeight:700,color:'var(--green)'}}>{cfg.risk_pct||1}%</span></div>
      <input type="range" min="0.5" max="2" step="0.5" value={cfg.risk_pct||1} onChange={e=>setCfg(p=>({...p,risk_pct:+e.target.value}))} style={{width:'100%',accentColor:'var(--green)',marginBottom:7}}/>
      <div className="field"><label>Balance (₹)</label><input type="number" value={cfg.account_balance_inr||83000} onChange={e=>setCfg(p=>({...p,account_balance_inr:+e.target.value}))}/></div>
      <div className="field"><label>Max trades/day</label><select value={cfg.max_trades||20} onChange={e=>setCfg(p=>({...p,max_trades:+e.target.value}))}>{[10,15,20,25,30].map(n=><option key={n}>{n}</option>)}</select></div>
      <div className="field"><label>Scan (seconds)</label><select value={cfg.scan_interval||10} onChange={e=>setCfg(p=>({...p,scan_interval:+e.target.value}))}><option value={5}>5s (ultra fast)</option><option value={10}>10s (recommended)</option><option value={15}>15s</option><option value={30}>30s</option></select></div>
    </div>
    <div className="sb-sec">
      <button className="btn btn-blue" style={{width:'100%',marginBottom:5,fontSize:10}} onClick={onSave}>Save settings</button>
      <button className="btn btn-green" style={{width:'100%',marginBottom:5}} onClick={onStart} disabled={bs.running||loading||!mt5Ok}>{loading?'Starting...':'▶ Start bot'}</button>
      <button className="btn btn-red" style={{width:'100%'}} onClick={onStop} disabled={!bs.running||loading}>■ Stop</button>
    </div>
  </div></div>);
}

function PageDashboard({dash,bs,trades}){
  const d=dash||{}; const prices=bs.last_price||{}; const acct=d.account||bs.account||{};
  const ss=bs.strategy_stats||{};
  const eqData=(d.equity_curve||[]).map((v,i)=>({t:i===0?'S':'T'+i,v:Math.round(v)}));
  const barData=Object.entries(ss).filter(([,v])=>v.taken>0).map(([k,v])=>({name:k.split(' ')[0],taken:v.taken,wins:v.wins}));
  return(<div>
    <div style={{display:'flex',gap:8,marginBottom:10,flexWrap:'wrap'}}>
      {Object.entries(prices).map(([sym,p])=>(
        <div key={sym} style={{background:'var(--s2)',border:'.5px solid var(--b1)',borderRadius:'var(--rs)',padding:'5px 10px',minWidth:88}}>
          <div style={{fontSize:8,color:'var(--t3)',textTransform:'uppercase',letterSpacing:'.04em',marginBottom:2}}>{sym}</div>
          <div style={{fontSize:12,fontWeight:700,color:'var(--amber)',fontVariantNumeric:'tabular-nums'}}>${p>100?Number(p).toFixed(2):Number(p).toFixed(4)}</div>
        </div>
      ))}
      {acct.balance>0&&(<div style={{background:'var(--gdim)',border:'.5px solid var(--gbrd)',borderRadius:'var(--rs)',padding:'5px 10px'}}>
        <div style={{fontSize:8,color:'var(--green)',textTransform:'uppercase',letterSpacing:'.04em',marginBottom:2}}>MT5</div>
        <div style={{fontSize:12,fontWeight:700,color:'var(--green)'}}>${acct.balance?.toFixed(2)}</div>
      </div>)}
    </div>
    <div className="stats">
      <div className="stat"><div className="stat-l">Equity</div><div className="stat-v b">{fINR(d.equity||83000)}</div><div className="stat-s">Demo</div></div>
      <div className="stat"><div className="stat-l">P&L</div><div className={`stat-v ${(d.total_pnl||0)>=0?'g':'r'}`}>{fINR(d.total_pnl,true)}</div><div className="stat-s">{(d.total_pnl_pct||0).toFixed(1)}%</div></div>
      <div className="stat"><div className="stat-l">Win rate</div><div className={`stat-v ${(d.win_rate||0)>=52?'g':'a'}`}>{d.win_rate!=null?d.win_rate+'%':'—'}</div><div className="stat-s">{d.wins||0}W/{d.losses||0}L</div></div>
      <div className="stat"><div className="stat-l">PF</div><div className={`stat-v ${(d.profit_factor||0)>=1.3?'g':'a'}`}>{d.profit_factor||'—'}</div><div className="stat-s">Target 1.3+</div></div>
      <div className="stat"><div className="stat-l">Trades</div><div className="stat-v w">{d.total_trades||0}</div><div className="stat-s">Today: {bs.daily_trades||0}</div></div>
      <div className="stat"><div className="stat-l">Signals</div><div className="stat-v g">{bs.signals_taken||0}</div><div className="stat-s">of {bs.signals_total||0}</div></div>
      <div className="stat"><div className="stat-l">Scans</div><div className="stat-v w">{bs.scan_count||0}</div><div className="stat-s">Every 10s</div></div>
      <div className="stat"><div className="stat-l">Status</div><div style={{fontSize:10,fontWeight:700,color:bs.running?'var(--green)':'var(--red)',marginTop:4}}>{bs.running?'Running':'Stopped'}</div><div className="stat-s">{bs.last_skip||'—'}</div></div>
    </div>
    <div className="g2">
      <div className="card">
        <div className="card-hd">Equity curve</div>
        <ResponsiveContainer width="100%" height={150}>
          <LineChart data={eqData}>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)"/>
            <XAxis dataKey="t" tick={{fontSize:8,fill:'#3d4a6a'}} tickLine={false}/>
            <YAxis tick={{fontSize:8,fill:'#3d4a6a'}} tickLine={false} tickFormatter={v=>'₹'+Math.round(v/1000)+'k'}/>
            <Tooltip contentStyle={{background:'#151820',border:'1px solid #1e2333',fontSize:10}} formatter={v=>['₹'+Math.round(v).toLocaleString('en-IN'),'Equity']}/>
            <Line type="monotone" dataKey="v" stroke={(d.total_pnl||0)>=0?'#00e090':'#ff3d5e'} strokeWidth={2} dot={false}/>
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="card">
        <div className="card-hd">Trades by strategy</div>
        {barData.length>0?(
          <ResponsiveContainer width="100%" height={150}>
            <BarChart data={barData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)"/>
              <XAxis dataKey="name" tick={{fontSize:8,fill:'#3d4a6a'}}/>
              <YAxis tick={{fontSize:8,fill:'#3d4a6a'}}/>
              <Tooltip contentStyle={{background:'#151820',border:'1px solid #1e2333',fontSize:10}}/>
              <Bar dataKey="taken" fill="#3d8bff" radius={[3,3,0,0]} name="Total"/>
              <Bar dataKey="wins" fill="#00e090" radius={[3,3,0,0]} name="Wins"/>
            </BarChart>
          </ResponsiveContainer>
        ):<div style={{height:150,display:'flex',alignItems:'center',justifyContent:'center',color:'var(--t3)',fontSize:12}}>No trades yet</div>}
      </div>
    </div>
    <div style={{display:'grid',gridTemplateColumns:'repeat(3,1fr)',gap:8,marginBottom:10}}>
      {STRATS.map(s=>{
        const v=ss[s.n]||{taken:0,wins:0,losses:0};
        const wr=v.taken>0?Math.round(v.wins/v.taken*100):null;
        return(<div key={s.k} style={{background:'var(--s2)',border:`.5px solid ${s.c}22`,borderRadius:'var(--rs)',padding:'7px 10px'}}>
          <div style={{fontSize:9,color:s.c,fontWeight:700,marginBottom:2}}>{s.e} {s.n}</div>
          <div style={{fontSize:13,fontWeight:700,color:'var(--t1)'}}>{v.taken}</div>
          <div style={{fontSize:9,color:wr>=52?'var(--green)':'var(--t3)'}}>{wr!=null?wr+'% WR':'no trades'}</div>
        </div>);
      })}
    </div>
    <div className="card">
      <div className="card-hd">Activity</div>
      <div className="log-box">
        {[...(bs.alerts||[])].reverse().slice(0,25).map((a,i)=>(
          <div key={i} style={{color:a.type==='trade'?'var(--green)':a.type==='error'?'var(--red)':'var(--t2)'}}>
            [{a.time}] {a.msg}
          </div>
        ))}
      </div>
    </div>
  </div>);
}

function PageSignals({bs,trades}){
  const recent=[...(trades||[])].reverse().slice(0,60);
  return(<div>
    <div className="stats" style={{gridTemplateColumns:'repeat(4,1fr)'}}>
      <div className="stat"><div className="stat-l">Total signals</div><div className="stat-v w">{bs.signals_total||0}</div></div>
      <div className="stat"><div className="stat-l">Taken</div><div className="stat-v g">{bs.signals_taken||0}</div></div>
      <div className="stat"><div className="stat-l">Skipped</div><div className="stat-v a">{bs.signals_skipped||0}</div></div>
      <div className="stat"><div className="stat-l">Today</div><div className="stat-v w">{bs.daily_trades||0} trades</div></div>
    </div>
    <div className="card">
      <div className="card-hd">Live signal feed — all 9 strategies</div>
      <div style={{maxHeight:500,overflowY:'auto'}}>
        {recent.length===0&&<div style={{padding:24,textAlign:'center',color:'var(--t3)',fontSize:12}}>Start bot → signals fire here from all 9 strategies</div>}
        {recent.map((t,i)=>{
          const buy=t.direction==='LONG'||t.direction==='buy';
          const s=STRATS.find(x=>x.n===t.strategy)||{c:'var(--green)',e:'🔔'};
          return(<div key={i} className="sig-item">
            <div style={{width:4,borderRadius:2,background:s.c,flexShrink:0}}/>
            <div style={{width:24,height:24,borderRadius:5,display:'flex',alignItems:'center',justifyContent:'center',fontSize:11,fontWeight:700,flexShrink:0,background:buy?'var(--gdim)':'var(--rdim)',border:`1px solid ${buy?'var(--gbrd)':'var(--rbrd)'}`,color:buy?'var(--green)':'var(--red)'}}>{buy?'↑':'↓'}</div>
            <div style={{flex:1}}>
              <div style={{display:'flex',gap:6,alignItems:'center',marginBottom:1}}>
                <span style={{fontSize:9,fontWeight:700,color:s.c}}>{s.e} {t.strategy}</span>
                <span style={{fontSize:10,fontWeight:700,color:buy?'var(--green)':'var(--red)'}}>{t.direction} {t.symbol}</span>
                <span className={`badge ${t.result==='win'?'bg':t.result==='loss'?'br':t.result==='open'?'ba':'bb'}`}>{t.result?.toUpperCase()}</span>
              </div>
              <div style={{fontSize:9,color:'var(--t2)'}}>${t.entry} | SL ${t.sl} | TP ${t.tp} | 1:{t.rr} | {t.sl_pips}p</div>
            </div>
            <div style={{fontSize:9,color:'var(--t3)',paddingTop:2,whiteSpace:'nowrap'}}>{t.time}</div>
          </div>);
        })}
      </div>
    </div>
  </div>);
}

function PageIndicators({bs}){
  const inds=bs.indicators||{};
  const sigColor=s=>s==='BUY'?'var(--green)':s==='SELL'?'var(--red)':'var(--t3)';
  return(<div>
    <div style={{padding:'8px 12px',background:'var(--bdim)',border:'.5px solid var(--bbrd)',borderRadius:'var(--r)',fontSize:11,color:'var(--blue)',marginBottom:10}}>
      Live indicator values from real MT5 candles — updated every 10 seconds.
    </div>
    {PAIRS.map(sym=>{
      const ind=inds[sym]||{};
      const rows=[
        ['EMA20 (M15)',ind.ema20?.toFixed(sym==='XAUUSD'?2:5)||'—',ind.ema_sig],
        ['EMA50 (M15)',ind.ema50?.toFixed(sym==='XAUUSD'?2:5)||'—',null],
        ['EMA200 (H1)',ind.ema200?.toFixed(sym==='XAUUSD'?2:5)||'—',null],
        ['RSI (14)',ind.rsi||'—',ind.rsi_sig],
        ['MACD Hist',ind.macd_hist?.toFixed(5)||'—',ind.macd_sig],
        ['BB Width',ind.bb_width?.toFixed(4)||'—',ind.bb_sig],
        ['Stoch K',ind.stoch_k?.toFixed(1)||'—',ind.stoch_sig],
        ['VWAP',ind.vwap?.toFixed(sym==='XAUUSD'?2:5)||'—',null],
        ['CCI (20)',ind.cci?.toFixed(0)||'—',ind.cci_sig],
        ['Asian High',ind.asian_high?.toFixed(2)||'—',null],
        ['Asian Low',ind.asian_low?.toFixed(2)||'—',null],
      ];
      return(<div key={sym} className="card">
        <div className="card-hd">{sym} <span style={{fontSize:10,color:'var(--amber)',fontWeight:400}}>${ind.price?.toFixed(sym==='XAUUSD'?2:5)||'—'}</span></div>
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:4}}>
          {rows.map(([l,v,sig])=>(
            <div key={l} style={{display:'flex',justifyContent:'space-between',alignItems:'center',padding:'4px 0',borderBottom:'.5px solid var(--b1)',fontSize:10}}>
              <span style={{color:'var(--t3)'}}>{l}</span>
              <div style={{display:'flex',gap:5,alignItems:'center'}}>
                <b style={{fontFamily:'monospace',color:'var(--t1)'}}>{v}</b>
                {sig&&<span style={{fontSize:8,fontWeight:700,color:sigColor(sig),padding:'1px 5px',borderRadius:10,background:sig==='BUY'?'var(--gdim)':sig==='SELL'?'var(--rdim)':'var(--s2)'}}>{sig}</span>}
              </div>
            </div>
          ))}
        </div>
      </div>);
    })}
  </div>);
}

function PageStrategies({cfg,setCfg,onSave}){
  const strats=cfg.strategies||{};
  return(<div>
    <div style={{padding:'8px 12px',background:'var(--gdim)',border:'.5px solid var(--gbrd)',borderRadius:'var(--r)',fontSize:11,color:'var(--green)',marginBottom:12}}>
      All 9 strategies run simultaneously. Toggle each on/off. More strategies = more trades per day.
    </div>
    {STRATS.map(s=>{
      const on=strats[s.k];
      return(<div key={s.k} className="card" style={{borderColor:on?s.c:'var(--b1)',marginBottom:8}}>
        <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:6}}>
          <span style={{fontSize:18}}>{s.e}</span>
          <div>
            <div style={{fontSize:12,fontWeight:700,color:on?s.c:'var(--t2)'}}>{s.n}</div>
            <div style={{fontSize:10,color:'var(--t3)'}}>{s.wr} WR | {s.t} | {s.r} RR</div>
          </div>
          <button className="tog" style={{marginLeft:'auto',background:on?s.c:'var(--b2)'}} onClick={()=>setCfg(p=>({...p,strategies:{...p.strategies,[s.k]:!p.strategies?.[s.k]}}))}>
            <style>{`.tog.c${s.k}::after{left:${on?'15':'2'}px}`}</style>
          </button>
          <div style={{width:28,height:15,background:on?s.c:'var(--b2)',borderRadius:8,cursor:'pointer',position:'relative',border:'none',flexShrink:0}} onClick={()=>setCfg(p=>({...p,strategies:{...p.strategies,[s.k]:!p.strategies?.[s.k]}}))}>
            <div style={{position:'absolute',width:11,height:11,background:'#fff',borderRadius:'50%',top:2,left:on?15:2,transition:'.2s'}}/>
          </div>
        </div>
        <div style={{fontSize:11,color:'var(--t2)',lineHeight:1.5}}>{s.desc}</div>
      </div>);
    })}
    <button className="btn btn-green" onClick={onSave}>Save strategy settings</button>
  </div>);
}

function PageJournal({trades,onAdd,onDelete}){
  const [form,setForm]=useState({date:new Date().toISOString().slice(0,10),symbol:'XAUUSD',strategy:'EMA Scalp',direction:'SHORT',entry:'',sl:'',tp:'',lot:'0.01',rr:'1.5',result:'win',pnl_inr:'',notes:''});
  const submit=async()=>{
    if(!form.entry||!form.sl||!form.tp){toast.error('Fill entry, SL, TP');return;}
    await onAdd({...form,time:new Date().toTimeString().slice(0,8),source:'manual'});
    setForm(p=>({...p,entry:'',sl:'',tp:'',pnl_inr:'',notes:''})); toast.success('Saved');
  };
  const pnl=(trades||[]).reduce((a,t)=>a+(t.pnl_inr||0),0);
  const wins=(trades||[]).filter(t=>t.result==='win').length;
  return(<div>
    <div className="stats">
      <div className="stat"><div className="stat-l">Trades</div><div className="stat-v w">{(trades||[]).length}</div></div>
      <div className="stat"><div className="stat-l">Wins</div><div className="stat-v g">{wins}</div></div>
      <div className="stat"><div className="stat-l">Losses</div><div className="stat-v r">{(trades||[]).filter(t=>t.result==='loss').length}</div></div>
      <div className="stat"><div className="stat-l">P&L</div><div className={`stat-v ${pnl>=0?'g':'r'}`}>{fINR(pnl,true)}</div></div>
    </div>
    <div className="card">
      <div className="card-hd">Log trade</div>
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(110px,1fr))',gap:7,marginBottom:8}}>
        <div className="field"><label>Date</label><input type="date" value={form.date} onChange={e=>setForm(p=>({...p,date:e.target.value}))}/></div>
        <div className="field"><label>Symbol</label><select value={form.symbol} onChange={e=>setForm(p=>({...p,symbol:e.target.value}))}>{PAIRS.map(p=><option key={p}>{p}</option>)}</select></div>
        <div className="field"><label>Strategy</label><select value={form.strategy} onChange={e=>setForm(p=>({...p,strategy:e.target.value}))}>{STRATS.map(s=><option key={s.k}>{s.n}</option>)}</select></div>
        <div className="field"><label>Direction</label><select value={form.direction} onChange={e=>setForm(p=>({...p,direction:e.target.value}))}><option>LONG</option><option>SHORT</option></select></div>
        <div className="field"><label>Entry</label><input type="number" value={form.entry} onChange={e=>setForm(p=>({...p,entry:e.target.value}))}/></div>
        <div className="field"><label>SL</label><input type="number" value={form.sl} onChange={e=>setForm(p=>({...p,sl:e.target.value}))}/></div>
        <div className="field"><label>TP</label><input type="number" value={form.tp} onChange={e=>setForm(p=>({...p,tp:e.target.value}))}/></div>
        <div className="field"><label>Lot</label><input type="number" value={form.lot} onChange={e=>setForm(p=>({...p,lot:e.target.value}))} step="0.01"/></div>
        <div className="field"><label>Result</label><select value={form.result} onChange={e=>setForm(p=>({...p,result:e.target.value}))}><option value="win">Win</option><option value="loss">Loss</option><option value="be">BE</option><option value="open">Open</option></select></div>
        <div className="field"><label>P&L (₹)</label><input type="number" value={form.pnl_inr} onChange={e=>setForm(p=>({...p,pnl_inr:e.target.value}))}/></div>
      </div>
      <div className="field"><label>Notes</label><textarea value={form.notes} onChange={e=>setForm(p=>({...p,notes:e.target.value}))} rows={2}/></div>
      <div style={{display:'flex',gap:8,marginTop:7}}>
        <button className="btn btn-green" onClick={submit}>Save</button>
        <button className="btn btn-ghost" onClick={()=>window.open(BASE+'/api/trades/export','_blank')}>CSV</button>
      </div>
    </div>
    <div className="card">
      <div className="card-hd">All trades ({(trades||[]).length})</div>
      <div style={{overflowX:'auto'}}><table className="tbl">
        <thead><tr><th>#</th><th>Time</th><th>Symbol</th><th>Strategy</th><th>Dir</th><th>Entry</th><th>SL</th><th>TP</th><th>RR</th><th>Result</th><th>P&L ₹</th><th/></tr></thead>
        <tbody>
          {(trades||[]).length===0&&<tr><td colSpan={12} style={{textAlign:'center',color:'var(--t3)',padding:18}}>No trades yet</td></tr>}
          {[...(trades||[])].reverse().map((t,i)=>{
            const s=STRATS.find(x=>x.n===t.strategy)||{c:'var(--t2)',e:''};
            return(<tr key={t.id||i}>
              <td style={{color:'var(--t3)'}}>{(trades?.length||0)-i}</td>
              <td style={{whiteSpace:'nowrap'}}>{t.time}</td>
              <td><span className="badge bb">{t.symbol}</span></td>
              <td style={{fontSize:9,color:s.c,fontWeight:700}}>{s.e} {t.strategy}</td>
              <td><span className={`badge ${t.direction==='LONG'||t.direction==='buy'?'bg':'br'}`}>{t.direction}</span></td>
              <td style={{fontFamily:'monospace'}}>${t.entry}</td>
              <td style={{color:'var(--red)',fontFamily:'monospace'}}>${t.sl}</td>
              <td style={{color:'var(--green)',fontFamily:'monospace'}}>${t.tp}</td>
              <td style={{color:'var(--amber)',fontWeight:700}}>1:{t.rr}</td>
              <td><span className={`badge ${t.result==='win'?'bg':t.result==='loss'?'br':t.result==='open'?'ba':'bb'}`}>{t.result?.toUpperCase()}</span></td>
              <td style={{fontWeight:700,color:(t.pnl_inr||0)>=0?'var(--green)':'var(--red)'}}>{fINR(t.pnl_inr||0,true)}</td>
              <td><span style={{color:'var(--red)',cursor:'pointer'}} onClick={()=>onDelete(t.id)}>✕</span></td>
            </tr>);
          })}
        </tbody>
      </table></div>
    </div>
  </div>);
}

function PageCalculator(){
  const [bal,setBal]=useState(83000);
  const [tpd,setTpd]=useState(15);
  const [wr,setWr]=useState(55);
  const [rr,setRr]=useState(1.5);
  const [rsk,setRsk]=useState(1);
  const exp=wr/100*rr-(1-wr/100);
  const mo=Math.round(exp*bal*(rsk/100)*tpd*22);
  const pct=(mo/bal*100).toFixed(1);
  return(<div className="g2">
    <div className="card">
      <div className="card-hd">Ultimate bot projection</div>
      <div style={{padding:'7px 10px',background:'var(--gdim)',border:'.5px solid var(--gbrd)',borderRadius:'var(--rs)',fontSize:10,color:'var(--green)',marginBottom:10}}>
        9 strategies × 4 pairs = up to 36 signals/scan. Expected: 10-20 good trades/day.
      </div>
      <div className="field"><label>Capital (₹)</label><input type="number" value={bal} onChange={e=>setBal(+e.target.value)}/></div>
      <div className="field"><label>Trades per day</label><input type="number" value={tpd} onChange={e=>setTpd(+e.target.value)}/></div>
      <div className="field"><label>Win rate (%)</label><input type="number" value={wr} onChange={e=>setWr(+e.target.value)}/></div>
      <div className="field"><label>Avg R:R</label><input type="number" value={rr} step="0.5" onChange={e=>setRr(+e.target.value)}/></div>
      <div className="field"><label>Risk %</label><input type="number" value={rsk} step="0.5" onChange={e=>setRsk(+e.target.value)}/></div>
      <div style={{background:'var(--s2)',border:'.5px solid var(--b1)',borderRadius:'var(--rs)',padding:11,marginTop:6}}>
        {[['Monthly trades',tpd*22,'var(--t1)'],['Expectancy',exp.toFixed(2)+'R',exp>0?'var(--green)':'var(--red)'],['Monthly profit',fINR(mo,true),mo>=0?'var(--green)':'var(--red)'],['Monthly %',(+pct>0?'+':'')+pct+'%',mo>=0?'var(--green)':'var(--red)'],['6 months',fINR(Math.round(bal*Math.pow(1+mo/bal,6))),'var(--t1)'],['12 months',fINR(Math.round(bal*Math.pow(1+mo/bal,12))),'var(--green)']].map(([l,v,c])=>(
          <div key={l} style={{display:'flex',justifyContent:'space-between',padding:'5px 0',borderBottom:'.5px solid var(--b1)',fontSize:11}}>
            <span style={{color:'var(--t2)'}}>{l}</span><b style={{color:c}}>{v}</b>
          </div>
        ))}
      </div>
    </div>
    <div className="card">
      <div className="card-hd">All 9 strategies</div>
      {STRATS.map(s=>(
        <div key={s.k} style={{display:'flex',alignItems:'center',gap:8,padding:'5px 0',borderBottom:'.5px solid var(--b1)'}}>
          <span style={{fontSize:13}}>{s.e}</span>
          <div style={{flex:1}}><div style={{fontSize:10,fontWeight:600,color:s.c}}>{s.n}</div></div>
          <span style={{fontSize:10,color:'var(--green)',minWidth:50}}>{s.wr}</span>
          <span style={{fontSize:10,color:'var(--amber)',minWidth:40}}>{s.t}</span>
          <span style={{fontSize:10,color:'var(--blue)',minWidth:35}}>{s.r}</span>
        </div>
      ))}
    </div>
  </div>);
}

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
  const total=pos.reduce((a,p)=>a+(p.profit||0),0);
  return(<div>
    <div className="stats">
      <div className="stat"><div className="stat-l">Open</div><div className="stat-v w">{pos.length}</div></div>
      <div className="stat"><div className="stat-l">P&L $</div><div className={`stat-v ${total>=0?'g':'r'}`}>{total>=0?'+':''}${total.toFixed(2)}</div></div>
      <div className="stat"><div className="stat-l">P&L ₹</div><div className={`stat-v ${total>=0?'g':'r'}`}>{fINR(total*USD_INR,true)}</div></div>
    </div>
    <div className="card">
      <div className="card-hd">MT5 positions <span style={{fontSize:10,color:'var(--t3)',fontWeight:400}}>5s refresh</span></div>
      {pos.length===0&&<div style={{padding:20,textAlign:'center',color:'var(--t3)',fontSize:12}}>No open positions</div>}
      {pos.length>0&&<div style={{overflowX:'auto'}}><table className="tbl">
        <thead><tr><th>Ticket</th><th>Symbol</th><th>Strategy</th><th>Type</th><th>Vol</th><th>Open</th><th>SL</th><th>TP</th><th>P&L $</th><th>P&L ₹</th><th>Action</th></tr></thead>
        <tbody>{pos.map(p=>(
          <tr key={p.ticket}>
            <td style={{fontFamily:'monospace',color:'var(--t3)'}}>#{p.ticket}</td>
            <td><span className="badge bb">{p.symbol}</span></td>
            <td style={{fontSize:9,color:'var(--t2)'}}>{p.comment||'—'}</td>
            <td><span className={`badge ${p.type==='BUY'?'bg':'br'}`}>{p.type}</span></td>
            <td>{p.volume}</td>
            <td style={{fontFamily:'monospace'}}>${p.open?.toFixed(2)}</td>
            <td style={{color:'var(--red)',fontFamily:'monospace'}}>${p.sl?.toFixed(2)}</td>
            <td style={{color:'var(--green)',fontFamily:'monospace'}}>${p.tp?.toFixed(2)}</td>
            <td style={{fontWeight:700,color:p.profit>=0?'var(--green)':'var(--red)'}}>{p.profit>=0?'+':''}${p.profit?.toFixed(2)}</td>
            <td style={{fontWeight:700,color:p.profit>=0?'var(--green)':'var(--red)'}}>{fINR((p.profit||0)*USD_INR,true)}</td>
            <td><button className="btn btn-red" style={{padding:'3px 8px',fontSize:9}} onClick={()=>closePos(p.ticket)} disabled={closing===p.ticket}>{closing===p.ticket?'...':'Close'}</button></td>
          </tr>
        ))}</tbody>
      </table></div>}
    </div>
  </div>);
}

function PageSettings({cfg,setCfg,onSave}){
  return(<div className="g2">
    <div className="card">
      <div className="card-hd">Settings</div>
      <div className="field"><label>Balance (₹)</label><input type="number" value={cfg.account_balance_inr||83000} onChange={e=>setCfg(p=>({...p,account_balance_inr:+e.target.value}))}/></div>
      <div className="field"><label>Risk per trade (%)</label><input type="number" value={cfg.risk_pct||1} step="0.5" onChange={e=>setCfg(p=>({...p,risk_pct:+e.target.value}))}/></div>
      <div className="field"><label>Max trades/day</label><input type="number" value={cfg.max_trades||20} onChange={e=>setCfg(p=>({...p,max_trades:+e.target.value}))}/></div>
      <div className="field"><label>Daily loss limit (%)</label><input type="number" value={cfg.daily_limit||3} onChange={e=>setCfg(p=>({...p,daily_limit:+e.target.value}))}/></div>
      <div className="field"><label>Partial close</label><select value={cfg.partial_close||50} onChange={e=>setCfg(p=>({...p,partial_close:+e.target.value}))}><option value={50}>50%</option><option value={0}>Off</option></select></div>
      <div className="field"><label>Trail pips</label><select value={cfg.trail_pips||8} onChange={e=>setCfg(p=>({...p,trail_pips:+e.target.value}))}><option value={5}>5</option><option value={8}>8</option><option value={10}>10</option></select></div>
      <div className="field"><label>Scan interval</label><select value={cfg.scan_interval||10} onChange={e=>setCfg(p=>({...p,scan_interval:+e.target.value}))}><option value={5}>5s</option><option value={10}>10s</option><option value={15}>15s</option><option value={30}>30s</option></select></div>
      <button className="btn btn-green" style={{width:'100%',marginTop:8}} onClick={onSave}>Save</button>
    </div>
    <div className="card">
      <div className="card-hd">Pairs + strategies</div>
      <div style={{fontSize:9,fontWeight:700,color:'var(--t3)',marginBottom:5,textTransform:'uppercase',letterSpacing:'.05em'}}>Pairs</div>
      {PAIRS.map(p=>(<div key={p} className="toggle-row"><span className="toggle-lbl">{p}</span><button className={`tog ${cfg.pairs?.[p]?'on':''}`} onClick={()=>setCfg(pv=>({...pv,pairs:{...pv.pairs,[p]:!pv.pairs?.[p]}}))} /></div>))}
      <div style={{fontSize:9,fontWeight:700,color:'var(--t3)',margin:'10px 0 5px',textTransform:'uppercase',letterSpacing:'.05em'}}>Strategies</div>
      {STRATS.map(s=>(<div key={s.k} className="toggle-row"><span style={{fontSize:10,color:cfg.strategies?.[s.k]?s.c:'var(--t3)'}}>{s.e} {s.n}</span><button className={`tog ${cfg.strategies?.[s.k]?'on':''}`} onClick={()=>setCfg(p=>({...p,strategies:{...p.strategies,[s.k]:!p.strategies?.[s.k]}}))} /></div>))}
    </div>
  </div>);
}

function PageGuide(){
  return(<div>
    <div style={{padding:'9px 12px',background:'var(--gdim)',border:'1px solid var(--gbrd)',borderRadius:'var(--r)',fontSize:11,color:'var(--green)',marginBottom:12,lineHeight:1.6}}>
      Ultimate Bot runs on port 5003. You now have 4 complete bots:<br/>
      SMC Pro (5000) | ICT Silver Bullet (5001) | Scalp Pro (5002) | Ultimate (5003)
    </div>
    {[
      {n:1,t:'Start backend',b:'cd ultimate_bot\\backend\npython server.py\n(runs on port 5003)'},
      {n:2,t:'Start frontend',b:'cd ultimate_bot\\frontend\nset PORT=3003\nnpm install\nnpm start\n(opens http://localhost:3003)'},
      {n:3,t:'Connect MT5',b:'Enter: 108250997 / your password / MetaQuotes-Demo\nClick Test MT5 → green Connected'},
      {n:4,t:'Select strategies',b:'All 9 ON = up to 20 trades/day\nFor quality: keep EMA + RSI + BB Squeeze + Stoch+RSI ON\nFor speed: keep all ON'},
      {n:5,t:'When each strategy fires',b:'EMA Scalp:      Any time during London+NY\nRSI+EMA:        Any time during London+NY\nLondon Breakout: 1:30 PM IST ONLY\nSMC Fast:       1:30 PM – 9:30 PM IST\nMACD+EMA:       Any time London+NY\nBB Squeeze:     Any time (rare but powerful)\nStoch+RSI:      Any time London+NY\nVWAP Bounce:    Any time London+NY\nCCI Momentum:   Any time London+NY'},
    ].map(s=>(
      <div key={s.n} style={{display:'flex',gap:12,padding:'11px 0',borderBottom:'.5px solid var(--b1)'}}>
        <div style={{width:24,height:24,borderRadius:'50%',background:'var(--gdim)',border:'1px solid var(--gbrd)',color:'var(--green)',fontSize:11,fontWeight:700,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>{s.n}</div>
        <div>
          <div style={{fontSize:12,fontWeight:700,color:'var(--t1)',marginBottom:4}}>{s.t}</div>
          <div style={{background:'var(--bg)',border:'.5px solid var(--b1)',borderRadius:'var(--rs)',padding:'7px 11px',fontFamily:'monospace',fontSize:10,color:'#7dd3fc',lineHeight:1.9,whiteSpace:'pre-wrap'}}>{s.b}</div>
        </div>
      </div>
    ))}
  </div>);
}

export default function App(){
  const [tab,setTab]=useState(0);
  const [dash,setDash]=useState(null);
  const [bs,setBs]=useState({running:false,connected_mt5:false,connected_tg:false,scan_count:0,signals_total:0,signals_taken:0,signals_skipped:0,last_price:{XAUUSD:4300,GBPUSD:1.274,EURUSD:1.082,USDJPY:149.5},last_skip:'',open_positions:[],daily_pnl:0,account:{},alerts:[],daily_trades:0,indicators:{},strategy_stats:{}});
  const [trades,setTrades]=useState([]);
  const [cfg,setCfg]=useState({mt5_login:'108250997',mt5_password:'',mt5_server:'MetaQuotes-Demo',tg_token:'',tg_chat_id:'8283638918',risk_pct:1,max_trades:20,daily_limit:3,partial_close:50,trail_pips:8,scan_interval:10,account_balance_inr:83000,pairs:{XAUUSD:true,GBPUSD:true,EURUSD:true,USDJPY:true},strategies:{EMA_SCALP:true,RSI_EMA:true,LONDON_BREAKOUT:true,SMC_FAST:true,MACD_EMA:true,BOLLINGER_SQUEEZE:true,STOCH_RSI:true,VWAP_BOUNCE:true,CCI_MOMENTUM:true}});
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
        const ws=new WebSocket('ws://localhost:5003/socket.io/?EIO=4&transport=websocket');
        ws.onmessage=e=>{try{const raw=e.data;if(!raw.startsWith('4'))return;const d=JSON.parse(raw.slice(2));if(Array.isArray(d)&&d[0]==='update'){const s=d[1];setBs(pv=>({...pv,...s}));if(s.trades)setTrades(s.trades);refresh();}}catch{}};
        ws.onclose=()=>setTimeout(connect,4000); wsRef.current=ws;
      }catch{}
    };
    connect(); return()=>{try{wsRef.current?.close();}catch{}};
  },[refresh]);

  const onStart=async()=>{if(!mt5Ok){toast.error('Connect MT5 first');return;}setLoading(true);const r=await api.post('/api/bot/start',{});if(r.ok)toast.success('Ultimate Bot — 9 strategies active!');else toast.error(r.msg||'Failed');await refresh();setLoading(false);};
  const onStop=async()=>{setLoading(true);await api.post('/api/bot/stop',{});await refresh();setLoading(false);toast.success('Stopped');};
  const onSave=async()=>{const r=await api.post('/api/config',cfg);if(r.ok)toast.success('Saved');};
  const onTestMT5=async()=>{setTm5(true);const r=await api.post('/api/mt5/test',{login:cfg.mt5_login,password:cfg.mt5_password,server:cfg.mt5_server});if(r.ok){setMt5Ok(true);toast.success(`MT5 Connected! $${r.balance?.toFixed(2)}`);}else toast.error('MT5: '+(r.error||'Failed'));setTm5(false);};
  const onTestTg=async()=>{setTtg(true);const r=await api.post('/api/telegram/test',{token:cfg.tg_token,chat_id:cfg.tg_chat_id});if(r.ok){setTgOk(true);toast.success('Telegram working!');}else toast.error('TG: '+(r.error||'Failed'));setTtg(false);};
  const onAddTrade=async t=>{const r=await api.post('/api/trades',t);if(r.id)setTrades(p=>[...p,r]);};
  const onDelTrade=async id=>{await api.del(`/api/trades/${id}`);setTrades(p=>p.filter(t=>t.id!==id));toast.success('Deleted');};

  const pnl=dash?.total_pnl||0;
  const goldPrice=bs.last_price?.XAUUSD||4300;
  const activeStrats=Object.values(cfg.strategies||{}).filter(Boolean).length;

  return(<>
    <style>{css}</style>
    <div className="app">
      <Toaster position="top-right" toastOptions={{style:{background:'#1a1e2a',color:'#f0f2fa',border:'1px solid #1e2333'}}}/>
      <div className="topbar">
        <div className="logo">
          <div className="pulse" style={{background:bs.running?'var(--green)':'var(--t3)',boxShadow:bs.running?'0 0 6px var(--green)':'none'}}/>
          ULTIMATE BOT
        </div>
        <span style={{fontSize:9,fontWeight:700,padding:'3px 7px',borderRadius:20,background:'var(--adim)',color:'var(--amber)',border:'.5px solid var(--abrd)'}}>XAUUSD ${Number(goldPrice).toFixed(2)}</span>
        <span style={{fontSize:9,padding:'3px 7px',borderRadius:20,background:'var(--gdim)',color:'var(--green)',border:'.5px solid var(--gbrd)'}}>{activeStrats}/9 strategies</span>
        <span style={{fontSize:9,padding:'3px 7px',borderRadius:20,background:'var(--bdim)',color:'var(--blue)',border:'.5px solid var(--bbrd)'}}>Scan #{bs.scan_count||0}</span>
        <span style={{fontSize:9,padding:'3px 7px',borderRadius:20,background:'var(--s2)',color:'var(--t2)',border:'.5px solid var(--b1)'}}>{bs.daily_trades||0} trades today</span>
        <div style={{marginLeft:'auto',display:'flex',alignItems:'center',gap:12}}>
          <div style={{textAlign:'right'}}><div style={{fontSize:8,color:'var(--t3)',textTransform:'uppercase',letterSpacing:'.05em'}}>P&L</div><div style={{fontSize:12,fontWeight:700,color:pnl>=0?'var(--green)':'var(--red)'}}>{fINR(pnl,true)}</div></div>
          <div style={{textAlign:'right'}}><div style={{fontSize:8,color:'var(--t3)',textTransform:'uppercase',letterSpacing:'.05em'}}>Win rate</div><div style={{fontSize:12,fontWeight:700,color:(dash?.win_rate||0)>=52?'var(--green)':'var(--amber)'}}>{dash?.win_rate!=null?dash.win_rate+'%':'—'}</div></div>
          <div style={{textAlign:'right'}}><div style={{fontSize:8,color:'var(--t3)',textTransform:'uppercase',letterSpacing:'.05em'}}>Signals</div><div style={{fontSize:12,fontWeight:700,color:'var(--green)'}}>{bs.signals_taken||0}</div></div>
          <div style={{display:'flex',alignItems:'center',gap:5,padding:'4px 9px',borderRadius:20,border:'.5px solid var(--b1)',fontSize:10,fontWeight:700,color:bs.running?'var(--green)':'var(--t3)'}}>
            <div style={{width:5,height:5,borderRadius:'50%',background:bs.running?'var(--green)':'var(--t3)',boxShadow:bs.running?'0 0 4px var(--green)':'none'}}/>
            {bs.running?'Running':'Stopped'}
          </div>
          <span style={{fontSize:9,color:'var(--t3)'}}>{clock}</span>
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
            {tab===2&&<PageIndicators bs={bs}/>}
            {tab===3&&<PageStrategies cfg={cfg} setCfg={setCfg} onSave={onSave}/>}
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
