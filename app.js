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
// V7 conserve les identifiants, le format JSON et les liens de la V6.
const key='tcm.mobile.v6.',empty=()=>({at:0,people:[0,1],answers:{},facts:{},votes:{},stage:'facts'}),fresh=i=>({f:tasks[i][2],shares:[50,50,0,0,0],time:null,pain:null,ok:false,mind:[0,0,0,0]});
function migrateOld(s){
 const restored={...empty(),...migrate(s)};
 // Garder les anciens curseurs. Les quatre étapes restent à renseigner.
 for(const a of Object.values(restored.answers))a.ok=false;
 return restored
}
const order=groups.flatMap(g=>tasks.flatMap((t,i)=>t[0]===g?[i]:[]));
const questions=s=>filters.filter(f=>!f[3]||s.facts[f[3]]===true);
const candidates=s=>{
 const allowed=new Set(questions(s).filter(([id])=>s.facts[id]===true).map(([id])=>id));
 return order.filter(i=>!tasks[i][3]||allowed.has(tasks[i][3]))
};
const decided=s=>s?.stage==='rate';
const selected=s=>candidates(s).filter(i=>s.votes[i]===true);
function union(pair){
 const picks=new Set(pair.filter(s=>s&&decided(s)).flatMap(selected));
 return order.filter(i=>picks.has(i))
}
const active=()=>decided(state)?union(memory):[];
const completed=(s,ids=active())=>ids.filter(i=>s.answers[i]?.ok).length;
const complete=(s,ids=active())=>decided(s)&&ids.length>0&&completed(s,ids)===ids.length;
const pendingId=()=>active().find(i=>!state.answers[i]?.ok);
const nTasks=n=>n+' tâche'+(n===1?'':'s');
let profile=0,local=true,state,answer,index,group,toastTimer,identified=false;
function notify(s){clearTimeout(toastTimer);$('toast').textContent=s;toastTimer=setTimeout(()=>$('toast').textContent='',3200)}
let memory=[empty(),empty()];
try{
 const read=n=>localStorage.getItem(n);
 profile=(read(key+'profile')??read('tcm.mobile.v2.profile')??read('tcm.mobile.v1.profile'))==='1'?1:0;
 for(let p=0;p<2;p++){
  const saved=read(key+p),old=read('tcm.mobile.v2.'+p)??read('tcm.mobile.v1.'+p);
  if(saved)memory[p]=JSON.parse(saved);
  else if(old)memory[p]=migrateOld(JSON.parse(old))
 }
 identified=!!read(key+'chosen')
}catch{local=false}
function save(edit=false){
 if(edit){answer.ok=false;state.answers[index]=answer}
 memory[profile]=state;
 try{
  localStorage.setItem(key+profile,JSON.stringify(state));localStorage.setItem(key+'profile',profile);
  if(identified)localStorage.setItem(key+'chosen','1');local=true
 }catch{local=false}
 $('storeWarning').hidden=local;
 if(!$('survey').hidden)$('next').textContent=active().every(i=>i===index||state.answers[i]?.ok)?'Terminer':'Suivant'
}
function selectProfile(p){
 profile=p;state=memory[p];$('profile').innerHTML=identified?'<span class="avatar">'+members[p][0]+'</span>'+members[p]+' <i class="chev down"></i>':'Qui répond ?';
 home();if(identified)save()
}
function identify(callback){
 show('Qui répond ?',people.map((n,p)=>'<button class="option" data-choice="'+p+'">'+icons(p)+'<span>'+n+'</span></button>').join('')+'<p class="note">Chacun choisit ses tâches de son côté. Les deux inventaires seront réunis pour le bilan.</p>');
 document.querySelectorAll('[data-choice]').forEach(btn=>btn.onclick=()=>{identified=true;close();selectProfile(+btn.dataset.choice);callback()})
}
function resume(){
 if(!identified)return identify(resume);
 if(!decided(state))return deck();
 if(complete(state))return review();
 if(!active().length)return recap();
 go(active().includes(state.at)&&!state.answers[state.at]?.ok?state.at:pendingId())
}
function showDeck(){
 hideReview();document.body.classList.add('inTask');
 $('survey').hidden=$('welcome').hidden=true;$('deck').hidden=false;window.scrollTo(0,0)
}
let swiping;
const voteHistory=new WeakMap();
function historyFor(s,ids){
 if(!voteHistory.has(s))voteHistory.set(s,ids.filter(i=>s.votes[i]!==undefined));
 return voteHistory.get(s).filter(i=>ids.includes(i))
}
function deck(where,indexHint){
 showDeck();
 const facts=(where||state.stage)==='facts';
 state.stage=facts?'facts':'pick';
 const ids=facts?questions(state).map(x=>x[0]):candidates(state);
 const values=facts?state.facts:state.votes;
 const recent=facts?[]:historyFor(state,ids);
 let pos=ids.indexOf(indexHint);
 if(pos===-1)pos=ids.findIndex(i=>values[i]===undefined);
 if(pos===-1){
  if(facts)return deck('pick');
  state.stage='recap';save();return recap()
 }
 const id=ids[pos],q=facts?questions(state)[pos]:null;
 const m=facts?q[2]:groups.indexOf(tasks[id][0]);
 const title=facts?q[1]:tasks[id][1];
 const previous=values[id],goal=facts&&state.facts.kids===undefined?filters.length:ids.length;
 const shown=facts?pos+1:Math.min(goal,ids.filter(i=>values[i]!==undefined).length+(previous===undefined?1:0));
 const step=facts?'Ton foyer':'Tes tâches';
 const excluded=new Set(filters.filter(([k,,,parent])=>state.facts[k]===false||(parent&&state.facts[parent]===false)).map(([k])=>k));
 const tally=facts?tasks.filter(t=>excluded.has(t[3])).length:selected(state).length;
 const counter=facts?(tally===0?'':tally+' écartée'+(tally>1?'s':'')):tally+' retenue'+(tally>1?'s':'');
 const label=facts?'Pour adapter la liste':groups[m];
 const sub=facts?'':'<p class="belongs">Ça se fait chez vous, même rarement ?</p>';
 const pic='<svg viewBox="0 0 220 220" aria-hidden="true">'+(householdArt[facts?id:tasks[id][3]]||pictures[m])+'</svg>';
 $('deck').innerHTML='<div class="deckTop"><div class="row"><b><i class="stepShape '+(facts?'circle':'square')+'"></i>'+step+'</b><span class="counter">'+counter+'</span><span>'+shown+' / '+(facts&&state.facts.kids===undefined?goal+' max.':goal)+'</span></div><div class="deckRail"><i style="width:'+100*shown/goal+'%"></i></div></div>'+
 '<section id="playing" aria-live="polite"><div class="cardArt">'+pic+'</div><div class="cardCopy"><span class="eyebrow">'+label+'</span><h1 class="'+(title.length>50?'long':'')+'">'+title+'</h1>'+sub+'</div></section>'+
 '<div class="cardControls"><div class="choices">'+[false,true].map((v,i)=>'<button id="vote'+i+'" aria-pressed="'+(previous===v)+'"><span aria-hidden="true">'+(v?'✓':'×')+'</span>'+(v?'Oui':'Non')+'</button>').join('')+'</div><div class="underVote"><button id="backCard">'+(facts&&!pos?'Accueil':'Précédent')+'</button><span class="hint">'+(matchMedia('(pointer:coarse)').matches?'Glisse à gauche ou à droite':'Flèches ← et →')+'</span></div></div>';
 let busy=false;
 function vote(v){
  if(busy)return;busy=true;
  if(!facts)voteHistory.set(state,[...recent.filter(i=>i!==id),id]);
  values[id]=v;
  if(facts&&id==='kids'&&!v)filters.filter(f=>f[3]).forEach(f=>delete state.facts[f[0]]);
  save();
  const el=$('playing');
  const next=()=>{
   if($('deck').hidden||!el.isConnected||state.stage!==(facts?'facts':'pick'))return;
   // Une révision du foyer peut intercaler des cartes inédites parmi les cartes déjà traitées.
   if(facts)deck('facts',questions(state)[pos+1]?.[0]);
   else deck('pick')
  };
  if(matchMedia('(prefers-reduced-motion: reduce)').matches||!el.animate)return next();
  el.animate([{opacity:1},{transform:'translateX('+(v?1:-1)*36+'px) rotate('+(v?2:-2)+'deg)',opacity:0}],{duration:115,fill:'forwards'}).finished.then(next,next)
 }
 $('vote0').onclick=()=>vote(false);$('vote1').onclick=()=>vote(true);
 $('backCard').onclick=()=>{
  if(!facts){
   const previousPos=recent.indexOf(id);
   const prior=previousPos<0?recent.at(-1):recent[previousPos-1];
   if(prior!==undefined)return deck('pick',prior);
   return deck('facts',questions(state).at(-1)[0])
  }
  if(pos)deck(state.stage,ids[pos-1]);
  else home()
 };
 const card=$('playing');
 const resetSwipe=()=>{swiping=null;card.style.transform='';card.removeAttribute('data-toward')};
 card.onpointerdown=e=>{
  if(!e.isPrimary||e.button!==0||busy)return;
  swiping=[e.clientX,e.clientY,e.pointerId];card.setPointerCapture(e.pointerId)
 };
 card.onpointermove=e=>{
  if(!swiping||e.pointerId!==swiping[2]||busy)return;
  const dx=e.clientX-swiping[0],dy=e.clientY-swiping[1];
  if(Math.abs(dx)<1.5*Math.abs(dy)||Math.abs(dx)<6){card.style.transform='';card.removeAttribute('data-toward');return}
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches){
   const x=Math.max(-48,Math.min(48,dx*.42));
   card.style.transform='translateX('+x+'px) rotate('+x/23+'deg)'
  }
  if(Math.abs(dx)>55)card.dataset.toward=dx>0?'yes':'no';else card.removeAttribute('data-toward')
 };
 card.onpointercancel=resetSwipe;
 card.onpointerup=e=>{
  if(!swiping||e.pointerId!==swiping[2])return;
  const dx=e.clientX-swiping[0],dy=e.clientY-swiping[1];resetSwipe();
  if(Math.abs(dx)>55&&Math.abs(dx)>1.5*Math.abs(dy))vote(dx>0)
 };
 save()
}
window.addEventListener('keydown',e=>{
 if(modal.open||!$('vote0')||$('deck').hidden||e.repeat)return;
 if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();$(e.key==='ArrowRight'?'vote1':'vote0').click()}
});
function recap(){
 showDeck();
 const own=selected(state),ids=union([{...state,stage:'rate'},memory[1-profile]]);
 const extra=ids.length-own.length,filtered=tasks.length-candidates(state).length;
 $('deck').innerHTML='<div class="recap"><div class="eyebrow">Inventaire '+ofProfile(profile)+'</div><h1>'+nTasks(own.length)+'<span>.</span></h1>'+
 '<p>Le questionnaire a écarté '+nTasks(filtered)+' sur '+tasks.length+'. Tu as gardé '+own.length+' des '+candidates(state).length+' cartes proposées.</p>'+
 (extra?'<p>La liste commune inclut aussi '+nTasks(extra)+' que '+people[1-profile]+' a retenue'+(extra>1?'s':'')+' de son côté.</p>':'')+
 (ids.length?'<p>Qui fait la tâche ? Qui y pense ? Tu peux attribuer les quatre étapes en un geste ou les répartir une par une.'+(Object.keys(state.answers).length?' Tes curseurs sont conservés.':'')+'</p><button class="wide black" id="rateNow">Évaluer '+nTasks(ids.length)+'</button>':'<p>Aucune fiche à évaluer pour le moment. Tu peux modifier tes choix ou réunir vos inventaires.</p>')+
 '<button class="wide" id="sharePicks">Partager mon inventaire</button><button class="plain" id="editPicks">Revoir mes choix</button><button class="plain" id="lastPick">Précédent</button></div>';
 function finish(){state.stage='rate';save()}
 if($('rateNow'))$('rateNow').onclick=()=>{finish();resume()};
 $('sharePicks').onclick=()=>{finish();sendMine(true)};
 $('editPicks').onclick=editInventory;
 $('lastPick').onclick=()=>deck('pick',historyFor(state,candidates(state)).at(-1)??candidates(state).at(-1));
}
function editInventory(){
 show('Mes choix','<button class="wide black" id="factsEdit">Revoir le questionnaire du foyer</button><p class="note">Touche une tâche pour changer ta réponse. Tes anciennes évaluations restent enregistrées.</p>'+
 groups.map((g,m)=>{
  const ids=candidates(state).filter(i=>tasks[i][0]===g);
  return ids.length?'<details><summary>'+g+' <small>'+ids.filter(i=>state.votes[i]).length+' / '+ids.length+'</small></summary>'+ids.map(i=>'<button class="option" data-flip="'+i+'"><span>'+tasks[i][1]+'</span><b>'+(state.votes[i]?'Oui':'Non')+'</b></button>').join('')+'</details>':''
 }).join('')+'<button class="wide black" id="edited">Terminé</button>');
 $('factsEdit').onclick=()=>{close();deck('facts','kids')};
 const update=()=>{state.stage='recap';save();recap()};
 $('body').querySelectorAll('[data-flip]').forEach(b=>b.onclick=()=>{
  const i=+b.dataset.flip;state.votes[i]=!state.votes[i];b.lastElementChild.textContent=state.votes[i]?'Oui':'Non';
  const d=b.closest('details'),rows=[...d.querySelectorAll('[data-flip]')];
  d.querySelector('small').textContent=rows.filter(el=>state.votes[el.dataset.flip]).length+' / '+rows.length;update()
 });
 $('edited').onclick=()=>{close();update()}
}
function go(i,scroll=true){
 if(!identified||!decided(state)||!active().includes(i))return resume();
 $('deck').hidden=true;
 hideReview();
 document.body.classList.add('inTask');
 $('welcome').hidden=true;$('survey').hidden=false;
 index=state.at=i;answer=state.answers[i]||fresh(i);group=groups.indexOf(tasks[i][0]);
 $('wheel').innerHTML=wheelArt(group);$('wheel').style.transform='';$('poster').innerHTML='<svg viewBox="0 0 220 220">'+pictures[group]+'</svg>';
 $('topic').textContent=groups[group];
 $('mini').innerHTML=$('poster').innerHTML;
 $('position').textContent=pad(active().indexOf(i)+1)+' / '+active().length;
 $('question').textContent=tasks[i][1];$('question').className=tasks[i][1].length>34?'long':'';

 extended=answer.time>240;frequency();renderPeople();renderMind();renderTime();renderPain();save();
 if(scroll)window.scrollTo(0,0)
}
function jump(m){
 if(!identified||!decided(state))return resume();
 m=(m+12)%12;
 const ids=active().filter(i=>tasks[i][0]===groups[m]);
 if(!ids.length)return notify('Aucune tâche retenue dans ce ministère.');
 go(ids.find(i=>!state.answers[i]?.ok)??ids[0])
}
function renderMind(){
 const a=answer.mind??=[0,0,0,0];
 const same=a.every(n=>n===a[0])?a[0]:-1;
 const buttons=phases.map(([name,help],p)=>{
  const n=a[p],who=n===5?'S. O.':n?phaseNames[n]:'Choisir';
  return '<button data-step="'+p+'" data-who="'+n+'" aria-haspopup="dialog" aria-label="'+name+' · '+phaseNames[n]+'" title="'+help+'"><span>'+name+'</span><b>'+who+'</b></button>'
 }).join('');
 const quick=[1,2,3].map(n=>'<button data-mental="'+n+'" aria-pressed="'+(same===n)+'" aria-label="'+phaseNames[n]+' pour les quatre étapes">'+phaseNames[n]+'</button>').join('');
 $('mental').innerHTML='<div class="row"><h2 id="mindTitle">Qui y pense ?</h2><button id="byStep" aria-haspopup="dialog">Par étape <i class="chev right"></i></button></div>'+
  '<div class="phaseStrip">'+buttons+'</div><div class="quickMind"><span>Les 4 →</span>'+quick+'</div>';
 $('byStep').onclick=()=>mindDialog();
 $('mental').querySelectorAll('[data-step]').forEach(btn=>btn.onclick=()=>mindDialog(false,+btn.dataset.step));
 $('mental').querySelectorAll('[data-mental]').forEach(btn=>btn.onclick=()=>{
  const n=+btn.dataset.mental;
  answer.mind=Array(4).fill(n===same?0:n);renderMind();save(true);
  $('mental').querySelector('[data-mental="'+n+'"]').focus({preventScroll:true})
 });
}
// Même ordre que dans les sauvegardes. La surveillance porte sur le suivi.
const prompts={
 0:['Qui pense à prévoir les repas à venir ?','Qui cherche des idées avec ce qu’il reste ?','Qui choisit les menus ?','Qui vérifie qu’il ne manque rien et adapte les menus ?'],
 3:['Qui remarque ce qui va manquer ?','Qui compare les produits, les prix ou les magasins ?','Qui décide quoi acheter et quand ?','Qui vérifie les achats et pense aux oublis ?'],
 15:['Qui repère qu’il faudra du linge propre ?','Qui cherche un créneau ou un programme adapté ?','Qui décide quelle lessive lancer ?','Qui pense à la fin du cycle et au séchage ?'],
 46:['Qui se souvient du prochain contrôle ?','Qui cherche un praticien et des créneaux ?','Qui choisit le rendez-vous ?','Qui vérifie la confirmation et les suites du rendez-vous ?']
};
function mindDialog(proceed=false,step=-1){
 proceed=proceed===true;
 const draft=answer.mind.slice();
 show('Qui y pense ?','<p class="note">'+tasks[index][1]+'</p>'+phases.map(([name,help],p)=>'<div class="phase"><strong>'+name+'</strong><p>'+(prompts[index]?.[p]||help)+'</p><div class="phaseBtns">'+[1,2,3,4,5].map(n=>'<button data-phase="'+p+'" data-score="'+n+'" aria-label="'+name+' · '+phaseNames[n]+'">'+(n===5?'S. O.':phaseNames[n])+'</button>').join('')+'</div></div>').join('')+'<p class="note">« À deux » compte pour moitié chacun. « S. O. » signifie sans objet. Touche de nouveau un choix pour l’effacer.</p><button id="applyMind" class="wide black">'+(proceed?'Valider et continuer':'Valider')+'</button>');
 function paint(){
  $('body').querySelectorAll('[data-phase]').forEach(b=>{
   const p=+b.dataset.phase,n=+b.dataset.score;
   b.setAttribute('aria-pressed',String(draft[p]===n));
   b.onclick=()=>{draft[p]=draft[p]===n?0:n;paint()}
  })
 }
 paint();
 if(step>=0){
  const row=$('body').querySelectorAll('.phase')[step];
  row.classList.add('currentPhase');
  row.scrollIntoView({block:'nearest'});
  (row.querySelector('[aria-pressed=true]')||row.querySelector('button')).focus({preventScroll:true})
 }
 $('applyMind').onclick=()=>{if(!draft.every(Boolean)){
   const first=draft.indexOf(0);
   $('body').querySelector('[data-phase="'+first+'"]').focus();
   $('modalTitle').textContent=phases[first][0]+' · choisis une réponse';return
  }
  answer.mind=draft;close();renderMind();save(true);
  if(proceed)$('next').click()}
}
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
$('prev').onclick=()=>{const p=active().indexOf(index);if(p>0)go(active()[p-1]);else recap()};
$('next').onclick=()=>{
 if(!answer.f){notify('Choisis une récurrence pour cette tâche.');$('freq').focus();return}
 if(!answer.mind.every(Boolean))return mindDialog(true);
 answer.ok=true;state.answers[index]=answer;save();
 if(complete(state))return review();
 const ids=active();go(ids.slice(ids.indexOf(index)+1).find(i=>!state.answers[i]?.ok)??pendingId())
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
 if(!identified)return identify(resume);
 show('Qui répond ?',people.map((name,i)=>'<button class="option" id="user'+i+'">'+icons(i)+'<span>'+name+'</span>'+(profile===i?'✓':'')+'</button>').join('')+'<p class="note">Chaque profil garde ses réponses sur ce navigateur.</p>'+(state.stage!=='facts'?'<button class="wide" id="redo">Revoir le questionnaire du foyer</button>':'')+(decided(state)||state.stage==='recap'?'<button class="wide" id="votes">Revoir mon inventaire</button>':''));
 for(let i=0;i<2;i++)$('user'+i).onclick=()=>{close();selectProfile(i)};
 if($('redo'))$('redo').onclick=()=>{close();deck('facts','kids')};
 if($('votes'))$('votes').onclick=editInventory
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
function list(){
 if(!identified||!decided(state))return resume();
 const ids=active(),k=completed(state);
 show('Mes tâches','<p>'+members[profile]+' · '+k+' / '+ids.length+' validées</p>'+(k<ids.length?'<button id="resume" class="wide black">Reprendre la première fiche à remplir</button>':'')+'<button class="wide" id="changeList">Revoir mon inventaire</button>'+groups.map((name,m)=>{
 const rows=ids.filter(i=>tasks[i][0]===name);
 return rows.length?'<details '+(m===group?'open':'')+'><summary>'+name+' <small>'+completed(state,rows)+' / '+rows.length+'</small></summary>'+rows.map(i=>'<button class="option" data-index="'+i+'"><b>'+pad(ids.indexOf(i)+1)+'</b><span>'+tasks[i][1]+'</span>'+(state.answers[i]?.ok?'✓':state.answers[i]?'◐':'')+'</button>').join('')+'</details>':''
 }).join(''));
 $('changeList').onclick=editInventory;
 if($('resume'))$('resume').onclick=()=>{close();go(pendingId())};
 document.querySelectorAll('[data-index]').forEach(el=>el.onclick=()=>{close();go(+el.dataset.index)})
}
$('list').onclick=$('done').onclick=()=>list();
$('categoryName').onclick=()=>{show('Les 12 ministères',groups.map((g,i)=>'<button '+(active().some(j=>tasks[j][0]===g)?'':'disabled')+' class="option '+(i===group?'active':'')+'" data-group="'+i+'"><b>'+pad(i+1)+'</b><span>'+g+'</span></button>').join(''));document.querySelectorAll('[data-group]').forEach(el=>el.onclick=()=>{close();jump(+el.dataset.group)})};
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
function csv(){
 const ids=active(),eligible=candidates(state);
 const rows=order.map(i=>{
  const a=state.answers[i],show=decided(state)&&ids.includes(i);
  return [...tasks[i].slice(0,2),!eligible.includes(i)?'Filtrée':state.votes[i]==null?'':state.votes[i]?'Oui':'Non',
  ...(show?cells(i):Array(9).fill('')),...phases.map((_,j)=>show?phaseNames[a?.mind?.[j]||0]:''),
  show?(a?.ok?'Validée':a?'Brouillon':'À remplir'):'']
 });
 return '\ufeff'+[['Ministère','Tâche','Mon inventaire',...columns,...phases.map(p=>p[0]),'État'],...rows].map(row=>row.map(s=>'"'+String(s).replaceAll('"','""')+'"').join(';')).join('\r\n')
}
function exportMenu(complete=false){
 const name=members[profile],filename='TCM-'+sheetNames[profile],count=completed(state);
 show(complete?'Inventaire terminé':'Mes réponses','<p><b>'+name+' · '+count+' / '+active().length+' fiches validées</b></p><p>Les réponses restent dans ce navigateur tant que tu ne les partages pas. L’export inclut les brouillons.</p><button class="wide black" id="csv">Télécharger le tableau CSV</button><button class="wide" id="sheets">Copier pour Google Sheets</button><p class="note">Pour les 60 tâches historiques seulement, collez en E6 dans une copie de votre onglet. Le CSV contient aussi les nouvelles tâches et les quatre étapes. Les colonnes E à G reprennent la fréquence, les noms et la durée. H à L donnent les parts de Louise, Étienne, Simone, Luc et du tiers. M indique la pénibilité. Le collage remplace les 60 lignes, y compris les réponses vides.</p><div id="fallback"></div><details><summary>Transférer mes réponses</summary><p>Enregistrez une sauvegarde puis ouvrez-la sur un autre appareil. Pour passer un téléphone à quelqu’un d’autre, changez de profil en haut de la page.</p><button class="wide" id="backup">Sauvegarder en JSON</button><button class="wide" id="load">Importer une sauvegarde</button><input id="file" type="file" accept=".json,application/json" hidden><p id="error" role="alert"></p></details>');
 $('csv').onclick=()=>download(filename+'.csv',csv(),'text/csv;charset=utf-8');
 $('sheets').onclick=async()=>{
 const txt=tasks.slice(0,60).map((_,i)=>(active().includes(i)?cells(i):Array(9).fill('')).join('\t')).join('\n');
 try{await navigator.clipboard.writeText(txt);$('sheets').textContent='Copié · à coller en E6'}catch{$('fallback').innerHTML='<p>Copiez la sélection ci-dessous.</p><textarea id="copy" aria-label="Données à copier" readonly></textarea>';$('copy').value=txt;$('copy').focus();$('copy').select()}
 };
 $('backup').onclick=()=>download(filename+'.json',JSON.stringify({version:6,profile,state},(k,v)=>k==='previousTime'?undefined:v),'application/json');
 $('load').onclick=()=>$('file').click();
 $('file').onchange=async e=>{
 try{
 const f=e.target.files[0];if(!f)return;if(f.size>150000)throw Error();
 const data=JSON.parse(await f.text()),s=data.state;
 const num=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
 if(![1,2,6].includes(data.version)||!num(data.profile,1)||!num(s.at,data.version===6?tasks.length-1:59)||!Array.isArray(s.people)||!s.people.includes(0)||!s.people.includes(1)||s.people.some(i=>!num(i,4))||new Set(s.people).size!==s.people.length||!s.answers||typeof s.answers!=='object'||Array.isArray(s.answers))throw Error();
 for(const [k,a] of Object.entries(s.answers)){
 if(!num(+k,data.version===6?tasks.length-1:59)||String(+k)!==k||!['',...freqs].includes(canonical(a.f))||typeof a.ok!=='boolean'||(a.time!==null&&!num(a.time,1440))||(a.pain!==null&&!num(a.pain,5))||!Array.isArray(a.shares)||a.shares.length!==5||a.shares.some((n,i)=>!num(n,100)||(n&&!s.people.includes(i)))||a.shares.reduce((a,b)=>a+b,0)!==100)throw Error()
 }
 if(data.version===6){
  if(!['facts','pick','recap','rate'].includes(s.stage))throw Error();
  for(const name of ['votes','facts']){
   const map=s[name];
   if(!map||Array.isArray(map)||typeof map!=='object'||Object.entries(map).some(([k,v])=>typeof v!=='boolean'||(name==='votes'?!order.map(String).includes(k):!filters.some(x=>x[0]===k))))throw Error()
  }
  for(const a of Object.values(s.answers))if(a.mind!==undefined&&(!Array.isArray(a.mind)||a.mind.length!==4||a.mind.some(n=>!num(n,5))))throw Error();
 }
 show('Confirmer l’import','<p>Remplacer les réponses locales de '+members[data.profile]+' par cette sauvegarde de '+Object.keys(s.answers).length+' fiches ?</p><button class="wide black" id="confirm">Remplacer les réponses</button><button class="wide" id="cancel">Annuler</button>');
 $('cancel').onclick=close;$('confirm').onclick=()=>{memory[data.profile]=data.version===6?migrate(s):migrateOld(s);identified=true;selectProfile(data.profile);close();if(memory.every(s=>complete(s)))review();else notify('Sauvegarde importée')}
 }catch{$('error').textContent='Fichier invalide. Choisissez une sauvegarde JSON de TCM.'}
 }
}
$('export').onclick=()=>exportMenu();
function progress(){
 if(!identified)return [0,0,'Commencer'];
 if(state.stage==='facts')return [questions(state).filter(q=>q[0] in state.facts).length,questions(state).length,'Ton foyer'];
 if(!decided(state))return [candidates(state).filter(i=>i in state.votes).length,candidates(state).length,'Ton inventaire'];
 return [completed(state),active().length,'Fiches validées']
}
function hub(m=-1){
 const all=m===-1,[count,max,label]=progress();
 $('hubText').className=all?'':'sector'+(groups[m].length>19?' compact':'');
 $('hubText').innerHTML=all?(count||decided(state)?count+'<b> / '+max+'</b>':'12'):groups[m];
 $('hubLabel').textContent=all?(count||decided(state)?label:'ministères'):decided(state)?nTasks(active().filter(i=>tasks[i][0]===groups[m]).length):'Ministère '+pad(m+1)
}
function home(){
 hideReview();document.body.classList.remove('inTask');
 $('survey').hidden=$('deck').hidden=true;$('welcome').hidden=false;
 const point=(r,d)=>[300+r*Math.sin(d*Math.PI/180),300-r*Math.cos(d*Math.PI/180)];
 const ready=identified&&complete(state);
 $('start').textContent=ready?'Bilan commun':identified&&(progress()[0]||state.stage!=='facts')?'Reprendre':'Commencer';
 $('reviewEntry').hidden=!identified||!decided(state)||ready;
 $('editHome').hidden=!identified||!decided(state);
 $('editHome').onclick=editInventory;
 $('guide').textContent=ready?'Tes fiches sont validées. Ouvre le bilan ou choisis un ministère pour les revoir.':identified&&decided(state)?'Choisis un ministère ou reprends ton diagnostic.':identified&&state.stage!=='facts'?'Pour chaque tâche, indique si elle existe chez vous.':'Un oui ou un non pour trier les tâches. Ensuite, qui les fait et qui y pense ?';
 const sectors=groups.map((label,i)=>{
   const [x,y]=point(226,30*i),a=30*i-15,b=a+30;
   const path='M'+point(298,a)+'A298 298 0 0 1 '+point(298,b)+'L'+point(165,b)+'A165 165 0 0 0 '+point(165,a)+'Z';
   const rows=active().filter(j=>tasks[j][0]===label);const done=decided(state)&&rows.length&&completed(state,rows)===rows.length;
   const dot=done?circle(...point(279,30*i),5,B):'';
   return '<g role="button" class="petal" data-sector="'+i+'" tabindex="0" aria-label="'+label.replaceAll('&','&amp;')+'" style="--n:'+i+'"><path class="wedge" d="'+path+'"/><g transform="translate('+(x-47)+' '+(y-47)+') scale(.42727)"><g class="symbol">'+pictures[i]+'</g></g><g pointer-events="none">'+dot+'</g></g>'
 }).join('');
 const ticks=many(60,i=>'<path stroke="'+(i<60*progress()[0]/(progress()[1]||1)?R:K)+'" stroke-width="'+(i%5===0?4:2)+'" d="M'+point(159,i*6)+'L'+point(i%5===0?148:153,i*6)+'"/>');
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
$('start').onclick=resume;
$('hub').onclick=()=>list();
$('homeLink').onclick=home;

// Bilan partagé. Aucune réponse n'est transmise à un service externe.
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
// Compact, versioned URL fragment. Checksum detects truncated links, not identity.
function checksum(bytes){
 let h=2166136261;
 for(const v of bytes)h=Math.imul(h^v,16777619);
 return h>>>0
}
function encodePair(pair){
 const bytes=[6,Number(!!pair[0])+2*Number(!!pair[1])];
 for(const s of pair){
  if(!s)continue;
  if(!decided(s))throw Error('incomplete');
  const visible=new Set(selected(s));
  const facts=filters.reduce((n,[k],i)=>n+(s.facts[k]?1<<i:0),0);
  bytes.push(facts&255,facts>>8);
  tasks.forEach((_,i)=>{
   const a=s.answers[i],has=!!a?.ok,more=has&&a.shares.slice(2).some(Boolean);
   bytes.push((visible.has(i)?1:0)+(has?2:0)+(more?4:0));
   if(!has)return;
   let v=freqs.indexOf(a.f);
   v=v*290+(a.f==='Permanent'||a.time==null?289:a.time/5);
   v=v*6+(a.pain||0);
   for(const n of a.mind||[0,0,0,0])v=v*6+n;
   for(const n of a.shares.slice(0,more?4:1))v=v*101+n;
   for(let b=0;b<(more?7:4);b++){bytes.push(v%256);v=Math.floor(v/256)}
  })
 }
 const check=checksum(bytes);
 bytes.push(check>>>24,(check>>>16)&255,(check>>>8)&255,check&255);
 return btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replaceAll('=','')
}
function decodePair(token){
 if(!/^[a-zA-Z0-9_-]{1,3800}$/.test(token))throw Error('format');
 const bytes=Array.from(atob(token.replaceAll('-','+').replaceAll('_','/')),s=>s.charCodeAt(0));
 const expected=bytes.splice(-4).reduce((a,b)=>a*256+b,0);
 const [version,mask]=bytes,old=version===5;
 if((!old&&version!==6)||![1,2,3].includes(mask)||checksum(bytes)!==expected)throw Error('format');
 let k=2;
 function read(n){
  let x=0;
  if(k+n>bytes.length)throw Error('length');
  for(let i=0;i<n;i++)x+=bytes[k++]*256**i;
  if(!Number.isSafeInteger(x))throw Error('data');
  return x
 }
 const pair=[0,1].map(p=>{
  if(!(mask&(1<<p)))return null;
  const s=empty();s.stage='rate';
  const bits=old?4095:read(2);
  filters.forEach(([key],j)=>s.facts[key]=!!(bits&(1<<j)));
  tasks.forEach((_,i)=>{
   const flag=old?(i<60?7:0):read(1);
   if(![0,1,2,3,6,7].includes(flag))throw Error('flag');
   s.votes[i]=!!(flag&1);
   if(!(flag&2))return;
   const more=flag&4;
   let v=read(old?6:more?7:4);
   const take=base=>{const r=v%base;v=Math.floor(v/base);return r};
   const shares=Array.from({length:more?4:1},()=>take(101)).reverse();
   shares.push(100-total(shares));while(shares.length<5)shares.push(0);
   const mind=old?[0,0,0,0]:Array.from({length:4},()=>take(6)).reverse();
   const pain=take(6)||null,t=take(290),f=freqs[v],time=t===289?null:t*5;
   if(shares.some(n=>n<0)||!f||(f==='Permanent'&&time!==null))throw Error('data');
   shares.forEach((n,j)=>{if(n&&!s.people.includes(j))s.people.push(j)});
   s.answers[i]={shares,pain,time,f,ok:true,mind}
  });
  s.people.sort();return s
 });
 if(k!==bytes.length)throw Error('length');
 if(pair.every(Boolean)&&!pair.every(s=>complete(s,union(pair))))throw Error('incomplete');
 return pair
}
function sendMine(inventoryOnly=false,p=profile){
 const s=memory[p],ids=active();
 const answers=Object.fromEntries(ids.filter(i=>!inventoryOnly&&s.answers[i]?.ok).map(i=>[i,s.answers[i]]));
 shareDialog(memory.map((_,j)=>j===p?{...s,answers}:null))
}
function makeLink(pair){
 return location.href.split('#')[0].split('?')[0]+'#tcm6='+encodePair(pair)
}
function shareDialog(pair){
 const together=pair.every(Boolean),sender=pair[0]?0:1;
 const title=together?'Partager notre bilan':'Transmettre mes réponses';
 if(location.protocol==='file:'){
  show('Partager les réponses','<p>Le partage par lien fonctionne sur la version en ligne. Sur cet appareil, tu peux changer de profil ou transférer une sauvegarde JSON.</p><button class="wide black" id="localBackup">Transférer mes réponses</button>');
  $('localBackup').onclick=()=>{exportMenu();$('backup').closest('details').open=true};
  return
 }
 const url=makeLink(pair);
 show(title,'<p>'+(together?'Ce lien ouvre la comparaison complète sur un autre téléphone.':'Envoie ce lien à '+people[1-sender]+'. Il permet de réunir vos deux questionnaires, même si l’autre est encore en cours.')+'</p><p class="note">Toute personne qui reçoit ce lien peut lire '+(together?'vos deux questionnaires':'tes réponses')+', y compris tes choix sur le foyer. Envoie-le uniquement en privé. Après une modification, crée un nouveau lien.</p>'+(navigator.share?'<button class="wide black" id="sendLink">Partager le lien</button>':'')+'<button class="wide '+(navigator.share?'':'black')+'" id="copyLink">Copier le lien</button><div role="status" id="linkInfo"></div><details><summary>Afficher le lien</summary><textarea readonly id="linkText" aria-label="Lien de partage"></textarea></details>');
 $('linkText').value=url;
 $('copyLink').onclick=async()=>{
  try{await navigator.clipboard.writeText(url);$('linkInfo').innerHTML='<p>Lien copié. Colle-le dans votre conversation.</p>'}
  catch{$('linkText').closest('details').open=true;$('linkText').select();$('linkInfo').innerHTML='<p>Copie le lien sélectionné ci-dessous.</p>'}
 };
 if($('sendLink'))$('sendLink').onclick=async()=>{
  try{await navigator.share({title:'TCM',text:together?'Notre bilan commun':'Mes réponses TCM',url})}
  catch(e){if(e.name!=='AbortError')$('linkInfo').innerHTML='<p>Utilise « Copier le lien » pour le transmettre.</p>'}
 }
}
function receive(){
 if(!/^#tcm[56]=/.test(location.hash))return;
 let pair;
 try{pair=decodePair(location.hash.slice(6))}
 catch{show('Lien incomplet','<p>Demande un nouveau lien. Les réponses déjà enregistrées sont intactes.</p>');return}
 if(pair.every(Boolean)){review(pair);return}
 const from=pair[0]?0:1,me=1-from,old=memory[from],other=pair[from];
 const collision=Object.keys(old.answers).length||Object.keys(old.facts).length;
 const joined=pair.slice();joined[me]=memory[me];
 const ids=union(joined),ready=joined.every(s=>complete(s,ids));
 show('Inventaire '+ofProfile(from),'<p>Ouvre ce lien dans le navigateur où tu remplis tes fiches. Ton profil est '+people[me]+'.</p>'+
 (collision?'<p><b>Le profil '+ofProfile(from)+' a déjà des données ici.</b> '+(ready?'Le bilan s’ouvrira en lecture seule.':'Accepte uniquement si tu souhaites remplacer ce profil par la version reçue.')+'</p>':'')+
 '<button class="wide black" id="acceptLink">'+(ready?'Voir le bilan commun':collision?'Remplacer le profil '+ofProfile(from):'Continuer avec le profil '+people[me])+'</button><button class="wide" id="ignoreLink">Annuler</button>');
 $('ignoreLink').onclick=()=>{clearLink();close()};
 $('acceptLink').onclick=()=>{
  close();
  if(collision&&ready){review(joined);return}
  memory[from]=other;identified=true;
  let ok=true;try{localStorage.setItem(key+from,JSON.stringify(other))}catch{ok=false}
  clearLink();selectProfile(me);
  if(ready)review();
  else if(decided(state))recap();
  else resume();
  if(!ok)notify('Stockage indisponible. Garde le lien reçu.')
 }
}
function clearLink(){
 if(/^#tcm[56]=/.test(location.hash))try{history.replaceState(null,'',location.pathname+location.search)}catch{}
}
function hideReview(){
 if(!$('review').hidden)clearLink();
 $('review').hidden=true;document.body.classList.remove('inReview','snapshot')
}
function enterReview(){
 $('deck').hidden=true;
 document.body.classList.remove('inTask');document.body.classList.add('inReview');
 $('welcome').hidden=$('survey').hidden=true;$('review').hidden=false;
 window.scrollTo(0,0)
}
function myEstimate(s,ids){
 const rows=ids.filter(i=>s.answers[i]?.ok).map(i=>({answers:[s.answers[i]]}));
 if(!rows.length)return '';
 const stats=mentalStats({rows},1);
 return '<section class="summaryBlock solo"><h2>Qui y pense selon toi ?</h2><p class="rNote">Ton estimation sur '+nTasks(rows.length)+' avant de comparer vos réponses.</p><div class="row">'+legend(0)+legend(1)+'</div>'+
 stats.map(({parts,ratio},j)=>'<div class="soloRow"><span>'+phases[j][0]+'</span>'+ribbon(parts)+'<b>'+(ratio==null?'—':ratio+' / '+(100-ratio)+' %')+'</b></div>').join('')+
 '<p class="rNote">Chaque étape compte une fois par tâche. « À deux » vaut une moitié chacun. Les pourcentages excluent les tiers, les étapes sans objet et les réponses manquantes.</p></section>'
}
function pending(){
 const ids=active(),peer=1-profile;
 $('review').innerHTML='<div class="waiting"><div class="eyebrow">Les 12 ministères</div><h1>Bilan commun<span>.</span></h1>'+
 '<p>'+(!memory.every(decided)?'Réunissez vos deux inventaires. Chaque tâche retenue par au moins une personne sera proposée aux deux.':!ids.length?'Aucune tâche retenue. Vous pouvez revoir vos inventaires.':'Il reste des fiches à compléter sur votre liste commune.')+'</p>'+
 memory.map((s,p)=>'<div class="pendingLine"><div class="row"><strong>'+icons(p)+people[p]+'</strong><b>'+(decided(s)?completed(s,ids)+' / '+ids.length:'Inventaire en cours')+'</b></div><div class="rpTrack"><i style="width:'+(decided(s)&&ids.length?completed(s,ids)/ids.length*100:0)+'%;background:'+colors[p]+'"></i></div></div>').join('')+
 myEstimate(state,ids)+
 (decided(state)&&location.protocol!=='file:'?'<button class="wide black" id="invite">Envoyer mes réponses à '+people[peer]+'</button><p class="note">Sur son téléphone, '+people[peer]+' ouvre le lien dans le navigateur utilisé pour répondre, complète ses fiches puis te renvoie un lien. Le bilan s’ouvre quand les deux profils ont évalué la liste commune.</p>':'')+
 (!complete(state)?'<button class="wide" id="continuePair">Reprendre mes réponses</button>':'')+
 '<button class="wide" id="otherHere">Répondre ici avec le profil '+people[peer]+'</button><button class="plain" id="importPair">Importer une sauvegarde JSON</button></div>';
 if($('invite'))$('invite').onclick=()=>sendMine();
 if($('continuePair'))$('continuePair').onclick=resume;
 $('otherHere').onclick=()=>{identified=true;selectProfile(peer);resume()};
 $('importPair').onclick=()=>{exportMenu();$('load').closest('details').open=true;$('load').scrollIntoView({block:'center'})}
}
function mentalStats(d,nProfiles=2){
 return phases.map((_,j)=>{
  const counts=[0,0,0,0,0,0];
  const views=Array.from({length:nProfiles},(_,p)=>{
   const parts=[0,0];
   for(const r of d.rows){
    const n=r.answers[p].mind?.[j]||0;
    counts[n]++;
    if(n===1||n===2)parts[0]+=n===2 ? 0.5 : 1;
    if(n===3||n===2)parts[1]+=n===2 ? 0.5 : 1
   }
   return parts
  });
  const parts=[0,1].map(i=>total(views.map(view=>view[i])));
  return {parts,counts,views,ratio:shareOf(...parts)}
 })
}
function mindSummary(d){
 const stats=mentalStats(d),base=d.rows.length*2;
 const recorded=total(stats.map(x=>total(x.counts.slice(1))));
 const gaps=d.rows.filter(r=>r.answers[0].mind?.some((v,j)=>v&&r.answers[1].mind?.[j]&&v!==r.answers[1].mind[j])).length;
 const cells=stats.map(({parts,counts,views,ratio},j)=>{
  const pct=v=>{const n=shareOf(...v);return n==null?'—':n+' / '+(100-n)+' %'};
  return '<details class="phaseStat"><summary><span>'+phases[j][0]+'</span>'+ribbon(parts)+'<b>'+pct(parts)+'</b></summary>'+
  '<p class="rNote">'+phases[j][1]+'</p>'+views.map((v,p)=>'<p class="row"><span>Selon '+people[p]+'</span><b>'+pct(v)+'</b></p>').join('')+
  '<p class="rNote">'+total(parts)+' attributions au couple sur '+base+' réponses possibles · Autre '+counts[4]+' · Sans objet '+counts[5]+' · Sans réponse '+counts[0]+'</p></details>'
 }).join('');
 return '<section class="summaryBlock"><h2>Qui y pense ?</h2><p class="rNote">Vos deux estimations réunies. Chaque tâche compte autant, quelle que soit sa fréquence. Touche une ligne pour comparer vos réponses.</p><div class="row">'+legend(0)+legend(1)+'</div>'+cells+
 '<p>'+recorded+' réponses sur '+base*4+'. '+(gaps?'Vos réponses diffèrent sur au moins une étape pour '+nTasks(gaps)+'.':'')+'</p></section>'
}
function scopeSummary(d){
 const same=d.rows.filter(r=>r.votes.every(Boolean)).length;
 return '<section class="summaryBlock"><h2>Votre inventaire</h2><p>'+nTasks(d.rows.length)+' dans la liste commune. Vous en avez retenu '+same+' ensemble.</p>'+
 people.map((name,p)=>{
  const only=d.rows.filter(r=>r.votes[p]&&!r.votes[1-p]);
  return only.length?'<details><summary>'+name+' uniquement <b>'+only.length+'</b></summary>'+only.map(r=>'<p>'+r.name+'</p>').join('')+'</details>':''
 }).join('')+'<p class="rNote">Un choix différent peut aussi venir du filtrage initial ou d’une autre interprétation de la tâche.</p></section>'
}
// Les estimations restent indépendantes jusqu'à la comparaison des résultats.
function analyse(pair){
 const ids=union(pair),picks=pair.map(s=>new Set(selected(s)));
 const rows=ids.map(i=>{
  const [group,name]=tasks[i],votes=picks.map(set=>set.has(i));
  const answers=pair.map(s=>s.answers[i]);
  const [a,b]=answers;
  const times=answers.map(years);
  const gap=total(a.shares.map((n,j)=>Math.abs(n-b.shares[j])))/2;
  const painGap=a.pain&&b.pain?Math.abs(a.pain-b.pain):null;
  const weekly=times.every(n=>n!==null)?Math.abs(times[0]-times[1])/52:null;
  const perm=answers.filter(x=>x.f==='Permanent').length;
  return {i,group,name,votes,answers,times,gap,painGap,weekly,perm}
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
 return '<section class="summaryBlock"><h2>Pénibilité ressentie</h2><p class="rNote">Note moyenne donnée par chaque personne</p><div class="feelings">'+d.views.map((v,p)=>'<div>'+legend(p)+'<strong>'+dec(v.pain)+'<small> / 5</small></strong><span>'+v.nPain+' note'+(v.nPain===1?'':'s')+' sur '+d.rows.length+'</span></div>').join('')+'</div>'+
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
 '<p>Vos répartitions sont proches sur <b>'+nTasks(near)+' sur '+d.rows.length+'</b> (écart de 10 points au maximum). '+(f?'Vous avez indiqué des fréquences différentes sur '+f+' fiche'+(f===1?'':'s')+'.':'Vous avez choisi les mêmes fréquences.')+'</p>'+
 (gap.gap?'<p>L’un des plus grands écarts de répartition concerne <b>« '+gap.name+' »</b> avec '+gap.gap+' points d’écart. Qui anticipe cette tâche, et qui la réalise ?</p>':'')+
 '<button class="plain" data-open="2">Comparer les réponses</button></section>'
}
function method(){
 return '<details class="method"><summary>Comment lire ces chiffres ?</summary>'+
 '<p>Pour chaque étape du travail mental, une attribution vaut une voix. « À deux » répartit la voix à parts égales. Les réponses « Autre », « Sans objet » et les étapes non renseignées restent hors du pourcentage. Ces parts ne mesurent ni des heures ni une intensité.</p>'+
 '<p>Pour chaque questionnaire, la durée d’une occurrence est multipliée par la fréquence annuelle et par les parts de responsabilité. Ces parts servent d’approximation du partage du temps réel.</p>'+
 '<p>Les calculs retiennent 365 jours, 52 semaines, 24 occurrences bimensuelles, 12 mois, 4 trimestres ou une occurrence annuelle. Le temps par semaine est le total annuel divisé par 52.</p>'+
 '<p>Les pourcentages de temps et de permanence sont calculés sur la moyenne des volumes attribués aux deux adultes. Les parts des enfants et des tiers sont exclues de ce pourcentage. Les barres « Selon » montrent chaque point de vue séparément, Louise à gauche et Étienne à droite.</p>'+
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
 tr('Pénibilité',r.answers.map(a=>a.pain?a.pain+' / 5':'—'))+phases.map(([name],j)=>tr(name,r.answers.map(a=>phaseNames[a.mind?.[j]||0]))).join('')+'</tbody></table></details>'
}
function ministries(d){
 return '<h2>Vos ministères</h2><p class="rNote">Temps hebdomadaire moyen du couple. Ouvre un ministère pour comparer ses tâches.</p><div class="rLegend">'+legend(0)+legend(1)+'</div>'+
 [...d.sectors].filter(g=>g.rows.length).sort((a,b)=>b.adult-a.adult).map(g=>{
 const n=g.shared+g.mismatch,known=g.views.some(v=>v.nTime);
 return '<details class="sectorRow"><summary>'+glyph(g.m)+'<span>'+g.name+'<small>'+nTasks(g.rows.length)+(n?' · '+n+' classée'+(n>1?'s':'')+' « Permanent »':'')+'</small></span><b>'+(known?week(g.adult):'—')+'</b></summary>'+
 '<div class="sectorBody"><div class="row"><b>Louise · '+(known?week(g.minutes[0]):'—')+'</b><b>Étienne · '+(known?week(g.minutes[1]):'—')+'</b></div>'+ribbon(g.minutes)+
 (n?'<p class="rNote">Tâches permanentes · Louise '+dec(g.perm[0])+' et Étienne '+dec(g.perm[1])+'.</p>':'')+
 (g.views.some(v=>v.missing)?'<p class="caution">Certaines durées ne sont pas renseignées.</p>':'')+
 g.rows.map(r=>compareRow(r)).join('')+'</div></details>'
 }).join('')
}
function differences(d,mode=0){
 const variants=[
 ['Qui y pense ?','mental',n=>n+' / 4','Nombre d’étapes attribuées différemment parmi celles que vous avez renseignées tous les deux.'],
 ['Répartition','gap',n=>n+' pts','Part qu’il faudrait réattribuer pour passer d’une répartition à l’autre.'],
 ['Temps','weekly',duration,'Écart de durée totale par semaine, toutes personnes comprises. Seules les tâches chiffrées des deux côtés sont comparées.'],
 ['Pénibilité','painGap',n=>n+' / 5','Écart entre vos deux notes sur une même tâche.'],
 ['Fréquence','freq',()=>'', 'Tâches pour lesquelles vous avez retenu des fréquences différentes.']
 ];
 const [,key,fmt,hint]=variants[mode];
 const mental=r=>{
  const pairs=phases.map((_,i)=>r.answers.map(a=>a.mind?.[i])).filter(v=>v.every(Boolean));
  return pairs.length?pairs.filter(([a,b])=>a!==b).length:null
 };
 const entries=d.rows.map(r=>({r,n:key==='mental'?mental(r):key==='freq'?Number(r.answers[0].f!==r.answers[1].f):r[key]}));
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
 if(!pair.every(s=>complete(s,union(pair))))return pending();
 const d=analyse(pair);
 $('review').innerHTML='<div class="reviewTop"><div><div class="eyebrow">Louise &amp; Étienne</div><h1>Bilan commun<span>.</span></h1></div><button id="sharePair" class="black">Partager le bilan</button></div>'+
 (snapshot?'<p class="rNote">Bilan reçu par lien · Lecture seule. Les réponses de ce téléphone sont inchangées.</p>':'')+
 '<div class="reportTabs">'+['Synthèse','Ministères','Écarts'].map((l,i)=>'<button data-tab="'+i+'">'+l+'</button>').join('')+'</div><div id="reportBody"></div>'+method()+'<button class="plain" id="returnHome">Retour à l’accueil</button>';
 function render(t,m=0){
  $('review').querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.tab===t)));
  $('reportBody').innerHTML=t===0?'<div class="reportGrid">'+mindSummary(d)+timeSummary(d)+scopeSummary(d)+permanentSummary(d)+moodSummary(d)+highlight(d)+'</div>':t===1?ministries(d):differences(d,m);
  $('review').querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>render(t,+b.dataset.mode));
  $('review').querySelectorAll('[data-open]').forEach(b=>b.onclick=()=>{render(+b.dataset.open);window.scrollTo(0,0)})
 }
 $('review').querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>render(+b.dataset.tab));
 $('sharePair').onclick=()=>shareDialog(pair);$('returnHome').onclick=home;render(0)
}
$('reviewEntry').onclick=()=>review();
window.addEventListener('hashchange',()=>{if(modal.open)close();if(/^#tcm[56]=/.test(location.hash))receive();else if(!$('review').hidden)home()});
selectProfile(profile);receive();
