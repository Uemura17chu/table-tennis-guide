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
      b.setAttribute('aria-label',dateLabel(d)+(stored?'、記録あり':''));
      b.setAttribute('aria-pressed',String(d===selected));
      if(d===now) b.setAttribute('aria-current','date');
      if(stored){const mark=part('span','pn-dot','●');mark.setAttribute('aria-hidden','true');b.append(mark);}
      b.addEventListener('click',() => select(d,true));
      list.push(b);
    }
    days.replaceChildren(...list);
  }
  function select(d, focus=false) {
    selected=d;month=d.slice(0,7);
    try { entries=read(); } catch (_) {}
    const saved=note(d);
    get('pn-date').textContent=dateLabel(d)+(d===today()?'（今日）':'');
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
  get('pn-today').addEventListener('click',()=>select(today()));
  line.addEventListener('input',()=>line.setCustomValidity(''));
  get('pn-form').addEventListener('submit',event=>{
    event.preventDefault();
    if(!number||!valid(selected)) return;
    const value=line.value.trim();
    if(!value){line.setCustomValidity('学んだことを一言書いてください。');line.reportValidity();return;}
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
    if(!number||(event.key!==storageKey()&&event.key!==null))return;
    try { entries=read(); } catch (_) { return; }
    get('pn-saved').textContent=note(selected)||'まだ記録はありません。';
    calendar();
  });
  let updateAdvice=()=>{};
  let unreadAdvice=()=>0;
  function openNote(n){
    number=n; entries={};
    idForm.hidden=true;
    get('pn-idbar').hidden=false;
    get('pn-layout').hidden=false;
    get('pn-active-number').textContent=n==='device'?'この端末のノート（番号なし）':'出席番号：'+n;
    get('pn-change').textContent=n==='device'?'番号を使う（任意）':'番号の設定を変える';
    select(today()<start?start:today());
    updateAdvice();
  }
  function showNumber(focus=false){
    number=''; entries={};
    idForm.hidden=false;
    get('pn-idbar').hidden=true;
    get('pn-layout').hidden=true;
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
    line.focus();
  });
  get('pn-change').addEventListener('click',()=>showNumber(true));
  get('pn-no-number').addEventListener('click',()=>{
    try{localStorage.removeItem(idKey);}catch(_){}
    openNote('device');
    line.focus();
  });
  // Add verified entries only. Give a revised article a new ID to ask students to open it again.
  const advice = [{"id":"2026-12-19-team","title":"12月19日　今日の指導まとめ","summary":"サーブの次の一球まで意識しよう。学年別の練習ポイントも確認してください。","paragraphs":["【全体へ】\nサーブが強くても、次の下回転に対応できなければ、サーブだけに頼る戦いになります。サーブの後の一球まで意識しましょう。\n団体戦で「あの選手なら勝てる」と頼られる選手に、6人全員がなってほしいです。そのために必要な技術を練習に取り入れていきます。一つひとつ意識して取り組みましょう。","【2年男子】\nドライブとブロックを10本連続で。成功率6割を目安にしましょう。","【1年生】\n先輩に声をかけて、打ってもらいましょう。気を使いすぎなくて大丈夫。「今日は1年生としか打たなかった」で終わらせないようにしましょう。","【2年女子】\n球の切れ味を意識しましょう。打つ練習を毎回取り入れて、習慣にしましょう。普段からやっておくと、本番でも迷わず打てます。"]}]; // {id:'2026-12-19-a', title:'題名', summary:'短い紹介', paragraphs:['本文']}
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
  let openedCards=new Set();
  let adviceNumber='';
  updateAdvice=()=>{
    if(adviceNumber!==number){openedCards=new Set();adviceNumber=number;}
    const panel=get('pn-advice');
    if(!panel)return;
    panel.hidden=!number||advice.length===0;
    if(panel.hidden)return;
    const done=readAdvice(), count=unreadAdvice();
    const message=get('pn-advice-status');
    message.className=count?'pn-advice-warning':'';
    message.textContent=count?'未読が'+count+'件あります。「さらに読む」で確認してください。':'すべて確認済みです。';
    const cards=advice.map((a,i)=>{
      const expanded=openedCards.has(a.id), item=part('article','pn-advice-card','');
      const control=part('button','pn-today',expanded?'閉じる':'さらに読む'+(done.has(a.id)?'（確認済み）':''));
      const id='pn-advice-body-'+i, article=part('div','pn-advice-body','');
      article.id=id; article.hidden=!expanded;
      control.type='button'; control.setAttribute('aria-expanded',String(expanded));control.setAttribute('aria-controls',id);
      control.setAttribute('aria-label',(expanded?'閉じる：':'さらに読む：')+a.title);
      item.append(part('h4','',a.title),part('p','',a.summary),control,article);
      const sections = ['全体へ','2年男子','1年生','2年女子'];
      const icons = ["<svg viewBox=\"0 0 40 40\" aria-hidden=\"true\"><circle cx=\"20\" cy=\"20\" r=\"14\" fill=\"#fff\" stroke=\"#e8003d\" stroke-width=\"4\"/><circle cx=\"20\" cy=\"20\" r=\"7\" fill=\"none\" stroke=\"#e8003d\" stroke-width=\"4\"/><circle cx=\"20\" cy=\"20\" r=\"2.5\" fill=\"#e8003d\"/></svg>", "<svg viewBox=\"0 0 40 40\" aria-hidden=\"true\"><path d=\"M6 28 Q20 4 34 14\" stroke=\"#0066ff\" stroke-width=\"5\" fill=\"none\" stroke-linecap=\"round\"/><path d=\"M28 9 l7 5 -8 3\" fill=\"#0066ff\"/><circle cx=\"8\" cy=\"30\" r=\"4\" fill=\"#ffe600\" stroke=\"#0066ff\" stroke-width=\"2\"/></svg>", "<svg viewBox=\"0 0 40 40\" aria-hidden=\"true\"><circle cx=\"13\" cy=\"13\" r=\"6\" fill=\"#00b83f\"/><circle cx=\"27\" cy=\"13\" r=\"6\" fill=\"#00b83f\"/><path d=\"M4 34 q9 -14 18 0\" fill=\"#00b83f\"/><path d=\"M18 34 q9 -14 18 0\" fill=\"#00b83f\"/></svg>", "<svg viewBox=\"0 0 40 40\" aria-hidden=\"true\"><path d=\"M22 3 L9 23 h9 l-4 14 L31 15 h-9 z\" fill=\"#ffe600\" stroke=\"#d600b8\" stroke-width=\"2.5\" stroke-linejoin=\"round\"/></svg>"];
      for (const paragraph of a.paragraphs) {
        if (a.id !== '2026-12-19-team') { article.append(part('p','',paragraph)); continue; }
        const lines = paragraph.split('\n');
        const label = lines.shift().replace(/^【|】$/g,'');
        const idx = sections.indexOf(label);
        if (idx < 0) { article.append(part('p','',paragraph)); continue; }
        const card = part('section','pn-vivid-section pn-vivid-'+idx,'');
        const heading = part('h5','',label);
        heading.insertAdjacentHTML('afterbegin',icons[idx]); // static inline illustrations only
        card.append(heading);
        for (const line of lines) card.append(part('p','',line));
        article.append(card);
      }
      control.addEventListener('click',()=>{
        let failed=false;
        if(expanded)openedCards.delete(a.id);
        else {
          openedCards.add(a.id);
          const updated=readAdvice();
          updated.add(a.id);
          try{localStorage.setItem(prefix+'advice:'+number,JSON.stringify([...updated]));}
          catch(_){failed=true;}
        }
        updateAdvice();
        get(id)?.previousElementSibling?.focus();
        if(failed){message.textContent='本文は読めますが、確認済みの記録を保存できませんでした。';}
      });
      return item;
    });
    get('pn-advice-list').replaceChildren(...cards);
  };
  let savedId='';
  try{savedId=localStorage.getItem(idKey);}catch(_){}
  openNote(validNumber(savedId)?savedId:'device');
  root.hidden=false;
})();

