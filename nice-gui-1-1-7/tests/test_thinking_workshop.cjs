// Run with: node tests/test_thinking_workshop.cjs
const fs = require("node:fs");
const path = require("node:path");
function verify(html){
 const scripts=[...html.matchAll(/<script(?: id="rules")?>([\s\S]*?)<\/script>/g)].map(x=>x[1]);
 const rules=new Function(scripts[0]+"\nreturn {DATA,foodResult,runRoute,detectiveResult,bridgeResult,scienceResult,planResult,systemResult,inventResult,differentDesign,storyResult,ADVANCED,advancedRoute,scheduleResult,networkResult,advancedScenario,ruleAccept,ruleResult,balanceResult};")();
 const {DATA,foodResult,runRoute,detectiveResult,bridgeResult,scienceResult,planResult,systemResult,inventResult,differentDesign,storyResult,ADVANCED,advancedRoute,scheduleResult,networkResult,advancedScenario,ruleAccept,ruleResult,balanceResult}=rules;
 let checks=0, sessions=0;
 function assert(x,m){if(!x)throw Error(m);checks++;}
 class El{
  constructor(tag){this.tagName=tag;this.children=[];this.attrs={};this.style={};this.events={};this.className="";this.disabled=false;this.checked=false;this._text="";this.classList={add:c=>{this.className+=" "+c;}}}
  set textContent(v){this._text=String(v);this.children=[];}get textContent(){return this._text+this.children.map(x=>x.textContent).join("");}
  append(...xs){this.children.push(...xs)}replaceChildren(...xs){this.children=xs;this._text="";}
  setAttribute(k,v){this.attrs[k]=v}getAttribute(k){return this.attrs[k]}focus(){doc.activeElement=this}addEventListener(k,fn){this.events[k]=fn;}
  click(){if(this.disabled)throw Error("disabled: "+this.textContent);this.events.click?.();}
 }
 const menu=new El("nav"),game=new El("section");
 const doc={activeElement:null,querySelectorAll:()=>{const walk=e=>[...(e.attrs["data-workshop-focus"]?[e]:[]),...e.children.flatMap(walk)];return [...walk(menu),...walk(game)];},getElementById:id=>id==="menu"?menu:game,createElement:t=>new El(t),createTextNode:t=>{let e=new El("#text");e.textContent=t;return e;}};
 const ui=new Function("document",scripts.join("\n")+"\nreturn {start,render,startAdvanced,getState:()=>state,completed:()=>sessionDone.size};")(doc);
 const all=(root,tag)=>root.children.flatMap(x=>[...(x.tagName===tag?[x]:[]),...all(x,tag)]);
 const press=(label,root=game)=>{const e=all(root,"button").find(x=>x.textContent===label);if(!e)throw Error("missing button: "+label);e.click();};
 const pressAria=(label)=>{const e=all(game,"button").find(x=>x.attrs["aria-label"]===label);if(!e)throw Error("missing aria label: "+label);e.click();};
 const done=()=>all(game,"button").some(x=>x.textContent==="다시 해보기");
 for(let i=0;i<DATA.food.length;i++){
  const s=DATA.food[i];assert(foodResult(s,s.need).ok,s.title);assert(!foodResult(s,[0,0,0]).ok,"empty");assert(!foodResult(s,[s.stock+1,0,0]).ok,"overspend");
  ui.start("food",i);press("나눈 결과 확인하기");assert(!done(),"empty food completed");
  s.names.forEach((n,k)=>{for(let j=0;j<s.need[k];j++)pressAria(n+"에게 사과 한 개 주기")});press("나눈 결과 확인하기");assert(done(),s.title+" UI");sessions++;
 }
 for(let i=0;i<DATA.route.length;i++){
  const s=DATA.route[i];let q=[[]],solution;while(q.length){const c=q.shift(),r=runRoute(s,c);if(r.ok){solution=c;break;}if(r.reason==="end"&&c.length<s.limit)for(const d of "UDLR")q.push([...c,d]);}assert(solution,s.title);assert(!runRoute(s,["__proto__"]).ok,"invalid command");assert(!runRoute(s,Array(s.limit+1).fill("U")).ok,"over limit");
  ui.start("route",i);press("↓");press("로봇 출발!");assert(!done(),"bad route completed");press("모두 지우기");for(const d of solution)press({U:"↑",D:"↓",L:"←",R:"→"}[d]);press("로봇 출발!");assert(done(),s.title+" UI");sessions++;
 }
 for(let i=0;i<DATA.detect.length;i++){
  const s=DATA.detect[i];assert(detectiveResult(s,s.correct,[0,1,2,3],s.proof).ok,s.title);assert(!detectiveResult(s,s.correct,[0,0,0,0],s.proof).ok,"duplicate seen");assert(!detectiveResult(s,(s.correct+1)%3,[0,1,2,3],s.proof).ok,"wrong idea");
  ui.start("detect",i);assert(all(game,"button").find(x=>x.textContent==="내 생각 확인하기").disabled,"early confirm");s.clues.forEach(c=>press(c[0]+" 살펴보기"));
  press(s.ideas[(s.correct+1)%3]);for(const k of s.proof){let e=all(game,"input")[k];e.checked=true;e.events.change();}press("내 생각 확인하기");assert(!done(),"wrong hypothesis completed");press(s.ideas[s.correct]);press("내 생각 확인하기");assert(done(),s.title+" UI");sessions++;
 }
 for(let i=0;i<DATA.bridge.length;i++){
  const s=DATA.bridge[i];let solution;function rec(a){if(a.length===s.loads.length){if(bridgeResult(s,a).ok)solution=a;return;}for(let k=0;k<s.parts.length;k++)rec([...a,k]);}rec([]);assert(solution,s.title);assert(!bridgeResult(s,s.loads.map(()=>-1)).ok,"empty bridge");
  ui.start("bridge",i);press("다리 시험하기");assert(!done(),"empty bridge UI");solution.forEach((part,k)=>{const row=game.children.find(e=>e.children.some(x=>x.tagName==="h3"&&x.textContent===(k+1)+"번 칸에 놓을 재료"));press(s.parts[part].icon+" "+s.parts[part].name,row);});press("다리 시험하기");assert(done(),s.title+" UI");sessions++;
 }
 for(let i=0;i<DATA.science.length;i++){
  const s=DATA.science[i];let valid=[],invalid=[];for(let a=0;a<s.trials.length;a++)for(let b=a+1;b<s.trials.length;b++)(scienceResult(s,[a,b],0).ok?valid:invalid).push([a,b]);assert(valid.length===1,s.title);assert(!scienceResult(s,valid[0],null).ready,"no prediction");
  ui.start("science",i);for(const k of invalid[0])press("실험 "+(k+1));press("두 실험이 같을 것 같아요");press("관찰 기록 열기");assert(!done(),"unfair comparison completed");
  for(const k of invalid[0])press("실험 "+(k+1));for(const k of valid[0])press("실험 "+(k+1));press("두 실험이 같을 것 같아요");press("관찰 기록 열기");assert(done(),s.title+" UI");sessions++;
 }
 for(let i=0;i<DATA.plan.length;i++){
  const s=DATA.plan[i];let solution;for(let a=0;a<4;a++)for(let b=0;b<4;b++)for(let c=0;c<4;c++)for(let d=0;d<4;d++)if(planResult(s,[a,b,c,d]).ok)solution=[a,b,c,d];assert(solution,s.title);assert(!planResult(s,[0,0,0,0]).ok,"empty plan");assert(!planResult(s,[20,20,20,20]).ok,"over budget");
  ui.start("plan",i);press("준비가 끝났는지 확인하기");assert(!done(),"empty plan completed");solution.forEach((count,k)=>{for(let j=0;j<count;j++)pressAria(s.items[k][0]+" 하나 담기");});press("준비가 끝났는지 확인하기");assert(done(),s.title+" UI");sessions++;
 }

 for(let i=0;i<DATA.system.length;i++){
  const s=DATA.system[i];const solutions=[];
  for(let round=0;round<s.rounds.length;round++){
   const r=s.rounds[round],valid=[];
   for(let a=0;a<=r.helpers;a++)for(let b=0;b<=r.helpers;b++)for(let c=0;c<=r.helpers;c++){
    const alloc=[a,b,c],out=systemResult(s,round,alloc);
    if(out.ok)valid.push(alloc);
    if(out.valid){if(out.flow.reduce((n,f)=>n+f.waiting,0)+out.output!==r.supply)throw Error("flow not conserved");}
   }
   assert(valid.length>0,s.title);assert(!systemResult(s,round,[0,0,0]).ok,"empty allocation");
   assert(!systemResult(s,round,[r.helpers,r.helpers,r.helpers]).ok,"excess helpers");
   solutions.push(valid);
  }
  const first=solutions[0].find(a=>!systemResult(s,1,a).ok);assert(first,"change should require revised allocation");
  ui.start("system",i);press("일을 시작해 보기");assert(!done(),"baseline incorrectly completed");
  first.forEach((n,k)=>{for(let j=0;j<n;j++)pressAria(s.stages[k]+" 도우미 한 명 추가")});press("일을 시작해 보기");press("상황이 바뀌었어요! 다음 도전");
  assert(ui.getState().allocation.join(",")===first.join(","),"allocation lost on change");press("일을 시작해 보기");assert(!done(),"disruption bypassed");
  first.forEach((n,k)=>{for(let j=0;j<n;j++)pressAria(s.stages[k]+" 도우미 한 명 빼기")});
  solutions[1][0].forEach((n,k)=>{for(let j=0;j<n;j++)pressAria(s.stages[k]+" 도우미 한 명 추가")});press("일을 시작해 보기");assert(done(),s.title+" UI");sessions++;
 }
 for(let i=0;i<DATA.invent.length;i++){
  const s=DATA.invent[i],valid=[];
  for(let mask=0;mask<1<<s.parts.length;mask++){const a=s.parts.map((_,k)=>k).filter(k=>mask&(1<<k));if(inventResult(s,a).ok)valid.push(a);}
  const first=valid.find(a=>valid.some(b=>differentDesign(s,a,b))),second=valid.find(b=>differentDesign(s,first,b));
  assert(first&&second,s.title);assert(!inventResult(s,[]).ok,"empty invention");assert(!inventResult(s,[0,0]).ok,"duplicate parts");assert(!differentDesign(s,first,first),"same prototype");const deco=s.parts.findIndex(p=>!p[3].length);assert(!differentDesign(s,first,first.includes(deco)?first.filter(k=>k!==deco):[...first,deco]),"decoration only");
  ui.start("invent",i);press("내 작품 시험하기");assert(!done(),"empty invention completed");
  first.forEach(k=>press(s.parts[k][1]+" "+s.parts[k][0]));press("내 작품 시험하기");press("다른 작품 만들기");press("내 작품 시험하기");assert(!done(),"same prototype completed");
  first.filter(k=>!second.includes(k)).forEach(k=>press(s.parts[k][1]+" "+s.parts[k][0]));second.filter(k=>!first.includes(k)).forEach(k=>press(s.parts[k][1]+" "+s.parts[k][0]));press("내 작품 시험하기");assert(done(),s.title+" UI");sessions++;
 }
 for(let i=0;i<DATA.story.length;i++){
  const s=DATA.story[i];assert(!storyResult(s,[0],[0,1],1,0,"이유").ok,"missing perspective");assert(!storyResult(s,[0,1],[0],0,0,"이유").ok,"one alternative");assert(!storyResult(s,[0,1],[0,1],1,0,"   ").ok,"empty reflection");
  s.actions.forEach((_,k)=>assert(storyResult(s,[0,1],[0,1,2],k,0,"이유").ok,"must not grade moral choice"));
  ui.start("story",i);assert(!all(game,"button").some(x=>x.textContent==="내 생각 정리하기"),"early completion");
  s.people.forEach(p=>press(p[1]+" "+p[0]+"의 이야기 듣기"));press(s.actions[0][0]);assert(!all(game,"button").some(x=>x.textContent==="내 생각 정리하기"),"one approach bypassed");press(s.actions[1][0]);press(s.priorities[0]);
  // The same action label occurs twice: one comparison control and one final choice.
  const select=all(game,"button").filter(x=>x.textContent===s.actions[1][0]).at(-1);select.click();
  const finish=()=>all(game,"button").find(x=>x.textContent==="내 생각 정리하기");assert(finish().disabled,"reflection required");
  if(i===1){const field=all(game,"textarea")[0];field.value="두 친구가 모두 참여했으면 좋겠어요.";field.events.input();assert(!finish().disabled,"typed reflection");}
  else{press("가족에게 말로 설명했어요");assert(!finish().disabled,"spoken reflection");}
  press("내 생각 정리하기");assert(done(),s.title+" UI");sessions++;
  ui.start("story",i);assert(ui.getState().reason===""&&!ui.getState().spoken,"reflection retained on restart");
 }

 let advancedSessions=0, variants=0;
 function advDone(){return all(game,"button").some(x=>x.textContent==="다음 조건으로 도전");}
 function shortest(c,stopAtVia=true){
  const q=[{x:c.start[0],y:c.start[1],v:0,cmd:[]}],seen=new Set();
  for(let i=0;i<q.length;i++){
   const p=q[i],key=p.x+","+p.y+"|"+p.v;if(seen.has(key))continue;seen.add(key);
   if(p.x===c.goal[0]&&p.y===c.goal[1]&&(!stopAtVia||p.v===c.via.length))return p.cmd;
   for(const [d,dx,dy] of [["U",0,-1],["R",1,0],["D",0,1],["L",-1,0]]){
    const x=p.x+dx,y=p.y+dy;if(x<0||y<0||x>=c.w||y>=c.h||c.walls.some(w=>w[0]===x&&w[1]===y))continue;
    const next=p.v<c.via.length&&c.via[p.v][0]===x&&c.via[p.v][1]===y?p.v+1:p.v;
    q.push({x,y,v:next,cmd:[...p.cmd,d]});
   }
  }return null;
 }
 function find(n,max,pred,a=[]){
  if(a.length===n)return pred(a)?a:null;
  for(let i=0;i<=max;i++){const r=find(n,max,pred,[...a,i]);if(r)return r;}return null;
 }
 for(const [kind,levels] of Object.entries(ADVANCED).filter(([k])=>["route","schedule","network"].includes(k))){
  assert(levels.length===3,kind+" levels");
  for(let l=0;l<levels.length;l++){
   const s=levels[l];assert(s.cases.length===3,"three conditions");
   ui.startAdvanced(kind,l,0);
   for(let v=0;v<s.cases.length;v++){
    const c=advancedScenario(kind,l,v);assert(c===s.cases[v],"scenario mismatch");
    assert(ui.getState().variant===v&&ui.getState().prediction===null,"variant not reset");
    assert(!advDone(),"completion leaked");
    if(kind==="route"){
     const solution=shortest(c);assert(solution&&solution.length<=c.limit,s.title+" route solvability");
     assert(advancedRoute(c,solution).ok,"shortest route rejected");assert(!advancedRoute(c,[]).ok,"empty route");assert(!advancedRoute(c,["__proto__"]).ok,"invalid direction");
     assert(!advancedRoute(c,Array(c.limit+1).fill("U")).ok,"over battery");
     const direct=shortest(c,false);if(direct&&!advancedRoute(c,direct).ok)assert(advancedRoute(c,direct).next<c.via.length,"checkpoint bypass");
     assert(ui.getState().cmds.length===0,"old route retained");
     assert(all(game,"button").find(x=>x.textContent==="계획한 길 시험하기").disabled,"no prediction");
     press("남을 것 같아요");press("↓");press("계획한 길 시험하기");assert(!advDone(),"blocked route passed");
     press("모두 지우기");solution.forEach(d=>press({U:"↑",D:"↓",L:"←",R:"→"}[d]));press("계획한 길 시험하기");assert(advDone(),"route UI completion");
    }else if(kind==="schedule"){
     const solution=find(s.tasks.length,c.caps.length-1,a=>{
      const cap=c.caps.every((n,i)=>a.filter(x=>x===i).length<=n);
      return cap&&c.deps.every(([p,q])=>a[p]<a[q])&&a.every((x,i)=>x>=c.windows[i][0]&&x<=c.windows[i][1]);
     });assert(solution&&scheduleResult(s,c,solution).ok,"schedule solvability");
     assert(!scheduleResult(s,c,s.tasks.map(()=>-1)).ok,"missing tasks");
     assert(!scheduleResult(s,c,s.tasks.map(()=>0)).ok,"capacity or order violation");
     const [p,q]=c.deps[0],bad=solution.slice();bad[q]=bad[p];assert(!scheduleResult(s,c,bad).ok,"simultaneous prerequisite");
     assert(ui.getState().slots.every(x=>x===-1),"old schedule retained");
     press("먼저 해야 할 일부터 정하기");press("시간표 확인하기");assert(!advDone(),"empty schedule UI");
     solution.forEach((slot,i)=>pressAria(s.tasks[i]+" "+(slot+1)+"번째 시간"));press("시간표 확인하기");assert(advDone(),"schedule UI completion");
    }else{
     const total=c.needs.reduce((a,b)=>a+b,0),solution=find(s.paths.length,total,a=>{
      return c.caps.every((cap,i)=>s.paths.reduce((sum,p,j)=>sum+(p[1].includes(i)?a[j]:0),0)<=cap)&&c.needs.every((need,i)=>s.paths.reduce((sum,p,j)=>sum+(p[2]===i?a[j]:0),0)===need);
     });assert(solution&&networkResult(s,c,solution).ok,"network solvability");
     assert(!networkResult(s,c,s.paths.map(()=>0)).ok,"empty network");
     assert(!networkResult(s,c,s.paths.map(()=>total)).ok,"over capacity");
     const bad=solution.slice();bad[0]++;assert(!networkResult(s,c,bad).ok,"overdelivery");
     c.caps.forEach((cap,k)=>{if(cap===0)assert(s.paths.every((p,j)=>!p[1].includes(k)||solution[j]===0),"closed segment used");});
     assert(ui.getState().amounts.every(x=>x===0),"old delivery retained");
     press("각 목적지에 필요한 상자 수");press("배송 계획 시험하기");assert(!advDone(),"empty delivery UI");
     solution.forEach((n,i)=>{for(let k=0;k<n;k++)pressAria(s.paths[i][0]+" 상자 한 개 추가")});press("배송 계획 시험하기");assert(advDone(),"network UI completion");
    }
    advancedSessions++;variants++;
    press("다음 조건으로 도전");assert(ui.getState().variant===(v+1)%s.cases.length,"cycle variant");assert(typeof ui.getState().previous==="string"&&ui.getState().previous.length>0,"previous comparison summary missing");
   }
  }
 }
 // Navigation and repeat safety: same case replay keeps previous-condition summary, not prior answers.
 ui.start("advanced",0);assert(ui.getState().kind==="route"&&ui.getState().variant===0,"advanced menu entry");
 press("시간 계획");press("심화 · 9~11세 권장");assert(ui.getState().kind==="schedule"&&ui.getState().slots.length===5,"difficulty navigation");
 ui.start("food",0);assert(ui.getState().a.every(x=>x===0),"old workshop navigation");

 // New rule discovery cases: compare competing rules using evidence, then transfer to unseen cards.
 const names=i=>(i&4?"빨간 ":"파란 ")+(i&2?"네모":"동그라미")+(i&1?", 점 있음":", 점 없음");
 let newSessions=0;
 for(let l=0;l<ADVANCED.rule.length;l++){
  const s=ADVANCED.rule[l];ui.startAdvanced("rule",l,0);
  for(let v=0;v<s.cases.length;v++){
   const c=advancedScenario("rule",l,v),available=Array.from({length:8},(_,i)=>i).filter(i=>!c.holdout.includes(i));
   const expected=c.holdout.map(i=>ruleAccept(c.answer,i));
   assert(expected.includes(true)&&expected.includes(false),"holdout both outcomes");
   assert(!ruleResult(c,[],c.answer,expected).ok,"guess without evidence");
   assert(!ruleResult(c,[...available,c.holdout[0]],c.answer,expected).valid,"holdout evidence leakage");
   assert(!ruleResult(c,[available[0],available[0]],c.answer,expected).valid,"duplicate evidence");
   assert(ruleResult(c,available,c.answer,expected).ok,"valid rule");
   const wrong=c.rules.find(x=>x.id!==c.answer);
   assert(!ruleResult(c,available,wrong.id,expected).ok,"wrong hypothesis");
   assert(!ruleResult(c,available,c.answer,expected.map(x=>!x)).ok,"wrong transfer");
   assert(!ruleResult(c,available,c.answer,[null,true]).ok,"missing transfer");
   assert(ui.getState().ruleSeen.length===0&&ui.getState().ruleChoice===null,"reset evidence");
   pressAria(names(available[0])+" 시험하기");
   assert(!all(game,"button").some(x=>x.textContent==="내 규칙 확인하기"),"one sample bypass");
   available.slice(1).forEach(i=>pressAria(names(i)+" 시험하기"));
   press(wrong.text);
   c.holdout.forEach((i,j)=>pressAria(names(i)+(expected[j]?" 통과 예상":" 통과하지 못할 것으로 예상")));
   press("내 규칙 확인하기");assert(!advDone(),"wrong rule UI completed");
   press(c.rules.find(x=>x.id===c.answer).text);
   assert(all(game,"button").find(x=>x.textContent==="내 규칙 확인하기").disabled,"stale predictions");
   c.holdout.forEach((i,j)=>pressAria(names(i)+(!expected[j]?" 통과 예상":" 통과하지 못할 것으로 예상")));
   press("내 규칙 확인하기");assert(!advDone(),"wrong transfer UI completed");
   c.holdout.forEach((i,j)=>pressAria(names(i)+(expected[j]?" 통과 예상":" 통과하지 못할 것으로 예상")));
   press("내 규칙 확인하기");assert(advDone(),"rule completion");
   newSessions++;variants++;press("다음 조건으로 도전");assert(ui.getState().variant===(v+1)%s.cases.length,"rule cycle");
  }
 }
 // Balance: independent integer enumeration, missing/blocked/overspent constraints, actual UI retry.
 for(let l=0;l<ADVANCED.balance.length;l++){
  const s=ADVANCED.balance[l];ui.startAdvanced("balance",l,0);
  for(let v=0;v<s.cases.length;v++){
   const c=advancedScenario("balance",l,v),target=c.left.reduce((a,n,i)=>a+n*(i+1),0);
   const solution=find(c.left.length,c.stock,a=>a.reduce((x,n)=>x+n,0)<=c.stock&&(!c.exact||a.reduce((x,n)=>x+n,0)===c.stock)&&c.blocked.every(i=>a[i]===0)&&a.reduce((x,n,i)=>x+n*(i+1),0)===target);
   assert(solution&&balanceResult(c,solution).ok,"balance solvability");
   assert(!balanceResult(c,c.left.map(()=>0)).ok,"empty balance");
   assert(!balanceResult(c,c.left.map(()=>c.stock+1)).ok,"overspent balance");
   if(c.exact){const smaller=find(c.left.length,c.stock,a=>a.reduce((x,n)=>x+n,0)<c.stock&&c.blocked.every(i=>a[i]===0)&&a.reduce((x,n,i)=>x+n*(i+1),0)===target);if(smaller)assert(!balanceResult(c,smaller).ok,"all weights required");}
   if(c.blocked.length){const bad=solution.slice();bad[c.blocked[0]]=1;assert(!balanceResult(c,bad).ok,"blocked balance");}
   assert(ui.getState().weights.every(n=>n===0),"old weights retained");
   press("수평이 될 것 같아요");press("균형 시험하기");assert(!advDone(),"empty balance UI completed");
   solution.forEach((n,i)=>{for(let j=0;j<n;j++)pressAria("오른쪽 "+(i+1)+"칸 추 하나 추가")});
   assert(all(game,"button").find(x=>x.textContent==="균형 시험하기").disabled,"prediction must refresh");
   press("왼쪽이 내려갈 것 같아요");press("균형 시험하기");assert(advDone(),"valid balance not completed despite incorrect prediction");
   newSessions++;variants++;press("다음 조건으로 도전");assert(ui.getState().variant===(v+1)%s.cases.length,"balance cycle");
  }
 }
 // Adversarial checks for the defects identified during review.
 const fakeDesign={budget:6,needs:["이동","관찰"],parts:[["기본","",2,[0,1]],["추가 바퀴","",1,[0]],["추가 카메라","",1,[1]]]};
 assert(inventResult(fakeDesign,[0,1]).ok&&inventResult(fakeDesign,[0,2]).ok,"fixture");
 assert(!differentDesign(fakeDesign,[0,1],[0,2]),"redundant components counted as invention");
 ui.start("story",0);const story=DATA.story[0];story.people.forEach(p=>press(p[1]+" "+p[0]+"의 이야기 듣기"));press(story.actions[0][0]);press(story.actions[1][0]);press(story.priorities[0]);all(game,"button").filter(x=>x.textContent===story.actions[0][0]).at(-1).click();
 const field=all(game,"textarea")[0];field.value="이유";field.events.input();press("내 생각 정리하기");
 all(game,"button").filter(x=>x.textContent===story.actions[1][0]).at(-1).click();
 assert(ui.getState().reason===""&&!ui.getState().spoken,"previous reason retained after choice changed");
 assert(all(game,"button").find(x=>x.textContent==="내 생각 정리하기").disabled,"stale reflection completed");
 ui.start("food",0);const name=DATA.food[0].names[0],plus=()=>all(game,"button").find(x=>x.attrs["aria-label"]===name+"에게 사과 한 개 주기");
 const first=plus();first.focus();first.click();assert(ui.getState().a[0]===1,"food click");assert(doc.activeElement===plus(),"keyboard focus lost after rerender");
 first.events.click();assert(ui.getState().a[0]===1,"stale button callback applied");
 press("🍎 사과 나누기",menu);assert(ui.getState().a[0]===1,"active menu reset");
 press("1단계");assert(ui.getState().a[0]===1,"active level reset");
 press("처음부터 다시");assert(ui.getState().a[0]===0,"explicit restart");
 const prior=ui.completed();const s=DATA.food[0];s.names.forEach((n,k)=>{for(let j=0;j<s.need[k];j++)pressAria(n+"에게 사과 한 개 주기")});press("나눈 결과 확인하기");assert(ui.completed()===prior,"duplicate session count");
 ui.startAdvanced("balance",0,0);pressAria("오른쪽 1칸 추 하나 추가");press("균형 실험");press("기초 · 6~7세 권장");assert(ui.getState().weights[0]===1,"active advanced menu reset");
 press("처음부터 다시");assert(ui.getState().weights.every(n=>!n),"advanced explicit restart");
 assert(advancedSessions===27&&newSessions===18&&variants===45,"advanced coverage");
 assert(ui.completed()===72,"session completion deduplication");

 assert(sessions===27,"expected sessions");assert(!/\b(fetch|XMLHttpRequest|localStorage|sessionStorage)\s*[.(]/.test(scripts.join("\n")),"external communication or persistence");return {checks,sessions,advancedSessions,newSessions,variants,uniqueCompleted:ui.completed()};
}
const html = fs.readFileSync(path.join(__dirname,"../portal_app/static_games/eduni_thinking_lab_v2.html"),"utf8");
console.log(verify(html));
