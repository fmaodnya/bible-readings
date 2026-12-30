/* ============ إعدادات ============ */
const CONFIG = {
  // دمج قراءة ٢٩ فبراير مع ٢٨ في السنوات غير الكبيسة (قابل للتغيير — لسه محتاج تأكيد فادي)
  MERGE_FEB29: true,
  PREFETCH: false
};
const MONTHS_AR = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
const DAYS_AR = ['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const MK = 'bibleplan.marks.v1';

const state = { plan:null, manifest:null, books:new Map(), meta:new Map(), taranim:null, taranimFull:null, bodies:new Map(), agpeya:null, salawat:null };
const FK='taranim.fs';
const $app = document.getElementById('app');


/* ============ تحديث المحتوى ============ */
async function hardRefresh(){
  // أوفلاين: مفيش حاجة ننزّلها، فمسح الكاش هنا بيضيّع المحتوى المحفوظ على الفاضي
  if(navigator.onLine === false){ location.reload(); return; }
  try{ const ks = await caches.keys(); await Promise.all(ks.filter(k=>k.indexOf('readings-data')!==0).map(k=>caches.delete(k))); }catch(e){}
  try{ const regs = await navigator.serviceWorker.getRegistrations(); await Promise.all(regs.map(r=>r.unregister())); }catch(e){}
  const base = location.pathname + '?u=' + Date.now();
  location.replace(base + (location.hash && location.hash!=='#/' ? location.hash : '#/taranim'));
}
document.addEventListener('click', e=>{
  const b = e.target.closest('[data-upd]');
  if(!b) return;
  e.preventDefault();
  b.textContent = 'بيحدّث…';
  hardRefresh();
});

/* ============ أدوات ============ */
const num = s => String(s).replace(/[0-9]/g, d => '٠١٢٣٤٥٦٧٨٩'[+d]);
const pad2 = n => String(n).padStart(2,'0');
const isLeap = y => (y%4===0 && y%100!==0) || y%400===0;
function today(){ const d=new Date(); return {y:d.getFullYear(), m:d.getMonth()+1, d:d.getDate(), wd:d.getDay()}; }
function markKey(y,m,d){ return `${y}-${m}-${d}`; }
function allMarks(){ try{ return JSON.parse(localStorage.getItem(MK)||'{}'); }catch(e){ return {}; } }
function getMark(y,m,d){ const a=allMarks()[markKey(y,m,d)]||{}; return {m:!!a.m, n:!!a.n}; }
function toggleMark(y,m,d,f){
  const all=allMarks(); const k=markKey(y,m,d); const cur=all[k]||{};
  cur[f]=!cur[f]; all[k]=cur; localStorage.setItem(MK, JSON.stringify(all)); return cur;
}
async function loadJSON(url){ const r=await fetch(url); if(!r.ok) throw new Error(url); return r.json(); }

/* ============ علامات القراءة لكل قراية ============ */
const RK='bibleplan.reads.v1';
function readsLog(){ try{ return JSON.parse(localStorage.getItem(RK)||'{}'); }catch(e){ return {}; } }
function readKeyOf(y,m,d){ return `${y}-${m}-${d}`; }
function isReadField(key, field){ const l=readsLog(); return !!(l[key] && l[key][field]); }
function toggleReadField(key, field){
  const l=readsLog(); l[key]=l[key]||{};
  if(l[key][field]) delete l[key][field]; else l[key][field]=1;
  if(!Object.keys(l[key]).length) delete l[key];
  localStorage.setItem(RK, JSON.stringify(l));
  return !!(l[key] && l[key][field]);
}
function dayFields(y,m,d){
  const day = dayOf(m,d);
  const f = [];
  if(day){ f.push('ot','nt'); }
  const t = today();
  if(m===2 && d===28 && !isLeap(y) && CONFIG.MERGE_FEB29 && dayOf(2,29)) f.push('ot29','nt29');
  return f;
}
function dayReadCount(y,m,d){
  const f=dayFields(y,m,d), k=readKeyOf(y,m,d);
  return { done: f.filter(x=>isReadField(k,x)).length, total: f.length };
}
function dayIsRead(y,m,d){
  const c=dayReadCount(y,m,d);
  return c.total>0 && c.done===c.total;
}
function streakInfo(){
  const t=today();
  const d=new Date(t.y, t.m-1, t.d);
  if(!dayIsRead(d.getFullYear(), d.getMonth()+1, d.getDate())) d.setDate(d.getDate()-1);
  let streak=0;
  while(true){
    const y=d.getFullYear(), m=d.getMonth()+1, dd=d.getDate();
    if(m===2 && dd===29 && !isLeap(y)){ d.setDate(d.getDate()-1); continue; }
    if(dayOf(m,dd) && dayIsRead(y,m,dd)){ streak++; d.setDate(d.getDate()-1); }
    else break;
  }
  const l=readsLog();
  const done=Object.keys(l).filter(k=>{ const [y,m,dd]=k.split('-').map(Number); return dayIsRead(y,m,dd); }).sort();
  return { streak, lastAny: done.length? done[done.length-1] : null, total: done.length };
}
function fmtDayKey(k){
  const [y,m,d]=k.split('-').map(Number);
  const dt=new Date(y, m-1, d);
  return `${DAYS_AR[dt.getDay()]} ${num(d)} ${MONTHS_AR[m-1]}`;
}

/* ============ بيانات ============ */
async function ensureData(){
  if(!state.plan){
    const [plan, man] = await Promise.all([loadJSON('data/plan.json'), loadJSON('data/manifest.json')]);
    state.plan = plan; state.manifest = man;
    man.books.forEach(b => state.meta.set(b.n, b));
  }
}
function monthOf(m){ return state.plan.months.find(x => x.m === +m); }
function dayOf(m,d){ const mo=monthOf(m); return mo ? mo.days.find(x => x.d === +d) : null; }
function bookMeta(n){ return state.meta.get(+n) || {name:'', n:+n}; }
async function getBook(n){
  n = +n;
  if(state.books.has(n)) return state.books.get(n);
  const b = await loadJSON(`data/books/${pad2(n)}.json`);
  state.books.set(n, b);
  return b;
}

async function ensureTaranim(){
  if(state.taranim) return state.taranim;
  let lastErr=null;
  for(const u of ['data/taranim-index.json','data/taranim-index.json?r='+Date.now(),'data/taranim.json']){
    try{
      const idx = await loadJSON(u);
      const arr = idx.hymns || idx || [];
      if(arr.length){ state.taranim = arr; return state.taranim; }
    }catch(e){ lastErr=e; }
  }
  throw lastErr || new Error('taranim-index');
}
async function hymnBody(id){
  const h = state.taranim.find(x=>x.id===id);
  if(!h) return null;
  if(h.verses) return h;
  const f = h.f || 'h-00';
  if(!state.bodies.has(f)){
    try{ state.bodies.set(f, (await loadJSON(`data/taranim/${f}.json`)).hymns || []); }
    catch(e){ state.bodies.set(f, []); }
  }
  const rec = (state.bodies.get(f)||[]).find(x=>x.id===id);
  return rec ? {id, title:h.title, verses:rec.verses} : null;
}
async function ensureAgpeya(){
  if(!state.agpeya) state.agpeya = await loadJSON('data/agpeya.json');
  return state.agpeya;
}
async function ensureSalawat(){
  if(!state.salawat) state.salawat = await loadJSON('data/salawat.json');
  return state.salawat;
}
function hymnFS(){ const v=parseInt(localStorage.getItem(FK)||'17',10); return isNaN(v)?17:Math.min(26,Math.max(13,v)); }
function applyFS(){ document.documentElement.style.setProperty('--hymn-fs', hymnFS()+'px'); }
function normAr(s){
  return String(s).replace(/[\u064B-\u0652\u0640]/g,'')
    .replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه')
    .replace(/[^\u0621-\u064A0-9A-Za-z ]/g,' ').replace(/\s+/g,' ').trim();
}
function firstLetter(t){ const n=normAr(t); return n.charAt(0)||'#'; }

/* ============ تسميات ============ */
function refLabel(ref){
  if(!ref || ref.error) return '—';
  const name = bookMeta(ref.book).name;
  if(ref.chapters) return name + ' ' + ref.chapters.map(num).join('، ');
  if(ref.from !== undefined) return `${name} ${num(ref.chapter)}:${num(ref.from)}-${num(ref.to)}`;
  if(ref.verse !== undefined) return `${name} ${num(ref.chapter)}:${num(ref.verse)}`;
  return `${name} ${num(ref.chapter)}`;
}
function refLabelShort(ref){
  if(!ref || ref.error) return '—';
  const name = bookMeta(ref.book).name;
  if(ref.chapters){
    const c = ref.chapters;
    if(c.length === 1) return `${name} ${num(c[0])}`;
    return `${name} ${num(c[0])}، ${num(c[c.length-1])}`;
  }
  return refLabel(ref);
}

/* ============ بناء نص القراءة ============ */
async function renderRef(ref, kind){
  const book = await getBook(ref.book);
  const name = book.name;
  let html = `<div class="reading-sec"><div class="head"><span class="tag ${kind}">${kind==='ot'?'العهد القديم':'العهد الجديد'}</span><span class="bk2">${name}</span></div>`;
  if(ref.chapters){
    for(const c of ref.chapters){
      const verses = book.ch[c-1] || [];
      html += `<div class="chapter-h">${name} ${num(c)}</div>`;
      html += verses.map((v,i)=>`<p class="verse"><span class="vn">${num(i+1)}</span>${v}</p>`).join('');
    }
  } else {
    const verses = book.ch[ref.chapter-1] || [];
    const from = (ref.from||1)-1, to = ref.to || verses.length;
    html += `<div class="chapter-h">${name} ${num(ref.chapter)}${ref.from!==undefined?': '+num(ref.from)+'-'+num(ref.to):''}</div>`;
    html += verses.slice(from,to).map((v,i)=>`<p class="verse"><span class="vn">${num(from+i+1)}</span>${v}</p>`).join('');
  }
  return html + '</div>';
}

/* ============ المحتوى أوفلاين ============ */
const DCACHE = 'readings-data';
const DL = { state:'unknown', have:0, total:0, bytes:0, totalBytes:0, running:false, open:false, err:false };
let DLM = null, dlStop = false;
function dlStarted(){ try{ return localStorage.getItem('readings.dl')==='1'; }catch(e){ return false; } }
function dlMarkStarted(){ try{ localStorage.setItem('readings.dl','1'); }catch(e){} }

const ICON_DL = '<svg viewBox="0 0 24 24"><path d="M12 4v9"/><path d="M8.5 10.5L12 14l3.5-3.5"/><path d="M5.5 19h13"/></svg>';
const ICON_OK = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';
const ICON_STOP = '<svg viewBox="0 0 24 24"><path d="M12 4v9"/><path d="M8.5 10.5L12 14l3.5-3.5"/><path d="M5.5 19h13"/></svg>';

function mb(b){ return (b/1048576).toFixed(1); }
function pct(){ return DL.total ? Math.round(DL.have/DL.total*100) : 0; }
function dlRing(p){
  const r = 7.2, c = 2*Math.PI*r;
  return `<svg class="ring" viewBox="0 0 20 20"><circle class="bg" cx="10" cy="10" r="${r}"/><circle class="fg" cx="10" cy="10" r="${r}" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${(c*(1-p/100)).toFixed(1)}"/></svg>`;
}
function dlClass(){
  if(DL.running) return 'run';
  if(DL.state==='done') return 'done';
  if(DL.state==='partial' || DL.err) return 'part';
  return '';
}
function dlBtnHTML(){
  if(DL.running) return dlRing(pct()) + `<span>${num(pct())}٪</span>`;
  if(DL.state==='done') return ICON_OK + '<span>متخزن</span>';
  if(DL.state==='partial' || DL.err) return ICON_DL + '<span>كمّل</span>';
  return ICON_DL + '<span>نزّل</span>';
}
function dlBtnUpdate(){
  const b = document.getElementById('dlbtn');
  if(!b) return;
  b.className = 'off dlbtn ' + dlClass();
  b.innerHTML = dlBtnHTML();
}

async function dlManifest(){ if(!DLM) DLM = await loadJSON('data/offline-manifest.json'); return DLM; }

async function dlMeasure(){
  try{
    const m = await dlManifest();
    const c = await caches.open(DCACHE);
    const keys = new Set((await c.keys()).map(r=>new URL(r.url).pathname));
    let have = 0, bytes = 0;
    m.files.forEach(f=>{ if(keys.has(new URL(f.u, location.href).pathname)){ have++; bytes += f.s; } });
    DL.have = have; DL.total = m.files.length; DL.bytes = bytes; DL.totalBytes = m.total;
    if(!DL.running) DL.state = have===DL.total ? 'done' : (dlStarted() ? 'partial' : 'idle');
  }catch(e){ if(!DL.running) DL.state = 'unknown'; }
  dlBtnUpdate();
  if(DL.open) renderSheet();
  return DL;
}

async function dlRun(){
  if(DL.running) return;
  if(navigator.onLine === false){ DL.err = true; renderSheet(); return; }
  DL.running = true; dlStop = false; DL.err = false; dlMarkStarted();
  dlBtnUpdate(); renderSheet();
  const m = await dlManifest();
  const c = await caches.open(DCACHE);
  const keys = new Set((await c.keys()).map(r=>new URL(r.url).pathname));
  let since = 0;
  for(const f of m.files){
    if(dlStop) break;
    const abs = new URL(f.u, location.href);
    if(keys.has(abs.pathname)) continue;
    try{
      const res = await fetch(abs.href, {cache:'reload'});
      if(!res.ok) throw new Error('HTTP ' + res.status);
      await c.put(new Request(abs.href), res.clone());
      keys.add(abs.pathname); DL.have++; DL.bytes += f.s;
    }catch(e){ DL.err = true; break; }
    if(++since % 2 === 0){ dlBtnUpdate(); renderSheet(); }
  }
  DL.running = false;
  DL.state = (DL.have===m.files.length) ? 'done' : (DL.err ? 'partial' : 'partial');
  dlBtnUpdate(); renderSheet();
}

function sheetHTML(){
  const p = pct();
  const size = mb(DL.totalBytes);
  const total = DL.total;
  let head, body, acts;
  if(DL.running){
    head = `بينزّل… ${num(p)}٪`;
    body = `<div class="bar"><i style="width:${p}%"></i></div>
      <div class="pf"><span>${num(DL.have)} من ${num(total)} ملف</span><span>${num(mb(DL.bytes))} من ${num(size)} ميجا</span></div>
      <p class="hint">سيبه شغال لحد ما يخلص. لو قفلته، اللي نزل بيتحفظ ونكمل من عنده.</p>`;
    acts = `<button class="btn-ghost wide" data-dl="stop">وقف النزول</button>`;
  } else if(DL.state==='done'){
    head = 'كله متخزن على الجهاز';
    body = `<div class="dl-done">${ICON_OK}<span>${num(size)} ميجا</span><span class="sep"></span><span>${num(total)} ملف</span></div>
      <p class="hint">البرنامج بيفتح كله من غير نت: القراءات والترانيم والأجبية.</p>`;
    acts = `<button class="btn-main" data-dl="close">تمام</button>`;
  } else if(DL.state==='partial' || DL.err){
    head = `النزول وقف عند ${num(p)}٪`;
    body = `<div class="bar"><i style="width:${p}%"></i></div>
      <div class="pf"><span>${num(DL.have)} من ${num(total)} ملف</span><span>${num(mb(DL.bytes))} من ${num(size)} ميجا</span></div>
      <p class="hint">اللي نزل محفوظ على الجهاز ومش هيضيع. كمّل وانت على واي فاي.</p>`;
    acts = `<button class="btn-main" data-dl="start">كمّل النزول</button><button class="btn-ghost" data-dl="close">بعدين</button>`;
  } else if(navigator.onLine === false){
    head = 'محتاج نت مرة واحدة';
    body = `<p>المحتوى لسه ما نزلش على الجهاز. نزّله وانت على واي فاي (حوالي ${num(size)} ميجا)، وبعد كده كل حاجة بتفتح من غير نت.</p>`;
    acts = `<button class="btn-ghost" data-dl="close">تمام</button>`;
  } else {
    const left = mb(DL.totalBytes - DL.bytes);
    const part = DL.have>0;
    head = 'المحتوى أوفلاين';
    body = `<p>${part ? 'فاضل ' + num(left) + ' ميجا من المحتوى' : 'المحتوى كله حوالي ' + num(size) + ' ميجا'}: الترانيم (${num(5779)}) والقراءات والأجبية.</p>
      <p class="hint">نزّله مرة واحدة وانت على واي فاي، وبعد كده البرنامج يفتح كله من غير نت.</p>`;
    acts = `<button class="btn-main" data-dl="start">نزّل دلوقتي</button><button class="btn-ghost" data-dl="close">مش دلوقتي</button>`;
  }
  return `<div class="sheet-bd" data-dl="close"></div>
    <div class="sheet" role="dialog" aria-modal="true">
      <div class="sheet-grip"></div>
      <h3>${head}</h3>
      ${body}
      <div class="acts">${acts}</div>
    </div>`;
}
function renderSheet(){
  let el = document.getElementById('dlsheet');
  if(!DL.open){ if(el) el.remove(); return; }
  if(!el){
    el = document.createElement('div');
    el.id = 'dlsheet'; el.className = 'sheet-wrap';
    document.body.appendChild(el);
  }
  el.innerHTML = sheetHTML();
}
async function dlOpen(){ DL.open = true; renderSheet(); await dlMeasure(); renderSheet(); }

document.addEventListener('click', e=>{
  const b = e.target.closest('[data-dl]');
  if(!b) return;
  const a = b.dataset.dl;
  if(a==='open'){ e.preventDefault(); dlOpen(); }
  else if(a==='start'){ e.preventDefault(); dlRun(); }
  else if(a==='stop'){ e.preventDefault(); dlStop = true; }
  else if(a==='close'){ e.preventDefault(); DL.open = false; renderSheet(); }
});

/* ============ كريدت الإعداد على الغلاف ============ */
function creditCover(){
  return `<div class="ded ded-c"><svg class="x" viewBox="0 0 12 14" aria-hidden="true"><path d="M5.05 0h1.9v3.2h3.35v1.9H6.95V14h-1.9V5.1H1.7V3.2h3.35z"/></svg><span class="b">إعداد د. فادي موريس</span></div>`;
}

/* ============ الشاشات ============ */
function headerTop(sub){
  const t = today();
  const date = `${DAYS_AR[t.wd]} ${num(t.d)} ${MONTHS_AR[t.m-1]} ${num(t.y)}`;
  const online = navigator.onLine;
  return `<header class="top">
    <div class="badge"><svg viewBox="0 0 32 32"><path d="M14.3 6h3.4v6.2H24v3.4h-6.3V26h-3.4V15.6H8v-3.4h6.3z" fill="#E8961A"/><path d="M14.3 6h1.4v6.2h-1.4z" fill="#FFE9A8"/></svg></div>
    <div class="ht"><h1>${sub||'قراءات الكتاب المقدس'}</h1><p>${date}</p></div>
    <button class="off dlbtn ${dlClass()}" id="dlbtn" data-dl="open" aria-label="تنزيل المحتوى أوفلاين">${dlBtnHTML()}</button>
  </header>`;
}

function tickBtn(field, on, key){
  const isM = field==='m';
  return `<div class="tick ${on?'on':''}" data-tick="${field}" data-key="${key}" role="button" aria-pressed="${on}">
    <span class="chk"><svg viewBox="0 0 24 24"><path d="M5 13l4 4 10-10"/></svg></span>
    <img src="assets/${isM?'sun':'moon'}.webp" alt=""> ${isM?'باكر':'نوم'}</div>`;
}

async function screenHome(){
  await ensureData();
  const t = today();
  const mo = monthOf(t.m);
  const totalDays = (t.m===2 && !isLeap(t.y) && CONFIG.MERGE_FEB29) ? 28 : mo.days.length;
  const day = dayOf(t.m, t.d) || mo.days[0];
  const marks = getMark(t.y, t.m, day.d);
  const merged = (t.m===2 && t.d===28 && !isLeap(t.y) && CONFIG.MERGE_FEB29) ? dayOf(2,29) : null;
  const done = mo.days.filter(x => {
    if(x.d===29 && t.m===2 && !isLeap(t.y) && CONFIG.MERGE_FEB29) return false;
    const k = getMark(t.y, t.m, x.d);
    return k.m && k.n;
  }).length;
  const pct = Math.round(done/totalDays*100);
  const nextDays = [];
  for(let i=1;i<=3;i++){
    const dd = day.d+i;
    if(dd <= mo.days.length) nextDays.push(dayOf(t.m, dd));
  }
  $app.innerHTML = headerTop() + `
  <section class="card hero">
    <div class="scene"><img src="assets/hero.webp" alt=""><div class="fade"></div>${creditCover()}</div>
    <div class="hero-body">
      <div class="titrow">
        <div class="dayc"><b>${num(day.d)}</b><span>${MONTHS_AR[t.m-1]}</span></div>
        <div><div class="t1">قراءة النهاردة</div>
        <div class="t2">اليوم ${num(day.d)} من ${num(totalDays)}${merged?' · مدمج مع ٢٩ فبراير':''}</div></div>
      </div>
      <div class="reads">
        <a class="read ot" href="#/read/${t.m}/${day.d}">
          <span class="rchk ${isReadField(readKeyOf(t.y,t.m,day.d),'ot')?'on':''}" data-rread="ot" data-key="${readKeyOf(t.y,t.m,day.d)}" role="button" aria-pressed="${isReadField(readKeyOf(t.y,t.m,day.d),'ot')}" aria-label="علّم قراية العهد القديم">
            <svg viewBox="0 0 24 24"><path d="M5 13l4 4 10-10"/></svg></span>
          <div class="ico"><svg viewBox="0 0 24 24" fill="none" stroke="#3E7BB8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5h6a2 2 0 0 1 2 2v11a2 2 0 0 0-2-2H4z"/><path d="M20 5.5h-6a2 2 0 0 0-2 2v11a2 2 0 0 1 2-2h6z"/></svg></div>
          <div><div class="k">العهد القديم</div><div class="v">${refLabel(day.ot)}</div></div>
          <div class="go"><svg viewBox="0 0 24 24"><path d="M14 6l-6 6 6 6"/></svg></div></a>
        <a class="read nt" href="#/read/${t.m}/${day.d}">
          <span class="rchk ${isReadField(readKeyOf(t.y,t.m,day.d),'nt')?'on':''}" data-rread="nt" data-key="${readKeyOf(t.y,t.m,day.d)}" role="button" aria-pressed="${isReadField(readKeyOf(t.y,t.m,day.d),'nt')}" aria-label="علّم قراية العهد الجديد">
            <svg viewBox="0 0 24 24"><path d="M5 13l4 4 10-10"/></svg></span>
          <div class="ico"><svg viewBox="0 0 24 24" fill="none" stroke="#D98C12" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v15"/><path d="M7.5 9h9"/></svg></div>
          <div><div class="k">العهد الجديد</div><div class="v">${refLabel(day.nt)}</div></div>
          <div class="go"><svg viewBox="0 0 24 24"><path d="M14 6l-6 6 6 6"/></svg></div></a>
      </div>
      <div class="ticks">${tickBtn('m',marks.m,markKey(t.y,t.m,day.d))}${tickBtn('n',marks.n,markKey(t.y,t.m,day.d))}</div>
      <div class="readrow">
        <div class="readmeta">${(function(){
          const c=dayReadCount(t.y,t.m,day.d), s=streakInfo();
          const parts=[num(c.done)+' من '+num(c.total)+' قرايات'];
          if(s.streak) parts.push(num(s.streak)+' يوم ورا بعض');
          if(s.lastAny) parts.push('آخر قراية: '+fmtDayKey(s.lastAny));
          return parts.join(' · ');
        })()}</div>
      </div>
      </div>
    </div>
  </section>
  <section class="card prog">
    <div class="pt"><div class="a">تقدّم الشهر</div><div class="b"><b>${num(done)}</b> / ${num(totalDays)} يوم</div></div>
    <div class="bar"><i style="width:${pct}%"></i></div>
    <div class="pf"><span>خلصت <b>${num(pct)}٪</b></span><span>فاضل ${num(totalDays-done)} قراءة</span></div>
  </section>
  <section class="card next">
    <h3>الأيام الجاية</h3>
    ${nextDays.map(x=>`<a class="nrow" href="#/read/${t.m}/${x.d}"><div class="d">${num(x.d)}</div><div class="r">${refLabelShort(x.ot)} <span>·</span> ${refLabelShort(x.nt)}</div></a>`).join('') || '<div class="empty">آخر الشهر</div>'}
  </section>`;
}

async function screenPlan(m){
  await ensureData();
  const t = today();
  m = +(m || t.m);
  const mo = monthOf(m);
  const rows = mo.days.map(x=>{
    const k = getMark(t.y, m, x.d);
    const isToday = (t.m===m && t.d===x.d);
    const leapOnly = (m===2 && x.d===29);
    return `<a class="dayrow ${isToday?'today':''}" href="#/read/${m}/${x.d}">
      <div class="dn">${num(x.d)}</div>
      <div class="dd"><b>${refLabelShort(x.ot)}</b><span>${refLabelShort(x.nt)}${leapOnly?' · سنة كبيسة':''}</span></div>
      <div class="mk"><i class="${k.m?'on':''}">${k.m?'✓':''}</i><i class="${k.n?'on':''}">${k.n?'✓':''}</i></div>
    </a>`;
  }).join('');
  $app.innerHTML = headerTop('الجدول') + `
  <div class="screen-h"><h2>جدول السنة</h2><a class="back" href="#/">النهاردة</a></div>
  <div class="months">${state.plan.months.map(x=>`<a class="${x.m===m?'act':''}" href="#/plan/${x.m}">${x.name}</a>`).join('')}</div>
  <section class="card pad">${rows}</section>`;
}

async function screenBibleBook(n){
  await ensureData();
  const b = bookMeta(n);
  const chapters = Array.from({length:b.chapters},(_,i)=>i+1);
  $app.innerHTML = headerTop('الكتاب المقدس') + `
  <div class="screen-h"><h2>${b.name}</h2><a class="back" href="#/bible">كل الأسفار</a></div>
  <section class="card pad"><div class="grid-ch">${chapters.map(c=>`<a class="ch" href="#/bible/${n}/${c}">${num(c)}</a>`).join('')}</div></section>`;
}

async function screenBibleChapter(n,c){
  await ensureData();
  const book = await getBook(n);
  const verses = book.ch[c-1] || [];
  $app.innerHTML = headerTop('الكتاب المقدس') + `
  <div class="screen-h"><h2>${book.name} ${num(c)}</h2><a class="back" href="#/bible/${n}">الإصحاحات</a></div>
  <section class="card pad">${verses.map((v,i)=>`<p class="verse"><span class="vn">${num(i+1)}</span>${v}</p>`).join('')}</section>
  <div class="pager">
    ${c>1?`<a href="#/bible/${n}/${c-1}">الإصحاح السابق</a>`:''}
    ${c<book.ch.length?`<a href="#/bible/${n}/${+c+1}">الإصحاح التالي</a>`:''}
  </div>`;
}

async function screenBible(){
  await ensureData();
  const books = state.manifest.books;
  const ot = books.filter(b=>b.n<=39), nt = books.filter(b=>b.n>39);
  $app.innerHTML = headerTop('الكتاب المقدس') + `
  <div class="screen-h"><h2>الكتاب المقدس</h2><a class="back" href="#/">النهاردة</a></div>
  <section class="card pad"><div class="h2s">العهد القديم</div>
    <div class="grid-books">${ot.map(b=>`<a class="bk" href="#/bible/${b.n}">${b.name}<span>${num(b.chapters)} إصحاح</span></a>`).join('')}</div></section>
  <section class="card pad"><div class="h2s">العهد الجديد</div>
    <div class="grid-books">${nt.map(b=>`<a class="bk" href="#/bible/${b.n}">${b.name}<span>${num(b.chapters)} إصحاح</span></a>`).join('')}</div></section>`;
}

async function screenRead(m,d){
  await ensureData();
  const t = today();
  m=+m; d=+d;
  const day = dayOf(m,d);
  if(!day){ $app.innerHTML = headerTop()+'<div class="empty">مفيش قراءة لليوم ده</div>'; return; }
  const marks = getMark(t.y,m,d);
  $app.innerHTML = headerTop('القراءة') + `
  <div class="screen-h"><h2>${num(d)} ${MONTHS_AR[m-1]}</h2><a class="back" href="#/plan/${m}">الجدول</a></div>
  <section class="card pad" id="readBody"><div class="loading"><span class="spin"></span> بنجهّز النص…</div></section>
  <div class="card pad"><div class="ticks" style="margin-top:0">${tickBtn('m',marks.m,markKey(t.y,m,d))}${tickBtn('n',marks.n,markKey(t.y,m,d))}</div></div>
  <div class="pager">
    ${d>1?`<a href="#/read/${m}/${d-1}">اليوم السابق</a>`:''}
    ${d<monthOf(m).days.length?`<a href="#/read/${m}/${d+1}">اليوم التالي</a>`:''}
  </div>`;
  let html = await renderRef(day.ot,'ot');
  html += await renderRef(day.nt,'nt');
  if(m===2 && d===28 && !isLeap(t.y) && CONFIG.MERGE_FEB29){
    const d29 = dayOf(2,29);
    if(d29){
      html += `<div class="note">قراءة ٢٩ فبراير مدمجة مع النهاردة (السنة مش كبيسة)</div>`;
      html += `<div class="h2s">قراءة ٢٩ فبراير</div>`;
      html += await renderRef(d29.ot,'ot');
      html += await renderRef(d29.nt,'nt');
    }
  }
  document.getElementById('readBody').innerHTML = html;
}

/* ============ الترانيم + الأجبية ============ */
async function screenTaranim(initialQ){
  await ensureTaranim(); await ensureAgpeya();
  applyFS();
  const list = state.taranim;
  let LIMIT = 300;
  list.forEach((h,i)=>{ h._n = i+1; });
  const rows = (arr)=>{
    let html='', last='';
    arr.forEach(h=>{
      const L = firstLetter(h.title);
      if(L!==last){ html += `<div class="letter-h" data-l="${L}">${L}</div>`; last = L; }
      html += `<a class="hrow" data-idx="${h._n}" data-t="${normAr(h.title)}" href="#/taranim/h/${encodeURIComponent(h.id)}">
        <div class="n">${num(h._n)}</div>
        <div class="t">${h.title}</div>
        <div class="go"><svg viewBox="0 0 24 24"><path d="M14 6l-6 6 6 6"/></svg></div></a>`;
    });
    return html;
  };
  $app.innerHTML = headerTop('ترانيم وألحان') + `
  <div class="screen-h"><a class="backbtn" href="#/"><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>رجوع للنهاردة</a></div>
  <div class="tabs3">
    <a href="#/agpeya">الأجبية</a>
    <a href="#/salawat">صلوات</a>
    <a class="act" href="#/taranim">الترانيم</a>
  </div>
  <div class="search">
    <svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
    <input id="q" type="search" placeholder="ابحث باسم الترنيمة أو بكلمة منها" autocomplete="off">
    <button class="clr" id="qclr" style="display:none" aria-label="مسح">×</button>
  </div>
  <div class="note" id="cnt">${num(list.length)} ترنيمة — كلها متاحة أوفلاين</div>
  ${list.length ? '' : '<div class="card pad"><p style="margin:0 0 10px">مفيش ترانيم محمّلة على الجهاز ده. اضغط تحديث عشان ينزّل القايمة من جديد.</p><button data-upd class="morebtn">تحديث المحتوى</button></div>'}
  <section class="card pad" id="hlist">${rows(list.slice(0,LIMIT))}</section>
  <div class="more-wrap" id="morewrap" style="${list.length>LIMIT?'':'display:none'}"><button id="more" class="morebtn">عرض المزيد</button></div>
  <div class="empty" id="nores" style="display:none">مفيش ترنيمة بالاسم ده</div>`;
  const inp = document.getElementById('q');
  const clr = document.getElementById('qclr');
  const cntEl = document.getElementById('cnt');
  const listEl = document.getElementById('hlist');
  const moreWrap = document.getElementById('morewrap');
  const nores = document.getElementById('nores');
  let KW = null;

  const paint = (arr, label)=>{
    listEl.innerHTML = rows(arr.slice(0,LIMIT));
    moreWrap.style.display = arr.length > LIMIT ? '' : 'none';
    cntEl.textContent = label;
  };

  const runSearch = ()=>{
    const raw = inp.value.trim();
    clr.style.display = raw ? 'block' : 'none';
    const q = normAr(raw);
    if(!q){
      LIMIT = 300;
      paint(list, num(list.length)+' ترنيمة — كلها متاحة أوفلاين');
      nores.style.display = 'none';
      return;
    }
    const m = list.filter(h=>normAr(h.title).includes(q));
    paint(m, num(m.length)+' نتيجة من '+num(list.length)+' ترنيمة');
    if(m.length){ nores.style.display='none'; nores.innerHTML=''; }
    else {
      nores.style.display = 'block';
      nores.innerHTML = 'مفيش ترنيمة بالاسم ده.<br><button id="bsearch" class="morebtn" style="margin-top:10px">دوّر كمان في كلمات الترانيم</button>';
      const b = document.getElementById('bsearch');
      if(b) b.onclick = ()=>bodySearch(q);
    }
  };

  const bodySearch = async (q)=>{
    const b = document.getElementById('bsearch');
    if(b){ b.textContent = 'بيدوّر في الكلمات…'; b.disabled = true; }
    try{
      if(!KW){
        const k = await loadJSON('data/taranim-kw.json');
        KW = new Map(k.map(x=>[x[0], x[1]]));
      }
      const toks = q.split(' ').filter(Boolean);
      const hits = [];
      KW.forEach((s,i)=>{ if(toks.every(t=>s.includes(t)) && list[i]) hits.push(list[i]); });
      if(hits.length){
        paint(hits, num(hits.length)+' نتيجة من كلمات الترانيم');
        nores.style.display = 'none';
      }else{
        nores.style.display = 'block';
        nores.innerHTML = 'مفيش نتايج، لا في العناوين ولا في كلمات الترانيم.';
      }
    }catch(e){
      nores.style.display = 'block';
      nores.innerHTML = 'تعذّر تحميل فهرس الكلمات. جرّب تاني وأنت متصل.';
    }
  };

  inp.addEventListener('input', runSearch);
  clr.addEventListener('click', ()=>{ inp.value=''; runSearch(); inp.focus(); });
  const more = document.getElementById('more');
  if(more) more.onclick = ()=>{ LIMIT += 300; runSearch(); };
  if(initialQ){ inp.value = initialQ; runSearch(); }
}

async function screenHymn(id){
  await ensureTaranim(); applyFS();
  const h = await hymnBody(id);
  if(!h){ $app.innerHTML = headerTop('ترانيم')+'<div class="card empty">الترنيمة مش موجودة</div>'; return; }
  const body = h.verses.map(v=>`<div class="stanza">${v.map(l=>`<p>${l}</p>`).join('')}</div>`).join('');
  $app.innerHTML = headerTop('ترانيم وألحان') + `
  <div class="screen-h"><a class="backbtn" href="#/taranim"><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>رجوع لقايمة الترانيم</a></div>
  <div class="hymn-head">
    <h2>${h.title}</h2>
    <div class="fsbtns"><button id="fsm" aria-label="تصغير الخط">أ-</button><button id="fsp" aria-label="تكبير الخط">أ+</button></div>
  </div>
  <section class="card hymn-body">${body}</section>
  <div class="pager"><a href="#/taranim">كل الترانيم</a></div>`;
  const setFS=(d)=>{ const v=Math.min(26,Math.max(13,hymnFS()+d)); localStorage.setItem(FK,String(v)); applyFS(); };
  document.getElementById('fsm').onclick=()=>setFS(-1);
  document.getElementById('fsp').onclick=()=>setFS(1);
}

async function screenAgpeya(){
  await ensureAgpeya(); applyFS();
  const ps = state.agpeya.prayers;
  $app.innerHTML = headerTop('الأجبية') + `
  <div class="screen-h"><a class="backbtn" href="#/"><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>رجوع للنهاردة</a></div>
  <div class="tabs3">
    <a class="act" href="#/agpeya">الأجبية</a>
    <a href="#/salawat">صلوات</a>
    <a href="#/taranim">الترانيم</a>
  </div>
  <section class="card pad">
    ${ps.map((p,i)=>`<a class="hrow" href="#/agpeya/${p.id}">
      <div class="n">${num(i+1)}</div>
      <div class="t">${p.title}<span class="count-pill">${num(p.sections.length)} أقسام</span></div>
      <div class="go"><svg viewBox="0 0 24 24"><path d="M14 6l-6 6 6 6"/></svg></div></a>`).join('')}
  </section>`;
}

async function screenAgpeyaPrayer(id){
  await ensureAgpeya(); applyFS();
  const p = state.agpeya.prayers.find(x=>x.id===id);
  if(!p){ $app.innerHTML = headerTop('الأجبية')+'<div class="card empty">الصلاة مش موجودة</div>'; return; }
  const secs = p.sections.map((s,i)=> (i===0 && s.title.trim()===p.title.trim()) ? Object.assign({},s,{title:''}) : s);
  const body = secs.map(s=>`<div class="agp-sec">${s.title?`<h3>${s.title}</h3>`:''}${s.lines.map(l=>`<p>${l}</p>`).join('')}</div>`).join('');
  $app.innerHTML = headerTop('الأجبية') + `
  <div class="screen-h"><a class="backbtn" href="#/agpeya"><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>رجوع للأجبية</a></div>
  <div class="hymn-head">
    <h2>${p.title}</h2>
    <div class="fsbtns"><button id="fsm" aria-label="تصغير الخط">أ-</button><button id="fsp" aria-label="تكبير الخط">أ+</button></div>
  </div>
  <section class="card hymn-body">${body}</section>
  <div class="pager"><a href="#/agpeya">كل الصلوات</a></div>`;
  const setFS=(d)=>{ const v=Math.min(26,Math.max(13,hymnFS()+d)); localStorage.setItem(FK,String(v)); applyFS(); };
  document.getElementById('fsm').onclick=()=>setFS(-1);
  document.getElementById('fsp').onclick=()=>setFS(1);
}


async function screenSalawat(){
  await ensureSalawat(); applyFS();
  const ps = state.salawat.prayers;
  $app.innerHTML = headerTop('صلوات متنوعة') + `
  <div class="screen-h"><a class="backbtn" href="#/"><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>رجوع للنهاردة</a></div>
  <div class="tabs3">
    <a href="#/agpeya">الأجبية</a>
    <a class="act" href="#/salawat">صلوات</a>
    <a href="#/taranim">الترانيم</a>
  </div>
  <section class="card pad">
    ${ps.map((p,i)=>`<a class="hrow" href="#/salawat/${p.id}">
      <div class="n">${num(i+1)}</div>
      <div class="t">${p.title}</div>
      <div class="go"><svg viewBox="0 0 24 24"><path d="M14 6l-6 6 6 6"/></svg></div></a>`).join('')}
  </section>`;
}

async function screenSalawatPrayer(id){
  await ensureSalawat(); applyFS();
  const p = state.salawat.prayers.find(x=>x.id===id);
  if(!p){ $app.innerHTML = headerTop('صلوات')+'<div class="card empty">الصلاة مش موجودة</div>'; return; }
  const secs = p.sections.map((s,i)=> (i===0 && s.title.trim()===p.title.trim()) ? Object.assign({},s,{title:''}) : s);
  const body = secs.map(s=>`<div class="agp-sec">${s.title?`<h3>${s.title}</h3>`:''}${s.lines.map(l=>`<p>${l}</p>`).join('')}</div>`).join('');
  $app.innerHTML = headerTop('صلوات') + `
  <div class="screen-h"><a class="backbtn" href="#/salawat"><svg viewBox="0 0 24 24"><path d="M9 6l6 6-6 6"/></svg>رجوع للصلوات</a></div>
  <div class="hymn-head">
    <h2>${p.title}</h2>
    <div class="fsbtns"><button id="fsm" aria-label="تصغير الخط">أ-</button><button id="fsp" aria-label="تكبير الخط">أ+</button></div>
  </div>
  <section class="card hymn-body">${body}</section>
  <div class="pager"><a href="#/salawat">كل الصلوات</a></div>`;
  const setFS=(d)=>{ const v=Math.min(26,Math.max(13,hymnFS()+d)); localStorage.setItem(FK,String(v)); applyFS(); };
  document.getElementById('fsm').onclick=()=>setFS(-1);
  document.getElementById('fsp').onclick=()=>setFS(1);
}

/* ============ الراوتر ============ */
function setNav(active){
  document.querySelectorAll('nav a').forEach(a=>a.classList.toggle('act', a.dataset.nav===active));
}
async function route(){
  const h = location.hash.replace(/^#/,'') || '/';
  const p = h.split('/').filter(Boolean);
  try{
    if(p.length===0){ await screenHome(); setNav('home'); }
    else if(p[0]==='plan'){ await screenPlan(p[1]); setNav('plan'); }
    else if(p[0]==='bible'){
      if(p[1] && p[2]) await screenBibleChapter(p[1],+p[2]);
      else if(p[1]) await screenBibleBook(p[1]);
      else await screenBible();
      setNav('bible');
    }
    else if(p[0]==='today'){ await screenHome(); setNav('home'); }
    else if(p[0]==='read'){ await screenRead(p[1],p[2]); setNav('home'); }
    else if(p[0]==='taranim'){
      if(p[1]==='h' && p[2]) await screenHymn(decodeURIComponent(p[2]));
      else if(p[1]==='s') await screenTaranim(decodeURIComponent(p[2]||''));
      else await screenTaranim();
      setNav('taranim');
    }
    else if(p[0]==='agpeya'){
      if(p[1]) await screenAgpeyaPrayer(p[1]); else await screenAgpeya();
      setNav('taranim');
    }
    else if(p[0]==='salawat'){
      if(p[1]) await screenSalawatPrayer(decodeURIComponent(p[1])); else await screenSalawat();
      setNav('taranim');
    }
    else { await screenHome(); setNav('home'); }
  }catch(e){
    if(DL.have===0 && navigator.onLine===false){
      $app.innerHTML = headerTop() + `<div class="card pad" style="text-align:center">
        <p style="font-weight:800;color:#7A3B18;margin-bottom:6px">المحتوى لسه ما نزلش على الجهاز</p>
        <p style="font-size:12px;color:#6E5843;line-height:1.9">افتح وانت معاك واي فاي واضغط زرار «نزّل» اللي فوق، وبعدها كل حاجة هتفتح من غير نت.</p>
        <button data-dl="open" class="btn-main" style="margin-top:10px">نزّل المحتوى</button></div>`;
    } else {
      $app.innerHTML = headerTop() + `<div class="card empty">حصلت مشكلة في التحميل.<br><small>${e.message}</small><br><br><button data-upd class="morebtn">تحديث المحتوى</button></div>`;
    }
  }
  window.scrollTo(0,0);
}

/* ============ التفاعل ============ */
document.addEventListener('click', e=>{
  const rc = e.target.closest('[data-rread]');
  if(rc){ e.preventDefault(); e.stopPropagation(); toggleReadField(rc.dataset.key, rc.dataset.rread); route(); return; }
  const el = e.target.closest('[data-tick]');
  if(!el) return;
  const [y,m,d] = el.dataset.key.split('-').map(Number);
  toggleMark(y,m,d,el.dataset.tick);
  const st = getMark(y,m,d);
  el.classList.toggle('on', !!st[el.dataset.tick]);
  el.setAttribute('aria-pressed', !!st[el.dataset.tick]);
  if(!location.hash || location.hash==='#/'){
    const t=today(), mo=monthOf(t.m);
    const totalDays=(t.m===2 && !isLeap(t.y) && CONFIG.MERGE_FEB29)?28:mo.days.length;
    const done=mo.days.filter(x=>{ if(x.d===29&&t.m===2&&!isLeap(t.y)&&CONFIG.MERGE_FEB29) return false; const k=getMark(t.y,t.m,x.d); return k.m&&k.n; }).length;
    const pct=Math.round(done/totalDays*100);
    const bar=document.querySelector('.bar i'); if(bar) bar.style.width=pct+'%';
    const pt=document.querySelector('.pt .b'); if(pt) pt.innerHTML=`<b>${num(done)}</b> / ${num(totalDays)} يوم`;
    const pf=document.querySelector('.pf'); if(pf) pf.innerHTML=`<span>خلصت <b>${num(pct)}٪</b></span><span>فاضل ${num(totalDays-done)} قراءة</span>`;
  }
});

window.addEventListener('hashchange', route);
window.addEventListener('online', ()=>{ route(); dlMeasure(); });
window.addEventListener('offline', ()=>{ route(); dlMeasure(); });

/* ============ التشغيل ============ */
async function boot(){
  try{
    await ensureData();
  }catch(e){
    document.body.classList.add('booterr');
    document.getElementById('app').innerHTML =
      '<div class="errbox"><svg class="err-ico" viewBox="0 0 24 24" fill="none" stroke="#F5A623" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5h6a2 2 0 0 1 2 2v11a2 2 0 0 0-2-2H4z"/><path d="M20 5.5h-6a2 2 0 0 0-2 2v11a2 2 0 0 1 2-2h6z"/></svg>'+
      '<h2>محتاج يفتح من لينك أو سيرفر</h2>'+
      '<p>المتصفح منع التطبيق إنه يقرا ملفات النص وهو مفتوح بالدبل كليك من الجهاز.</p>'+
      '<p>افتحه من لينك النشر (GitHub Pages) أو شغّله بأمر واحد في فولدر التطبيق:</p>'+
      '<code dir="ltr">python3 -m http.server 8000</code>'+
      '<p>وبعدين افتح <code dir="ltr">http://localhost:8000</code></p></div>';
    return;
  }
  await route();
  dlMeasure();
  if('serviceWorker' in navigator && location.protocol.startsWith('http')){
    try{ await navigator.serviceWorker.register('sw.js'); }catch(e){}
    // نطلب من المتصفح يحافظ على المحتوى المنزّل ومايمسحهوش لوحده بعد فترة
    try{ if(navigator.storage && navigator.storage.persist) await navigator.storage.persist(); }catch(e){}
  }
  if(CONFIG.PREFETCH){
    (async()=>{
      const list = state.manifest.books.map(b=>b.n).filter(n=>!state.books.has(n));
      for(const n of list){ try{ await getBook(n); }catch(e){ break; } }
    })();
  }
}

boot();
