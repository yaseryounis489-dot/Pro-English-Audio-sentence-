// ---------- Config ----------
const LEVEL_META = {
  level1:{n:1,color:'l1',tagline:'Everyday conversations — greetings, family, work, food & more'},
  level2:{n:2,color:'l2',tagline:'Getting around — help, school, hotels, tickets & travel'},
  level3:{n:3,color:'l3',tagline:'Social English — plans, weather, feelings & advice'},
  level4:{n:4,color:'l4',tagline:'Staying safe — emergencies, health, police & public safety'},
};

// ---------- State ----------
const state = {
  screen:'home',
  levelKey:null,
  pageIdx:0,
  rate: Number(localStorage.getItem('pea_rate')||'1'),
  voice:null,
  playingCardIdx:null,
  playAllActive:false,
  playAllQueue:[],
};

// ---------- DOM helpers ----------
const $ = sel => document.querySelector(sel);
const el = (tag, cls, html) => { const e=document.createElement(tag); if(cls) e.className=cls; if(html!=null) e.innerHTML=html; return e; };

function showScreen(name){
  document.querySelectorAll('.screen').forEach(s=>s.classList.remove('active'));
  $('#screen-'+name).classList.add('active');
  state.screen = name;
  window.scrollTo({top:0});
}

function toast(msg){
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._h);
  toast._h = setTimeout(()=>t.classList.remove('show'), 1800);
}

// ---------- Speech ----------
let voicesReady = false;
function pickBestVoice(){
  const voices = speechSynthesis.getVoices();
  if(!voices.length) return null;
  const en = voices.filter(v=>v.lang && v.lang.toLowerCase().startsWith('en'));
  const pool = en.length ? en : voices;
  // Prefer British English, female-sounding voice
  const gb = pool.filter(v=>v.lang.toLowerCase()==='en-gb');
  const femaleNameHints = /female|woman|girl|kate|hazel|serena|libby|olivia|amy|emma|sonia|joanna|salli|zira|susan|fiona/i;
  const maleNameHints = /male|man|daniel|george|arthur|ryan|guy|david/i;
  const score = v => {
    let s = 0;
    if(v.lang.toLowerCase()==='en-gb') s += 10;
    else if(v.lang.toLowerCase().startsWith('en-')) s += 3;
    if(femaleNameHints.test(v.name)) s += 6;
    if(maleNameHints.test(v.name)) s -= 4;
    if(/google/i.test(v.name)) s += 2;
    return s;
  };
  const ranked = [...pool].sort((a,b)=>score(b)-score(a));
  return ranked[0] || pool[0];
}

function ensureVoices(cb){
  const voices = speechSynthesis.getVoices();
  if(voices.length){ state.voice = pickBestVoice(); voicesReady=true; cb && cb(); return; }
  speechSynthesis.onvoiceschanged = () => {
    state.voice = pickBestVoice();
    voicesReady = true;
    cb && cb();
  };
}

function speak(text, onend){
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  if(state.voice) u.voice = state.voice;
  u.lang = (state.voice && state.voice.lang) || 'en-GB';
  u.rate = state.rate;
  u.pitch = 1.05;
  u.onend = () => onend && onend();
  u.onerror = () => onend && onend();
  speechSynthesis.speak(u);
}

function stopSpeaking(){
  speechSynthesis.cancel();
  state.playingCardIdx = null;
  state.playAllActive = false;
  state.playAllQueue = [];
  renderReader();
}

// ---------- Data helpers ----------
function levelPages(levelKey){ return COURSE_DATA[levelKey].pages; }
function levelUnits(levelKey){ return COURSE_DATA[levelKey].units; }

function findPageIdxByPrintedPage(levelKey, printedPage){
  const pages = levelPages(levelKey);
  let idx = pages.findIndex(p=>p.page===printedPage);
  if(idx===-1){
    // clamp to nearest
    idx = pages.reduce((best,p,i)=>{
      const d = Math.abs(p.page-printedPage);
      return d < Math.abs(pages[best].page-printedPage) ? i : best;
    },0);
  }
  return idx;
}

// ---------- Render: Home ----------
function renderHome(){
  const grid = $('#level-grid');
  grid.innerHTML = '';
  Object.keys(LEVEL_META).forEach(key=>{
    const meta = LEVEL_META[key];
    const card = el('button','level-card');
    card.style.setProperty('--accent', `var(--${meta.color})`);
    card.innerHTML = `
      <span class="lbl">Level</span>
      <span class="num">${meta.n}</span>
      <div class="tagline">${meta.tagline}</div>
      <span class="go">Open &rarr;</span>
    `;
    card.addEventListener('click', ()=>openLevel(key));
    grid.appendChild(card);
  });
}

// ---------- Render: TOC ----------
function openLevel(levelKey){
  state.levelKey = levelKey;
  renderTOC();
  showScreen('toc');
}

function renderTOC(){
  const meta = LEVEL_META[state.levelKey];
  document.documentElement.style.setProperty('--accent-live', `var(--${meta.color})`);
  $('#toc-kicker').textContent = `Level ${meta.n}`;
  $('#toc-kicker').style.color = `var(--${meta.color})`;
  $('#toc-title').textContent = 'Table of Contents';

  const list = $('#unit-list');
  list.innerHTML = '';
  levelUnits(state.levelKey).forEach(u=>{
    const row = el('button','unit-row');
    row.innerHTML = `
      <span class="n" style="background:var(--${meta.color}-soft);color:var(--${meta.color})">${u.num}</span>
      <span class="t">
        <span class="title">${u.title}</span>
        <span class="pages">Pages ${u.start}&ndash;${u.end}</span>
      </span>
      <span class="chev">›</span>
    `;
    row.addEventListener('click', ()=>{
      const idx = levelPages(state.levelKey).findIndex(p=>p.unit===u.num);
      openReader(state.levelKey, idx===-1?0:idx);
    });
    list.appendChild(row);
  });

  const accentVars = ()=>{
    document.querySelectorAll('#screen-toc, #screen-reader').forEach(s=>{
      s.style.setProperty('--accent', `var(--${meta.color})`);
      s.style.setProperty('--accent-soft', `var(--${meta.color}-soft)`);
    });
  };
  accentVars();

  $('#toc-jump-input').value = '';
}

function tocJump(){
  const val = parseInt($('#toc-jump-input').value, 10);
  if(!val){ toast('Type a page number first'); return; }
  const idx = findPageIdxByPrintedPage(state.levelKey, val);
  openReader(state.levelKey, idx);
}

// ---------- Render: Reader ----------
function openReader(levelKey, pageIdx){
  state.levelKey = levelKey;
  state.pageIdx = pageIdx;
  stopSpeaking();
  renderReader();
  showScreen('reader');
}

function currentPage(){ return levelPages(state.levelKey)[state.pageIdx]; }

function renderReader(){
  const meta = LEVEL_META[state.levelKey];
  const page = currentPage();
  const unit = levelUnits(state.levelKey).find(u=>u.num===page.unit);

  $('#reader-kicker').textContent = `Level ${meta.n} · Unit ${page.unit}`;
  $('#reader-kicker').style.color = `var(--${meta.color})`;
  $('#reader-title').textContent = unit ? unit.title : '';
  $('#page-pill').textContent = 'Page ' + page.page;

  $('#speed-range').value = state.rate;
  $('#speed-val').textContent = state.rate.toFixed(1)+'x';

  const cards = $('#cards');
  cards.innerHTML = '';
  page.sentences.forEach((s,i)=>{
    const card = el('button','card'+(state.playingCardIdx===i?' playing':''));
    card.innerHTML = `
      <span class="play">
        ${state.playingCardIdx===i
          ? '<svg viewBox="0 0 24 24" fill="none"><rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/></svg>'
          : '<svg viewBox="0 0 24 24" fill="none"><path d="M7 5v14l12-7z" fill="currentColor"/></svg>'}
      </span>
      <span class="txt">${s}</span>
    `;
    card.addEventListener('click', ()=>playCard(i));
    cards.appendChild(card);
  });

  const pages = levelPages(state.levelKey);
  $('#prev-page').disabled = state.pageIdx<=0;
  $('#next-page').disabled = state.pageIdx>=pages.length-1;

  const playIcon = $('#playall-icon');
  playIcon.innerHTML = state.playAllActive
    ? '<rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/>'
    : '<path d="M7 5v14l12-7z" fill="currentColor"/>';
  $('#playall-label').textContent = state.playAllActive ? 'Stop' : 'Play this page';
}

function playCard(i){
  if(state.playAllActive) stopSpeaking();
  const page = currentPage();
  if(state.playingCardIdx===i){ stopSpeaking(); return; }
  state.playingCardIdx = i;
  renderReader();
  speak(page.sentences[i], ()=>{
    if(state.playingCardIdx===i){ state.playingCardIdx=null; renderReader(); }
  });
}

function playAllToggle(){
  if(state.playAllActive){ stopSpeaking(); return; }
  const page = currentPage();
  state.playAllActive = true;
  state.playAllQueue = page.sentences.map((_,i)=>i);
  renderReader();
  playNextInQueue();
}

function playNextInQueue(){
  if(!state.playAllActive || !state.playAllQueue.length){
    state.playAllActive = false;
    state.playingCardIdx = null;
    renderReader();
    return;
  }
  const i = state.playAllQueue.shift();
  state.playingCardIdx = i;
  renderReader();
  speak(currentPage().sentences[i], ()=>{
    if(state.playAllActive) playNextInQueue();
  });
}

function goPage(delta){
  stopSpeaking();
  const pages = levelPages(state.levelKey);
  const next = state.pageIdx + delta;
  if(next<0 || next>=pages.length) return;
  state.pageIdx = next;
  renderReader();
  window.scrollTo({top:0, behavior:'smooth'});
}

function readerJump(){
  const val = parseInt($('#reader-jump-input').value, 10);
  if(!val) return;
  stopSpeaking();
  state.pageIdx = findPageIdxByPrintedPage(state.levelKey, val);
  $('#reader-jump-input').value = '';
  renderReader();
}

// ---------- Init ----------
function init(){
  renderHome();
  ensureVoices();

  $('#speed-range').addEventListener('input', e=>{
    state.rate = Number(e.target.value);
    localStorage.setItem('pea_rate', state.rate);
    $('#speed-val').textContent = state.rate.toFixed(1)+'x';
  });

  $('#toc-back').addEventListener('click', ()=>{ showScreen('home'); });
  $('#toc-jump-go').addEventListener('click', tocJump);
  $('#toc-jump-input').addEventListener('keydown', e=>{ if(e.key==='Enter') tocJump(); });

  $('#reader-back').addEventListener('click', ()=>{ stopSpeaking(); renderTOC(); showScreen('toc'); });
  $('#reader-jump-go').addEventListener('click', readerJump);
  $('#reader-jump-input').addEventListener('keydown', e=>{ if(e.key==='Enter') readerJump(); });
  $('#prev-page').addEventListener('click', ()=>goPage(-1));
  $('#next-page').addEventListener('click', ()=>goPage(1));
  $('#playall-btn').addEventListener('click', playAllToggle);

  showScreen('home');
}

document.addEventListener('DOMContentLoaded', init);
