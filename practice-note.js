(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const root = get('practice-note');
  if (!root) return;
  const standalone = navigator.standalone === true ||
      (typeof window.matchMedia==='function' && window.matchMedia('(display-mode: standalone)').matches);
  if(!standalone){
    const help=get('pn-install'),button=get('pn-install-button');
    let install;
    help.hidden=false;
    root.hidden=false;
    window.addEventListener('beforeinstallprompt', event=>{
      event.preventDefault();install=event;button.hidden=false;
    });
    button.addEventListener('click',async()=>{
      if(!install)return;
      const prompt=install;install=null;button.hidden=true;
      try{await prompt.prompt();}catch(_){}
    });
  }
  const prefix='table-tennis-practice-notes-v1:', idKey=prefix+'active', start='2026-12-19';
  const idForm=get('pn-number-form'), idField=get('pn-number'), idStatus=get('pn-number-status');
  const validNumber = n => typeof n==='string' && /^[0-9]{4}$/.test(n);
  let number='';
  const storageKey=()=>prefix+number;
  const jst = new Intl.DateTimeFormat('en-CA', {timeZone:'Asia/Tokyo',year:'numeric',month:'2-digit',day:'2-digit'});
  const today = () => { const p = Object.fromEntries(jst.formatToParts(new Date()).map(x => [x.type,x.value])); return p.year+'-'+p.month+'-'+p.day; };
  const pad = n => String(n).padStart(2,'0');
  let selected = today() < start ? start : today(), month = selected.slice(0,7);
  const read = () => {
    const raw = localStorage.getItem(storageKey()), entries = raw ? JSON.parse(raw) : {};
    if (!entries || Array.isArray(entries) || typeof entries !== 'object') throw new Error('invalid notes');
    return entries;
  };
  let entries = {};
  try { entries = read(); } catch (_) {}
  const watchKey=()=>prefix+'watch:'+number;
  let watched={};
  const readWatched=()=> {
    const v=JSON.parse(localStorage.getItem(watchKey())||'{}');
    if(!v || typeof v!=='object' || Array.isArray(v))throw Error('invalid watch history');
    return v;
  };
  const seconds=d=>Number.isFinite(watched[d])&&watched[d]>0?Math.floor(watched[d]):0;
  const level=n=>n>=300?3:n>=60?2:n>0?1:0;
  const watchLabel=n=>n?Math.floor(n/60)+'分'+n%60+'秒 視聴':'視聴記録なし';
  function setFallbackCalendar(show){
    const c=document.querySelector('#shidou .sdk-cal');
    if(c)c.style.display=show?'':'none';
  }
  function readView(){
    let error=false;
    try{watched=readWatched()}catch(_){error=true}
    const msg=get('pn-view-status');
    if(error&&msg)msg.textContent='視聴記録を読み込めませんでした。';
    return !error;
  }
  function refreshView(){
    const n=get('pn-view-time');if(n)n.textContent=watchLabel(seconds(selected));
  }
  function saveWatch(delta){
    if(!number||!Number.isFinite(delta)||delta<=0||delta>2)return false;
    try{
      const next=readWatched(), date=today(), old=next[date];
      if(old!==undefined&&(!Number.isFinite(old)||old<0))throw Error('invalid watch record');
      next[date]=Math.min(86400,(old||0)+delta);
      localStorage.setItem(watchKey(),JSON.stringify(next));
      watched=next;const status=get('pn-view-status');if(status?.textContent==='視聴記録を保存できません。感想は別に保存されます。')status.textContent='';return true;
    }catch(_){if(get('pn-view-status'))get('pn-view-status').textContent='視聴記録を保存できません。感想は別に保存されます。';return false;}
  }
  const players=new Map();
  let apiRequested=false;
  let lastTick=0;
  function attachPlayers(){
    if(!number||!window.YT||typeof window.YT.Player!=='function')return;
    document.querySelectorAll('.screen iframe[src]').forEach(f=>{
      if(players.has(f))return;
      const p={f,player:null,last:null,ready:false};
      players.set(f,p); // protect against reentry
      try{p.player=new window.YT.Player(f,{events:{onReady:()=>{p.ready=true;p.last=null;},onStateChange:()=>{p.last=null;},onError:()=>{p.ready=false;p.last=null;}}});}catch(_){players.delete(f)}
    });
  }
  window.takkyuUnloadFrame=f=>{
    const p=players.get(f);players.delete(f);
    const clone=f.cloneNode(false);clone.removeAttribute('src');clone.removeAttribute('id');
    f.replaceWith(clone);
    if(p?.player&&typeof p.player.destroy==='function'){try{p.player.destroy()}catch(_){}}
  };
  function startPlayers(){
    if(!get('pn-view-time')||!get('pn-view-status'))return;
    if(apiRequested){attachPlayers();return;}
    if(window.YT&&typeof window.YT.Player==='function'){apiRequested=true;attachPlayers();return;}
    apiRequested=true;
    const script=document.createElement('script');script.src='https://www.youtube.com/iframe_api';script.async=true;
    const previous=window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady=()=>{try{if(typeof previous==='function')previous()}finally{attachPlayers()}};
    script.onerror=()=>{apiRequested=false;get('pn-view-status').textContent='視聴記録の機能を読み込めません。動画はそのまま見られます。';};
    document.head.append(script);
  }
  new MutationObserver(attachPlayers).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['src']});
  function resetPlayerSamples(){lastTick=0;players.forEach(p=>{p.last=null;});}
  document.addEventListener('visibilitychange',resetPlayerSamples);
  window.setInterval(()=>{
    const now=Date.now(), elapsed=lastTick?(now-lastTick)/1000:0;lastTick=now;
    let delta=0;
    for(const [f,p] of players){
      if(!f.isConnected||!f.hasAttribute('src')){players.delete(f);continue;}
      try{
        const active=number&&p.ready&&!document.hidden&&!f.closest('.tier[hidden]')&&!document.documentElement.classList.contains('notes')&&p.player.getPlayerState()===1;
        if(!active){p.last=null;continue;}
        const t=p.player.getCurrentTime();
        if(p.last!==null&&elapsed>0&&elapsed<=2&&Number.isFinite(t)&&t>p.last&&t-p.last<=elapsed*3.2)delta=Math.max(delta,Math.min(elapsed,t-p.last));
        p.last=Number.isFinite(t)?t:null;
      }catch(_){p.last=null;}
    }
    if(delta>0){const before=level(seconds(today()));if(saveWatch(delta)){refreshView();if(level(seconds(today()))===before){const b=days.querySelector('[data-date=\"'+today()+'\"]');if(b){const hasNote=Boolean(note(today())),hasAdvice=(window.takkyuShidouDates||[]).includes(today());b.setAttribute('aria-label',dateLabel(today())+'、'+watchLabel(seconds(today()))+(hasNote?'、感想あり':'')+(hasAdvice?'、指導あり':''));}}else{const focused=document.activeElement?.dataset?.date;calendar();if(focused){days.querySelector('[data-date=\"'+focused+'\"]')?.focus({preventScroll:true});}}}}
  },1000);
  const note = d => Object.hasOwn(entries,d) && typeof entries[d] === 'string' ? entries[d] : '';
  const dateLabel = d => { const [y,m,n] = d.split('-').map(Number); return y+'年'+m+'月'+n+'日'; };
  const part = (tag, cls, value) => { const n = document.createElement(tag); n.className = cls; n.textContent = value; return n; };
  const days = get('pn-days'), line = get('pn-line'), status = get('pn-status');
  const announce = (message,error=false) => {status.dataset.error=String(error);status.textContent=message;};
  const valid = d => d >= start && d <= today();
  function calendar() {
    const [y,m] = month.split('-').map(Number), now=today();
    get('pn-month').textContent = y+'年'+m+'月';
    get('pn-prev').disabled = month <= start.slice(0,7);
    get('pn-next').disabled = month >= now.slice(0,7);
    const list = [...'日月火水木金土'].map(d => part('span','pn-weekday',d));
    for(let n=0;n<new Date(Date.UTC(y,m-1,1)).getUTCDay();n++) list.push(part('span','',''));
    for(let n=1;n<=new Date(Date.UTC(y,m,0)).getUTCDate();n++){
      const d = month+'-'+pad(n), stored=Boolean(note(d)), b=part('button','pn-day',String(n));
      b.type='button'; b.disabled=!valid(d); b.dataset.date=d;
      const viewSecs=seconds(d), hasAdvice=(window.takkyuShidouDates||[]).includes(d);
      b.dataset.view=String(level(viewSecs));b.dataset.note=stored?'1':'0';
      b.setAttribute('aria-label',dateLabel(d)+(viewSecs?'、'+watchLabel(viewSecs):'')+(stored?'、感想あり':'')+(hasAdvice?'、指導あり':''));
      b.setAttribute('aria-pressed',String(d===selected));
      if(d===now) b.setAttribute('aria-current','date');
      if(stored){const mark=part('span','pn-dot','●');mark.setAttribute('aria-hidden','true');b.append(mark);}
      if(hasAdvice){const star=part('span','pn-star','★');star.setAttribute('aria-hidden','true');b.append(star);}
      b.addEventListener('click',() => {select(d,true);if(hasAdvice&&typeof window.takkyuShowShidou==='function')window.takkyuShowShidou(d);});
      list.push(b);
    }
    days.replaceChildren(...list);
  }
  function select(d, focus=false) {
    selected=d;month=d.slice(0,7);
    try { entries=read(); } catch (_) {}
    readView();refreshView();
    const saved=note(d);
    get('pn-date').textContent=dateLabel(d)+(d===today()?'（今日）':'');
    get('pn-input-date').textContent=get('pn-date').textContent;
    get('pn-saved').textContent=saved||'まだ記録はありません。';
    get('pn-form').hidden=!valid(d);
    line.value=saved;
    line.setCustomValidity('');
    get('pn-save').textContent=saved?'書き直して保存':'一言を記録';
    announce('');
    calendar();
    if(focus) days.querySelector('[aria-pressed="true"]')?.focus();
  }
  function shift(amount) {
    const [y,m]=month.split('-').map(Number);
    const first=new Date(Date.UTC(y,m-1+amount,1));
    const target=first.getUTCFullYear()+'-'+pad(first.getUTCMonth()+1);
    if(target<start.slice(0,7)||target>today().slice(0,7)) return;
    if(target===start.slice(0,7)) select(start);
    else if(target===today().slice(0,7)) select(today());
    else select(target+'-01');
  }
  get('pn-prev').addEventListener('click',()=>shift(-1));
  get('pn-next').addEventListener('click',()=>shift(1));
  get('pn-today').addEventListener('click',()=>{select(today());if((window.takkyuShidouDates||[]).includes(today()))window.takkyuShowShidou(today());});
  line.addEventListener('input',()=>line.setCustomValidity(''));
  get('pn-form').addEventListener('submit',event=>{
    event.preventDefault();
    if(!number||!valid(selected)) return;
    const value=line.value.trim();
    if(!value){line.setCustomValidity('');announce('感想は任意です。書かなくても動画を見られます。');return;}
    if(value.length>160){announce('160文字以内で書いてください。',true);return;}
    try{
      const next=read();
      next[selected]=value;
      localStorage.setItem(storageKey(),JSON.stringify(next));
      select(selected);
      const unread=unreadAdvice();
      announce(unread ? '一言を保存しました。未読のアドバイスを確認してください。' : '一言を保存しました。');
    }catch(_){announce('保存できませんでした。ブラウザの保存設定や空き容量を確認してください。',true);}
  });
  window.addEventListener('storage',event=>{
    if(!number||(event.key!==storageKey()&&event.key!==watchKey()&&event.key!==null))return;
    if(event.key===watchKey()){readView();refreshView();calendar();return;}
    if(event.key===null){readView();refreshView();}
    try { entries=read(); } catch (_) { return; }
    get('pn-saved').textContent=note(selected)||'まだ記録はありません。';
    calendar();
  });
  let updateAdvice=()=>{};
  let unreadAdvice=()=>0;
  function openNote(n){
    number=n; entries={};watched={};resetPlayerSamples();setFallbackCalendar(false);
    idForm.hidden=true;
    get('pn-idbar').hidden=false;
    get('pn-layout').hidden=false;
    get('pn-reflection').hidden=false;
    get('pn-active-number').textContent='出席番号：'+n;
    select(today()<start?start:today());
    updateAdvice();startPlayers();
  }
  function showNumber(focus=false){
    number=''; entries={};watched={};resetPlayerSamples();setFallbackCalendar(true);
    idForm.hidden=false;
    get('pn-idbar').hidden=true;
    get('pn-layout').hidden=true;
    get('pn-reflection').hidden=true;
    idField.value='';
    idStatus.textContent='';
    updateAdvice();
    if(focus) idField.focus();
  }
  idField.addEventListener('input',()=>idField.setCustomValidity(''));
  idForm.addEventListener('submit',event=>{
    event.preventDefault();
    const n=idField.value.normalize('NFKC').trim();
    if(!validNumber(n)){
      idField.setCustomValidity('出席番号を4桁の数字で入力してください。');
      idField.reportValidity();
      return;
    }
    try{localStorage.setItem(idKey,n);}catch(_){
      idStatus.textContent='このブラウザでは保存できません。ブラウザの設定を確認してください。';return;
    }
    openNote(n);
    days.querySelector('[aria-pressed="true"]')?.focus();
  });
  get('pn-change').addEventListener('click',()=>{
    try{localStorage.removeItem(idKey);}catch(_){showNumber(true);idStatus.textContent='このブラウザで番号の記録を解除できませんでした。';return;}
    showNumber(true);
  });
  // Add verified entries only. Give a revised article a new ID to ask students to open it again.
  const advice = [{"id":"2026-12-19-team","title":"12月19日　今日の指導まとめ","summary":"サーブの次の一球までが大事なんだよ。学年別のポイントも見ておいてね。","paragraphs":["【全体へ】\nサーブが強くても、次の下回転に対応できなければ、サーブ頼みになってしまうんだよ。サーブの後の一球まで意識するんだよ。\n団体戦で「あの選手なら勝てる」と頼られる選手に、6人全員がなってほしいんだよ。そのために必要な技術を練習に入れていくから、一つひとつ意識して取り組むんだよ。","【2年男子】\nドライブとブロックを10本連続で続けるのが目標だよ。成功率は6割が目安だよ。","【1年生】\n先輩に声をかけて、打ってもらうんだよ。気を使いすぎなくていいんだよ。「今日は1年生としか打たなかった」で終わらせないようにするんだよ。","【2年女子】\n球の切れ味を意識するんだよ。打つ練習は毎回やって、習慣にするんだよ。普段からやっておくと、本番でも迷わず打てるんだよ。"]},{id:'2026-12-24-minowa',title:'12月24日　箕輪コーチの指導'},{id:'2026-12-26-nakamura',title:'12月26日　中村先生の指導'}]; // {id:'2026-12-19-a', title:'題名', summary:'短い紹介', paragraphs:['本文']}
  function readAdvice(){
    try {
      const value=JSON.parse(localStorage.getItem(prefix+'advice:'+number)||'[]');
      return new Set(Array.isArray(value)?value.filter(x=>typeof x==='string'):[]);
    }catch(_){return new Set();}
  }
  unreadAdvice=()=> {
    const opened=readAdvice();
    return advice.filter(a=>!opened.has(a.id)).length;
  };
  // The verified general advice is visible at the top; the read flag remains local and per registered number.
  updateAdvice=()=>{
    const panel=get('pn-advice');
    if(!panel)return;
    panel.hidden=!number||advice.length===0;
    if(panel.hidden)return;
    const count=unreadAdvice(), message=get('pn-advice-status'), control=get('pn-advice-read');
    const id=advice.find(a=>a.id.startsWith(window.takkyuCurrentShidou||''))?.id;
    const seen=id&&readAdvice().has(id);
    message.className=count?'pn-advice-warning':'';
    message.textContent=seen?'表示中の指導は確認済みです。':'表示中の指導を読んだら「確認した」を押してください。';
    control.disabled=!id||seen;
    control.onclick=()=>{
      if(!number)return;
      const updated=readAdvice();
      if(id)updated.add(id);
      try{localStorage.setItem(prefix+'advice:'+number,JSON.stringify([...updated]));updateAdvice();}
      catch(_){message.textContent='本文は読めますが、確認済みの記録を保存できませんでした。';}
    };
  };
  window.addEventListener('takkyu-shidou-changed',()=>updateAdvice());
  let savedId='';
  try{savedId=localStorage.getItem(idKey);}catch(_){}
  if(validNumber(savedId))openNote(savedId);else showNumber();
  root.hidden=false;
})();

