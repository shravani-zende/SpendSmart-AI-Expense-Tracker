/* ============ 2. DATA: categories, colors, sample data ============ */
const EXP_CATS=["Food","Transport","Shopping","Bills","Entertainment","Health","Other"];
const INC_CATS=["Salary","Freelance","Investments","Other"];
const COLORS={Food:"#7c3aed",Transport:"#a78bfa",Shopping:"#d946ef",Bills:"#4f46e5",Entertainment:"#ec4899",Health:"#14b8a6",Other:"#94a3b8",Salary:"#0f9d6b",Freelance:"#10b981",Investments:"#059669"};
const DEFAULT_BUDGETS={total:45000,Food:9000,Transport:4000,Shopping:6000,Bills:26000,Entertainment:3000,Health:2500,Other:2000};
const KEY="spendsmart-v1";

const pad=n=>String(n).padStart(2,"0");
const monthKey=(y,m)=>y+"-"+pad(m+1);
const today=new Date();

// Builds 6 months of sample transactions relative to today
function makeSample(){
  const t=[],tpl=[[1,"income","Salary","Monthly salary",85000],[1,"expense","Bills","House rent",22000],[3,"expense","Food","Big Bazaar groceries",3200],
  [5,"expense","Transport","Uber rides",1400],[7,"expense","Entertainment","Netflix & Spotify",899],[9,"expense","Bills","Electricity bill",1850],
  [12,"expense","Food","Swiggy dinner",1250],[14,"expense","Shopping","Amazon order",3400],[17,"expense","Health","Pharmacy",780],
  [19,"expense","Transport","Metro card recharge",1000],[22,"expense","Food","Cafe & snacks",1800],[25,"expense","Entertainment","Movie night",1100],[26,"income","Freelance","Design project",12000]];
  for(let k=0;k<6;k++){
    const d=new Date(today.getFullYear(),today.getMonth()-k,1);
    tpl.forEach((r,i)=>{
      if(r[2]==="Freelance"&&k%2)return;
      const f=r[1]==="expense"&&r[2]!=="Bills"?1+((k*3+i)%5-2)*0.08:1;
      t.push({id:"s"+k+"_"+i,date:d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(r[0]),type:r[1],cat:r[2],desc:r[3],amt:Math.round(r[4]*f)});
    });
  }
  return t;
}

/* ============ 3. STATE + SAVING (localStorage can fail, so always try/catch) ============ */
let state={tx:makeSample(),budgets:{...DEFAULT_BUDGETS},month:monthKey(today.getFullYear(),today.getMonth())};
let formType="expense";
try{const saved=JSON.parse(localStorage.getItem(KEY));if(saved&&saved.tx)state={...state,...saved};}catch(e){}
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch(e){}}

/* ============ 4. HELPER FUNCTIONS (pure calculations, no screen code) ============ */
const $=s=>document.querySelector(s);
const inr=n=>"₹"+Math.round(n).toLocaleString("en-IN");
const esc=s=>s.replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const sum=a=>a.reduce((x,t)=>x+t.amt,0);
const inMonth=(m,type)=>state.tx.filter(t=>t.date.startsWith(m)&&(!type||t.type===type));
function shiftMonth(m,by){const [y,mo]=m.split("-").map(Number);const d=new Date(y,mo-1+by,1);return monthKey(d.getFullYear(),d.getMonth());}
function monthName(m,short){const [y,mo]=m.split("-").map(Number);return new Date(y,mo-1,1).toLocaleString("en-IN",{month:short?"short":"long",year:short?undefined:"numeric"});}
function byCategory(m){const o={};inMonth(m,"expense").forEach(t=>o[t.cat]=(o[t.cat]||0)+t.amt);return o;}

/* ============ 5. AI ASSISTANT (rule-based: reads your data, matches keywords) ============ */
function answer(q){
  q=q.toLowerCase();const m=state.month,spent=sum(inMonth(m,"expense")),earned=sum(inMonth(m,"income"));
  const cats=Object.entries(byCategory(m)).sort((a,b)=>b[1]-a[1]),name=monthName(m);
  if(!spent)return "I don’t see any expenses for "+name+" yet. Add a few and ask again!";
  if(/(most|biggest|highest|top|where)/.test(q))return "In "+name+", your biggest category is "+cats[0][0]+" at "+inr(cats[0][1])+" ("+Math.round(cats[0][1]/spent*100)+"% of spending).\nNext: "+cats.slice(1,3).map(c=>c[0]+" "+inr(c[1])).join(", ")+".";
  if(/(save|saving|savings)/.test(q)){const s=earned-spent;return "In "+name+" you earned "+inr(earned)+" and spent "+inr(spent)+", so you saved "+inr(s)+(earned?" ("+Math.round(s/earned*100)+"% of income).":".")+(earned&&s/earned<0.2?"\nA common goal is 20%. Trimming "+cats[0][0]+" is the easiest place to start.":"\nNice work, that’s a healthy savings rate.");}
  if(/(budget|limit|over)/.test(q)){const over=cats.filter(c=>state.budgets[c[0]]&&c[1]>state.budgets[c[0]]);return "You’ve used "+inr(spent)+" of your "+inr(state.budgets.total)+" budget ("+Math.round(spent/state.budgets.total*100)+"%).\n"+(over.length?"Over budget: "+over.map(c=>c[0]+" (+"+inr(c[1]-state.budgets[c[0]])+")").join(", ")+".":"All categories are within their limits.");}
  if(/(last|previous|compare|vs|than)/.test(q)){const p=sum(inMonth(shiftMonth(m,-1),"expense")),d=spent-p;return p?"You spent "+inr(spent)+" in "+name+" versus "+inr(p)+" the month before, "+(d>0?"up ":"down ")+inr(Math.abs(d))+" ("+Math.abs(Math.round(d/p*100))+"%).":"There’s no data for the previous month to compare.";}
  if(/(tip|advice|suggest|help|reduce|cut)/.test(q))return "Based on "+name+":\n• "+cats[0][0]+" is your top spend, so set a tighter limit for it.\n• Review subscriptions in Entertainment.\n• Move leftover money into savings on payday, not at month-end.";
  return "I can answer questions like:\n• Where did I spend the most?\n• How much did I save?\n• Am I over budget?\n• Compare with last month\n• Give me saving tips";
}
const chat=[{who:"ai",text:"Hi! I’m your spending assistant. Pick a question below or type your own."}];
function say(who,text){chat.push({who,text});renderChat();}
function renderChat(){const el=$("#chat");el.innerHTML=chat.map(c=>'<div class="msg '+(c.who==="ai"?"ai":"me")+'">'+esc(c.text)+"</div>").join("");el.scrollTop=el.scrollHeight;}

/* ============ 6. RENDER FUNCTIONS (turn state into HTML) ============ */
function renderMonths(){
  const set=new Set(state.tx.map(t=>t.date.slice(0,7)));set.add(state.month);
  $("#month").innerHTML=[...set].sort().reverse().map(m=>'<option value="'+m+'"'+(m===state.month?" selected":"")+">"+monthName(m)+"</option>").join("");
}
function renderStats(){
  const all=state.tx,bal=sum(all.filter(t=>t.type==="income"))-sum(all.filter(t=>t.type==="expense"));
  $("#bal").textContent=inr(bal);$("#inc").textContent=inr(sum(inMonth(state.month,"income")));$("#exp").textContent=inr(sum(inMonth(state.month,"expense")));
}
function renderBudget(){
  const spent=sum(inMonth(state.month,"expense")),tot=state.budgets.total||0,pct=tot?spent/tot*100:0,by=byCategory(state.month);
  $("#budget").value=tot;
  const f=$("#bfill");f.style.width=Math.min(pct,100)+"%";f.style.background=pct>100?"var(--bad)":pct>80?"var(--warn)":"var(--p2)";
  $("#btxt").textContent=inr(spent)+" spent of "+inr(tot)+" · "+(tot-spent>=0?inr(tot-spent)+" left":inr(spent-tot)+" over budget");
  $("#cats").innerHTML=EXP_CATS.map(c=>{const s=by[c]||0,b=state.budgets[c]||0,p=b?s/b*100:0;
    return '<div class="cat"><span>'+c+' <span class="sub">'+inr(s)+'</span></span><input type="number" min="0" data-cat="'+c+'" value="'+b+'" aria-label="'+c+' budget"><div class="bar"><i style="width:'+Math.min(p,100)+"%;background:"+(p>100?"var(--bad)":COLORS[c])+'"></i></div></div>';}).join("");
}
function renderCharts(){
  // Chart 1: grouped bars drawn with plain SVG
  const ms=[];for(let i=5;i>=0;i--)ms.push(shiftMonth(state.month,-i));
  const data=ms.map(m=>[sum(inMonth(m,"income")),sum(inMonth(m,"expense"))]),max=Math.max(1,...data.flat()),H=170,W=420,bw=22;
  let svg='<svg viewBox="0 0 '+W+" "+(H+28)+'" width="100%" style="min-width:320px" role="img" aria-label="Monthly income and expenses">';
  data.forEach((d,i)=>{const x=i*70+14;
    [[d[0],"#8b5cf6"],[d[1],"#d9345b"]].forEach((b,j)=>{const h=b[0]/max*H;svg+='<rect x="'+(x+j*(bw+3))+'" y="'+(H-h)+'" width="'+bw+'" height="'+h+'" rx="4" fill="'+b[1]+'"><title>'+inr(b[0])+"</title></rect>";});
    svg+='<text x="'+(x+bw)+'" y="'+(H+18)+'" text-anchor="middle" font-size="12" fill="var(--mute)">'+monthName(ms[i],true)+"</text>";});
  $("#c1").innerHTML=svg+"</svg>";
  // Chart 2: horizontal bars per category for the chosen month
  const cats=Object.entries(byCategory(state.month)).sort((a,b)=>b[1]-a[1]),tot=cats.reduce((x,c)=>x+c[1],0);
  $("#c2").innerHTML=cats.length?cats.map(c=>'<div style="margin-bottom:10px"><div class="row" style="flex-wrap:nowrap;justify-content:space-between"><span>'+c[0]+'</span><span class="sub" style="flex:none">'+inr(c[1])+" · "+Math.round(c[1]/tot*100)+'%</span></div><div class="bar"><i style="width:'+c[1]/tot*100+"%;background:"+COLORS[c[0]]+'"></i></div></div>').join(""):'<div class="empty">No expenses this month</div>';
}
function renderList(){
  const q=$("#s").value.trim().toLowerCase(),ft=$("#ft").value,fc=$("#fc").value;
  const rows=state.tx.filter(t=>(ft==="all"||t.type===ft)&&(fc==="all"||t.cat===fc)&&(!q||(t.desc+" "+t.cat).toLowerCase().includes(q))).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,60);
  $("#list").innerHTML=rows.length?rows.map(t=>'<div class="tx"><div class="dot" style="background:'+COLORS[t.cat]+'">'+t.cat[0]+'</div><div class="m"><b>'+esc(t.desc)+'</b><span class="sub">'+t.cat+" · "+new Date(t.date+"T00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"})+'</span></div><b class="'+(t.type==="income"?"good":"bad")+'">'+(t.type==="income"?"+":"−")+inr(t.amt)+'</b><button data-del="'+t.id+'" aria-label="Delete">✕</button></div>').join(""):'<div class="empty">No transactions match your filters</div>';
}
function renderForm(){
  const isExp=formType==="expense";
  document.querySelectorAll(".tab").forEach(b=>b.classList.toggle("on",b.dataset.type===formType));
  $("#cat").innerHTML=(isExp?EXP_CATS:INC_CATS).map(c=>"<option>"+c+"</option>").join("");
  $("#submit").textContent=isExp?"Add expense":"Add income";
}
function render(){renderMonths();renderStats();renderBudget();renderCharts();renderList();}

/* ============ 7. EVENTS (what happens when you click or type) ============ */
document.querySelectorAll(".tab").forEach(b=>b.onclick=()=>{formType=b.dataset.type;renderForm();});
$("#form").onsubmit=e=>{
  e.preventDefault();
  const amt=parseFloat($("#amt").value);if(!(amt>0))return;
  state.tx.push({id:"u"+Date.now(),date:$("#date").value,type:formType,cat:$("#cat").value,desc:$("#desc").value.trim(),amt});
  state.month=$("#date").value.slice(0,7);   // jump to the month you just added to
  $("#desc").value="";$("#amt").value="";save();render();
};
$("#month").onchange=e=>{state.month=e.target.value;save();render();};
$("#budget").onchange=e=>{state.budgets.total=Math.max(0,+e.target.value||0);save();renderBudget();};
$("#cats").onchange=e=>{const c=e.target.dataset.cat;if(c){state.budgets[c]=Math.max(0,+e.target.value||0);save();renderBudget();}};
$("#list").onclick=e=>{const id=e.target.dataset.del;if(id){state.tx=state.tx.filter(t=>t.id!==id);save();render();}};
["#s","#ft","#fc"].forEach(s=>$(s).oninput=renderList);
$("#reset").onclick=()=>{if(!confirm("Replace everything with the sample data? Your own transactions will be lost."))return;state={tx:makeSample(),budgets:{...DEFAULT_BUDGETS},month:monthKey(today.getFullYear(),today.getMonth())};save();render();};
function ask(text){text=text.trim();if(!text)return;say("me",text);setTimeout(()=>say("ai",answer(text)),350);$("#q").value="";}
$("#ask").onclick=()=>ask($("#q").value);
$("#q").onkeydown=e=>{if(e.key==="Enter")ask($("#q").value);};
$("#chips").innerHTML=["Where did I spend the most?","How much did I save?","Am I over budget?","Compare with last month","Saving tips"].map(t=>"<button>"+t+"</button>").join("");
$("#chips").onclick=e=>{if(e.target.tagName==="BUTTON")ask(e.target.textContent);};

/* ============ 8. START UP ============ */
$("#date").value=today.getFullYear()+"-"+pad(today.getMonth()+1)+"-"+pad(today.getDate());
$("#fc").innerHTML='<option value="all">All categories</option>'+[...new Set([...EXP_CATS,...INC_CATS])].map(c=>"<option>"+c+"</option>").join("");
renderForm();renderChat();render();

/* ============ 9. PWA FEATURES ============ */
// 9a. Service worker: lets the app load with no internet
if("serviceWorker" in navigator && location.protocol.startsWith("http")){
  addEventListener("load",()=>navigator.serviceWorker.register("sw.js").catch(()=>{}));
}
// 9b. "Install app" button (Android/desktop Chrome and Edge). iPhone has no such event, so we show a hint instead.
let deferredInstall=null;
addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredInstall=e;$("#install").hidden=false;});
$("#install").onclick=async()=>{if(!deferredInstall)return;deferredInstall.prompt();await deferredInstall.userChoice;deferredInstall=null;$("#install").hidden=true;};
addEventListener("appinstalled",()=>{$("#install").hidden=true;});
const isIOS=/iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
const isStandalone=matchMedia("(display-mode: standalone)").matches||navigator.standalone;
if(isIOS&&!isStandalone)$("#iosHint").hidden=false;
// 9c. Offline badge and request "persistent" storage so the browser is less likely to delete your data
function showNet(){$("#offline").hidden=navigator.onLine;}
addEventListener("online",showNet);addEventListener("offline",showNet);showNet();
try{if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();}catch(e){}
// 9d. Backup: export to a file you keep, import it back (the file is checked before use)
$("#export").onclick=()=>{
  const b=new Blob([JSON.stringify(state,null,2)],{type:"application/json"});
  const a=document.createElement("a");a.href=URL.createObjectURL(b);
  a.download="spendsmart-backup-"+new Date().toISOString().slice(0,10)+".json";a.click();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
};
$("#importBtn").onclick=()=>$("#import").click();
$("#import").onchange=e=>{
  const f=e.target.files[0];if(!f)return;
  const r=new FileReader();
  r.onload=()=>{try{
    const d=JSON.parse(r.result);if(!Array.isArray(d.tx))throw 0;
    const tx=d.tx.filter(t=>t&&/^\d{4}-\d{2}-\d{2}$/.test(t.date)&&(t.type==="income"||t.type==="expense")&&typeof t.desc==="string"&&+t.amt>0&&COLORS[t.cat])
      .map((t,i)=>({id:"i"+i+"_"+Date.now(),date:t.date,type:t.type,cat:t.cat,desc:t.desc.slice(0,60),amt:+t.amt}));
    const budgets={};for(const k in DEFAULT_BUDGETS)budgets[k]=Math.max(0,+(d.budgets||{})[k]||DEFAULT_BUDGETS[k]);
    state={tx,budgets,month:/^\d{4}-\d{2}$/.test(d.month)?d.month:state.month};save();render();alert("Backup restored.");
  }catch(x){alert("That file is not a valid SpendSmart backup.");}};
  r.readAsText(f);e.target.value="";
};
$("#fresh").onclick=()=>{if(confirm("Delete all transactions and start with an empty tracker? This cannot be undone.")){state.tx=[];save();render();}};
// 9e. Highlight the current section in the navigation bar
const navLinks=[...document.querySelectorAll(".nav a")];
const io=new IntersectionObserver(es=>es.forEach(en=>{if(en.isIntersecting)navLinks.forEach(a=>a.classList.toggle("on",a.getAttribute("href")==="#"+en.target.id));}),{rootMargin:"-40% 0px -50% 0px"});
navLinks.forEach(a=>{const t=document.querySelector(a.getAttribute("href"));if(t)io.observe(t);});

