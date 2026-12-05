// Colors and motion for the move type selected by the battle engine.
const profiles = {
  무속성: ['빈틈 찌르기','dash','#f1fbf4','#3a806e'],
  노말: ['몸통 돌진','dash','#ffe39c','#a46532'],
  격투: ['바위깨기 주먹','dash','#ffaf60','#a02d23'],
  강철: ['강철 돌진','dash','#d9f6ff','#5377a1'],
  불꽃: ['불꽃 꼬리','fire','#ffdf62','#f04119'],
  물: ['물결 탄환','water','#9af6ff','#168cd6'],
  전기: ['번개 줄기','electric','#fff88c','#eea211'],
  풀: ['잎새 회오리','leaf','#e0ff8d','#379d53'],
  벌레: ['초록 날갯짓','leaf','#f2f498','#719835'],
  비행: ['날개 돌풍','wind','#e9fffe','#4bafba'],
  얼음: ['얼음 결정','shard','#eeffff','#4daed5'],
  바위: ['바위 파편','shard','#ffe3a4','#987142'],
  땅: ['흙빛 너울','shard','#ffc77e','#9d6345'],
  독: ['독빛 방울','water','#e9bfff','#9747b2'],
  드래곤: ['용의 숨결','spiral','#c1efff','#6151dc'],
  에스퍼: ['마음의 파동','pulse','#ffe5ff','#c054be'],
  고스트: ['도깨비 불씨','fire','#dfc0ff','#6843ad'],
  악: ['그림자 돌진','dash','#c3bce9','#514664'],
  페어리: ['별빛 물결','pulse','#ffe5ed','#e67eac'],
};
export function battleMove(entry) {
  const [name, style, light, color] = profiles[entry.types[0]] || profiles.노말;
  return {name, style, light, color};
}

// One transparent layer above the fighters. Coordinates are local CSS pixels.
export function createMoveEffects(field, modelAnchor) {
  const canvas = document.createElement('canvas');
  canvas.className = 'arena-effects'; canvas.setAttribute('aria-hidden','true'); field.append(canvas);
  const ctx = canvas.getContext('2d');
  let request = 0;
  function clear() {
    cancelAnimationFrame(request);
    if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
  function point(side) {
    const fieldRect = field.getBoundingClientRect();
    const anchor = modelAnchor(side);
    if (anchor) return {x:anchor.x * fieldRect.width, y:anchor.y * fieldRect.height};
    const rect = field.querySelector('[data-fighter="' + side + '"]').getBoundingClientRect();
    return {x:rect.left - fieldRect.left + rect.width * (side === 'partner' ? .58 : .42), y:rect.top - fieldRect.top + rect.height * .47};
  }
  const arc = (x,y,r,fill) => {
    ctx.fillStyle=fill; ctx.beginPath(); ctx.arc(x,y,Math.max(.1,r),0,Math.PI*2);ctx.fill();
  };
  function ring(x,y,rx,ry,angle,width,color) {
    ctx.beginPath(); ctx.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),angle,0,Math.PI*2);
    ctx.lineWidth=width; ctx.strokeStyle=color; ctx.stroke();
  }
  function barrier(point, size) {
    const {x,y}=point;
    ctx.fillStyle='#9fffe227'; ctx.strokeStyle='#afffea'; ctx.lineWidth=2.8;
    ctx.beginPath();ctx.moveTo(x,y-size);ctx.lineTo(x+size*.83,y-size*.58);
    ctx.quadraticCurveTo(x+size*.8,y+size*.56,x,y+size);
    ctx.quadraticCurveTo(x-size*.8,y+size*.56,x-size*.83,y-size*.58);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.lineWidth=1;ctx.strokeStyle='#e9fff5';ctx.beginPath();ctx.moveTo(x,y-size*.69);ctx.lineTo(x,y+size*.65);ctx.stroke();
  }
  function resize() {
    const rect=field.getBoundingClientRect(), dpr=Math.min(devicePixelRatio || 1,1.5);
    canvas.width=Math.round(rect.width*dpr); canvas.height=Math.round(rect.height*dpr);
    ctx.setTransform(dpr,0,0,dpr,0,0); return rect;
  }
  function shield() {
    clear(); if (!ctx) return;
    const rect=resize(), pos=point('partner');
    barrier(pos,Math.min(rect.height,rect.width)*.125);
  }
  function start(side, move, blocking, timing, reduced, guarding = false, feint = false) {
    clear(); if (!ctx) return;
    const rect=resize();
    const targetSide=side==='partner'?'wild':'partner';
    let origin=point(side), end=point(targetSide), launched=false, dx,dy,angle;
    const size=Math.min(27,Math.max(13,Math.min(rect.height,rect.width)*.069));
    const {wind,fly,settle}=timing, contact=wind+fly, total=contact+settle;
    const startTime=performance.now();
    const path = p => {
      const lift = move.style==='shard' ? size*2.4 : move.style==='leaf'?size:0;
      return {x:origin.x+dx*p,y:origin.y+dy*p-lift*Math.sin(Math.PI*p)};
    };
    function draw(now) {
      const ms=now-startTime;
      ctx.clearRect(0,0,rect.width,rect.height);
      if (ms>=total) return;
      if (!launched) { origin=point(side); launched=ms>=wind; }
      if (ms<contact) end=point(targetSide);
      dx=end.x-origin.x;dy=end.y-origin.y;angle=Math.atan2(dy,dx);
      ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
      if (guarding && (!feint || ms<contact)) {
        const pulse = !reduced && ms>=contact ? Math.max(0,1-(ms-contact)/settle) : 0;
        barrier(point(targetSide),size*(1.7+pulse*.38));
      }
      if (ms<wind) {
        const p=ms/wind;
        // Keep the gather close to the attacker so the receiving side remains readable.
        ctx.globalAlpha=.42+p*.46;
        ring(origin.x,origin.y,size*(1.25-p*.7),size*(1.25-p*.7),0,2,move.light);
        for(let i=0;i<5;i++) {
          const a=i*Math.PI*2/5+(reduced?0:p*1.5);
          arc(origin.x+Math.cos(a)*size*(1.6-p),origin.y+Math.sin(a)*size*(1.6-p),size*.10,move.color);
        }
      } else if(ms<contact && !reduced) {
        const p=Math.min(1,(ms-wind)/fly), head=path(p), start=path(Math.max(0,p-.42));
        if (move.style==='electric') {
          // Two jagged strokes share a narrow white core and a warm outer edge.
          const points=Array.from({length:11},(_,i)=>{
            const k=i/10, jitter=i===0||i===10?0:Math.sin(i*9+Math.floor(ms/45))*size*.48;
            return [start.x+(head.x-start.x)*k-Math.sin(angle)*jitter,start.y+(head.y-start.y)*k+Math.cos(angle)*jitter];
          });
          for(const [width,color] of [[7,move.color],[3,move.light],[1.2,'#fff']]){
            ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.lineWidth=width;ctx.strokeStyle=color;ctx.stroke();
          }
        } else if(move.style==='fire' || move.style==='water') {
          for(let i=10;i>=0;i--){
            const pos=path(Math.max(0,p-i*.021)), radius=size*(1-i/13);
            const wobble=Math.sin(ms*.022+i*1.8)*radius*.3;
            ctx.globalAlpha=1-i*.068;
            if(move.style==='fire'){
              arc(pos.x,pos.y+wobble,radius*.78,move.color);
              arc(pos.x,pos.y+wobble,radius*.47,move.light);
            } else {
              arc(pos.x,pos.y+wobble,radius*.68,move.color);
              ring(pos.x,pos.y+wobble,radius*.68,radius*.61,angle,1.8,move.light);
            }
          }
          arc(head.x-size*.1,head.y-size*.14,size*.20,'#fff');
        } else if(move.style==='leaf'||move.style==='shard'){
          for(let i=0;i<7;i++){
            const pos=path(Math.max(0,p-i*.025)), a=i*2.4+ms*.014;
            ctx.save();ctx.translate(pos.x+Math.cos(a)*size*.6,pos.y+Math.sin(a)*size*.6);ctx.rotate(a);
            ctx.fillStyle=i%2?move.light:move.color;ctx.strokeStyle=move.color;ctx.lineWidth=1.5;
            ctx.beginPath();ctx.moveTo(-size*.49,0);ctx.quadraticCurveTo(0,-size*.60,size*.49,0);
            if(move.style==='leaf') ctx.quadraticCurveTo(0,size*.60,-size*.49,0);
            else ctx.lineTo(size*.16,size*.42);
            ctx.closePath();ctx.fill();ctx.stroke();ctx.restore();
          }
        } else if(move.style==='dash'){
          for(let i=-1;i<=1;i++){
            ctx.beginPath();ctx.moveTo(start.x,start.y+i*size*.35);ctx.lineTo(head.x,head.y+i*size*.35);
            ctx.lineWidth=i===0?4:2;ctx.strokeStyle=i===0?move.light:move.color;ctx.stroke();
          }
        } else {
          for(let i=0;i<7;i++){
            const pos=path(Math.max(0,p-i*.033)), r=size*(1-i*.09);
            const wave=move.style==='spiral'?Math.sin(ms*.02+i)*r*.45:0;
            ring(pos.x,pos.y+wave,r*(move.style==='wind'?.65:.5),r,angle,3,i%2?move.light:move.color);
          }
        }
      } else if(ms>=contact){
        const p=(ms-contact)/settle;
        ctx.globalAlpha=Math.max(0,1-p);
        const impact=blocking?'#a5fff3':move.light;
        ring(end.x,end.y,size*(.65+p*1.95),size*(.65+p*1.95),0,3*(1-p)+.5,impact);
        for(let i=0;i<8;i++){
          const a=angle+i*Math.PI/4, r=size*(.45+p*1.7);
          ctx.beginPath();ctx.moveTo(end.x+Math.cos(a)*r,end.y+Math.sin(a)*r);
          ctx.lineTo(end.x+Math.cos(a)*(r+size*.66),end.y+Math.sin(a)*(r+size*.66));
          ctx.lineWidth=2.7;ctx.strokeStyle=i%2?impact:move.color;ctx.stroke();
        }
      }
      ctx.restore();request=requestAnimationFrame(draw);
    }
    draw(startTime);
  }
  return {clear, start, point, shield};
}
