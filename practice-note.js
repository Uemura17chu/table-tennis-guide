(() => {
  'use strict';
  const get = id => document.getElementById(id);
  const root = get('practice-note');
  if (!root) return;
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
      announce('一言を保存しました。');
    }catch(_){announce('保存できませんでした。ブラウザの保存設定や空き容量を確認してください。',true);}
  });
  window.addEventListener('storage',event=>{
    if(!number||(event.key!==storageKey()&&event.key!==null))return;
    try { entries=read(); } catch (_) { return; }
    get('pn-saved').textContent=note(selected)||'まだ記録はありません。';
    calendar();
  });
  function openNote(n){
    number=n; entries={};
    idForm.hidden=true;
    get('pn-idbar').hidden=false;
    get('pn-layout').hidden=false;
    get('pn-active-number').textContent='出席番号：'+n;
    select(today()<start?start:today());
  }
  function showNumber(focus=false){
    number=''; entries={};
    idForm.hidden=false;
    get('pn-idbar').hidden=true;
    get('pn-layout').hidden=true;
    idField.value='';
    idStatus.textContent='';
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
  get('pn-change').addEventListener('click',()=>{
    try{localStorage.removeItem(idKey);}catch(_){showNumber(true);idStatus.textContent='このブラウザで番号の記録を解除できませんでした。';return;}
    showNumber(true);
  });
  let savedId='';
  try{savedId=localStorage.getItem(idKey);}catch(_){}
  if(validNumber(savedId))openNote(savedId);else showNumber();
  root.hidden=false;
})();

