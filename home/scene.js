(() => {
'use strict'
const $=q=>document.querySelector(q)
const root=document.documentElement
const sky=$('.sky'), dust=$('#dust'), ctx=dust.getContext('2d')
const emblem=$('.emblem'), headline=$('.headline'), hint=$('.explore')
const skip=$('#skip'), menu=$('details'), dialog=$('dialog'), logo=$('#logo')
const motion=matchMedia('(prefers-reduced-motion: reduce)')
const low=(navigator.hardwareConcurrency||8)<=4 || (navigator.deviceMemory||8)<=4
const portals=[...document.querySelectorAll('.portal')].map(el=>({
  el, caption:el.querySelector('.caption'), tilt:+el.dataset.tilt, scale:+el.dataset.size, lift:+el.dataset.lift, hover:0
}))
const n=portals.length, tau=2*Math.PI
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x))
const mix=(a,b,t)=>a+(b-a)*t
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const span=(x,a,b)=>smooth((x-a)/(b-a))
let w,h,lens,compact,flat,unit,range,ratio,base
let mobileOrbit,markScale,orbitWidth,orbitHeight,orbitTilt
let t=0,x=0,y=0,xAim=0,yAim=0,clock=0,previous=0,raf=0,lastDust=-100
let intro=root.classList.contains('opening'), torch, start, selected=null, flying=null
const stop=n+1
const stars=Array.from({length:low?54:130},()=>[Math.random(),Math.random(),Math.random(),Math.random()*tau])
function visibility(el,a){
  el.style.opacity=a
  if(el.inert!==(a<.12))el.inert=a<.12
  el.style.visibility=a>.005?'visible':'hidden'
}
function measure(){
  const previousRange=range
  w=innerWidth; h=innerHeight
  compact=w<760&&w/h<1.16 || w/h<.83
  flat=h<550&&w>h
  mobileOrbit=n===2 && (compact || (flat && w<=960))
  root.classList.toggle('mobile-orbit',mobileOrbit)
  ratio=Math.min(devicePixelRatio||1,low?1:1.6)
  dust.width=w*ratio; dust.height=h*ratio
  ctx?.setTransform(ratio,0,0,ratio,0,0)
  lens=Math.max(w,h)*.94
  root.style.setProperty('--lens',lens+'px')
  base=compact?Math.min(w*.86,h*.42,405):Math.min(w*.284,h*.415,480)
  if(flat)base=Math.min(w*.305,h*.55)
  if(mobileOrbit){
    orbitWidth=Math.min(w*.297,h*.58)
    orbitHeight=h*(flat ? .167 : .16)
    orbitTilt=h*(flat ? .048 : h<740 ? .072 : .09)
    markScale=Math.min(w*.36,h*(flat ? .201 : .184),202)/(.698*emblem.offsetWidth)
    base=Math.min(w*.71,h*(flat ? .286 : .262),370)
  }
  for(const {el,caption} of portals){
    el.style.width=base+'px'
    if(!mobileOrbit){
      el.classList.remove('lower')
      el.style.removeProperty('--light')
      caption.style.removeProperty('transform')
      caption.style.removeProperty('opacity')
      caption.style.removeProperty('pointer-events')
    }
  }
  unit=motion.matches?h/stop:Math.max(h*.94,440)
  $('main').style.height=h+unit*stop+'px'
  range=root.scrollHeight-h
  if(previousRange && previousRange!==range) scrollTo({top:range*t/stop,behavior:"instant"})
  lastDust=-100
  request()
}
function request(){if(!raf&&!document.hidden)raf=requestAnimationFrame(frame)}
// Wait for the real animation event. A cancellation (e.g. reduced motion)
// should settle the entire headline immediately.
function completed(element, name){
  const animation=element.getAnimations?.().find(a=>a.animationName===name)
  if(!animation) return false
  return new Promise(resolve=>{
    animation.addEventListener('finish',()=>resolve(true),{once:true})
    animation.addEventListener('cancel',()=>resolve(false),{once:true})
  })
}
async function revealBrand(){
  const title=headline.querySelector('h1')
  const name=title.textContent
  try{
    headline.dataset.reveal='polish'
    const polished=await completed($('.sweep'),'polish')
    root.classList.remove('cooled')
    if(!polished || motion.matches) return

    // Inline spans retain the original font kerning. Restore plain text at rest.
    let index=0
    title.setAttribute('aria-label',name)
    title.replaceChildren(...Array.from(name,char=>{
      if(char===' ') return char
      const letter=document.createElement('span')
      letter.textContent=char
      letter.style.setProperty('--i',index++)
      return letter
    }))
    headline.dataset.reveal='name'
    if(!await completed(title.lastElementChild,'brand-letter')) return
    title.textContent=name
    if(motion.matches) return
    headline.dataset.reveal='tagline'
    await completed(headline.querySelector('p span:last-child'),'brand-word')
  }finally{
    if(title.childElementCount) title.textContent=name
    title.removeAttribute('aria-label')
    delete headline.dataset.reveal
  }
}
function finish(cool=false){
  intro=false
  root.classList.remove('opening')
  if(cool){
    root.classList.add('cooled')
    revealBrand()
  }
  skip.hidden=true
  torch=null
  $('#torch').width=1
  try{sessionStorage.setItem('da:seen','1')}catch{}
  request()
}
function go(value){
  if(intro) finish()
  menu.open=false
  scrollTo({top:range*value/stop,behavior:motion.matches?'instant':'smooth'})
}
// Project the same inclined orbit for both the light trail and the two links.
function orbitPoint(a){
  const side=-Math.cos(a),depth=Math.sin(a)
  return {side,depth,dx:orbitWidth*side,dy:orbitHeight*depth-orbitTilt*side}
}
function drawMobilePath(amount,phase){
  ctx.save()
  ctx.translate(w/2,h/2)
  ctx.globalAlpha=amount
  const light=ctx.createLinearGradient(0,-orbitHeight,0,orbitHeight)
  light.addColorStop(0,'#72adff4d')
  light.addColorStop(.55,'#70c7ffa6')
  light.addColorStop(1,'#9befff70')
  ctx.strokeStyle=light
  ctx.lineWidth=1
  ctx.beginPath()
  for(let j=0;j<=100;j++){
    const {dx,dy}=orbitPoint(tau*j/100)
    ctx.lineTo(dx,dy)
  }
  ctx.stroke()
  // Small moving glints keep the far arc legible during the crossover.
  for(const offset of [-Math.PI/2,Math.PI/2]){
    const {dx,dy}=orbitPoint(phase+offset)
    const glow=ctx.createRadialGradient(dx,dy,0,dx,dy,14)
    glow.addColorStop(0,'#c4faff')
    glow.addColorStop(.16,'#59caffab')
    glow.addColorStop(1,'#0963ff00')
    ctx.fillStyle=glow
    ctx.fillRect(dx-14,dy-14,28,28)
  }
  ctx.restore()
}
function drawField(p,amount){
  if(!ctx)return
  ctx.clearRect(0,0,w,h)
  ctx.save()
  ctx.globalCompositeOperation='lighter'
  const m=motion.matches?0:clock
  if(mobileOrbit && amount>0)drawMobilePath(amount,p)
  // Three orbital planes. Depth varies around each ellipse and drives trail intensity.
  const cx=w*.5+x*8, cy=h*(.398+(mobileOrbit?.102:.066)*amount)+y*6
  const R=Math.min(w*.515,h*.94)*(1-.17*amount)
  const planes=[[-.225,.248,1,.52,2.78],[.19,.38,.88,.28,5.63],[-.35,.43,1.20,.2,3.9]]
  for(const [slope,axis,size,opacity,seed] of planes){
    ctx.save()
    const fade=mobileOrbit?1-.78*amount:1
    ctx.globalAlpha=fade
    ctx.translate(cx,cy)
    ctx.rotate(slope+p*.059)
    const a=R*size, b=a*axis
    const ring=ctx.createLinearGradient(-a,0,a,0)
    for(const [u,k] of [[0,1],[.19,.55],[.42,.045],[.58,.04],[.83,.65],[1,1]])
      ring.addColorStop(u,'rgba(107,179,255,'+opacity*k+')')
    ctx.strokeStyle=ring
    ctx.lineWidth=.85
    ctx.beginPath();ctx.ellipse(0,0,a,b,0,0,tau);ctx.stroke()
    const head=seed+p*.78+m*(seed<3?.049:-.032)
    for(let j=0;j<(size===1?2:1);j++){
      const u=head+j*Math.PI, dx=a*Math.cos(u),dy=b*Math.sin(u)
      const strength=(.7+.25*Math.sin(u))*clamp(Math.abs(Math.cos(u))*1.45)*opacity*1.85
      ctx.globalAlpha=clamp(strength)*fade
      const trail=ctx.createLinearGradient(a*Math.cos(u-.48),b*Math.sin(u-.48),dx,dy)
      trail.addColorStop(0,'#227eff00');trail.addColorStop(1,'#91e9ff')
      ctx.strokeStyle=trail;ctx.lineWidth=1.15
      ctx.beginPath();ctx.ellipse(0,0,a,b,0,u-.48,u);ctx.stroke()
      const light=ctx.createRadialGradient(dx,dy,0,dx,dy,31)
      light.addColorStop(0,'#ecffff');light.addColorStop(.085,'#68dfff')
      light.addColorStop(.2,'#1686ff99');light.addColorStop(1,'#135eff00')
      ctx.fillStyle=light;ctx.fillRect(dx-31,dy-31,62,62)
      ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(dx,dy,2.2,0,tau);ctx.fill()
    }
    ctx.restore()
  }
  // Preserve contrast behind the wordmark.
  if(amount<1){
    ctx.globalCompositeOperation='destination-out'
    ctx.save()
    ctx.translate(w*.5,h*.62)
    ctx.scale(w*.39,h*.19)
    const shade=ctx.createRadialGradient(0,0,0,0,0,1)
    shade.addColorStop(0,'#000')
    shade.addColorStop(.59,'#000e')
    shade.addColorStop(1,'#0000')
    ctx.fillStyle=shade
    ctx.globalAlpha=1-amount
    ctx.fillRect(-1,-1,2,2)
    ctx.restore()
    ctx.globalCompositeOperation='lighter'
  }
  for(const [sx,sy,z,f] of stars){
    const scale=1+z*.067*p
    const px=(sx-.5)*w*scale+w*.5+x*z*23+Math.cos(m*.084+f)*6
    const py=(sy-.5)*h*scale+h*.5+y*z*19+Math.sin(m*.06+f)*9
    ctx.globalAlpha=.32+.31*Math.sin(f+m*.62)
    ctx.fillStyle='#bcdeff'
    ctx.beginPath();ctx.arc(px,py,.45+z*z*1.2,0,tau);ctx.fill()
  }
  ctx.restore()
}
// Camera stops are anchors on a continuous path. With two products their phases
// differ by pi. A full turn returns every enabled portal to its original slot.
function orbit(s){
  const arc=tau/n
  const lead=Math.min(.94,arc*.44)
  if(s<1)return lead*smooth(s)
  if(s>=n)return lead+(n-1)*arc+(arc-lead)*smooth(s-n)
  return lead+arc*(Math.floor(s)-1+smooth(s%1))
}
// One full, reversible revolution after pullback. The two focus positions
// slow down at the front of the orbit without snapping the user's scroll.
function mobilePhase(stage){
  const entry=span(stage,.08,.8)
  const turn=clamp((stage-.8)/(stop-.8))*2
  const step=Math.floor(turn)
  return Math.PI*(.5*entry+step+mix(turn-step,smooth(turn-step),.55))
}
function placeMobile(item,angle,p,appear,jump,alpha,active){
  const {el,caption,tilt,scale,lift,hover}=item
  const {side,depth,dx,dy}=orbitPoint(angle)
  // Perspective comes from distance to the camera. Leave a safe inset at
  // the two lateral extremes, including while a portal has keyboard focus.
  const distance=1-.29*depth
  const width=Math.min(base*.71/distance,w*.917-2*Math.abs(dx))
  const travel=(.35+.65*p)*(1-jump)
  const px=dx*travel,py=(dy+lift)*travel
  const zoom=scale*(1+hover*.035)*(.44+.56*p)*(1+jump*1.7)
  const front=depth>=0
  visibility(el,appear*alpha)
  el.style.zIndex=front||jump>0?'3':'1'
  el.style.width=(width*zoom)+'px'
  el.style.transform='translate(-50%,-50%) translate3d('+px+'px,'+py+'px,0)'
  el.style.setProperty('--light',active?1:.91+.15*depth)
  el.style.setProperty('--angle',(-side*tilt*1.25*(1-hover))+'deg')
  el.style.setProperty('--pitch',(-5+depth*5)+'deg')
  el.style.setProperty('--hover',hover)
  // The caption belongs to the same accessible link. Keep its type readable
  // independently of distance, with the far label above and the near one below.
  const lower=dy>=0
  const captionY=lower ? h*(flat ? .374 : .326) : -h*(flat ? .294 : .284)
  const copy=span(Math.abs(dy)/h,0,.042)*span(p,.53,1)
  el.classList.toggle('lower',lower)
  caption.style.opacity=copy
  caption.style.pointerEvents=copy>.45?'auto':'none'
  caption.style.transform='translate(-50%,-50%) translate('+(-px)+'px,'+(captionY-py)+'px)'
}
function render(now,dt){
  const reduced=motion.matches
  const stage=reduced?(t<.17?0:stop):t
  const p=span(stage,.01,.76), appear=span(stage,.11,.67)
  const quiet=selected!==null
  const movement=reduced?0:1
  const zOffset=flying?smooth((now-flying.time)/315):0
  const heading=1-span(stage,.015,.41)
  const scale=mix(1,mobileOrbit?markScale:compact?.355:flat?.46:.51,p)
  const anchor=mobileOrbit ? .5 : compact ? .159 : n===1 ? .266 : flat ? .37 : .4
  const markTop=mobileOrbit ? (w/h<=1.2?.40:.39) : compact?.40:.39
  const driftX=x*10*(mobileOrbit?1-p:1), driftY=y*7*(mobileOrbit?1-p:1)
  emblem.style.transform='translate(-50%,-50%) translate3d('+driftX+'px,'+((anchor-markTop)*p*h+driftY)+'px,0) scale('+scale+')'
  emblem.style.opacity=1-zOffset
  sky.style.transform='translate3d('+(-x*7)+'px,'+(-y*6)+'px,0) scale('+(1+.045*p+.035*zOffset)+')'
  sky.style.opacity=1-.27*p
  visibility(headline,heading)
  headline.style.transform='translate(-50%,'+(-p*h*.06)+'px) scale('+(1-p*.33)+')'
  visibility(hint,1-span(stage,0,.21))
  const current=stage<.28?'home':'solutions'
  if(root.dataset.current!==current){
    root.dataset.current=current
    if(current==='home')$('.home').setAttribute('aria-current','location')
    else $('.home').removeAttribute('aria-current')
    menu.classList.toggle('current',current==='solutions')
  }
  const phase=mobileOrbit ? mobilePhase(stage) : orbit(clamp((stage-.78)*stop/(stop-.78),0,stop))
  // A common lens projects world X/Y/Z into CSS pixels. UI text remains HTML.
  portals.forEach((item,i)=>{
    const {el,scale:factor,tilt,lift}=item
    const active=selected===item
    item.hover=mix(item.hover,active?1:0,reduced?1:1-Math.exp(-dt/145))
    const hover=item.hover
    const angle=phase-i*tau/n+movement*.047*Math.sin(clock*.31)
    const jump=flying?.el===el?zOffset:0
    const alpha=(quiet&&!active ? .68 : 1)*(1-zOffset)
    if(mobileOrbit){
      placeMobile(item,angle,p,appear,jump,alpha,active)
      return
    }
    const depth=Math.sin(angle),side=-Math.cos(angle)
    const rest=n===1?0:side
    let posX=.298*rest, posY=.475+.128*depth+.016*rest
    let z=.255*depth, size=1,opacity=1
    if(n===2){
      // Deeper objects pass behind the mark in the crossover.
      const cross=1-span(Math.abs(side),.08,.57)
      posX*=1+.19*depth*depth
      if(depth<0){size-=cross*.3;posY-=cross*.096;opacity-=cross*.54}
      else {posY+=cross*.022;size-=cross*.085}
    }
    if(n===1){posX=0;posY=.611;z=0;size=.87}
    if(n>2){
      const density=Math.min(1,3.5/n)
      const a=angle+Math.PI/2-Math.min(.94,tau/n*.44)
      const near=Math.sin(a)
      posX=-.34*Math.cos(a);posY=.45+.216*near
      z=.285*near
      size=(.63+.13*near)*Math.max(.58,density)
      opacity=clamp(1.25+near,.52,1)
      if(n>5){
        const difference=Math.abs(Math.atan2(Math.sin(a-Math.PI/2),Math.cos(a-Math.PI/2)))
        opacity*=1-span(difference,tau/n*1.1,tau/n*1.7)
      }
    }
    if(compact){
      // Portrait: reproject the orbit along its vertical axis with a lateral crossover.
      z=depth*.145
      size=.78
      if(n===1){posY=.54;size=.95;z=0}
      else{
        const u=angle-Math.min(.94,tau/n*.44)
        const delta=Math.atan2(Math.sin(u),Math.cos(u))/(tau/n)
        const d=Math.abs(delta)
        const recede=span(d,.02,.406)
        z=.13-.4*clamp(d)
        posX=Math.sign(delta)*.248*recede*(1-z)
        posY=.63-.31*span(d,.2,.82)
        size=(.84-.38*recede)*(1-z)
        opacity=1-span(d,.98,1.29)
      }
    }
    if(flat&&n===2){posY=.509+.069*depth;z*=.59;size*=.92}
    z=mix(-1.72,z,p)+hover*.082+jump*.49
    const projection=1-z
    const px=posX*w*(.68+.32*p)*(1-jump)+driftX*(1+depth)
    const py=((posY-.5)*h+lift+driftY*(1+depth)+movement*Math.sin(clock*.69+i*3)*4)*projection*(1-jump)
    visibility(el,appear*opacity*alpha*(active?1:1+Math.min(0,z)*.42))
    el.style.zIndex=Math.round(100+100*z)
    el.style.transform='translate(-50%,-50%) translate3d('+px+'px,'+py+'px,'+z*lens+'px) scale('+(size*factor)+')'
    el.style.setProperty('--angle',(-side*tilt*(1-hover)+x*3)+'deg')
    el.style.setProperty('--pitch',(-4*(1-hover)+y*3)+'deg')
    el.style.setProperty('--hover',hover)
    
  })
  if(now-lastDust>(low?60:32)||reduced){drawField(phase,p);lastDust=now}
}
function frame(now){
  raf=0
  const dt=clamp(now-previous,1,64)
  previous=now
  if(intro){
    if(!torch)return
    start??=now
    if(now-start<3380){torch(now-start);request();return}
    finish(true)
  }
  const goal=clamp(scrollY/range)*stop
  const smoothness=motion.matches?1:1-Math.exp(-dt/95)
  t=mix(t,goal,smoothness)
  if(Math.abs(t-goal)<.0002)t=goal
  x=mix(x,xAim,smoothness);y=mix(y,yAim,smoothness)
  clock+=dt*.001*(selected?.16:1)
  render(now,dt)
  if(!motion.matches || t!==goal) request()
}
function activate(e){
  const a=e.target.closest('a')
  if(!a||e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return
  const url=a.getAttribute('href')
  if(url.startsWith('#')){
    e.preventDefault()
    go(url==='#home'?0:url==='#solutions'?.795:stop)
  }else if(a.hasAttribute('data-enquiry')){
    e.preventDefault()
    if(intro)finish()
    $('#title').textContent=(a.querySelector('strong')||a.querySelector('span')).textContent
    $('dialog a').href=a.href
    dialog.showModal()
  }else if(a.classList.contains('portal')&&!motion.matches){
    e.preventDefault()
    if(flying)return
    flying={el:a,time:performance.now()}
    setTimeout(()=>location.assign(a.href),300)
  }
}
root.classList.add('live')
root.style.setProperty('--count',n)
measure()
for(const item of portals){
  const el=item.el
  function select(){selected=item;request()}
  function clear(){if(selected===item)selected=null;request()}
  el.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')select()})
  el.addEventListener('pointerleave',clear)
  el.addEventListener('focus',select)
  el.addEventListener('blur',clear)
}
addEventListener('pointermove',e=>{
  if(e.pointerType==='mouse'&&!motion.matches){xAim=e.clientX/w*2-1;yAim=e.clientY/h*2-1}
})
addEventListener('scroll',()=>{if(intro&&scrollY>3)finish();request()},{passive:true})
addEventListener('resize',measure)
addEventListener('pageshow',()=>{flying=null;selected=null;request()})
addEventListener('keydown',e=>{
  if(e.key==='Escape'){if(menu.open)$('summary').focus();menu.open=false}
  if(intro&&['Escape','Tab','Enter',' '].includes(e.key))finish()
})
document.addEventListener('click',e=>{
  if(!menu.contains(e.target))menu.open=false
  if(e.target===dialog||e.target.closest('dialog button')) dialog.close()
  activate(e)
})
document.addEventListener('focusin',e=>{if(!menu.contains(e.target))menu.open=false})
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){cancelAnimationFrame(raf);raf=0}else request()
})
motion.addEventListener('change',()=>{if(intro)finish();xAim=yAim=0;measure()})
skip.onclick=()=>finish()
if(intro&&ctx&&typeof createForge==='function'){
  skip.hidden=false
  logo.decode().then(()=>{
    if(!intro)return
    torch=createForge($('#torch'),logo,low)
    if(!torch)finish()
    request()
  }).catch(()=>finish())
  setTimeout(()=>{if(intro&&!torch)finish()},2600)
}else finish()
if(location.hash==='#contact')$('.contact').focus()
if(location.hash==='#solutions')go(.795)
})()

