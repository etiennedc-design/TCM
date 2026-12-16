'use strict';
const $=id=>document.getElementById(id);
const groups=[...new Set(tasks.map(t=>t[0]))],members=['Adulte A','Adulte B','Enfant 1','Enfant 2','Autre'],sheetNames=['Adulte A','Adulte B','Enfant 1','Enfant 2','Tierce personne'];
const freqs=['Quotidien','Hebdomadaire','Bimensuel','Mensuel','Trimestriel','Annuel'];
const shortFreq=['Jour','Sem.','2×/mois','Mois','Trim.','An'];
const canonical=f=>({'Bi mensuel':'Bimensuel','Permanent':'','Exceptionnel':'Annuel'}[f]??f);
for(const t of tasks)t[3]=canonical(t[3]);
function migrate(s){
 for(const a of Object.values(s.answers)){
  a.f=canonical(a.f);
  if(a.time!==null)a.time=5*Math.round(a.time/5);
  if(a.pain===0)a.pain=1;
  if(!a.f)a.ok=false
 }
 return s
}
const colors=[R,B,Y,'#108364',K],pad=n=>String(n).padStart(2,'0');
const previous='tcm.mobile.v1.',key='tcm.mobile.v2.',empty=()=>({at:0,people:[0,1],answers:{}}),fresh=i=>({f:tasks[i][3],shares:[50,50,0,0,0],time:null,pain:null,ok:false});
let profile=0,local=true,state,answer,index,group,toastTimer;
function notify(s){clearTimeout(toastTimer);$('toast').textContent=s;toastTimer=setTimeout(()=>$('toast').textContent='',3200)}
let memory=[empty(),empty()];
try{profile=(localStorage.getItem(key+'profile')??localStorage.getItem(previous+'profile'))==='1'?1:0;for(let i=0;i<2;i++)memory[i]=migrate(JSON.parse(localStorage.getItem(key+i)??localStorage.getItem(previous+i))||empty())}catch{local=false}
function save(edit=false){
 if(edit){answer.ok=false;state.answers[index]=answer}
 memory[profile]=state;
 try{localStorage.setItem(key+profile,JSON.stringify(state));localStorage.setItem(key+'profile',profile);local=true}catch{local=false}
 if($('survey').hidden)return;
 $('status').innerHTML=local?'<svg viewBox="0 0 24 24"><path d="M3 12l6 6L21 5"/></svg>'+ (state.answers[index]&&!answer.ok?'Brouillon enregistré':'Enregistré')+' sur cet appareil':'Stockage indisponible · exportez avant de quitter';
 progress()
}
function progress(){
 const ok=i=>!!state.answers[i]?.ok;
 $('meter').innerHTML=many(60,i=>'<span class="'+(ok(i)?'valid':i===index?'here':'')+'"></span>');
 $('done').textContent=tasks.filter((_,i)=>ok(i)).length+' / 60 validées';
 $('next').textContent=index===59?'Valider et terminer':answer.ok?'Continuer':'Valider et continuer';
}
function selectProfile(p){
 profile=p;state=memory[p];$('profile').innerHTML='<span class="avatar">'+members[p].slice(-1)+'</span>'+members[p]+' <i class="chev down"></i>';if($('welcome').hidden)go(state.at);else{save();home()}
}
function go(i,scroll=true){
 $('welcome').hidden=true;$('survey').hidden=false;
 index=state.at=i;answer=state.answers[i]||fresh(i);group=groups.indexOf(tasks[i][0]);
 $('wheel').innerHTML=wheelArt(group);$('wheel').style.transform='';$('poster').innerHTML='<svg viewBox="0 0 220 220">'+pictures[group]+'</svg>';
 $('categoryName').textContent=groups[group];$('minNo').textContent='Ministère '+pad(group+1)+' / 12';
 $('position').textContent='Tâche '+pad(i+1);
 $('question').textContent=tasks[i][2];$('question').className=tasks[i][2].length>34?'long':'';
 $('kind').textContent=tasks[i][1]?'Veille mentale':'Exécution';
 extended=answer.time>240;frequency();renderPeople();renderTime();renderPain();$('prev').disabled=i===0;save();
 if(scroll)window.scrollTo(0,0)
}
function jump(m){m=(m+12)%12;let i=tasks.findIndex((t,i)=>t[0]===groups[m]&&!state.answers[i]?.ok);go(i<0?tasks.findIndex(t=>t[0]===groups[m]):i)}
function pins(id,count,selected){
 $(id).nextElementSibling.innerHTML=many(count,i=>'<i class="'+(i<selected?'past':i===selected?'now':'')+'"></i>')
}
$('freqLabels').innerHTML=shortFreq.map((f,i)=>'<button data-f="'+i+'" aria-label="'+freqs[i]+'">'+f+'</button>').join('');
function frequency(){
 const i=freqs.indexOf(answer.f);
 track($('freq'),Math.max(0,i),5,i<0);
 pins('freq',6,i);
 $('frequencyText').textContent=answer.f||'À préciser';
 $('freq').setAttribute('aria-valuetext',answer.f||'À préciser');
 $('per').textContent='par tâche';
 for(const el of $('freqLabels').children){el.classList.toggle('chosen',+el.dataset.f===i);el.setAttribute('aria-pressed',String(+el.dataset.f===i))}
}
function chooseFreq(i){answer.f=freqs[i];frequency();save(true)}
$('freq').oninput=e=>chooseFreq(+e.target.value);
for(const el of $('freqLabels').children)el.onclick=()=>chooseFreq(+el.dataset.f);
$('prevMin').onclick=()=>jump(group-1);$('nextMin').onclick=()=>jump(group+1);
$('prev').onclick=()=>go(Math.max(index-1,0));
$('next').onclick=()=>{
 if(!answer.f){notify('Choisis une récurrence pour cette tâche.');$('freq').focus();return}
 answer.ok=true;state.answers[index]=answer;save();
 if(tasks.every((_,i)=>state.answers[i]?.ok))return exportMenu(true);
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
 const n=answer.time;
 if(n>240)extended=true;
 track($('time'),n??0,extended?1440:240,n===null);
 if(!typing)$('minutes').value=n??'';
 $('time').setAttribute('aria-valuetext',n===null?'Durée non renseignée':n+' minutes');
 $('unset').textContent=n===null?'Sans durée':'Effacer la durée';
 $('limit').textContent=extended?'0 à 24 h':'0 à 4 h';
 $('limit').disabled=n>240;
 $('less').disabled=!n;$('more').disabled=n===1440;
}
function renderPain(){
 const n=answer.pain;
 track($('pain'),n??1,5,n===null);$('pain').setAttribute('aria-valuetext',n===null?'Non renseignée':n+' sur 5');
 pins('pain',5,n===null?-1:n-1);
 $('painValue').innerHTML=(n===null?'':'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10.6" fill="'+Y+'"/><path d="M8 7v4M16 7v4M7 16Q12 '+(22-(n-1)*3)+' 17 16"/></svg>')+(n??'—')+' / 5';
}
function setTime(n,typing=false){answer.time=n===null?null:clampTime(n);renderTime(typing);save(true)}
$('time').oninput=e=>setTime(+e.target.value);
$('minutes').oninput=e=>setTime(e.target.value===''?null:+e.target.value,true);
$('minutes').onblur=()=>renderTime();
$('minutes').onkeydown=e=>{if(e.key==='Enter')e.target.blur()};
$('unset').onclick=()=>{extended=false;setTime(null)};
$('limit').onclick=()=>{extended=!extended;renderTime()};
$('less').onclick=()=>setTime(answer.time-5);
$('more').onclick=()=>setTime((answer.time??0)+5);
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
 for(let i=0;i<2;i++)$('user'+i).onclick=()=>{close();selectProfile(i)}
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
 return '<details '+(m===group&&!remaining?'open':'')+'><summary>'+pad(m+1)+'　'+name+' <small>'+ids.filter(i=>state.answers[i]?.ok).length+' / '+ids.length+'</small></summary>'+ids.map(i=>'<button class="option '+(i===index?'active':'')+'" data-index="'+i+'"><b>'+pad(i+1)+'</b><span>'+tasks[i][2]+'</span>'+(state.answers[i]?.ok?'✓':state.answers[i]?'◐':'')+'</button>').join('')+'</details>'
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
 const a=state.answers[i];if(!a)return [tasks[i][3],...Array(8).fill('')];
 const names=sheetNames.map((n,j)=>j).filter(j=>a.shares[j]>0).sort((j,k)=>a.shares[k]-a.shares[j]).map(j=>sheetNames[j]).join(', ');
 return [a.f,names,a.time??'',...a.shares.map(n=>n+'%'),a.pain??'']
}
const columns=['Fréquence','Répartition actuelle','Durée (min)',...sheetNames.map(n=>n+' (%)'),'Pénibilité / 5'];
const download=(file,content,type)=>{
 const url=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=url;a.download=file;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),20000)
};
const csv=()=> '\ufeff'+[['Ministère','Nature','Tâche',...columns,'État'],...tasks.map((t,i)=>[t[0],t[1]?'Veille mentale':'Exécution répartissable',t[2],...cells(i),state.answers[i]?.ok?'Validée':state.answers[i]?'Brouillon':'À remplir'])].map(row=>row.map(s=>'"'+String(s).replaceAll('"','""')+'"').join(';')).join('\r\n');
function exportMenu(complete=false){
 const name=members[profile],filename='TCM-'+sheetNames[profile],count=Object.values(state.answers).filter(a=>a.ok).length;
 show(complete?'Inventaire terminé':'Mes réponses','<p><b>'+name+' · '+count+' / 60 validées</b></p><p>Les réponses restent dans ce navigateur. L’export inclut les brouillons.</p><button class="wide black" id="csv">Télécharger le tableau CSV</button><button class="wide" id="sheets">Copier pour Google Sheets</button><p class="note">Dans une copie de votre onglet, collez en E6. Les colonnes E à G reprennent la fréquence, les noms et la durée. H à L donnent les parts des deux adultes, des deux enfants et du tiers. M indique la pénibilité. Le collage remplace les 60 lignes, y compris les réponses vides.</p><div id="fallback"></div><details><summary>Transférer mes réponses</summary><p>Enregistrez une sauvegarde puis ouvrez-la sur un autre appareil. Pour passer un téléphone à quelqu’un d’autre, changez de profil en haut de la page.</p><button class="wide" id="backup">Sauvegarder en JSON</button><button class="wide" id="load">Importer une sauvegarde</button><input id="file" type="file" accept=".json,application/json" hidden><p id="error" role="alert"></p></details>');
 $('csv').onclick=()=>download(filename+'.csv',csv(),'text/csv;charset=utf-8');
 $('sheets').onclick=async()=>{
 const txt=tasks.map((_,i)=>cells(i).join('\t')).join('\n');
 try{await navigator.clipboard.writeText(txt);$('sheets').textContent='Copié · à coller en E6'}catch{$('fallback').innerHTML='<p>Copiez la sélection ci-dessous.</p><textarea id="copy" aria-label="Données à copier" readonly></textarea>';$('copy').value=txt;$('copy').focus();$('copy').select()}
 };
 $('backup').onclick=()=>download(filename+'.json',JSON.stringify({version:2,profile,state}),'application/json');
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
 $('cancel').onclick=close;$('confirm').onclick=()=>{memory[data.profile]=migrate(s);selectProfile(data.profile);close();notify('Sauvegarde importée')}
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
 $('survey').hidden=true;$('welcome').hidden=false;
 const point=(r,d)=>[300+r*Math.sin(d*Math.PI/180),300-r*Math.cos(d*Math.PI/180)];
 const count=Object.values(state.answers).filter(a=>a.ok).length;
 const started=Object.keys(state.answers).length>0||state.at>0;
 $('start').textContent=count===60?'Voir mes réponses':started?'Reprendre':'Commencer';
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
$('start').onclick=()=>tasks.every((_,i)=>state.answers[i]?.ok)?exportMenu(true):go(state.at);
$('hub').onclick=()=>list();
$('homeLink').onclick=$('backHome').onclick=home;
selectProfile(profile);
