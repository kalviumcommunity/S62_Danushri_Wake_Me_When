import React, { useState, useEffect, useRef } from "react";
import { startDemo } from "./lib/demo";
// ─── TRIAGE ANIMATION ────────────────────────────────────────────────────────
const TRIAGE_EVENTS = [
  { title:"Urgent: Board Review",  time:"9:00 AM",  keep:true,  dot:"#059669" },
  { title:"Weekly Standup",        time:"9:30 AM",  keep:false, dot:"#94a3b8" },
  { title:"Investor Call",         time:"7:30 PM",  keep:true,  dot:"#8b5cf6" },
  { title:"Coffee Chat",           time:"11:00 AM", keep:false, dot:"#94a3b8" },
  { title:"Client Demo — Req.",    time:"2:00 PM",  keep:true,  dot:"#7c3aed" },
  { title:"Design Sync",           time:"3:00 PM",  keep:false, dot:"#94a3b8" },
  { title:"Attention: Launch",     time:"11:30 AM", keep:true,  dot:"#f59e0b" },
  { title:"Sprint Retro",          time:"4:00 PM",  keep:false, dot:"#94a3b8" },
];
let _tid = 0;

function TriageAnimation() {
  const [queue,   setQueue]   = useState([]);
  const [kept,    setKept]    = useState([]);
  const [dropped, setDropped] = useState([]);
  const [scanning,setScanning]= useState(false);
  const pool = useRef(0);
  const tmrs = useRef([]);
  const t = (fn, ms) => { const id = setTimeout(fn, ms); tmrs.current.push(id); };

  useEffect(() => {
    const cycle = () => {
      const ev = TRIAGE_EVENTS[pool.current++ % TRIAGE_EVENTS.length];
      const id = ++_tid;
      const card = { ...ev, id, phase:"enter" };
      setQueue(q => [...q.slice(-1), card]);
      t(() => setScanning(true),  500);
      t(() => setScanning(false), 1400);
      t(() => setQueue(q => q.map(c => c.id===id ? {...c,phase:"decide"} : c)), 1500);
      t(() => {
        setQueue(q => q.filter(c => c.id!==id));
        if (ev.keep) setKept(k  => [{...card,phase:"settled"},...k].slice(0,3));
        else         setDropped(d => [{...card,phase:"settled"},...d].slice(0,3));
      }, 2300);
      t(cycle, 3200);
    };
    t(cycle, 400);
    return () => tmrs.current.forEach(clearTimeout);
  }, []);

  return (
    <div style={{width:"100%",height:"100%",display:"flex",flexDirection:"column",
      padding:"22px 22px 18px",fontFamily:"Inter,system-ui,sans-serif",
      background:"linear-gradient(160deg,#e4f2f8 0%,#eef9ff 35%,#eff3ff 70%,#eafaf5 100%)"}}>
      <style>{`
        @keyframes card-enter  {from{opacity:0;transform:translateY(-16px) scale(.96)}to{opacity:1;transform:translateY(0) scale(1)}}
        @keyframes card-decide {0%{transform:scale(1)}50%{transform:scale(1.02)}100%{transform:scale(1)}}
        @keyframes scan-line   {from{width:0%}to{width:100%}}
        @keyframes col-in      {from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:translateY(0)}}
        @keyframes pulse-dot   {0%,100%{opacity:1;transform:scale(1)}50%{opacity:.25;transform:scale(.4)}}
      `}</style>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:"16px"}}>
        <div style={{display:"flex",alignItems:"center",gap:"6px"}}>
          <div style={{width:"6px",height:"6px",borderRadius:"50%",background:"#059669",animation:"pulse-dot 1.8s ease-in-out infinite"}}/>
          <span style={{fontSize:"10px",fontWeight:700,color:"#059669",letterSpacing:".1em",textTransform:"uppercase"}}>Triage — Live</span>
        </div>
        <span style={{fontSize:"10px",color:"#94a3b8"}}>{new Date().toLocaleDateString("en-US",{weekday:"short",month:"short",day:"numeric"})}</span>
      </div>
      <div style={{marginBottom:"14px"}}>
        <div style={{fontSize:"9px",fontWeight:600,color:"#94a3b8",letterSpacing:".1em",textTransform:"uppercase",marginBottom:"8px"}}>Incoming</div>
        <div style={{minHeight:"64px"}}>
          {queue.map(card=>(
            <div key={card.id} style={{animation:card.phase==="enter"?"card-enter .4s cubic-bezier(.34,1.56,.64,1) both":card.phase==="decide"?"card-decide .4s ease both":undefined}}>
              {scanning&&card.phase==="enter"&&<div style={{height:"2px",marginBottom:"5px",borderRadius:"2px",background:"linear-gradient(90deg,transparent,#059669,transparent)",animation:"scan-line .9s ease forwards"}}/>}
              <div style={{display:"flex",alignItems:"center",gap:"10px",padding:"11px 14px",borderRadius:"12px",
                background:card.keep?"rgba(240,253,250,.98)":"rgba(248,250,252,.9)",
                border:`1px solid ${card.keep?"rgba(5,150,105,.25)":"rgba(226,232,240,.8)"}`,
                boxShadow:card.keep?"0 2px 14px rgba(5,150,105,.12)":"none"}}>
                <div style={{width:"8px",height:"8px",borderRadius:"50%",flexShrink:0,background:card.dot,boxShadow:card.keep?`0 0 6px ${card.dot}`:"none"}}/>
                <div>
                  <div style={{fontSize:"12px",fontWeight:600,color:card.keep?"#0f172a":"#94a3b8"}}>{card.title}</div>
                  <div style={{fontSize:"10px",color:"#94a3b8",marginTop:"1px"}}>{card.time}</div>
                </div>
              </div>
            </div>
          ))}
          {queue.length===0&&<div style={{display:"flex",alignItems:"center",gap:"8px",padding:"12px 0"}}><div style={{width:"18px",height:"2px",borderRadius:"1px",background:"rgba(148,163,184,.3)"}}/><span style={{fontSize:"10px",color:"#cbd5e1"}}>Waiting for next meeting…</span></div>}
        </div>
      </div>
      <div style={{display:"flex",alignItems:"center",gap:"8px",marginBottom:"14px"}}>
        <div style={{flex:1,height:"1px",background:"linear-gradient(to right,transparent,rgba(5,150,105,.25))"}}/>
        <div style={{fontSize:"9px",fontWeight:700,color:"#059669",letterSpacing:".1em",textTransform:"uppercase",padding:"4px 10px",background:"rgba(240,253,250,.95)",border:"1px solid rgba(5,150,105,.2)",borderRadius:"10px"}}>Smart Filter ↓</div>
        <div style={{flex:1,height:"1px",background:"linear-gradient(to left,transparent,rgba(5,150,105,.25))"}}/>
      </div>
      <div style={{display:"flex",gap:"10px",flex:1}}>
        <div style={{flex:1}}>
          <div style={{display:"flex",alignItems:"center",gap:"5px",marginBottom:"8px"}}>
            <div style={{width:"5px",height:"5px",borderRadius:"50%",background:"#94a3b8"}}/>
            <span style={{fontSize:"9px",fontWeight:700,color:"#94a3b8",letterSpacing:".08em",textTransform:"uppercase"}}>Filtered out</span>
            <span style={{marginLeft:"auto",fontSize:"9px",fontWeight:700,color:"#cbd5e1",background:"rgba(0,0,0,.05)",borderRadius:"6px",padding:"1px 6px"}}>{dropped.length}</span>
          </div>
          <div style={{display:"flex",flexDirection:"column",gap:"5px"}}>
            {dropped.map(card=>(
              <div key={card.id} style={{animation:"col-in .35s ease both",display:"flex",alignItems:"center",gap:"7px",padding:"7px 10px",borderRadius:"9px",background:"rgba(248,250,252,.9)",border:"1px solid rgba(226,232,240,.7)",opacity:.55}}>
                <div style={{width:"6px",height:"6px",borderRadius:"50%",flexShrink:0,background:"#cbd5e1"}}/>
                <div><div style={{fontSize:"10px",fontWeight:500,color:"#94a3b8",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",maxWidth:"90px"}}>{card.title}</div><div style={{fontSize:"9px",color:"#cbd5e1"}}>{card.time}</div></div>
              </div>
            ))}
          </div>
        </div>
        <div style={{width:"1px",background:"rgba(203,213,225,.4)",borderRadius:"1px"}}/>
        <div style={{flex:1}}>
          <div style={{display:"flex",alignItems:"center",gap:"5px",marginBottom:"8px"}}>
            <div style={{width:"5px",height:"5px",borderRadius:"50%",background:"#059669"}}/>
            <span style={{fontSize:"9px",fontWeight:700,color:"#059669",letterSpacing:".08em",textTransform:"uppercase"}}>Wake me</span>
            <span style={{marginLeft:"auto",fontSize:"9px",fontWeight:700,color:"#059669",background:"rgba(5,150,105,.1)",borderRadius:"6px",padding:"1px 6px"}}>{kept.length}</span>
          </div>
          <div style={{display:"flex",flexDirection:"column",gap:"5px"}}>
            {kept.map((card,i)=>(
              <div key={card.id} style={{animation:"col-in .35s ease both",animationDelay:`${i*.05}s`,display:"flex",alignItems:"center",gap:"7px",padding:"7px 10px",borderRadius:"9px",background:"rgba(240,253,250,.98)",border:`1px solid ${card.dot}35`,boxShadow:`0 2px 10px ${card.dot}15`}}>
                <div style={{width:"6px",height:"6px",borderRadius:"50%",flexShrink:0,background:card.dot,boxShadow:`0 0 5px ${card.dot}`}}/>
                <div><div style={{fontSize:"10px",fontWeight:600,color:"#0f172a",whiteSpace:"nowrap",overflow:"hidden",textOverflow:"ellipsis",maxWidth:"90px"}}>{card.title}</div><div style={{fontSize:"9px",color:"#64748b"}}>{card.time}</div></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── ICONS / PILLS DATA ───────────────────────────────────────────────────────
const mkSvg = c => ({
  mail:     <svg width="21" height="21" viewBox="0 0 24 24" fill="none"><rect x="3" y="6" width="18" height="13" rx="2.5" stroke={c} strokeWidth="1.8"/><path d="M3 8l9 6 9-6" stroke={c} strokeWidth="1.8" strokeLinecap="round"/></svg>,
  bell:     <svg width="21" height="21" viewBox="0 0 24 24" fill="none"><path d="M12 3c-4 0-6 3-6 6v4l-2 2v1h16v-1l-2-2V9c0-3-2-6-6-6z" stroke={c} strokeWidth="1.8" strokeLinejoin="round"/><path d="M10 18a2 2 0 004 0" stroke={c} strokeWidth="1.8" strokeLinecap="round"/></svg>,
  calendar: <svg width="21" height="21" viewBox="0 0 24 24" fill="none"><rect x="3" y="4" width="18" height="17" rx="3" stroke={c} strokeWidth="1.8"/><path d="M3 9h18" stroke={c} strokeWidth="1.8"/><path d="M8 2v4M16 2v4" stroke={c} strokeWidth="1.8" strokeLinecap="round"/></svg>,
  check:    <svg width="21" height="21" viewBox="0 0 24 24" fill="none"><path d="M9 11l3 3 7-7" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/><rect x="3" y="3" width="18" height="18" rx="3" stroke={c} strokeWidth="1.8"/></svg>,
  person:   <svg width="21" height="21" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="8" r="4" stroke={c} strokeWidth="1.8"/><path d="M5 20c0-4 3-6 7-6s7 2 7 6" stroke={c} strokeWidth="1.8" strokeLinecap="round"/></svg>,
});
const PILLS = {
  urgent:    { dot:"#ef4444", border:"rgba(239,68,68,.25)",   bg:"rgba(255,246,246,.95)", text:"Urgent: Board Review",      bold:true  },
  urgent2:   { dot:"#f59e0b", border:"rgba(245,158,11,.25)",  bg:"rgba(255,252,235,.95)", text:"Attention: Launch Meeting", bold:true  },
  wake1:     { dot:"#059669", border:"rgba(5,150,105,.25)",  bg:"rgba(240,253,250,.95)", text:"Investor Call — Wake me",   bold:true  },
  wake2:     { dot:"#059669", border:"rgba(5,150,105,.25)",  bg:"rgba(240,253,250,.95)", text:"Client Demo — Required",    bold:true  },
  check2:    { dot:"#8b5cf6", border:"rgba(139,92,246,.25)",  bg:"rgba(245,243,255,.95)", text:"Board Review — Required",   bold:true  },
  filtered1: { dot:"#94a3b8", border:"rgba(148,163,184,.25)", bg:"rgba(248,250,252,.88)", text:"Weekly Standup — Filtered", bold:false },
  filtered2: { dot:"#94a3b8", border:"rgba(148,163,184,.25)", bg:"rgba(248,250,252,.88)", text:"Coffee Chat — Filtered",    bold:false },
};
const FLOAT_ITEMS = [
  { t:"i", icon:"bell",     color:"#7c3aed", border:"rgba(124,58,237,.28)",   top:"12vh", left:"1.5%", anim:"fi1 8s ease-in-out infinite" },
  { t:"p", k:"filtered1",   top:"32vh", left:"1%",   anim:"fi4 9s ease-in-out infinite .6s" },
  { t:"i", icon:"check",    color:"#059669", border:"rgba(5,150,105,.28)",  top:"55vh", left:"2%",   anim:"fi3 9s ease-in-out infinite .4s" },
  { t:"p", k:"urgent",      top:"76vh", left:"1%",   anim:"fi6 10s ease-in-out infinite 2s" },
  { t:"p", k:"wake1",       top:"6vh",  left:"14%",  anim:"fi2 8s ease-in-out infinite 1s" },
  { t:"i", icon:"calendar", color:"#8b5cf6", border:"rgba(139,92,246,.28)",  top:"22vh", left:"15%",  anim:"fi5 10s ease-in-out infinite 2s" },
  { t:"i", icon:"person",   color:"#059669", border:"rgba(5,150,105,.28)",  top:"70vh", left:"14%",  anim:"fi7 9s ease-in-out infinite 1.5s" },
  { t:"p", k:"filtered2",   top:"84vh", left:"13%",  anim:"fi3 8s ease-in-out infinite" },
  { t:"i", icon:"mail",     color:"#f59e0b", border:"rgba(245,158,11,.28)",  top:"10vh", left:"40%",  anim:"fi6 9s ease-in-out infinite 1s" },
  { t:"i", icon:"bell",     color:"#8b5cf6", border:"rgba(139,92,246,.28)",  top:"44vh", left:"41%",  anim:"fi1 9s ease-in-out infinite 3s" },
  { t:"i", icon:"check",    color:"#7c3aed", border:"rgba(124,58,237,.28)",   top:"78vh", left:"40%",  anim:"fi5 8s ease-in-out infinite 2s" },
  { t:"i", icon:"person",   color:"#059669", border:"rgba(5,150,105,.28)",  top:"7vh",  left:"53%",  anim:"fi4 10s ease-in-out infinite 1s" },
  { t:"p", k:"check2",      top:"30vh", left:"52%",  anim:"fi8 9s ease-in-out infinite .5s" },
  { t:"i", icon:"calendar", color:"#7c3aed", border:"rgba(124,58,237,.28)",   top:"62vh", left:"53%",  anim:"fi2 8s ease-in-out infinite 2.5s" },
  { t:"i", icon:"mail",     color:"#8b5cf6", border:"rgba(139,92,246,.28)",  top:"82vh", left:"52%",  anim:"fi7 7s ease-in-out infinite 3s" },
  { t:"i", icon:"check",    color:"#f59e0b", border:"rgba(245,158,11,.28)",  top:"5vh",  right:"14%", anim:"fi3 8s ease-in-out infinite .8s" },
  { t:"p", k:"urgent2",     top:"20vh", right:"13%", anim:"fi5 9s ease-in-out infinite 1.5s" },
  { t:"i", icon:"bell",     color:"#059669", border:"rgba(5,150,105,.28)",  top:"72vh", right:"15%", anim:"fi6 8s ease-in-out infinite" },
  { t:"p", k:"wake2",       top:"85vh", right:"14%", anim:"fi1 10s ease-in-out infinite 2s" },
  { t:"p", k:"filtered1",   top:"10vh", right:"1%",  anim:"fi7 8s ease-in-out infinite .5s" },
  { t:"i", icon:"mail",     color:"#059669", border:"rgba(5,150,105,.28)",  top:"35vh", right:"2%",  anim:"fi4 9s ease-in-out infinite 1s" },
  { t:"i", icon:"person",   color:"#8b5cf6", border:"rgba(139,92,246,.28)",  top:"58vh", right:"1.5%",anim:"fi2 7s ease-in-out infinite 3s" },
  { t:"p", k:"filtered2",   top:"80vh", right:"1%",  anim:"fi8 9s ease-in-out infinite 1.5s" },
];

// ─── LANDING PAGE ─────────────────────────────────────────────────────────────
function LoginScreen() {
  return (
    <div style={{width:"100vw",minHeight:"100vh",overflowY:"auto",fontFamily:"'Inter',system-ui,sans-serif",
      background:"linear-gradient(160deg,#e4f2f8 0%,#eef9ff 35%,#eff3ff 70%,#eafaf5 100%)"}}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=DM+Serif+Display:ital@0;1&display=swap');
        *,*::before,*::after{box-sizing:border-box;}
        @keyframes fade-up    {from{opacity:0;transform:translateY(20px)}to{opacity:1;transform:translateY(0)}}
        @keyframes shimmer    {from{background-position:-300% center}to{background-position:300% center}}
        @keyframes btn-shine  {0%{left:-80%;opacity:0}20%{opacity:.35}100%{left:130%;opacity:0}}
        @keyframes float-card {0%,100%{transform:translateY(0px)}50%{transform:translateY(-8px)}}
        @keyframes arrow-jump {0%,100%{transform:translateY(0)}40%{transform:translateY(8px)}60%{transform:translateY(8px)}}
        @keyframes fi1{0%,100%{transform:translate(0,0) rotate(0deg)}33%{transform:translate(8px,-14px) rotate(4deg)}66%{transform:translate(-6px,8px) rotate(-3deg)}}
        @keyframes fi2{0%,100%{transform:translate(0,0) rotate(0deg)}40%{transform:translate(-10px,-10px) rotate(-5deg)}80%{transform:translate(6px,12px) rotate(3deg)}}
        @keyframes fi3{0%,100%{transform:translate(0,0) rotate(0deg)}50%{transform:translate(12px,-8px) rotate(6deg)}}
        @keyframes fi4{0%,100%{transform:translate(0,0) rotate(0deg)}45%{transform:translate(-8px,10px) rotate(-4deg)}90%{transform:translate(10px,-6px) rotate(3deg)}}
        @keyframes fi5{0%,100%{transform:translate(0,0) rotate(0deg)}35%{transform:translate(5px,13px) rotate(-6deg)}70%{transform:translate(-11px,-6px) rotate(4deg)}}
        @keyframes fi6{0%,100%{transform:translate(0,0) rotate(0deg)}50%{transform:translate(-7px,-13px) rotate(5deg)}}
        @keyframes fi7{0%,100%{transform:translate(0,0) rotate(0deg)}40%{transform:translate(10px,8px) rotate(-3deg)}80%{transform:translate(-8px,-10px) rotate(5deg)}}
        @keyframes fi8{0%,100%{transform:translate(0,0) rotate(0deg)}60%{transform:translate(-9px,11px) rotate(-4deg)}}
        .cta-primary:hover   {filter:brightness(1.1);}
        .cta-secondary:hover {border-color:rgba(5,150,105,.4)!important;background:rgba(255,255,255,.98)!important;}
        ::-webkit-scrollbar  {width:0;}
      `}</style>

      {/* FLOATING ICONS */}
      {FLOAT_ITEMS.map((item, i) => {
        const pos = {position:"fixed",zIndex:0,pointerEvents:"none",top:item.top,
          ...(item.left  ? {left:item.left}  : {}),
          ...(item.right ? {right:item.right} : {}),
          animation:item.anim};
        if (item.t === "p") {
          const p = PILLS[item.k];
          return (
            <div key={i} style={{...pos,opacity:p.bold?.88:.62}}>
              <div style={{padding:"7px 11px",borderRadius:"11px",background:p.bg,border:`1px solid ${p.border}`,
                boxShadow:"0 3px 14px rgba(0,0,0,.07)",display:"flex",alignItems:"center",gap:"6px",whiteSpace:"nowrap"}}>
                <div style={{width:"7px",height:"7px",borderRadius:"50%",background:p.dot,flexShrink:0}}/>
                <span style={{fontSize:"11px",fontWeight:p.bold?600:400,color:p.bold?"#374151":"#94a3b8"}}>{p.text}</span>
              </div>
            </div>
          );
        }
        return (
          <div key={i} style={pos}>
            <div style={{width:"44px",height:"44px",borderRadius:"13px",background:"rgba(255,255,255,.9)",
              border:`1px solid ${item.border}`,boxShadow:"0 4px 16px rgba(0,0,0,.08)",
              display:"flex",alignItems:"center",justifyContent:"center"}}>
              {mkSvg(item.color)[item.icon]}
            </div>
          </div>
        );
      })}

      <div style={{position:"relative",zIndex:3}}>

        {/* NAVBAR */}
        <nav style={{display:"flex",alignItems:"center",justifyContent:"space-between",
          padding:"18px 56px",borderBottom:"1px solid rgba(203,213,225,.3)",
          background:"rgba(255,255,255,.7)",backdropFilter:"blur(16px)",
          position:"sticky",top:0,zIndex:20}}>
          <div style={{display:"flex",alignItems:"center",gap:"10px"}}>
            <img src="/logo.jpg" alt="WMW" style={{width:"34px",height:"34px",borderRadius:"10px",objectFit:"cover",boxShadow:"0 3px 12px rgba(0,0,0,.12)"}}/>
            <span style={{fontSize:"15px",fontWeight:700,color:"#0f172a",letterSpacing:"-.02em"}}>Wake Me When</span>
          </div>
          <div style={{display:"flex",gap:"10px"}}>
            <a href="/login" className="cta-secondary" style={{fontSize:"13px",fontWeight:600,color:"#374151",textDecoration:"none",padding:"8px 18px",borderRadius:"9px",border:"1.5px solid rgba(203,213,225,.9)",background:"rgba(255,255,255,.85)",transition:"all .2s"}}>Log in</a>
            <a href="/signup" className="cta-primary" style={{position:"relative",overflow:"hidden",fontSize:"13px",fontWeight:600,color:"#fff",textDecoration:"none",padding:"8px 18px",borderRadius:"9px",background:"linear-gradient(135deg,#0d9488,#0891b2)",boxShadow:"0 4px 16px rgba(13,148,136,.3)",transition:"filter .2s"}}>
              Get started free
            </a>
          </div>
        </nav>

        {/* HERO */}
        <section style={{display:"flex",minHeight:"calc(100vh - 65px)",alignItems:"stretch"}}>
          <div style={{width:"50%",display:"flex",flexDirection:"column",justifyContent:"center",alignItems:"center",padding:"60px 48px",textAlign:"center",position:"relative",zIndex:5}}>
            <div style={{animation:"fade-up .5s ease both",marginBottom:"18px"}}>
              <img src="/logo.jpg" alt="WMW" style={{width:"60px",height:"60px",borderRadius:"18px",objectFit:"cover",boxShadow:"0 6px 28px rgba(0,0,0,.14)"}}/>
            </div>
            <h1 style={{fontFamily:"'DM Serif Display',Georgia,serif",fontSize:"clamp(42px,4.8vw,62px)",fontWeight:400,lineHeight:1.04,letterSpacing:"-.03em",color:"#0f172a",marginBottom:"14px",animation:"fade-up .5s ease .06s both"}}>
              Wake Me{" "}
              <em style={{fontStyle:"italic",background:"linear-gradient(135deg,#059669,#7c3aed,#059669)",backgroundSize:"300% auto",WebkitBackgroundClip:"text",WebkitTextFillColor:"transparent",animation:"shimmer 6s linear infinite"}}>When</em>
            </h1>
            <p style={{fontSize:"17px",fontWeight:500,color:"#374151",marginBottom:"10px",animation:"fade-up .5s ease .1s both"}}>Not every meeting deserves to wake you.</p>
            <p style={{fontSize:"14px",color:"#94a3b8",lineHeight:1.8,maxWidth:"340px",marginBottom:"32px",animation:"fade-up .5s ease .14s both"}}>
              Your calendar has too many meetings. Most don't need you. Wake Me When runs quietly in the background and only interrupts you when you're truly needed.
            </p>
            <div style={{display:"flex",gap:"12px",justifyContent:"center",animation:"fade-up .5s ease .18s both"}}>
              <a href="/signup" className="cta-primary" style={{position:"relative",overflow:"hidden",display:"inline-flex",alignItems:"center",padding:"13px 30px",borderRadius:"12px",color:"#fff",fontSize:"14px",fontWeight:600,textDecoration:"none",background:"linear-gradient(135deg,#0d9488,#0891b2)",boxShadow:"0 6px 24px rgba(13,148,136,.35)",transition:"filter .2s"}}>
                Get started free
              </a>
              <a href="/login" className="cta-secondary" style={{display:"inline-flex",alignItems:"center",padding:"13px 26px",borderRadius:"12px",color:"#374151",fontSize:"14px",fontWeight:500,textDecoration:"none",background:"rgba(255,255,255,.88)",border:"1.5px solid rgba(203,213,225,.8)",transition:"all .2s"}}>Log in</a>
            </div>
            <button onClick={startDemo} style={{marginTop:"14px",background:"none",border:"none",cursor:"pointer",fontSize:"13px",fontWeight:600,color:"#0d9488",textDecoration:"underline",textUnderlineOffset:"3px",animation:"fade-up .5s ease .22s both"}}>
              ▶ Try the live demo (no sign-in needed)
            </button>
            <div style={{marginTop:"44px",display:"flex",flexDirection:"column",alignItems:"center",gap:"6px",animation:"fade-up .5s ease .28s both"}}>
              <span style={{fontSize:"10px",color:"#94a3b8",letterSpacing:".1em",fontWeight:600,textTransform:"uppercase"}}>Scroll to explore</span>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" style={{animation:"arrow-jump 1.4s ease-in-out infinite"}}>
                <circle cx="12" cy="12" r="10" stroke="rgba(148,163,184,.4)" strokeWidth="1.2"/>
                <path d="M12 8v8M12 16l-3-3M12 16l3-3" stroke="#94a3b8" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
          </div>
          <div style={{width:"50%",display:"flex",alignItems:"center",justifyContent:"center",padding:"60px 48px",borderLeft:"1px solid rgba(203,213,225,.4)",position:"relative",zIndex:5}}>
            <div style={{width:"100%",maxWidth:"480px",borderRadius:"22px",overflow:"hidden",boxShadow:"0 16px 60px rgba(0,0,0,.1), 0 3px 14px rgba(0,0,0,.05)",border:"1px solid rgba(203,213,225,.55)",background:"#fff",animation:"float-card 7s ease-in-out infinite"}}>
              <TriageAnimation/>
            </div>
          </div>
        </section>

        {/* FEATURES */}
        <section style={{padding:"80px 56px",background:"#ffffff",position:"relative",zIndex:10}}>
          <div style={{textAlign:"center",marginBottom:"48px"}}>
            <h2 style={{fontFamily:"'DM Serif Display',Georgia,serif",fontSize:"36px",fontWeight:400,color:"#0f172a",margin:"0 0 12px"}}>Everything you need, nothing you don't</h2>
            <p style={{fontSize:"14px",color:"#64748b",maxWidth:"460px",margin:"0 auto",lineHeight:1.75}}>Wake Me When works silently in the background — set the rules once, and it handles the rest.</p>
          </div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:"16px",maxWidth:"1100px",margin:"0 auto"}}>
            {[
              {icon:"📅",bg:"rgba(240,253,250,.9)",border:"rgba(5,150,105,.2)",title:"Calendar sync",   desc:"Connects to Google Calendar and monitors every event in real time, 24/7."},
              {icon:"🤖",bg:"rgba(245,243,255,.9)",border:"rgba(139,92,246,.2)",title:"Smart triage",    desc:"Checks meeting title, attendees and your rules to decide if you're truly needed."},
              {icon:"🔔",bg:"rgba(240,249,255,.9)",border:"rgba(124,58,237,.2)", title:"Smart alerts",    desc:"Only notifies you when a meeting matches your rules — all noise suppressed."},
              {icon:"⚙️",bg:"rgba(255,251,235,.9)",border:"rgba(245,158,11,.2)",title:"Custom rules",    desc:"Set keywords, work hours, attendee filters and urgency thresholds your way."},
            ].map(({icon,bg,border,title,desc})=>(
              <div key={title} style={{padding:"24px 20px",borderRadius:"18px",background:bg,border:`1px solid ${border}`,boxShadow:"0 2px 14px rgba(0,0,0,.05)",textAlign:"center",transition:"all .25s",cursor:"default"}}
                onMouseEnter={e=>{e.currentTarget.style.transform="translateY(-4px)";e.currentTarget.style.boxShadow="0 10px 32px rgba(0,0,0,.1)";}}
                onMouseLeave={e=>{e.currentTarget.style.transform="";e.currentTarget.style.boxShadow="0 2px 14px rgba(0,0,0,.05)";}}>
                <div style={{fontSize:"30px",marginBottom:"12px"}}>{icon}</div>
                <div style={{fontSize:"13px",fontWeight:700,color:"#0f172a",marginBottom:"8px"}}>{title}</div>
                <div style={{fontSize:"12px",color:"#64748b",lineHeight:1.7}}>{desc}</div>
              </div>
            ))}
          </div>
        </section>

        {/* ── HOW IT WORKS — CONTENT UPDATED ── */}
        <section style={{padding:"80px 56px",background:"#f8faff",position:"relative",zIndex:10}}>
          <div style={{textAlign:"center",marginBottom:"52px"}}>
            <span style={{fontSize:"10px",fontWeight:700,color:"#8b5cf6",letterSpacing:".12em",textTransform:"uppercase"}}>HOW IT WORKS</span>
            <h2 style={{fontFamily:"'DM Serif Display',Georgia,serif",fontSize:"36px",fontWeight:400,color:"#0f172a",margin:"10px 0"}}>Up and running in minutes</h2>
          </div>
          <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:"0",maxWidth:"860px",margin:"0 auto",position:"relative"}}>
            <div style={{position:"absolute",top:"27px",left:"calc(16.66% + 12px)",right:"calc(16.66% + 12px)",height:"2px",background:"linear-gradient(to right,rgba(5,150,105,.3),rgba(124,58,237,.3))",zIndex:0}}/>
            {[
              {
                n:"1", color:"#059669", bg:"rgba(240,253,250,.9)", border:"rgba(5,150,105,.3)",
                title:"Sign up & connect your calendar",
                desc:"Create your account and connect your Google Calendar. We only need read access — your events stay private.",
              },
              {
                n:"2", color:"#8b5cf6", bg:"rgba(245,243,255,.9)", border:"rgba(139,92,246,.3)",
                title:"Set your filters & working hours",
                desc:"Tell us your work hours, add keywords like 'urgent' or 'attention', and choose whether to include weekend or after-hours meetings.",
              },
              {
                n:"3", color:"#7c3aed", bg:"rgba(240,249,255,.9)", border:"rgba(124,58,237,.3)",
                title:"Get alerted only when it matters",
                desc:"We scan every meeting and surface only the ones that are marked important, contain your keywords, or explicitly need you as an attendee.",
              },
            ].map(({n,color,bg,border,title,desc})=>(
              <div key={n} style={{display:"flex",flexDirection:"column",alignItems:"center",textAlign:"center",padding:"0 32px",position:"relative",zIndex:1}}>
                <div style={{width:"56px",height:"56px",borderRadius:"50%",background:bg,border:`2px solid ${border}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:"18px",fontWeight:700,color,marginBottom:"22px",boxShadow:`0 4px 18px ${color}20`}}>{n}</div>
                <div style={{fontSize:"14px",fontWeight:700,color:"#0f172a",marginBottom:"8px"}}>{title}</div>
                <div style={{fontSize:"12.5px",color:"#64748b",lineHeight:1.8}}>{desc}</div>
              </div>
            ))}
          </div>
        </section>

        {/* ── WHO IT'S FOR — CONTENT UPDATED ── */}
        <section style={{padding:"80px 56px",background:"#ffffff",position:"relative",zIndex:10}}>
          <div style={{textAlign:"center",marginBottom:"52px"}}>
            <span style={{fontSize:"10px",fontWeight:700,color:"#7c3aed",letterSpacing:".12em",textTransform:"uppercase"}}>WHO IT'S FOR</span>
            <h2 style={{fontFamily:"'DM Serif Display',Georgia,serif",fontSize:"36px",fontWeight:400,color:"#0f172a",margin:"10px 0 12px"}}>Built for anyone drowning in calendar invites</h2>
            <p style={{fontSize:"14px",color:"#64748b",maxWidth:"440px",margin:"0 auto",lineHeight:1.8}}>If your Google Calendar is full but most meetings don't actually need you — Wake Me When is for you.</p>
          </div>
          <div style={{maxWidth:"980px",margin:"0 auto",display:"grid",gridTemplateColumns:"1fr 1fr",gap:"18px"}}>
            {[
              {
                emoji:"💻", title:"Students & Interns",
                desc:"You get added to every team meeting even when you're not really needed. Wake Me When checks if you're actually in the 'To' field and only alerts you when your presence genuinely matters.",
                bg:"rgba(240,253,250,.7)", border:"rgba(5,150,105,.2)",
              },
              {
                emoji:"📊", title:"Working Professionals",
                desc:"Back-to-back meetings eat your whole day. Set your working hours and keywords — Wake Me When filters out the noise and only pings you for meetings flagged urgent, important, or critical.",
                bg:"rgba(245,243,255,.7)", border:"rgba(139,92,246,.2)",
              },
              {
                emoji:"🚀", title:"Freelancers & Consultants",
                desc:"You work across multiple clients and time zones. After-hours meetings sneak up on you. Wake Me When tracks meetings outside your work window and groups them so nothing slips through.",
                bg:"rgba(240,249,255,.7)", border:"rgba(124,58,237,.2)",
              },
              {
                emoji:"🎨", title:"Remote & Async Teams",
                desc:"Not every Slack invite needs a response. Wake Me When connects to your Google Calendar and surfaces only the meetings where you are a required attendee or the topic is genuinely urgent.",
                bg:"rgba(255,251,235,.7)", border:"rgba(245,158,11,.2)",
              },
            ].map(({emoji,title,desc,bg,border})=>(
              <div key={title} style={{padding:"30px 28px",borderRadius:"20px",background:bg,border:`1px solid ${border}`,boxShadow:"0 2px 16px rgba(0,0,0,.04)",display:"flex",gap:"20px",alignItems:"flex-start",transition:"all .25s",cursor:"default"}}
                onMouseEnter={e=>{e.currentTarget.style.transform="translateY(-3px)";e.currentTarget.style.boxShadow="0 12px 36px rgba(0,0,0,.09)";}}
                onMouseLeave={e=>{e.currentTarget.style.transform="";e.currentTarget.style.boxShadow="0 2px 16px rgba(0,0,0,.04)";}}>
                <div style={{fontSize:"34px",lineHeight:1,flexShrink:0,marginTop:"2px"}}>{emoji}</div>
                <div>
                  <div style={{fontSize:"15px",fontWeight:700,color:"#0f172a",marginBottom:"10px"}}>{title}</div>
                  <div style={{fontSize:"13px",color:"#64748b",lineHeight:1.85}}>{desc}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ── FINAL CTA — CONTENT UPDATED ── */}
        <section style={{padding:"80px 56px",textAlign:"center",background:"#f8faff",position:"relative",zIndex:10}}>
          <div style={{maxWidth:"500px",margin:"0 auto",background:"linear-gradient(135deg,rgba(5,150,105,.09),rgba(139,92,246,.07))",border:"1px solid rgba(5,150,105,.18)",borderRadius:"24px",padding:"48px 40px"}}>
            <div style={{fontSize:"36px",marginBottom:"14px"}}>⏰</div>
            <h2 style={{fontFamily:"'DM Serif Display',Georgia,serif",fontSize:"30px",fontWeight:400,color:"#0f172a",marginBottom:"12px"}}>Stop attending meetings that don't need you.</h2>
            <p style={{fontSize:"14px",color:"#64748b",lineHeight:1.8,marginBottom:"28px"}}>Connect your Google Calendar, set your preferences once, and let Wake Me When do the filtering. You'll only hear from us when it actually matters.</p>
            <a href="/signup" className="cta-primary" style={{display:"inline-flex",alignItems:"center",padding:"14px 38px",borderRadius:"13px",color:"#fff",fontSize:"15px",fontWeight:600,textDecoration:"none",background:"linear-gradient(135deg,#0d9488,#0891b2)",boxShadow:"0 8px 28px rgba(13,148,136,.32)",transition:"filter .2s"}}>Connect my calendar →</a>
            <div style={{marginTop:"12px"}}>
              <button onClick={startDemo} style={{background:"none",border:"none",cursor:"pointer",fontSize:"13px",fontWeight:600,color:"#0d9488",textDecoration:"underline",textUnderlineOffset:"3px"}}>or try the live demo first</button>
            </div>
            <p style={{fontSize:"11px",color:"#cbd5e1",marginTop:"14px"}}>Free to use · Google Calendar required</p>
            <p style={{fontSize:"11px",color:"#94a3b8",marginTop:"8px",lineHeight:1.7}}>
              We request read-only Google Calendar access only to find your important meetings and remind you about them.
              We never modify your calendar, sell your data, or use it for ads. <a href="/privacy.html" style={{color:"#0d9488"}}>Privacy Policy</a>
            </p>
          </div>
        </section>

        {/* FOOTER */}
        <footer style={{padding:"20px 56px",display:"flex",alignItems:"center",justifyContent:"space-between",background:"#f0f4f8",position:"relative",zIndex:10}}>
          <div style={{display:"flex",alignItems:"center",gap:"8px"}}>
            <img src="/logo.jpg" alt="WMW" style={{width:"24px",height:"24px",borderRadius:"6px",objectFit:"cover"}}/>
            <span style={{fontSize:"12px",color:"#94a3b8"}}>Wake Me When</span>
          </div>
          <div style={{display:"flex",alignItems:"center",gap:"16px",fontSize:"12px"}}>
            <a href="/privacy.html" style={{color:"#64748b",textDecoration:"none"}}>Privacy Policy</a>
            <a href="/terms.html" style={{color:"#64748b",textDecoration:"none"}}>Terms of Service</a>
            <span style={{fontSize:"11px",color:"#cbd5e1"}}>Your time, your rules.</span>
          </div>
        </footer>

      </div>
    </div>
  );
}

export default LoginScreen;
