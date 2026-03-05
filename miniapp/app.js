
const $=(id)=>document.getElementById(id);

const elBg=$("bg");
const elRain=$("fx-rain");
const elCamera=$("camera");
const elChars=$("chars");
const elSpeaker=$("speaker");
const elLine=$("line");
const elMeta=$("meta");
const elChoices=$("choices");
const elModal=$("modal");
const elBtnMenu=$("btnMenu");
const elBtnClose=$("btnClose");
const elBtnContinue=$("btnContinue");
const elBtnRestart=$("btnRestart");
const elBtnStats=$("btnStats");
const elStatsBox=$("statsBox");
const elMute=$("btnMute");


// IMPORTANT: Telegram/Vercel sometimes opens /miniapp without trailing slash.
// Relative URLs like ./assets/... would then resolve to /assets/... (wrong).
const BASE_URL = (location.href.endsWith("/") ? location.href : (location.href + "/"));
const u = (p)=> new URL(p, BASE_URL).toString();
const SFX={
  click:new Audio(u("assets/audio/click.wav")),
  choice:new Audio(u("assets/audio/choice.wav")),
  ending:new Audio(u("assets/audio/ending.wav")),
  ambience:new Audio(u("assets/audio/ambience.wav")),
};
Object.values(SFX).forEach(a=>{a.preload="auto"; a.volume=0.6;});
SFX.ambience.loop=true;
SFX.ambience.volume=0.35;

const SAVE_KEY="barrr_vipc2_save_v3";
const STATS_KEY="barrr_vipc2_stats_v3";

let STORY=null;
let sceneId=null;
let state={ flags:{} };
let typingTimer=null;
let muted=false;

function tg(){return window.Telegram?.WebApp||null;}

function loadSave(){
  try{return JSON.parse(localStorage.getItem(SAVE_KEY)||"null");}catch{return null;}
}
function save(){
  localStorage.setItem(SAVE_KEY, JSON.stringify({sceneId, state, savedAt:Date.now()}));
}
function resetSave(){
  localStorage.removeItem(SAVE_KEY);
  state={flags:{}};
}

function loadStats(){
  try{return JSON.parse(localStorage.getItem(STATS_KEY)||"{}");}catch{return {}; }
}
function bumpEnding(endingId){
  const s=loadStats();
  s.totalRuns=(s.totalRuns||0)+1;
  s.endings=s.endings||{};
  s.endings[endingId]=(s.endings[endingId]||0)+1;
  localStorage.setItem(STATS_KEY, JSON.stringify(s));
}
function renderStats(){
  const s=loadStats();
  const total=s.totalRuns||0;
  const ends=s.endings||{};
  const meta=STORY?.meta?.endings||{};
  const lines=[`Прохождений: ${total}`, "", "Концовки (твои):"];
  Object.keys(meta).forEach(k=>lines.push(`• ${meta[k]}: ${ends[k]||0}`));
  elStatsBox.textContent=lines.join("\n");
  elStatsBox.classList.remove("hidden");
}

function openMenu(){elModal.classList.remove("hidden");}
function closeMenu(){elModal.classList.add("hidden"); elStatsBox.classList.add("hidden");}

function play(a){ if(muted) return; try{a.currentTime=0; a.play();}catch(e){} }
function ensureAmbience(){
  if(muted) return;
  try{ if(SFX.ambience.paused) SFX.ambience.play(); }catch(e){}
}

elBtnMenu?.addEventListener("click",()=>{play(SFX.click); openMenu();});
elBtnClose?.addEventListener("click",()=>{play(SFX.click); closeMenu();});
elBtnContinue?.addEventListener("click",()=>{play(SFX.click); closeMenu();});
elBtnRestart?.addEventListener("click",()=>{play(SFX.choice); resetSave(); closeMenu(); gotoScene(STORY.start, true);});
elBtnStats?.addEventListener("click",()=>{play(SFX.click); renderStats();});
elMute?.addEventListener("click",()=>{
  muted=!muted;
  elMute.textContent = muted ? "🔇" : "🔊";
  if(muted){ try{SFX.ambience.pause();}catch(e){} }
  else { ensureAmbience(); }
});

function setRain(on){ if(!elRain) return; elRain.style.opacity=on?"0.35":"0"; }
function setCamera(cam){
  if(!elCamera) return;
  const scale=cam?.scale ?? 1.0;
  const x=cam?.x ?? 0;
  const y=cam?.y ?? 0;
  elCamera.style.transition="transform .55s ease";
  elCamera.style.transform=`translate(${x}px, ${y}px) scale(${scale})`;
}
function setBg(bgFile){
  elBg.style.transition="opacity .35s ease";
  elBg.style.opacity="0";
  setTimeout(()=>{
    elBg.style.backgroundImage=`${"url(" + u(`assets/backgrounds/${bgFile}`) + ")"}`;
    elBg.style.opacity="1";
  },120);
}

function clearChars(){ elChars.innerHTML=""; }
function addChar(id,pos){
  const img=document.createElement("img");
  img.src=u(`assets/characters/${id}.png`);
  img.className=`char ${pos||"center"}`;
  img.alt=id;
  elChars.appendChild(img);
  requestAnimationFrame(()=>img.classList.add("show"));
}
function renderChars(list){
  clearChars();
  (list||[]).forEach(c=>addChar(c.id, c.pos));
}

function stopTyping(){ if(typingTimer) clearInterval(typingTimer); typingTimer=null; }
function typeText(full){
  stopTyping();
  elLine.textContent="";
  let i=0;
  typingTimer=setInterval(()=>{
    i++;
    elLine.textContent=full.slice(0,i);
    if(i>=full.length) stopTyping();
  }, 16);
}

function meets(cond){
  if(!cond) return true;
  // cond: {flag:"have_x"} or {not:"flag"} or {any:["a","b"]} or {all:[...]}
  if(cond.flag) return !!state.flags[cond.flag];
  if(cond.not) return !state.flags[cond.not];
  if(cond.any) return cond.any.some(f=>!!state.flags[f]);
  if(cond.all) return cond.all.every(f=>!!state.flags[f]);
  return true;
}

function applySet(setKey){
  if(!setKey) return;
  state.flags[setKey]=true;
}

function handlePostEnding(){
  const urlParams=new URLSearchParams(location.search);
  const presave=urlParams.get("presave")||"https://example.com/presave";
  const ending=STORY.scenes[sceneId]?.ending || null;
  const title=STORY?.meta?.endings?.[ending] || "Концовка";
  const shareText=`Я прошёл(а) BARRR — VIPC2 и получил(а) концовку: «${title}». Пресейв: ${presave}`;
  const t=tg();
  if(t?.openTelegramLink){
    t.openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(presave)}&text=${encodeURIComponent(shareText)}`);
  }else{
    navigator.clipboard?.writeText(shareText);
    alert("Ссылка и текст скопированы в буфер обмена.");
    window.open(presave,"_blank");
  }
}

function sendEndingToBot(endingId){
  const t=tg(); if(!t) return;
  try{ t.sendData(JSON.stringify({type:"ending",ending:endingId,ts:Date.now(),scene:sceneId,v:STORY?.meta?.version||"v3"})); }catch(e){}
}

function renderChoices(list){
  elChoices.innerHTML="";
  const arr=(list||[]).filter(ch=>meets(ch.if));
  if(!arr.length){
    const b=document.createElement("button");
    b.className="choice";
    b.textContent="🎁 Пресейв и поделиться";
    b.addEventListener("click",()=>{play(SFX.ending); handlePostEnding();});
    elChoices.appendChild(b);
    return;
  }
  arr.forEach(ch=>{
    const b=document.createElement("button");
    b.className="choice";
    b.textContent=ch.t;
    b.addEventListener("click",()=>{
      play(SFX.choice);
      applySet(ch.set);
      gotoScene(ch.to);
    });
    elChoices.appendChild(b);
  });
}

function gotoScene(id, hard=false){
  sceneId=id;
  const sc=STORY.scenes[id];
  if(!sc){ sceneId=STORY.start; return gotoScene(STORY.start, true); }

  if(hard){ state={flags:{}}; }
  save();

  ensureAmbience();

  setBg(sc.bg);
  setRain(!!sc.rain);
  setCamera(sc.camera);
  renderChars(sc.chars);

  elSpeaker.textContent=sc.speaker || "";
  elMeta.textContent=sc.ending ? `Концовка: ${STORY.meta.endings[sc.ending] || sc.ending}` : "";

  typeText(sc.text || "");
  renderChoices(sc.choices);

  if(sc.ending){
    bumpEnding(sc.ending);
    sendEndingToBot(sc.ending);
  }
}

async function boot(){
  const res=await fetch(u("data/story.json"), {cache:"no-store"});
  STORY=await res.json();

  const saved=loadSave();
  if(saved?.state) state=saved.state;
  if(saved?.sceneId && STORY.scenes[saved.sceneId]) gotoScene(saved.sceneId);
  else gotoScene(STORY.start);
}

document.addEventListener("click", ()=>{ // unlock audio on first interaction
  try{ if(!muted) ensureAmbience(); }catch(e){}
}, {once:true});

boot();

// Minimal debug (press 5 times on speaker name to toggle)
let __tap=0; elSpeaker?.addEventListener("click",()=>{__tap++; if(__tap>=5){__tap=0;
  let d=document.getElementById("debug"); 
  if(d){d.remove(); return;}
  d=document.createElement("div"); d.id="debug";
  d.style.cssText="position:absolute;top:58px;left:10px;right:10px;z-index:9999;font-size:12px;color:#eaf4ff;background:rgba(0,0,0,.55);border:1px solid rgba(255,255,255,.15);padding:8px 10px;border-radius:12px;white-space:pre-wrap;";
  d.textContent=`URL: ${location.href}
BASE_URL: ${BASE_URL}`;
  document.getElementById("stage")?.appendChild(d);
}});