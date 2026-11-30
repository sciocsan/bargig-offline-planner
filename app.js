(()=>{
  'use strict';
  const POSTS=window.BARGIG_POSTS||[];
  const STORAGE='bargig-planner-dec2026-v1';
  const TASKS=[
    ['rules','Verifică regulile grupului și dacă acceptă postări de la pagini'],
    ['group','Confirmă că pagina BarGig este înscrisă/acceptată în grup'],
    ['photo','Alege fotografia și verifică formatul vizual recomandat'],
    ['visual','Adaugă pe vizual titlul, linia secundară și CTA-ul'],
    ['copy','Recitește textul, linkul și hashtagurile'],
    ['schedule','Pregătește publicarea pentru ora stabilită'],
    ['publish','Publică în grup și verifică afișarea postării'],
    ['track','Salvează linkul postării și completează observațiile']
  ];
  const $=s=>document.querySelector(s);
  const els={grid:$('#dayGrid'),list:$('#postList'),dialog:$('#dayDialog'),dialogPosts:$('#dialogPosts'),template:$('#postTemplate'),search:$('#searchInput'),city:$('#cityFilter'),status:$('#statusFilter')};
  let state=loadState(),activeDay=null,view='calendar',installPrompt=null;

  function defaultPost(){return{status:'todo',tasks:Object.fromEntries(TASKS.map(([k])=>[k,false])),link:'',notes:''}}
  function loadState(){
    try{const saved=JSON.parse(localStorage.getItem(STORAGE));if(saved?.posts)return saved}catch(e){}
    return{version:1,posts:{},dayNotes:{},updatedAt:null};
  }
  function getPostState(id){if(!state.posts[id])state.posts[id]=defaultPost();return state.posts[id]}
  function save(){state.updatedAt=new Date().toISOString();localStorage.setItem(STORAGE,JSON.stringify(state));updateDashboard()}
  function esc(v=''){return String(v).replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]))}
  function statusLabel(v){return{todo:'De făcut',ready:'Pregătită',published:'Publicată',done:'Finalizată'}[v]||v}
  function formatDate(date){return new Intl.DateTimeFormat('ro-RO',{day:'numeric',month:'long',year:'numeric'}).format(new Date(date+'T12:00:00'))}
  function postsForDay(day){return POSTS.filter(p=>p.day===day)}
  function taskCount(ps){return TASKS.filter(([k])=>ps.tasks[k]).length}
  function matches(p){
    const q=els.search.value.trim().toLocaleLowerCase('ro');
    const hay=[p.city,p.group,p.theme,p.title,p.copy,p.audience].join(' ').toLocaleLowerCase('ro');
    return(!q||hay.includes(q))&&(!els.city.value||p.city===els.city.value)&&(!els.status.value||getPostState(p.id).status===els.status.value)
  }
  function showToast(text){const t=$('#toast');t.textContent=text;t.classList.add('show');clearTimeout(showToast.timer);showToast.timer=setTimeout(()=>t.classList.remove('show'),2200)}

  function renderDays(){
    const visible=POSTS.filter(matches);const days=[...new Set(visible.map(p=>p.day))];
    els.grid.innerHTML=days.map(day=>{
      const all=postsForDay(day),shown=all.filter(matches),done=all.filter(p=>getPostState(p.id).status==='done').length;
      if(!shown.length)return'';const first=all[0];
      return `<article class="day-card ${done===3?'complete':''}" data-day="${day}"><div class="day-card-head"><div><p class="day-number">Ziua ${day}</p><p class="day-date">${esc(first.weekday)}, ${formatDate(first.date)}</p></div><span class="progress-pill">${done}/3 gata</span></div><ul class="day-posts">${shown.map(p=>`<li><time>${esc(p.time)}</time><span class="city-dot"></span><span>${esc(p.city)} · ${esc(p.group)}</span></li>`).join('')}</ul><button>Deschide planul zilei</button></article>`
    }).join('')||'<p>Nu există rezultate pentru filtrele selectate.</p>';
    els.grid.querySelectorAll('.day-card').forEach(card=>card.addEventListener('click',()=>openDay(+card.dataset.day)));
    $('#visibleSummary').textContent=`${days.length} zile · ${visible.length} postări`;
  }
  function renderList(){
    els.list.innerHTML=POSTS.filter(matches).map(p=>{const ps=getPostState(p.id);return `<article class="list-row" data-day="${p.day}"><div><strong>Ziua ${p.day}</strong><small>${esc(p.time)}</small></div><div><strong>${esc(p.city)}</strong><small>Postarea ${p.slot}</small></div><div><strong>${esc(p.title)}</strong><small>${esc(p.audience)}</small></div><div><strong>${esc(p.group)}</strong><small>${esc(p.visualType)}</small></div><span class="status-chip status-${ps.status}">${statusLabel(ps.status)}</span></article>`}).join('')||'<p>Nu există rezultate pentru filtrele selectate.</p>';
    els.list.querySelectorAll('.list-row').forEach(row=>row.addEventListener('click',()=>openDay(+row.dataset.day)));
  }
  function render(){renderDays();renderList();updateDashboard()}

  function openDay(day){
    activeDay=day;const posts=postsForDay(day),first=posts[0];
    $('#dialogDate').textContent=`${first.weekday} · ${formatDate(first.date)}`;$('#dialogTitle').textContent=`Ziua ${day}`;$('#dialogCities').textContent=[...new Set(posts.map(p=>p.city))].join(' · ');
    els.dialogPosts.innerHTML='';posts.forEach(p=>els.dialogPosts.appendChild(buildPost(p)));
    $('#dayNotes').value=state.dayNotes[day]||'';updateDayProgress();els.dialog.showModal();document.body.style.overflow='hidden';
  }
  function buildPost(p){
    const node=els.template.content.firstElementChild.cloneNode(true),ps=getPostState(p.id);
    node.dataset.id=p.id;node.querySelector('.time-badge').textContent=p.time;node.querySelector('.post-kicker').textContent=`Postarea ${p.slot} · ${p.city} · ${p.audience}`;node.querySelector('h3').textContent=p.title;
    const status=node.querySelector('.post-status');status.value=ps.status;status.addEventListener('change',()=>{ps.status=status.value;save();render();updateDayProgress()});
    node.querySelector('.post-meta').innerHTML=`<span>${esc(p.visualType)}</span><span>${esc(p.objective)}</span><a href="${esc(p.groupLink)}" target="_blank" rel="noopener">Deschide grupul: ${esc(p.group)}</a>`;
    const taskList=node.querySelector('.task-list');TASKS.forEach(([key,label])=>{const wrap=document.createElement('label');wrap.innerHTML=`<input type="checkbox" data-task="${key}" ${ps.tasks[key]?'checked':''}><span>${esc(label)}</span>`;wrap.querySelector('input').addEventListener('change',e=>{ps.tasks[key]=e.target.checked;autoStatus(ps);status.value=ps.status;save();render();updateDayProgress()});taskList.appendChild(wrap)});
    const fullCaption=`${p.copy}\n\n${p.hashtags}`;
    const visual=`Titlu principal: ${p.visualMain}\nLinie secundară: ${p.visualSecondary}\nCTA: ${p.visualCta}`;
    const sections=[['Textul postării',fullCaption],['Text pentru vizual',visual],['Indicație fotografie',p.photoDirection],['CTA și link',`${p.cta}: ${p.ctaLink}`]];
    node.querySelector('.content-sections').innerHTML=sections.map(([title,text])=>`<section class="content-box"><h4>${esc(title)}</h4><button class="copy-btn" data-copy="${esc(text)}">Copiază</button><p>${esc(text)}</p></section>`).join('');
    node.querySelectorAll('.copy-btn').forEach(btn=>btn.addEventListener('click',()=>copyText(btn.dataset.copy)));
    const link=node.querySelector('.post-link'),notes=node.querySelector('.post-notes');link.value=ps.link;notes.value=ps.notes;
    link.addEventListener('input',()=>{ps.link=link.value;save()});notes.addEventListener('input',()=>{ps.notes=notes.value;save()});
    return node;
  }
  function autoStatus(ps){const n=taskCount(ps);if(n===TASKS.length)ps.status='done';else if(ps.tasks.publish)ps.status='published';else if(n>=5)ps.status='ready';else if(ps.status==='done'||ps.status==='published'||ps.status==='ready')ps.status='todo'}
  function updateDayProgress(){if(!activeDay)return;const states=postsForDay(activeDay).map(p=>getPostState(p.id));const done=states.reduce((n,s)=>n+taskCount(s),0),total=states.length*TASKS.length,pct=Math.round(done/total*100);$('#dayProgressBar').style.width=pct+'%';$('#dayProgressText').textContent=`${done}/${total} pași`}
  async function copyText(text){try{await navigator.clipboard.writeText(text);showToast('Text copiat')}catch(e){const ta=document.createElement('textarea');ta.value=text;document.body.appendChild(ta);ta.select();document.execCommand('copy');ta.remove();showToast('Text copiat')}}

  function updateDashboard(){
    const states=POSTS.map(p=>getPostState(p.id)),done=states.filter(s=>s.status==='done').length,pub=states.filter(s=>s.status==='published'||s.status==='done').length,tasks=states.reduce((n,s)=>n+taskCount(s),0),pct=Math.round(done/POSTS.length*100);
    $('#progressPct').textContent=pct+'%';$('#progressRing').style.setProperty('--p',(pct*3.6)+'deg');$('#doneCount').textContent=`${done} din ${POSTS.length}`;$('#tasksDone').textContent=`${tasks}/${POSTS.length*TASKS.length}`;$('#publishedCount').textContent=pub;
    const next=POSTS.find(p=>getPostState(p.id).status!=='done');$('#nextTime').textContent=next?`Ziua ${next.day} · ${next.time}`:'Plan încheiat';
  }
  function nextIncomplete(){const p=POSTS.find(x=>getPostState(x.id).status!=='done');openDay(p?p.day:30)}
  function exportBackup(){const blob=new Blob([JSON.stringify({app:'BarGig Planner',exportedAt:new Date().toISOString(),state},null,2)],{type:'application/json'}),a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`bargig-progres-${new Date().toISOString().slice(0,10)}.json`;a.click();URL.revokeObjectURL(a.href);showToast('Progres exportat')}
  function importBackup(file){const reader=new FileReader();reader.onload=()=>{try{const data=JSON.parse(reader.result);const incoming=data.state||data;if(!incoming.posts)throw Error();state=incoming;save();render();showToast('Progres importat cu succes')}catch(e){showToast('Fișierul nu este un backup valid')}};reader.readAsText(file)}

  [...new Set(POSTS.map(p=>p.city))].sort((a,b)=>a.localeCompare(b,'ro')).forEach(city=>els.city.add(new Option(city,city)));
  [els.search,els.city,els.status].forEach(el=>el.addEventListener(el.tagName==='INPUT'?'input':'change',render));
  $('#calendarViewBtn').addEventListener('click',()=>{view='calendar';$('#calendarView').classList.remove('hidden');$('#listView').classList.add('hidden');$('#calendarViewBtn').classList.add('active');$('#listViewBtn').classList.remove('active')});
  $('#listViewBtn').addEventListener('click',()=>{view='list';$('#listView').classList.remove('hidden');$('#calendarView').classList.add('hidden');$('#listViewBtn').classList.add('active');$('#calendarViewBtn').classList.remove('active')});
  $('#closeDialog').addEventListener('click',()=>els.dialog.close());els.dialog.addEventListener('close',()=>{document.body.style.overflow='';activeDay=null});els.dialog.addEventListener('click',e=>{if(e.target===els.dialog)els.dialog.close()});
  const installDialog=$('#installDialog');
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;});
  $('#installBtn').addEventListener('click',async()=>{if(installPrompt){installPrompt.prompt();await installPrompt.userChoice;installPrompt=null}else installDialog.showModal()});
  installDialog.querySelector('.install-close').addEventListener('click',()=>installDialog.close());
  installDialog.addEventListener('click',e=>{if(e.target===installDialog)installDialog.close()});
  $('#dayNotes').addEventListener('input',e=>{if(activeDay){state.dayNotes[activeDay]=e.target.value;save()}});$('#todayBtn').addEventListener('click',nextIncomplete);$('#backupBtn').addEventListener('click',exportBackup);$('#importInput').addEventListener('change',e=>{if(e.target.files[0])importBackup(e.target.files[0]);e.target.value='' });
  if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./service-worker.js').catch(()=>{});
  render();
})();
