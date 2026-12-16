'use strict';
const $=id=>document.getElementById(id);
const groups=[...new Set(tasks.map(t=>t[0]))],members=['Louise','Étienne','Simone','Luc','Autre'],sheetNames=[...members.slice(0,4),'Tierce personne'];
const freqs=['Permanent','Quotidien','Hebdomadaire','Bimensuel','Mensuel','Trimestriel','Annuel'];
const shortFreq=['Permanent','Jour','Sem.','2×/mois','Mois','Trim.','An'];
const canonical=f=>({'Bi mensuel':'Bimensuel','Exceptionnel':'Annuel'}[f]??f);

function applyFrequency(a,f){
 if(f==='Permanent'){
  if(a.time!=null)a.previousTime=a.time;
  a.time=null
 }else if(a.f==='Permanent'&&a.previousTime!=null){
  a.time=a.previousTime;
  delete a.previousTime
 }
 a.f=f
}
function migrate(s){
 for(const [i,a] of Object.entries(s.answers)){
  const f=canonical(a.f)||tasks[i][2];
  if(a.time!==null)a.time=5*Math.round(a.time/5);
  if(!Number.isInteger(a.previousTime)||a.previousTime<0||a.previousTime>1440||a.previousTime%5)delete a.previousTime;
  applyFrequency(a,f);
  if(a.pain===0)a.pain=1;
  if(!a.f)a.ok=false
 }
 return s
}
const colors=[R,B,Y,'#108364',K],pad=n=>String(n).padStart(2,'0');
const previous='tcm.mobile.v1.',key='tcm.mobile.v2.',empty=()=>({at:0,people:[0,1],answers:{}}),fresh=i=>({f:tasks[i][2],shares:[50,50,0,0,0],time:null,pain:null,ok:false});
let profile=0,local=true,state,answer,index,group,toastTimer;
function notify(s){clearTimeout(toastTimer);$('toast').textContent=s;toastTimer=setTimeout(()=>$('toast').textContent='',3200)}
let memory=[empty(),empty()];
try{profile=(localStorage.getItem(key+'profile')??localStorage.getItem(previous+'profile'))==='1'?1:0;for(let i=0;i<2;i++)memory[i]=migrate(JSON.parse(localStorage.getItem(key+i)??localStorage.getItem(previous+i))||empty())}catch{local=false}
function save(edit=false){
 if(edit){answer.ok=false;state.answers[index]=answer}
 memory[profile]=state;
 try{localStorage.setItem(key+profile,JSON.stringify(state));localStorage.setItem(key+'profile',profile);local=true}catch{local=false}
 if($('survey').hidden)return;
 $('status').hidden=local;
 $('status').textContent=local?'':'Stockage indisponible · exportez avant de quitter';
 $('next').textContent=index===59?'Terminer':'Suivant';
}
function selectProfile(p){
 profile=p;state=memory[p];$('profile').innerHTML='<span class="avatar">'+members[p][0]+'</span>'+members[p]+' <i class="chev down"></i>';if(!$('survey').hidden)go(state.at);else{save();home()}
}
function go(i,scroll=true){
 if(!identified)return identify(()=>go(i,scroll));
 hideReview();
 document.body.classList.add('inTask');
 $('welcome').hidden=true;$('survey').hidden=false;
 index=state.at=i;answer=state.answers[i]||fresh(i);group=groups.indexOf(tasks[i][0]);
 $('wheel').innerHTML=wheelArt(group);$('wheel').style.transform='';$('poster').innerHTML='<svg viewBox="0 0 220 220">'+pictures[group]+'</svg>';
 $('topic').textContent=groups[group];
 $('mini').innerHTML=$('poster').innerHTML;
 $('position').textContent=pad(i+1)+' / 60';
 $('question').textContent=tasks[i][1];$('question').className=tasks[i][1].length>34?'long':'';

 extended=answer.time>240;frequency();renderPeople();renderTime();renderPain();save();
 if(scroll)window.scrollTo(0,0)
}
function jump(m){m=(m+12)%12;let i=tasks.findIndex((t,i)=>t[0]===groups[m]&&!state.answers[i]?.ok);go(i<0?tasks.findIndex(t=>t[0]===groups[m]):i)}
function pins(id,count,selected){
 $(id).nextElementSibling.innerHTML=many(count,i=>'<i class="'+(i<selected?'past':i===selected?'now':'')+'"></i>')
}
$('freqLabels').innerHTML=shortFreq.map((f,i)=>'<button data-f="'+i+'" aria-label="'+freqs[i]+'">'+f+'</button>').join('');
function frequency(){
 const i=freqs.indexOf(answer.f);
 track($('freq'),Math.max(0,i),freqs.length-1,i<0);
 pins('freq',freqs.length,i);
 $('freq').setAttribute('aria-valuetext',answer.f||'À préciser');
 for(const el of $('freqLabels').children){el.classList.toggle('chosen',+el.dataset.f===i);el.setAttribute('aria-pressed',String(+el.dataset.f===i))}
}
function chooseFreq(i){
 applyFrequency(answer,freqs[i]);extended=answer.time>240;
 frequency();renderTime();save(true)
}
$('freq').oninput=e=>chooseFreq(+e.target.value);
for(const el of $('freqLabels').children)el.onclick=()=>chooseFreq(+el.dataset.f);
$('prev').onclick=()=>index===0?home():go(index-1);
$('next').onclick=()=>{
 if(!answer.f){notify('Choisis une récurrence pour cette tâche.');$('freq').focus();return}
 answer.ok=true;state.answers[index]=answer;save();
 if(complete(state))return review();
 if(index<59)go(index+1);else list(true)
};
function track(el,v,max,blank=false){
 el.max=max;el.value=v;el.style.setProperty('--pc',100*(v-Number(el.min))/(max-Number(el.min))+'%');el.classList.toggle('empty',blank)
}
const icons=i=>'<span class="shape s'+i+'"></span>';
function renderPeople(){
 $('people').innerHTML=state.people.map(i=>'<div class="person"><label class="profileName" for="who'+i+'">'+icons(i)+members[i]+'</label><input id="who'+i+'" class="slider" type="range" min="0" max="100" step="1" style="--color:'+colors[i]+'"><output id="out'+i+'" for="who'+i+'"></output></div>').join('');
 for(const i of state.people){
 const input=$('who'+i);let base=null;
 input.onpointerdown=()=>{base=answer.shares.slice()};
 input.onpointerup=input.onpointercancel=input.onblur=()=>{base=null};
 input.oninput=e=>{if(base)answer.shares=base.slice();allocate(i,+e.target.value);showShares();save(true)}
 };
 showShares()
}
function showShares(){for(const i of state.people){const n=answer.shares[i];track($('who'+i),n,100);$('who'+i).setAttribute('aria-valuetext',n+' %');$('out'+i).textContent=n+' %'}}
// Allocate whole percentages by largest remainder. Keep zero shares at zero where possible.
function allocate(i,value,who=state.people,shares=answer.shares){
 const others=who.filter(j=>j!==i),sum=others.reduce((a,j)=>a+shares[j],0);
 const parts=others.map(j=>({j,n:(100-value)*(sum?shares[j]/sum:1/others.length)}));
 let rest=100-value;shares[i]=value;
 for(const {j,n} of parts){shares[j]=Math.floor(n);rest-=shares[j]}
 parts.sort((a,b)=>(b.n%1)-(a.n%1));for(let k=0;k<rest;k++)shares[parts[k].j]++
}
const clampTime=n=>Math.min(1440,Math.max(0,5*Math.round(n/5)));
let extended=false;
function renderTime(typing=false){
 const permanent=answer.f==='Permanent',n=permanent?null:answer.time;
 $('time').disabled=$('minutes').disabled=permanent;
 $('duration').classList.toggle('inactive',permanent);
 $('time').setAttribute('aria-disabled',String(permanent));
 if(n>240)extended=true;
 track($('time'),n??0,extended?1440:240,n===null);
 if(!typing)$('minutes').value=n??'';
 $('time').setAttribute('aria-valuetext',n===null?'Durée non renseignée':n+' minutes');
}
function renderPain(){
 const n=answer.pain;
 track($('pain'),n??1,5,n===null);$('pain').setAttribute('aria-valuetext',n===null?'Non renseignée':n+' sur 5');
 pins('pain',5,n===null?-1:n-1);
 const mood=n===null?'Non renseignée':n+' sur 5';
 $('painValue').setAttribute('aria-label','Pénibilité · '+mood+(n?' · Effacer':''));
 $('painValue').title=n?'Effacer la pénibilité':'Pénibilité non renseignée';
 $('painValue').disabled=n===null;
 const mouth=n===null?'<path d="M7.5 15h9"/>':'<path d="M7 16Q12 '+(22-(n-1)*3)+' 17 16"/>';
 $('painValue').innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.6" fill="'+(n?Y:'none')+'"/><path d="M8 7v4M16 7v4"/>'+mouth+'</svg>';
}
function setTime(n,typing=false){if(answer.f==='Permanent')return;answer.time=n===null?null:clampTime(n);renderTime(typing);save(true)}
$('time').oninput=e=>setTime(+e.target.value);
$('minutes').oninput=e=>setTime(e.target.value===''?null:+e.target.value,true);
$('minutes').onblur=()=>{extended=answer.time>240;renderTime()};
$('minutes').onfocus=e=>e.target.select();
$('minutes').onkeydown=e=>{if(e.key==='Enter')e.target.blur()};
$('pain').oninput=e=>{answer.pain=+e.target.value;renderPain();save(true)};
$('painValue').onclick=()=>{answer.pain=null;renderPain();save(true)};
for(const [id,prop] of [['time','time'],['pain','pain'],['freq','f']]){
 const el=$(id);
 const first=()=>{if(answer[prop]===null||answer[prop]==='')el.oninput({target:el})};
 el.onclick=first;el.onkeydown=e=>{if(['Home','ArrowLeft','ArrowDown','Enter',' '].includes(e.key))first()}
}
const modal=$('modal'),close=()=>modal.close();
function show(title,html){
 $('modalTitle').textContent=title;$('body').innerHTML=html;if(!modal.open)modal.showModal();modal.scrollTop=0
}
$('close').onclick=close;modal.onclick=e=>{if(e.target===modal){const r=modal.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close()}};
$('profile').onclick=()=>{
 show('Qui répond ?', '<p>Chaque profil a ses propres réponses sur ce navigateur.</p>'+members.slice(0,2).map((name,i)=>'<button class="option" id="user'+i+'">'+icons(i)+'<span>'+name+'</span>'+Object.values(memory[i].answers).filter(a=>a.ok).length+' / 60 '+(profile===i?'✓':'')+'</button>').join('')+'<p class="note">Les fiches commencent à parts égales. Ajustez les curseurs puis validez. Une valeur laissée vide reste distincte de zéro.</p>');
 for(let i=0;i<2;i++)$('user'+i).onclick=()=>{close();identified=true;selectProfile(i)}
};
$('add').onclick=()=>{
 show('Répartir la responsabilité','<p>Les parts totalisent toujours 100 %. Mettez une part à zéro si la personne ne participe pas.</p>'+members.map((n,i)=>'<button class="option" id="pick'+i+'" '+(i<2?'disabled':'')+'>'+icons(i)+'<span>'+(i===4?'Tierce personne':n)+'</span>'+(state.people.includes(i)?'✓':'+')+'</button>').join('')+'<p class="note">Les personnes ajoutées restent disponibles pour les autres tâches de ce profil.</p><button class="wide black" id="finish">Terminé</button>');
 for(let i=2;i<5;i++)$('pick'+i).onclick=()=>{
 if(state.people.includes(i)){
 if(Object.values(state.answers).some(a=>a.shares[i]>0)){$('pick'+i).textContent='Part déjà attribuée · mettez-la à zéro avant le retrait';return}
 state.people=state.people.filter(j=>j!==i)
 }else state.people.push(i);
 state.people.sort();renderPeople();save();$('add').onclick()
 };$('finish').onclick=close
};
function list(remaining=false){
 const count=tasks.filter((_,i)=>!state.answers[i]?.ok).length;
 show('Les 60 tâches','<p>'+members[profile]+' · '+(60-count)+' tâches validées</p>'+(count?'<button id="resume" class="wide black">Reprendre à la première tâche à remplir</button>':'')+groups.map((name,m)=>{
 const ids=tasks.map((t,i)=>t[0]===name?i:-1).filter(i=>i>=0);
 return '<details '+(m===group&&!remaining?'open':'')+'><summary>'+pad(m+1)+'　'+name+' <small>'+ids.filter(i=>state.answers[i]?.ok).length+' / '+ids.length+'</small></summary>'+ids.map(i=>'<button class="option '+(i===index?'active':'')+'" data-index="'+i+'"><b>'+pad(i+1)+'</b><span>'+tasks[i][1]+'</span>'+(state.answers[i]?.ok?'✓':state.answers[i]?'◐':'')+'</button>').join('')+'</details>'
 }).join('')+'<p class="note">◐ Brouillon　 ✓ Validée</p>');
 if(count)$('resume').onclick=()=>{close();go(tasks.findIndex((_,i)=>!state.answers[i]?.ok))};
 document.querySelectorAll('[data-index]').forEach(el=>el.onclick=()=>{close();go(+el.dataset.index)})
}
$('list').onclick=$('done').onclick=()=>list();
$('categoryName').onclick=()=>{show('Les 12 ministères',groups.map((g,i)=>'<button class="option '+(i===group?'active':'')+'" data-group="'+i+'"><b>'+pad(i+1)+'</b><span>'+g+'</span></button>').join(''));document.querySelectorAll('[data-group]').forEach(el=>el.onclick=()=>{close();jump(+el.dataset.group)})};
let drag=null;
function angle(e){const r=$('wheel').getBoundingClientRect();return Math.atan2(e.clientX-r.left-r.width/2,r.top+r.height/2-e.clientY)*180/Math.PI}
$('wheel').onpointerdown=e=>{
 if(drag||e.button!==0)return;
 const r=$('wheel').getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;
 if(Math.hypot(x,y)>r.width*.51)return;
 if(Math.hypot(x,y)<r.width*.34){drag={id:e.pointerId,center:true};$('wheel').setPointerCapture(e.pointerId);return}
 drag={a:angle(e),i:e.target.dataset.m,id:e.pointerId,delta:0};$('wheel').setPointerCapture(e.pointerId)
};
$('wheel').onpointermove=e=>{if(drag?.id!==e.pointerId||drag.center)return;let a=angle(e);drag.delta+=(a-drag.a+540)%360-180;drag.a=a;$('wheel').style.transform='rotate('+drag.delta+'deg)'};
$('wheel').onpointerup=e=>{
 if(drag?.id!==e.pointerId)return;
 if(drag.center){drag=null;$('categoryName').click();return}
 const {delta,i}=drag;drag=null;$('wheel').style.transform='';
 if(Math.abs(delta)>14)jump(group-Math.round(delta/30));else if(i!==undefined&&+i!==group)jump(+i)
};
$('wheel').onpointercancel=()=>{drag=null;$('wheel').style.transform=''};
function cells(i){
 const a=state.answers[i];if(!a)return [tasks[i][2],...Array(8).fill('')];
 const names=sheetNames.map((n,j)=>j).filter(j=>a.shares[j]>0).sort((j,k)=>a.shares[k]-a.shares[j]).map(j=>sheetNames[j]).join(', ');
 return [a.f,names,a.f==='Permanent'?'':(a.time??''),...a.shares.map(n=>n+'%'),a.pain??'']
}
const columns=['Fréquence','Répartition actuelle','Durée (min)',...sheetNames.map(n=>n+' (%)'),'Pénibilité / 5'];
const download=(file,content,type)=>{
 const url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=url;a.download=file;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),20000)
};
const csv=()=> '\ufeff'+[['Ministère','Tâche',...columns,'État'],...tasks.map((t,i)=>[t[0],t[1],...cells(i),state.answers[i]?.ok?'Validée':state.answers[i]?'Brouillon':'À remplir'])].map(row=>row.map(s=>'"'+String(s).replaceAll('"','""')+'"').join(';')).join('\r\n');
function exportMenu(complete=false){
 const name=members[profile],filename='TCM-'+sheetNames[profile],count=Object.values(state.answers).filter(a=>a.ok).length;
 show(complete?'Inventaire terminé':'Mes réponses','<p><b>'+name+' · '+count+' / 60 validées</b></p><p>Les réponses restent dans ce navigateur. L’export inclut les brouillons.</p><button class="wide black" id="csv">Télécharger le tableau CSV</button><button class="wide" id="sheets">Copier pour Google Sheets</button><p class="note">Dans une copie de votre onglet, collez en E6. Les colonnes E à G reprennent la fréquence, les noms et la durée. H à L donnent les parts de Louise, Étienne, Simone, Luc et du tiers. M indique la pénibilité. Le collage remplace les 60 lignes, y compris les réponses vides.</p><div id="fallback"></div><details><summary>Transférer mes réponses</summary><p>Enregistrez une sauvegarde puis ouvrez-la sur un autre appareil. Pour passer un téléphone à quelqu’un d’autre, changez de profil en haut de la page.</p><button class="wide" id="backup">Sauvegarder en JSON</button><button class="wide" id="load">Importer une sauvegarde</button><input id="file" type="file" accept=".json,application/json" hidden><p id="error" role="alert"></p></details>');
 $('csv').onclick=()=>download(filename+'.csv',csv(),'text/csv;charset=utf-8');
 $('sheets').onclick=async()=>{
 const txt=tasks.map((_,i)=>cells(i).join('\t')).join('\n');
 try{await navigator.clipboard.writeText(txt);$('sheets').textContent='Copié · à coller en E6'}catch{$('fallback').innerHTML='<p>Copiez la sélection ci-dessous.</p><textarea id="copy" aria-label="Données à copier" readonly></textarea>';$('copy').value=txt;$('copy').focus();$('copy').select()}
 };
 $('backup').onclick=()=>download(filename+'.json',JSON.stringify({version:2,profile,state},(k,v)=>k==='previousTime'?undefined:v),'application/json');
 $('load').onclick=()=>$('file').click();
 $('file').onchange=async e=>{
 try{
 const f=e.target.files[0];if(!f)return;if(f.size>150000)throw Error();
 const data=JSON.parse(await f.text()),s=data.state;
 const num=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
 if(![1,2].includes(data.version)||!num(data.profile,1)||!num(s.at,59)||!Array.isArray(s.people)||!s.people.includes(0)||!s.people.includes(1)||s.people.some(i=>!num(i,4))||new Set(s.people).size!==s.people.length||!s.answers||typeof s.answers!=='object'||Array.isArray(s.answers))throw Error();
 for(const [k,a] of Object.entries(s.answers)){
 if(!num(+k,59)||String(+k)!==k||!['',...freqs].includes(canonical(a.f))||typeof a.ok!=='boolean'||(a.time!==null&&!num(a.time,1440))||(a.pain!==null&&!num(a.pain,5))||!Array.isArray(a.shares)||a.shares.length!==5||a.shares.some((n,i)=>!num(n,100)||(n&&!s.people.includes(i)))||a.shares.reduce((a,b)=>a+b,0)!==100)throw Error()
 }
 show('Confirmer l’import','<p>Remplacer les réponses locales de '+members[data.profile]+' par cette sauvegarde de '+Object.keys(s.answers).length+' fiches ?</p><button class="wide black" id="confirm">Remplacer les réponses</button><button class="wide" id="cancel">Annuler</button>');
 $('cancel').onclick=close;$('confirm').onclick=()=>{memory[data.profile]=migrate(s);identified=true;selectProfile(data.profile);close();if(memory.every(complete))review();else notify('Sauvegarde importée')}
 }catch{$('error').textContent='Fichier invalide. Choisissez une sauvegarde JSON de TCM.'}
 }
}
$('export').onclick=()=>exportMenu();
function hub(m=-1){
 const all=m===-1;
 const ids=tasks.map((t,i)=>all||t[0]===groups[m]?i:-1).filter(i=>i>=0);
 const count=ids.filter(i=>state.answers[i]?.ok).length;
 $('hubText').className=all?'':'sector'+(groups[m].length>19?' compact':'');
 $('hubText').innerHTML=all?count+'<b> / 60</b>':groups[m];
 $('hubLabel').textContent=all?'tâches validées':count+' / '+ids.length;
}
function home(){
 hideReview();
 document.body.classList.remove('inTask');
 $('survey').hidden=true;$('welcome').hidden=false;
 const point=(r,d)=>[300+r*Math.sin(d*Math.PI/180),300-r*Math.cos(d*Math.PI/180)];
 const count=Object.values(state.answers).filter(a=>a.ok).length;
 const started=Object.keys(state.answers).length>0||state.at>0;
 $('start').textContent=count===60?'Bilan commun':started?'Reprendre':'Commencer';
 $('reviewEntry').hidden=count===60;
 $('guide').textContent=count===60?'Les 60 tâches sont validées. Choisis un ministère pour revoir tes réponses.':started?'Choisis un symbole sur la roue ou reprends là où tu en étais.':'Choisis un symbole sur la roue ou parcours les 60 tâches dans l’ordre.';
 const sectors=groups.map((label,i)=>{
   const [x,y]=point(226,30*i),a=30*i-15,b=a+30;
   const path='M'+point(298,a)+'A298 298 0 0 1 '+point(298,b)+'L'+point(165,b)+'A165 165 0 0 0 '+point(165,a)+'Z';
   const done=tasks.every((t,j)=>t[0]!==label||state.answers[j]?.ok);
   const dot=done?circle(...point(279,30*i),5,B):'';
   return '<g role="button" class="petal" data-sector="'+i+'" tabindex="0" aria-label="'+label.replaceAll('&','&amp;')+'" style="--n:'+i+'"><path class="wedge" d="'+path+'"/><g transform="translate('+(x-47)+' '+(y-47)+') scale(.42727)"><g class="symbol">'+pictures[i]+'</g></g><g pointer-events="none">'+dot+'</g></g>'
 }).join('');
 const ticks=many(60,i=>'<path stroke="'+(state.answers[i]?.ok?R:K)+'" stroke-width="'+(i%5===0?4:2)+'" d="M'+point(159,i*6)+'L'+point(i%5===0?148:153,i*6)+'"/>');
 $('orbit').innerHTML='<svg viewBox="0 0 600 600">'+sectors+ticks+'</svg>';
 $('orbit').querySelectorAll('[data-sector]').forEach(node=>{
   const i=+node.dataset.sector;
   node.onpointerenter=()=>hub(i);node.onfocus=()=>hub(i);
   node.onpointerleave=node.onblur=()=>hub();
   node.onclick=()=>jump(i);
   node.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();jump(i)}}
 });
 hub();window.scrollTo(0,0)
}
$('start').onclick=()=>complete(state)?review():go(state.at);
$('hub').onclick=()=>list();
$('homeLink').onclick=home;

// Bilan partagé. Aucune réponse n'est transmise à un service externe.
let identified=memory.some(s=>Object.keys(s.answers).length>0);
const completed=s=>tasks.filter((_,i)=>s.answers[i]?.ok).length;
const complete=s=>completed(s)===tasks.length;
const annual=[0,365,52,24,12,4,1];
const people=members.slice(0,2);
const ofProfile=p=>(p?'d’':'de ')+people[p];
const total=xs=>xs.reduce((s,n)=>s+n,0);
const avg=xs=>xs.length?total(xs)/xs.length:null;
const dec=x=>x==null?'—':x.toLocaleString('fr-FR',{maximumFractionDigits:1});
const duration=n=>{
 if(n==null)return '—';
 if(n>0&&n<1)return '< 1 min';
 const t=Math.round(n);
 return t<60?t+' min':Math.floor(t/60)+' h'+(t%60?' '+pad(t%60):'')
};
const shareOf=(a,b)=>a+b>0?Math.round(a*100/(a+b)):null;
const years=a=>a.f==='Permanent'||a.time==null?null:a.time*annual[freqs.indexOf(a.f)];
const glyph=m=>'<svg class="bIcon" viewBox="0 0 220 220" aria-hidden="true">'+pictures[m]+'</svg>';
function identify(callback){
 show('Qui répond ?',people.map((n,p)=>'<button class="option" data-choice="'+p+'">'+icons(p)+'<span>'+n+'</span></button>').join('')+'<p class="note">Choisis ton prénom pour que vos deux questionnaires puissent être comparés.</p>');
 document.querySelectorAll('[data-choice]').forEach(btn=>btn.onclick=()=>{
  identified=true;close();selectProfile(+btn.dataset.choice);callback()
 })
}

// Compact, versioned URL fragment. Checksum detects truncated links, not identity.
function checksum(bytes){
 let h=2166136261;
 for(const v of bytes)h=Math.imul(h^v,16777619);
 return h>>>0
}
function encodePair(pair){
 const bytes=[5,Number(!!pair[0])+2*Number(!!pair[1])];
 for(const s of pair){
  if(!s)continue;
  if(!complete(s))throw Error('incomplete');
  tasks.forEach((_,i)=>{
   const a=s.answers[i];
   let value=freqs.indexOf(a.f);
   value=value*290+(a.f==='Permanent'||a.time==null?289:a.time/5);
   value=value*6+(a.pain||0);
   for(const part of a.shares.slice(0,4))value=value*101+part;
   for(let j=0;j<6;j++){bytes.push(value%256);value=Math.floor(value/256)}
  })
 }
 const check=checksum(bytes);
 bytes.push(check>>>24,(check>>>16)&255,(check>>>8)&255,check&255);
 return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
}
function decodePair(token){
 if(!/^[a-zA-Z0-9_-]{1,1100}$/.test(token))throw Error('format');
 const bytes=Array.from(atob(token.replaceAll('-','+').replaceAll('_','/')),s=>s.charCodeAt(0));
 const expected=bytes.splice(-4).reduce((a,b)=>a*256+b,0);
 const mask=bytes[1];
 if(bytes[0]!==5||![1,2,3].includes(mask)||bytes.length!==2+tasks.length*6*(mask===3?2:1)||checksum(bytes)!==expected)throw Error('format');
 let k=2;
 return [0,1].map(p=>{
  if(!(mask&(1<<p)))return null;
  const s=empty();
  tasks.forEach((_,i)=>{
   let v=0;
   for(let j=0;j<6;j++)v+=bytes[k++]*256**j;
   const take=base=>{const r=v%base;v=Math.floor(v/base);return r};
   const shares=Array.from({length:4},()=>take(101)).reverse();
   shares.push(100-total(shares));
   const pain=take(6)||null,t=take(290),f=freqs[v],time=t===289?null:t*5;
   if(shares[4]<0||!f||(f==='Permanent'&&time!==null))throw Error('data');
   shares.forEach((n,j)=>{if(n&&!s.people.includes(j))s.people.push(j)});
   s.answers[i]={shares,pain,time,f,ok:true}
  });
  s.people.sort();return s
 })
}
function makeLink(pair){
 return location.href.split('#')[0].split('?')[0]+'#tcm5='+encodePair(pair)
}
function shareDialog(pair){
 const together=pair.every(Boolean),sender=pair[0]?0:1;
 const title=together?'Partager notre bilan':'Transmettre mes réponses';
 const url=makeLink(pair);
 show(title,'<p>'+(together?'Ce lien ouvre la comparaison complète sur un autre téléphone.':'Envoie ce lien à '+people[1-sender]+'. Il permet de réunir vos deux questionnaires, même si l’autre est encore en cours.')+'</p><p class="note">Toute personne qui reçoit ce lien peut lire '+(together?'vos deux questionnaires':'tes réponses')+'. Envoie-le uniquement en privé. Après une modification, crée un nouveau lien.</p>'+(navigator.share?'<button class="wide black" id="sendLink">Partager le lien</button>':'')+'<button class="wide '+(navigator.share?'':'black')+'" id="copyLink">Copier le lien</button><div role="status" id="linkInfo"></div><details><summary>Afficher le lien</summary><textarea readonly id="linkText" aria-label="Lien de partage"></textarea></details>');
 $('linkText').value=url;
 $('copyLink').onclick=async()=>{
  try{await navigator.clipboard.writeText(url);$('linkInfo').innerHTML='<p>Lien copié. Colle-le dans votre conversation.</p>'}
  catch{$('linkText').closest('details').open=true;$('linkText').select();$('linkInfo').innerHTML='<p>Copie le lien sélectionné ci-dessous.</p>'}
 };
 if($('sendLink'))$('sendLink').onclick=async()=>{
  try{await navigator.share({title:'TCM',text:together?'Notre bilan commun':'Mes réponses aux 60 tâches',url})}
  catch(e){if(e.name!=='AbortError')$('linkInfo').innerHTML='<p>Utilise « Copier le lien » pour le transmettre.</p>'}
 }
}
function receive(){
 if(!location.hash.startsWith('#tcm5='))return;
 let pair;
 try{pair=decodePair(location.hash.slice(6))}
 catch{show('Lien incomplet','<p>Demande un nouveau lien. Les réponses déjà enregistrées sont intactes.</p>');return}
 if(pair.every(Boolean)){
  review(pair);return
 }
 const from=pair[0]?0:1,me=1-from,old=Object.keys(memory[from].answers).length;
 const ready=complete(memory[me]);
 const collision=old&&(!complete(memory[from])||encodePair(memory.map((s,p)=>p===from?s:null))!==encodePair(pair));
 show('Réponses '+ofProfile(from),'<p>Ce lien contient les 60 réponses '+ofProfile(from)+'. '+(ready?'Ton questionnaire est terminé. Tu peux consulter votre bilan.':'Tu peux les réunir avec ton questionnaire et répondre à ton rythme.')+'</p>'+
 (collision?'<p><b>Ce navigateur contient déjà des réponses différentes au nom '+ofProfile(from)+'.</b> '+(ready?'La comparaison sera ouverte en lecture seule.':'Vérifie le profil avant de les remplacer.')+'</p>':'')+
 '<button class="wide black" id="acceptLink">'+(ready?'Voir le bilan commun':collision?'Remplacer les réponses '+ofProfile(from):'Continuer avec le profil '+people[me])+'</button><button class="wide" id="ignoreLink">Annuler</button>');
 $('ignoreLink').onclick=()=>{clearLink();close()};
 $('acceptLink').onclick=()=>{
  close();
  if(collision&&ready){const view=pair.slice();view[me]=memory[me];review(view);return}
  if(!old||collision)memory[from]=pair[from];
  identified=true;
  let persisted=true;
  try{localStorage.setItem(key+from,JSON.stringify(memory[from]))}catch{persisted=false}
  clearLink();selectProfile(me);
  if(ready)review();
  else go(state.at);
  if(!persisted)notify('Stockage indisponible. Garde le lien reçu.')
 }
}
function clearLink(){
 if(location.hash.startsWith('#tcm5='))try{history.replaceState(null,'',location.pathname+location.search)}catch{}
}
function hideReview(){
 if(!$('review').hidden)clearLink();
 $('review').hidden=true;document.body.classList.remove('inReview','snapshot')
}
function enterReview(){
 document.body.classList.remove('inTask');document.body.classList.add('inReview');
 $('welcome').hidden=$('survey').hidden=true;$('review').hidden=false;
 window.scrollTo(0,0)
}
function pending(){
 const ready=memory.findIndex(complete);
 const who=ready<0?profile:1-ready;
 $('review').innerHTML='<div class="waiting"><div class="eyebrow">Les 12 ministères</div><h1>Bilan commun<span>.</span></h1>'+
 '<p>'+ (ready<0?'Le bilan s’ouvre quand vos deux questionnaires sont réunis sur ce navigateur.':'Le questionnaire '+ofProfile(ready)+' est terminé. Il manque celui '+ofProfile(who)+'.')+'</p>'+
 memory.map((s,p)=>'<div class="pendingLine"><div class="row"><strong>'+icons(p)+people[p]+'</strong><b>'+completed(s)+' / 60</b></div><div class="rpTrack"><i style="width:'+completed(s)/tasks.length*100+'%;background:'+colors[p]+'"></i></div></div>').join('')+
 (ready>=0?'<button class="wide black" id="invite">Envoyer les réponses '+ofProfile(ready)+' à '+people[who]+'</button><p class="note">Sur deux téléphones, l’autre ouvre ce lien dans le navigateur où il remplit ses fiches. Le lien du bilan pourra ensuite être partagé en retour.</p>':'')+
 '<button class="wide '+(ready<0?'black':'')+'" id="continuePair">'+(ready<0?'Continuer le questionnaire':'Répondre ici avec le profil '+people[who])+'</button>'+
 '<button class="plain" id="importPair">Importer une sauvegarde JSON</button></div>';
 if(ready>=0)$('invite').onclick=()=>shareDialog(memory.map((s,i)=>i===ready?s:null));
 $('continuePair').onclick=()=>{
  const resume=()=>{const s=memory[profile];go(s.answers[s.at]?.ok?tasks.findIndex((_,i)=>!s.answers[i]?.ok):s.at)};
  if(ready<0&&!identified)return identify(resume);
  identified=true;selectProfile(who);resume()
 };
 $('importPair').onclick=()=>{exportMenu();$('load').closest('details').open=true;$('load').scrollIntoView({block:'center'})}
}

// Les estimations restent indépendantes jusqu'à la comparaison des résultats.
function analyse(pair){
 const rows=tasks.map(([group,name],i)=>{
  const answers=pair.map(s=>s.answers[i]);
  const [a,b]=answers;
  const times=answers.map(years);
  const gap=total(a.shares.map((n,j)=>Math.abs(n-b.shares[j])))/2;
  const painGap=a.pain&&b.pain?Math.abs(a.pain-b.pain):null;
  const weekly=times.every(n=>n!==null)?Math.abs(times[0]-times[1])/52:null;
  const perm=answers.filter(x=>x.f==='Permanent').length;
  return {i,group,name,answers,times,gap,painGap,weekly,perm}
 });
 function aggregate(subset){
  const views=pair.map((s,p)=>{
   const entries=subset.map(r=>r.answers[p]);
   const timed=entries.filter(a=>years(a)!=null);
   const ongoing=entries.filter(a=>a.f==='Permanent');
   const pain=entries.map(a=>a.pain).filter(n=>n!=null);
   const minutes=members.map((_,j)=>total(timed.map(a=>years(a)*a.shares[j]/100)));
   const perm=members.map((_,j)=>total(ongoing.map(a=>a.shares[j]/100)));
   return {minutes,perm,nPerm:ongoing.length,missing:entries.length-ongoing.length-timed.length,nTime:timed.length,nPain:pain.length,pain:avg(pain)}
  });
  const merge=field=>members.map((_,j)=>avg(views.map(v=>v[field][j])));
  const minutes=merge('minutes'),perm=merge('perm');
  return {views,minutes,perm,rows:subset,adult:minutes[0]+minutes[1],shared:subset.filter(r=>r.perm===2).length,mismatch:subset.filter(r=>r.perm===1).length}
 }
 const sectors=groups.map((g,m)=>({...aggregate(rows.filter(r=>r.group===g)),m,name:g}));
 return {...aggregate(rows),sectors}
}
function ribbon(parts){
 const ratio=shareOf(...parts);
 if(ratio===null)return '<div class="rpTrack emptyBar" aria-label="Aucune part chiffrée pour les deux adultes"></div>';
 return '<div class="rpTrack split" aria-label="Louise '+ratio+' %, Étienne '+(100-ratio)+' %"><i style="width:'+ratio+'%"></i></div>'
}
function legend(p){
 return '<span class="byName">'+icons(p)+people[p]+'</span>'
}
function splitDisplay(parts,unit){
 const ratio=shareOf(...parts);
 return '<div class="splitHead">'+people.map((_,p)=>'<div>'+legend(p)+'<strong>'+(ratio==null?'—':(p?100-ratio:ratio)+'<small> %</small>')+'</strong><span>'+unit(parts[p])+'</span></div>').join('')+'</div>'+ribbon(parts)
}
function viewBars(data,field){
 return '<div class="byView">'+data.views.map((v,p)=>{
  const values=v[field],pc=shareOf(...values);
  return '<div><span>Selon '+people[p]+'</span><div class="microBar"><b>'+(pc==null?'—':pc+' %')+'</b>'+ribbon(values)+'<b>'+(pc==null?'—':100-pc+' %')+'</b></div></div>'
 }).join('')+'</div>'
}
const week=n=>duration(n/52);
function timeSummary(d){
 const [x,y]=d.minutes,delta=Math.abs(x-y)/52;
 const miss=d.views.map(v=>v.missing);
 const coverage=miss.some(Boolean)?'<p class="caution">Durées manquantes hors « Permanent » · Louise '+miss[0]+', Étienne '+miss[1]+'. Les totaux sont partiels.</p>':'';
 let insight='';
 if(d.adult>0&&!miss.some(Boolean)){
  insight=delta<1?'Les temps hebdomadaires estimés sont proches, à moins d’une minute près.':(x>y?'Louise':'Étienne')+' aurait '+duration(delta)+' de plus par semaine, en moyenne sur vos deux estimations.';
  const ratios=d.views.map(v=>shareOf(...v.minutes));
  if(ratios.every(n=>n!==null)&&(ratios[0]-50)*(ratios[1]-50)<0)insight+=' Vous n’êtes pas d’accord sur la personne qui y consacre le plus de temps.';
 }
 const other=total(d.minutes.slice(2));
 return '<section class="summaryBlock"><h2>Temps par semaine</h2><p class="rNote">Moyenne des deux estimations pour le couple</p>'+
 (d.adult>0?splitDisplay(d.minutes,week)+viewBars(d,'minutes')+(insight?'<p class="finding">'+insight+'</p>':''):'<p>Aucune durée positive attribuée au couple. Les responsabilités permanentes restent comptées séparément.</p>')+
 (other>0?'<p class="rNote">Temps attribué aux autres personnes du foyer ou aux tiers · '+week(other)+' par semaine.</p>':'')+coverage+'</section>'
}
function permanentSummary(d){
 const both=d.shared,either=d.mismatch;
 return '<section class="summaryBlock"><h2>Responsabilités permanentes</h2>'+
 (both+either?'<p class="rNote">Classement « Permanent » par vous deux sur '+both+' fiche'+(both===1?'':'s')+', par un seul de vous sur '+either+'.</p>'+
 (d.perm[0]+d.perm[1]>0?splitDisplay(d.perm,n=>dec(n)+' tâche'+(n>1?'s':''))+viewBars(d,'perm'):'<p>Ces responsabilités sont attribuées à des personnes hors du couple.</p>')+
 '<p class="rNote">Une tâche permanente partagée à parts égales compte pour 0,5 chacun. Aucune durée ne lui est attribuée.</p>':'<p>Vous n’avez classé aucune tâche comme permanente.</p>')+'</section>'
}
function moodSummary(d){
 const count=d.rows.filter(r=>r.painGap!==null).length;
 const hard=d.rows.filter(r=>r.answers.every(a=>a.pain>=4));
 const top=hard.sort((a,b)=>total(b.answers.map(x=>x.pain))-total(a.answers.map(x=>x.pain)))[0];
 return '<section class="summaryBlock"><h2>Pénibilité ressentie</h2><p class="rNote">Note moyenne donnée par chaque personne</p><div class="feelings">'+d.views.map((v,p)=>'<div>'+legend(p)+'<strong>'+dec(v.pain)+'<small> / 5</small></strong><span>'+v.nPain+' notes sur 60</span></div>').join('')+'</div>'+
 (top?'<p>Vous avez tous les deux donné au moins 4 sur 5 à '+hard.length+' tâche'+(hard.length>1?'s':'')+', dont « '+top.name+' ».</p>':count?'<p>Aucune des '+count+' tâches notées par vous deux n’atteint 4 sur 5 pour chacun.</p>':'<p>Pas encore de tâche notée par vous deux.</p>')+'</section>'
}
function highlight(d){
 const top=[...d.sectors].sort((a,b)=>b.adult-a.adult)[0];
 const gap=[...d.rows].sort((a,b)=>b.gap-a.gap)[0];
 const f=d.rows.filter(r=>r.answers[0].f!==r.answers[1].f).length;
 const near=d.rows.filter(r=>r.gap<=10).length;
 const maxDiff=[...d.sectors].sort((a,b)=>Math.abs(b.minutes[0]-b.minutes[1])-Math.abs(a.minutes[0]-a.minutes[1]))[0];
 const [a,b]=maxDiff.minutes;
 const biggest=Math.abs(a-b)/52;
 return '<section class="summaryBlock findings"><h2>À regarder ensemble</h2>'+
 (d.views.some(v=>v.missing)?'<p class="caution">La comparaison du temps se limite aux durées renseignées. Les totaux sont partiels.</p>':'')+
 (top.adult>0?'<p><b>'+top.name+'</b> occupe la première place avec '+week(top.adult)+' par semaine à deux, soit '+Math.round(top.adult/d.adult*100)+' % du temps estimé.</p>':'')+
 (biggest>=1?'<p>Le plus grand écart de temps se situe dans « '+maxDiff.name+' ». D’après la moyenne, '+(a>b?'Louise':'Étienne')+' y consacre '+duration(biggest)+' de plus par semaine.</p>':'')+
 '<p>Vos répartitions sont proches sur <b>'+near+' tâches sur 60</b> (écart de 10 points au maximum). '+(f?'Vous avez indiqué des fréquences différentes sur '+f+' fiches.':'Vous avez choisi les mêmes fréquences.')+'</p>'+
 (gap.gap?'<p>L’un des plus grands écarts de répartition concerne <b>« '+gap.name+' »</b> avec '+gap.gap+' points d’écart. Qui anticipe cette tâche, et qui la réalise ?</p>':'')+
 '<button class="plain" data-open="2">Comparer les réponses</button></section>'
}
function method(){
 return '<details class="method"><summary>Comment lire ces chiffres ?</summary>'+
 '<p>Pour chaque questionnaire, la durée d’une occurrence est multipliée par la fréquence annuelle et par les parts de responsabilité. Ces parts servent d’approximation du partage du temps réel.</p>'+
 '<p>Les calculs retiennent 365 jours, 52 semaines, 24 occurrences bimensuelles, 12 mois, 4 trimestres ou une occurrence annuelle. Le temps par semaine est le total annuel divisé par 52.</p>'+
 '<p>Les grands pourcentages sont calculés sur la moyenne des volumes attribués aux deux adultes. Les parts des enfants et des tiers sont exclues de ce pourcentage. Les barres « Selon » montrent chaque point de vue séparément, Louise à gauche et Étienne à droite.</p>'+
 '<p>Une durée vide reste inconnue et ne contribue pas au total. Une estimation partielle peut donc modifier fortement la moyenne. Une fiche « Permanent » ne compte que dans les responsabilités permanentes du questionnaire concerné.</p>'+
 '<p>Chaque note de pénibilité renseignée pèse autant, quelle que soit la fréquence. Les notes vides sont exclues. Temps, responsabilités permanentes et pénibilité sont présentés séparément.</p>'+
 '<p>L’écart de répartition est la moitié de la somme des différences absolues de parts, toutes personnes comprises. Passer de 70/30 à 40/60 donne 30 points d’écart. Les résultats décrivent vos perceptions.</p></details>'
}
function compareRow(r,label=''){
 const included=members.map((n,j)=>j<2||r.answers.some(a=>a.shares[j]>0)?j:-1).filter(j=>j>=0);
 function tr(title,values){return '<tr><th scope="row">'+title+'</th>'+values.map(v=>'<td>'+v+'</td>').join('')+'</tr>'}
 return '<details class="compare"><summary><span>'+r.name+'</span>'+(label?'<b>'+label+'</b>':'')+'</summary><table><thead><tr><th>Selon</th><th>Louise</th><th>Étienne</th></tr></thead><tbody>'+
 included.map(j=>tr((j===1||j===4?'Part d’':'Part de ')+members[j],r.answers.map(a=>a.shares[j]+' %'))).join('')+
 tr('Récurrence',r.answers.map(a=>a.f))+tr('Durée par fois',r.answers.map(a=>a.f==='Permanent'?'Sans objet':duration(a.time)))+
 tr('Pénibilité',r.answers.map(a=>a.pain?a.pain+' / 5':'—'))+'</tbody></table></details>'
}
function ministries(d){
 return '<h2>Les 12 ministères</h2><p class="rNote">Temps hebdomadaire moyen du couple. Ouvre un ministère pour comparer ses tâches.</p><div class="rLegend">'+legend(0)+legend(1)+'</div>'+
 [...d.sectors].sort((a,b)=>b.adult-a.adult).map(g=>{
 const n=g.shared+g.mismatch,known=g.views.some(v=>v.nTime);
 return '<details class="sectorRow"><summary>'+glyph(g.m)+'<span>'+g.name+'<small>'+g.rows.length+' tâches'+(n?' · '+n+' classée'+(n>1?'s':'')+' « Permanent »':'')+'</small></span><b>'+(known?week(g.adult):'—')+'</b></summary>'+
 '<div class="sectorBody"><div class="row"><b>Louise · '+(known?week(g.minutes[0]):'—')+'</b><b>Étienne · '+(known?week(g.minutes[1]):'—')+'</b></div>'+ribbon(g.minutes)+
 (n?'<p class="rNote">Tâches permanentes · Louise '+dec(g.perm[0])+' et Étienne '+dec(g.perm[1])+'.</p>':'')+
 (g.views.some(v=>v.missing)?'<p class="caution">Certaines durées ne sont pas renseignées.</p>':'')+
 g.rows.map(r=>compareRow(r)).join('')+'</div></details>'
 }).join('')
}
function differences(d,mode=0){
 const variants=[
 ['Répartition','gap',n=>n+' pts','Part qu’il faudrait réattribuer pour passer d’une répartition à l’autre.'],
 ['Temps','weekly',duration,'Écart de durée totale par semaine, toutes personnes comprises. Seules les tâches chiffrées des deux côtés sont comparées.'],
 ['Pénibilité','painGap',n=>n+' / 5','Écart entre vos deux notes sur une même tâche.'],
 ['Fréquence','freq',()=>'', 'Tâches pour lesquelles vous avez retenu des fréquences différentes.']
 ];
 const [,key,fmt,hint]=variants[mode];
 const entries=d.rows.map(r=>({r,n:key==='freq'?Number(r.answers[0].f!==r.answers[1].f):r[key]}));
 const comparable=entries.filter(x=>x.n!=null).length;
 const diffs=entries.filter(x=>x.n>0).sort((a,b)=>b.n-a.n);
 return '<h2>Vos écarts</h2><div class="filters">'+variants.map(([s],i)=>'<button data-mode="'+i+'" aria-pressed="'+(mode===i)+'">'+s+'</button>').join('')+'</div><p class="rNote">'+hint+'</p>'+(comparable?'<p>Écarts sur <strong>'+diffs.length+' fiche'+(diffs.length===1?'':'s')+' sur '+comparable+'</strong>.</p>':'<p>Aucune réponse comparable pour ce critère.</p>')+
 diffs.map(({r,n})=>compareRow(r,fmt(n))).join('')+
 (comparable&&!diffs.length?'<p class="rNote">Aucun écart observé sur les réponses comparables.</p>':'')
}
function review(snapshot=null){
 enterReview();
 document.body.classList.toggle('snapshot',!!snapshot);
 const pair=snapshot||memory;
 if(!pair.every(complete))return pending();
 const d=analyse(pair);
 $('review').innerHTML='<div class="reviewTop"><div><div class="eyebrow">Louise &amp; Étienne</div><h1>Bilan commun<span>.</span></h1></div><button id="sharePair" class="black">Partager le bilan</button></div>'+
 (snapshot?'<p class="rNote">Bilan reçu par lien · Lecture seule. Les réponses de ce téléphone sont inchangées.</p>':'')+
 '<div class="reportTabs">'+['Synthèse','Ministères','Écarts'].map((l,i)=>'<button data-tab="'+i+'">'+l+'</button>').join('')+'</div><div id="reportBody"></div>'+method()+'<button class="plain" id="returnHome">Retour à l’accueil</button>';
 function render(t,m=0){
  $('review').querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.tab===t)));
  $('reportBody').innerHTML=t===0?'<div class="reportGrid">'+timeSummary(d)+permanentSummary(d)+moodSummary(d)+highlight(d)+'</div>':t===1?ministries(d):differences(d,m);
  $('review').querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>render(t,+b.dataset.mode));
  $('review').querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{render(+b.dataset.open);window.scrollTo(0,0)})
 }
 $('review').querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>render(+b.dataset.tab));
 $('sharePair').onclick=()=>shareDialog(pair);$('returnHome').onclick=home;render(0)
}
$('reviewEntry').onclick=()=>review();
window.addEventListener('hashchange',()=>{if(modal.open)close();if(location.hash.startsWith('#tcm5='))receive();else if(!$('review').hidden)home()});
selectProfile(profile);receive();
