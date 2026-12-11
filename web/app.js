const sections=[
 ['Общее','Первые шаги, рабочий день и доступы','#f2edf9','var(--brand-purple)','M3 5q5-2 9 2 4-4 9-2v14q-5-2-9 1-4-3-9-1z M12 7v13'],
 ['SMM','Контент, оформление сообществ и работа с клиентом','#f2edff','#8854d8','M4 4h16v13H9l-5 4z M8 8h8 M8 12h5'],
 ['Таргет','Реклама ВКонтакте, тесты и аналитика','#e6f7f0','#188f69','M20 12a8 8 0 1 1-8-8 M16 12a4 4 0 1 1-4-4 M12 12l8-8 M16 4h4v4'],
 ['Авито','Объявления, продвижение и работа с заявками','#fff0e7','#db742c','M3 10V4h7l11 11-7 7z M7 7h.1'],
 ['Яндекс','Директ, Карты и репутация бизнеса','#ffecef','#df5265','M12 21s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12z M15 9a3 3 0 1 1-6 0 3 3 0 0 1 6 0'],
 ['Тимлидам','Проверка работ, обратная связь и ведение команды','#f2edf9','var(--brand-purple)','M12 4v6 M5 15v-4h14v4 M9 2h6v4H9z M2 16h6v5H2z M16 16h6v5h-6z'],
 ['HR','Адаптация сотрудников и внутренние процессы','#ffeff8','#c45792','M15 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0 M3 21v-2a7 7 0 0 1 14 0v2 M17 5a4 4 0 0 1 0 7 M19 15q3 1 3 6'],
 ['ИИ-инструменты','Тексты, визуал и видео с помощью ИИ','#f0efff','#7461d4','M12 3l2.2 6.8L21 12l-6.8 2.2L12 21l-2.2-6.8L3 12l6.8-2.2z M20 2v4 M18 4h4']
];
let articles=[];
let requiresLogin=true;
let loadError=false;
const vectors=new Map();
function prepareArticle(row){
  return {...row, groups:[row.section],summary:row.body.split('\n')[0].slice(0,120),status:'approved'};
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
function render(){if(requiresLogin){login();return}const [route,raw,id]=location.hash.slice(1).split('/'),g=Number(raw),s=sections[g],a=articles.find(x=>x.id===id);if(loadError){main.innerHTML='<div class="wide notice">Не удалось загрузить базу. <button id="retry">Повторить</button></div>';document.querySelector('#retry').onclick=load;return}if(route==='edit'&&a){editor(String(a.section),a);return}if(route==='new'){editor(raw);return}if(route==='section'&&s){main.innerHTML='<section class="wide"><a class="crumb" href="#sections">Все разделы</a>'+icon(g)+'<h1>'+s[0]+'</h1><p>'+s[1]+'</p><a class="navbtn section-add" href="#new/'+g+'">+ Добавить статью</a><div class="rows">'+(articles.some(a=>a.section===g)?'':'<p class="empty">В этом разделе пока нет статей.</p>')+articles.filter(a=>a.groups.includes(g)).map(a=>row(a,g)).join('')+'</div></section>'}else if(route==='article'&&a){main.innerHTML='<article class="wide article"><a class="crumb" href="#section/'+a.section+'">Раздел / '+sections[a.section][0]+'</a><a class="edit-link" href="#edit/'+a.section+'/'+a.id+'">Редактировать</a><h1>'+esc(a.title)+'</h1>'+a.body.split(/\n\s*\n/).map(p=>'<p>'+esc(p)+'</p>').join('')+'</article>'}else{home();if(route==='search'){try{showResults(decodeURIComponent(raw||''))}catch{}}if(route==='sections'){document.querySelector('#sections').scrollIntoView();return}if(route==='ask')document.querySelector('#question').focus()}scrollTo({top:0,behavior:'instant'})}

function editor(raw,article){
 const group=raw===undefined?'':raw;
 main.innerHTML='<section class="wide"><a class="crumb" href="#sections">Все разделы</a><h1>'+(article?'Редактирование статьи':'Новая статья')+'</h1><form class="editor"><label>Раздел<select name="section" required><option value="">Выберите раздел</option>'+sections.map((s,i)=>'<option value="'+i+'" '+(String(i)===group?'selected':'')+'>'+s[0]+'</option>').join('')+'</select></label><label>Название<input name="title" maxlength="180" required></label><label>Текст статьи<textarea name="body" maxlength="50000" required></textarea></label><div class="feedback" role="alert"></div><div class="actions"><button>'+(article?'Сохранить изменения':'Сохранить статью')+'</button>'+(article?'<a href="#article/'+article.section+'/'+article.id+'">Отмена</a>':'')+'</div></form></section>';
 scrollTo(0,0);
 const form=main.querySelector('form'),button=form.querySelector('button');
 const id=article?.id ?? crypto.randomUUID();
 const saveLabel=button.textContent;
 if(article){
   form.elements.title.value=article.title;
   form.elements.body.value=article.body;
 }
 form.onsubmit=async e=>{
   e.preventDefault();
   const title=form.elements.title.value.trim(),body=form.elements.body.value.trim();
   const message=form.querySelector('.feedback');
   if(!title||!body){message.textContent='Заполните название и текст статьи.';return}
   button.disabled=true;button.textContent='Сохраняем…';message.textContent='';
   try{
     const response=await fetch('/api/articles',{method:article?'PUT':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,section:Number(form.elements.section.value),title,body,previous:article?{section:article.section,title:article.title,body:article.body}:undefined})});
     if(response.status===409 && article){
       message.textContent='Статья уже изменилась в другой вкладке. Скопируйте свои правки и обновите страницу, чтобы открыть последнюю версию.';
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
