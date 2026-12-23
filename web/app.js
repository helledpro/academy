const sections=[
 ['Общее','Первые шаги, рабочий день и доступы','#f2edf9','var(--brand-purple)','M3 5q5-2 9 2 4-4 9-2v14q-5-2-9 1-4-3-9-1z M12 7v13'],
 ['SMM','Контент, оформление сообществ и работа с клиентом','#f2edff','#8854d8','M4 4h16v13H9l-5 4z M8 8h8 M8 12h5'],
 ['Таргет','Реклама ВКонтакте, тесты и аналитика','#e6f7f0','#188f69','M20 12a8 8 0 1 1-8-8 M16 12a4 4 0 1 1-4-4 M12 12l8-8 M16 4h4v4'],
 ['Авито','Объявления, продвижение и работа с заявками','#fff0e7','#db742c','M3 10V4h7l11 11-7 7z M7 7h.1'],
 ['Яндекс','Директ, Карты и репутация бизнеса','#ffecef','#df5265','M12 21s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12z M15 9a3 3 0 1 1-6 0 3 3 0 0 1 6 0'],
 ['Тимлидам','Проверка работ, обратная связь и ведение команды','#f2edf9','var(--brand-purple)','M12 4v6 M5 15v-4h14v4 M9 2h6v4H9z M2 16h6v5H2z M16 16h6v5h-6z'],
 ['HR','Адаптация сотрудников и внутренние процессы','#ffeff8','#c45792','M15 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M3 21v-2a7 7 0 0 1 14 0v2 M17 5a4 4 0 0 1 0 7 M19 15q3 1 3 6'],
 ['ИИ-инструменты','Тексты, визуал и видео с помощью ИИ','#f0efff','#7461d4','M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z M20 2v4 M18 4h4'],
 ['Сайты','Бриф, разработка, сдача и сопровождение сайтов','#e8f4ff','#386fc3','M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z M2 9h20 M6 6.5h.1 M9 6.5h.1 M10 12l-3 2.5 3 2.5 M14 12l3 2.5-3 2.5']
];
let articles=[];
let requiresLogin=true;
let loadError=false;
const vectors=new Map();
function prepareArticle(row){
  return {...row, groups:[row.section,row.secondary].filter(Number.isInteger),summary:row.body.split('\n')[0].slice(0,120),status:'approved'};
}
const main=document.querySelector('main');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function icon(g){const s=sections[g];return '<span class="ico" style="--bg:'+s[2]+';--fg:'+s[3]+'"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+s[4]+'"/></svg></span>'}
function row(a,g){return '<a class="row" href="#article/'+g+'/'+a.id+'"><strong>'+esc(a.title)+'</strong><small>'+esc(a.summary)+'</small></a>'}
function form(){return '<div class="query"><form id="form"><span class="spark" aria-hidden="true">✦</span><input id="question" aria-label="Вопрос по базе знаний" placeholder="Задайте вопрос по базе знаний…" required maxlength="350"><button>Найти</button></form></div>'}
function home(){main.innerHTML='<section class="hero"><h1>База знаний <em>BLACKMEDIA</em></h1><p class="intro">Задайте вопрос ИИ или найдите инструкцию в своём разделе.</p>'+form()+'</section><div id="results" class="results" aria-live="polite"></div><section id="sections"><div class="sectionhead"><h2>Разделы базы</h2><span>'+sections.length+'</span></div><div class="grid">'+sections.map((s,g)=>{const n=articles.filter(a=>a.groups.includes(g)).length;return '<a class="card" href="#section/'+g+'"><div class="cardtop">'+icon(g)+'<span class="count">'+n+' '+(n%10===1 && n!==11?'статья':n%10>=2 && n%10<=4 && !(n>=12&&n<=14)?'статьи':'статей')+'</span></div><h3>'+s[0]+'</h3><p>'+s[1]+'</p></a>'}).join('')+'</div></section>';document.querySelector('#form').onsubmit=e=>{e.preventDefault();searchRoute(document.querySelector('#question').value)};}
function searchRoute(q){if(q.trim())location.hash='search/'+encodeURIComponent(q.trim())}
function words(s){return (s.toLowerCase().replaceAll('ё','е').match(/[а-яa-z0-9]+/g)||[]).filter(w=>w.length>1&&!model.stop.includes(w)).map(w=>w.slice(0,5))}
function rank(q){const tokens=[...new Set(words(q))],v=Array(30).fill(0);for(const w of tokens){const t=model.terms[w];if(t)v.forEach((_,j)=>v[j]+=t[0]*t[j+1])}const norm=Math.hypot(...v);return articles.map((a,i)=>{const title=words(a.title),text=words(a.body+' '+a.summary);const hit=tokens.filter(w=>title.includes(w)||text.includes(w)).length;if(!vectors.has(a.id)){
 const dv=Array(v.length).fill(0);
 for(const word of [...title,...title,...text]){
   const term=model.terms[word];
   if(term)dv.forEach((_,j)=>dv[j]+=term[0]*term[j+1]);
 }
 const length=Math.hypot(...dv)||1;
 vectors.set(a.id,dv.map(x=>x/length));
}
const score=vectors.get(a.id).reduce((r,x,j)=>r+x*v[j]/(norm||1),0)+.45*hit/tokens.length+.65*tokens.filter(w=>title.includes(w)).length/tokens.length;return {a,score,hit}}).filter(r=>r.hit&&r.score>.26).sort((a,b)=>b.score-a.score).slice(0,4)}
function showResults(q){document.querySelector('#question').value=q;const res=rank(q),el=document.querySelector('#results');if(!res.length){if(!articles.length){el.innerHTML='<div class="notice">В базе пока нет статей. <a href="#new">Добавить первую статью</a></div>';return}el.innerHTML='<div class="notice">В базе не нашлось ответа. Уточните вопрос или выберите раздел ниже.</div>';return}const a=res[0].a,w=words(q);const paragraphs=a.body.split(/\n\s*\n/);const ranked=paragraphs.map((p,i)=>({p,i,s:w.filter(t=>words(p).includes(t)).length})).sort((x,y)=>y.s-x.s||x.i-y.i);el.innerHTML='<div class="answer"><h2>Из материалов базы</h2><p>'+esc(ranked[0].p)+'</p><a href="#article/'+a.groups[0]+'/'+a.id+'">'+esc(a.title)+'</a>'+(a.status!=='approved'?'<div class="sub">Материал на согласовании</div>':'')+'</div>'+(res.length>1?'<h2>По теме</h2><div class="rows">'+res.slice(1).map(r=>row(r.a,r.a.groups[0])).join('')+'</div>':'')}
function render(){if(requiresLogin){login();return}const [route,raw,id]=location.hash.slice(1).split('/'),g=Number(raw),s=sections[g],a=articles.find(x=>x.id===id);if(loadError){main.innerHTML='<div class="wide notice">Не удалось загрузить базу. <button id="retry">Повторить</button></div>';document.querySelector('#retry').onclick=load;return}if(route==='edit'&&a){editor(String(a.section),a);return}if(route==='new'){editor(raw);return}if(route==='section'&&s){main.innerHTML='<section class="wide"><a class="crumb" href="#sections">Все разделы</a>'+icon(g)+'<h1>'+s[0]+'</h1><p>'+s[1]+'</p><a class="navbtn section-add" href="#new/'+g+'">+ Добавить статью</a><div class="rows">'+(articles.some(a=>a.groups.includes(g))?'':'<p class="empty">В этом разделе пока нет статей.</p>')+articles.filter(a=>a.groups.includes(g)).map(a=>row(a,g)).join('')+'</div></section>'}else if(route==='article'&&a){showArticle(a,g)}else{home();if(route==='search'){try{showResults(decodeURIComponent(raw||''))}catch{}}if(route==='sections'){document.querySelector('#sections').scrollIntoView();return}if(route==='ask')document.querySelector('#question').focus()}scrollTo({top:0,behavior:'instant'})}

function articleData({id,section,secondary,title,body,ops}) {
  return {id,section,secondary,title,body,ops};
}

function isGuide(article) {
  if(!article)return false;
  const intro=article.title+' '+article.body.slice(0,180);
  return /нов\S*\s+клиент|маршрут.*клиент/i.test(intro) ||
    (/регламент/i.test(intro) && (articles.filter(a=>/регламент/i.test(a.title)).length<=1 ||
      (/бриф/i.test(article.body) && /запуск/i.test(article.body) && /клиент/i.test(article.body))));
}

// Layer styles onto existing ranges without rewriting the text or the saved version.
function styleGuide(q) {
  const Delta=Quill.import('delta');
  const changes=new Delta();
  let end=0;
  function apply(index,length,attrs){
    if(index<end || !length)return;
    changes.retain(index-end).retain(length,attrs);
    end=index+length;
  }
  let offset=0;
  const lines=q.getContents().ops.map(op=>typeof op.insert==='string'?op.insert:'\uFFFC').join('').split('\n');
  for(const [i,line] of lines.entries()){
    const s=line.trim();
    const next=lines[i+1]?.trim();
    const numbered=/^(?:\d{1,2}[.)]|этап\s+\d+|шаг\s+\d+|[1-9]️?⃣)\s*/i.test(s);
    if(i===lines.length-1 && !s)break;
    const format=q.getFormat(offset,0);
    const heading=!format.list && !format.header && !line.includes('\uFFFC') && s && s.length<100 && !/^[•—–-]/.test(s) &&
      (numbered || /^#{1,3}\s/.test(s) || /:$/.test(s) ||
      (s.length>4 && /[А-ЯЁ]/.test(s) && s===s.toUpperCase()) ||
      ((!i || !lines[i-1].trim()) && next && !/[.!?;,]$/.test(s) && s.length<72));
    if(heading){
      apply(offset,line.length,{bold:true});
      apply(offset+line.length,1,{header:numbered || !i ? 2 : 3});
    }else{
      const pattern=/^[^:]{2,44}:|(?:в течение\s+)?(?:\d+(?:[–—-]\d+)?|одного)\s*(?:(?:рабоч|календарн)\S*\s+)?(?:час[а-я]*|минут[а-я]*|дн[а-я]*|день|суток|недел[а-я]*|месяц[а-я]*|%|₽)|обязательно|запрещено|нельзя|важно|первый контакт|отдел продаж|специалист[а-я]*|тимлид[а-я]*|вторая оплата|второй оплаты/giu;
      for(const m of line.matchAll(pattern)) apply(offset+m.index,m[0].length,{bold:true});
    }
    offset+=line.length+1;
  }
  if(changes.length()) q.updateContents(changes,'silent');
}

function guideMap(reader){
  reader.classList.add('guide');
  const all=[...reader.querySelectorAll('h2,h3')];
  const major=all.filter(el=>el.tagName==='H2');
  const steps=major.length>=2?major:all;
  if(steps.length<2)return;
  const nav=document.createElement('div');
  nav.className='route-map';
  nav.setAttribute('role','navigation');
  nav.setAttribute('aria-label','Разделы регламента');
  steps.forEach((heading,index)=>{
    const link=document.createElement('button');
    link.type='button';
    const number=document.createElement('b');
    number.textContent=String(index+1).padStart(2,'0');
    link.append(number,heading.textContent.trim().replace(/^(?:\d+[.)]|#+)\s*/,''));
    link.onclick=()=>{
      heading.tabIndex=-1;
      heading.focus({preventScroll:true});
      heading.scrollIntoView({block:'start'});
    };
    nav.append(link);
  });
  reader.before(nav);
}

class PrivateClip extends Quill.import('blots/block/embed') {
  static blotName='clip';
  static tagName='VIDEO';
  static create(url){
    const player=super.create();
    if(/^\/api\/videos\?id=[a-f0-9-]{36}$/.test(url))player.setAttribute('src',url);
    player.controls=true;
    player.playsInline=true;
    player.preload='metadata';
    player.style.cssText='display:block;max-width:100%;max-height:68vh;margin:1.2em auto;border-radius:16px;background:#17141e';
    player.setAttribute('aria-label','Видео к статье');
    return player;
  }
  static value(node){return node.getAttribute('src')}
}
Quill.register(PrivateClip);
async function uploadPictures(range,files) {
  const q=this.quill,form=q.root.closest('form');
  if(!form || form.dataset.busy)return;
  const button=form.querySelector('button[type=submit]'),message=form.querySelector('.feedback');
  if(button.disabled)return;
  form.dataset.busy='1';
  button.disabled=true;
  q.disable();
  message.textContent='Загружаем файл…';
  let index=range.index;
  try {
    for(const file of files){
      const video=file.type==='video/mp4';
      if(file.size>3145728)throw Error('Размер файла до 3 МБ.');
      const data=await new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(reader.result.split(',')[1]);
        reader.onerror=()=>reject(Error('Не удалось прочитать файл.'));
        reader.readAsDataURL(file);
      });
      const response=await fetch(video?'/api/videos':'/api/images',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({data})});
      if(!response.ok)throw Error(response.status===401?'Войдите в базу заново.':video?'Не удалось загрузить видео. Выберите MP4 до 3 МБ.':'Не удалось загрузить изображение. Выберите PNG, JPG или WebP до 3 МБ.');
      const {url}=await response.json();
      const Delta=Quill.import('delta');
      const change=new Delta().retain(index);
      if(index && q.getText(index-1,1)!=='\n')change.insert('\n');
      change.insert(video?{clip:url}:{image:url}).insert('\n');
      q.updateContents(change,'api');
      index=change.length();
    }
    message.textContent='';
  } catch(e){message.textContent=e.message}
  finally {
    q.enable();
    delete form.dataset.busy;
    button.disabled=false;
    if(form.isConnected)q.setSelection(index,0,'silent');
  }
}

function richText(node, article, toolbar) {
  const quill = new Quill(node, {
    theme:'snow',
    readOnly:!toolbar,
    formats:['size','bold','italic','underline','strike','list','header','image','clip'],
    modules:{
      toolbar:toolbar ? {container:toolbar,handlers:{clip(){
        const input=toolbar.closest('form').querySelector('.clip-file');
        input.value='';
        const range=this.quill.getSelection(true);
        input.onchange=()=>{
          if(input.files.length)uploadPictures.call(this,range,input.files);
        };
        input.click();
      }}} : false,
      uploader:{mimetypes:['image/png','image/jpeg','image/webp','video/mp4'],handler:uploadPictures},
      clipboard:{matchers:[['IMG',(img,delta)=>/^\/api\/images\?id=[a-f0-9-]{36}$/.test(img.getAttribute('src'))?delta:new (Quill.import('delta'))()]]}
    }
  });
  if(article?.ops) quill.setContents(article.ops);
  else if(article) quill.setText(article.body);
  if(isGuide(article) && !article.ops?.some(op=>op.attributes?.header)) styleGuide(quill);
  if(toolbar) {
    quill.root.setAttribute('role','textbox');
    quill.root.setAttribute('aria-multiline','true');
    quill.root.setAttribute('aria-label','Текст статьи');
    quill.history.clear();
  }
  return quill;
}

function showArticle(article,group) {
  const origin=article.groups.includes(group)?group:article.section;
  main.innerHTML=`
    <article class="wide article">
      <div class="article-nav">
        <a href="#section/${origin}">Раздел / ${sections[origin][0]}</a>
        <a href="#edit/${article.section}/${article.id}">Редактировать</a>
        <button class="remove">Удалить</button>
      </div>
      <h1>${esc(article.title)}</h1>
      <div class="reader"></div>
      <dialog aria-labelledby="remove-title">
        <h2 id="remove-title">Удалить статью?</h2>
        <p>"${esc(article.title)}" исчезнет из всех разделов и поиска. Восстановить её на сайте будет нельзя.</p>
        <div role="alert" class="feedback"></div>
        <div class="actions">
          <button class="cancel" autofocus>Отмена</button>
          <button class="confirm-remove">Удалить статью</button>
        </div>
      </dialog>
    </article>`;
  const reader=main.querySelector('.reader');
  if(article.ops || isGuide(article)) {
    richText(reader,article);
    if(isGuide(article)) guideMap(reader);
  }
  else reader.textContent=article.body;
  const dialog=main.querySelector('dialog');
  const confirm=dialog.querySelector('.confirm-remove');
  const cancel=dialog.querySelector('.cancel');
  const error=dialog.querySelector('.feedback');
  main.querySelector('.remove').onclick=()=>dialog.showModal();
  cancel.onclick=()=>dialog.close();
  dialog.oncancel=event=>{if(confirm.disabled)event.preventDefault()};
  confirm.onclick=async()=>{
    confirm.disabled=cancel.disabled=true;
    error.textContent='';
    try {
      const response=await fetch('/api/articles',{
        method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify(articleData(article))
      });
      if(response.status===409){
        if(!dialog.isConnected) return;
        dialog.close();
        vectors.clear();
        await load();
        if(main.querySelector('.article')){
          const notice=document.createElement('p');
          notice.className='notice';
          notice.setAttribute('role','alert');
          notice.textContent='Статья изменилась. Проверьте обновлённую версию перед удалением.';
          main.querySelector('.article-nav').after(notice);
        }
        return;
      }
      if(response.status===503){
        error.textContent='Хранилище не подтвердило удаление. Попробуйте ещё раз.';
        return;
      }
      if(response.status!==204) throw Error();
      articles=articles.filter(row=>row.id!==article.id);
      vectors.delete(article.id);
      if(dialog.isConnected){
        dialog.close();
        location.replace('#section/'+article.section);
      } else if(!main.querySelector('.editor')) render();
    }catch{
      error.textContent='Не удалось подтвердить удаление. Обновите страницу и проверьте список статей.';
    }finally{
      confirm.disabled=cancel.disabled=false;
    }
  };
}

function editor(raw,article){
 const group=raw??'';
 main.innerHTML=`
 <section class="wide">
  <a class="crumb" href="#sections">Все разделы</a>
  <h1>${article?'Редактирование статьи':'Новая статья'}</h1>
  <form class="editor">
    <label>Раздел<select name="section" required>
      <option value="">Выберите раздел</option>
      ${sections.map((s,i)=>`<option value="${i}" ${String(i)===group?'selected':''}>${s[0]}</option>`).join('')}
    </select></label>
    <label>Дополнительный раздел<select name="secondary">
      <option value="">Не выбран</option>
      ${sections.map((s,i)=>`<option value="${i}" ${article?.secondary===i?'selected':''}>${s[0]}</option>`).join('')}
    </select></label>
    <label>Название<input name="title" maxlength="180" required></label>
    <div class="compose">
      <strong>Текст статьи</strong>
      <div class="tools" role="toolbar" aria-label="Оформление текста">
        <select class="ql-size" aria-label="Размер текста">
          <option value="small">Мелкий</option>
          <option selected>Обычный</option>
          <option value="large">Крупный</option>
          <option value="huge">Очень крупный</option>
        </select>
        <button type="button" class="ql-header" value="2" title="Заголовок"></button>
        <button type="button" class="ql-header" value="3" title="Подзаголовок"></button>
        <button type="button" class="ql-bold" title="Жирный"></button>
        <button type="button" class="ql-italic" title="Курсив"></button>
        <button type="button" class="ql-underline" title="Подчёркнутый"></button>
        <button type="button" class="ql-strike" title="Зачёркнутый"></button>
        <button type="button" class="ql-list" value="ordered" title="Нумерованный список"></button>
        <button type="button" class="ql-list" value="bullet" title="Маркированный список"></button>
        <button type="button" class="ql-image" title="Вставить изображение"></button>
        <button type="button" class="ql-clip" title="Вставить видео MP4" style="width:auto;font-weight:600">▶ MP4</button>
        <button type="button" class="ql-clean" title="Убрать оформление"></button>
      </div>
      <input type="file" class="clip-file" accept="video/mp4" hidden style="display:none">
      <div class="writing"></div>
      <small class="media-note">Вставьте скриншот из буфера или выберите файл на панели. JPG, PNG, WebP или видео MP4 до 3 МБ.</small>
    </div>
    <div class="feedback" role="alert"></div>
    <div class="actions">
     <button type="submit">${article?'Сохранить изменения':'Сохранить статью'}</button>
     <a href="${article?'#article/'+article.section+'/'+article.id:'#sections'}">Отмена</a>
    </div>
  </form>
 </section>`;
 scrollTo(0,0);
 const form=main.querySelector('form'),button=form.querySelector('button[type=submit]');
 const {section,secondary}=form.elements;
 const syncSections=()=>{
   if(secondary.value===section.value)secondary.value='';
   for(const option of secondary.options)option.disabled=!!option.value && option.value===section.value;
 };
 section.onchange=syncSections;
 syncSections();
 const toolbar=form.querySelector('.tools');
 const quill=richText(form.querySelector('.writing'),article,toolbar);
 toolbar.querySelectorAll('button[title]').forEach(b=>b.setAttribute('aria-label',b.title));
 toolbar.querySelector('.ql-picker-label').setAttribute('aria-label','Размер текста');
 const id=article?.id ?? crypto.randomUUID();
 const saveLabel=button.textContent;
 if(article)form.elements.title.value=article.title;
 form.onsubmit=async e=>{
   e.preventDefault();
   if(button.disabled)return;
   const title=form.elements.title.value.trim(),body=quill.getText().trim();
   const message=form.querySelector('.feedback');
   const ops=quill.getContents().ops;
   if(!title||!body){message.textContent='Заполните название и текст статьи.';return}
   if(body.length>50000||ops.length>50000||JSON.stringify(ops).length>500000){
     message.textContent='Сократите текст до 50 000 знаков или упростите оформление.';return;
   }
   button.disabled=true;button.textContent='Сохраняем…';message.textContent='';
   try{
     const response=await fetch('/api/articles',{method:article?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,section:Number(section.value),secondary:secondary.value===''?undefined:Number(secondary.value),title,body,ops,previous:article?articleData(article):undefined})});
     if([404,409].includes(response.status) && article){
       message.textContent='Статья изменилась или удалена. Скопируйте свои правки и обновите страницу.';
       return;
     }
     if(!response.ok)throw Error();
     const saved=prepareArticle(await response.json());
     vectors.delete(saved.id);
     articles=[saved,...articles.filter(a=>a.id!==saved.id)];
     if(form.isConnected)location.hash='article/'+saved.section+'/'+saved.id;
   }catch{message.textContent='Не удалось сохранить статью. Текст остался в форме. Попробуйте ещё раз.'}
   finally{button.disabled=false;button.textContent=saveLabel}
 };
}
function login(){
 main.innerHTML='<section class="wide"><h1>Вход в базу знаний</h1><form class="editor"><label>Пароль<input type="password" name="password" autocomplete="current-password" required></label><div class="feedback" role="alert"></div><button>Войти</button></form></section>';
 const form=main.querySelector('form');
 form.onsubmit=async event=>{
  event.preventDefault();
  const button=form.querySelector('button'),message=form.querySelector('.feedback');
  button.disabled=true;
  try{
   const response=await fetch('/api/session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password:form.elements.password.value})});
   if(!response.ok){message.textContent=(await response.json()).error;return}
   requiresLogin=false;
   await load();
  }catch{message.textContent='Не удалось войти. Попробуйте ещё раз.'}
  finally{button.disabled=false}
 };
}
async function load(){
 try{
  const res=await fetch('/api/articles',{cache:'no-store'});
  requiresLogin=res.status===401;
  if(requiresLogin){render();return}
  if(!res.ok)throw Error();
  articles=(await res.json()).map(prepareArticle);
  loadError=false;
 }catch{loadError=true}
 render();
}
window.addEventListener('hashchange',render);
load();
