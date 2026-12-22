// Each station spans the two edges of the original artwork in 1536 × 1024 coordinates.
// The revealed metal comes exclusively from the source PNG, never a filled outline.
function createForge(canvas, logo, low) {
  const c=canvas.getContext('2d')
  if(!c) return null
  const ratio=low?.5:.85
  canvas.width=1920*ratio
  canvas.height=Math.round(1408*ratio)
  c.setTransform(ratio,0,0,ratio,192*ratio,192*ratio)
  const tracks=[
    // Upper blade of D
    [0,530,[[219,473,219,473],[321,398,348,427],[433,344,455,393],[568,310,563,373],[695,303,654,365]]],
    // Curved spine and return blade of D
    [530,1960,[[881,301,915,370],[1004,296,994,381],[1112,310,1050,407],
      [1188,344,1093,440],[1257,386,1124,478],[1297,448,1132,520],
      [1314,524,1124,561],[1303,593,1104,597],[1272,661,1060,637],
      [1216,724,999,669],[1138,778,920,694],[1026,819,824,714],
      [884,840,710,737],[732,852,591,761],[560,860,479,788],
      [406,873,375,823],[262,882,262,882]]],
    // Foot to crown, crown to right foot, then crossbar
    [1960,2660,[[402,764,533,733],[442,694,581,720],[537,553,653,594],
      [647,394,729,463],[799,169,793,342]]],
    [2660,3260,[[799,169,793,342],[886,324,830,417],[989,511,889,534],
      [1047,629,929,628]]],
    [3060,3320,[[906,508,927,583],[821,513,826,587],[724,516,689,589]]]
  ]
  // Evaluate a cross section, then clip the texture to the swept ribbon.
  function station(points,t) {
    const u=Math.max(0,Math.min(1,t))*(points.length-1)
    const i=Math.min(points.length-2,Math.floor(u))
    return points[i].map((v,j)=>v+(points[i+1][j]-v)*(u-i))
  }
  function ribbon(points,t) {
    const end=station(points,t), i=Math.floor(t*(points.length-1))
    c.beginPath()
    for(let j=0;j<=i;j++) c.lineTo(points[j][0],points[j][1])
    c.lineTo(end[0],end[1])
    c.lineTo(end[2],end[3])
    for(let j=i;j>=0;j--) c.lineTo(points[j][2],points[j][3])
    c.closePath()
    return end
  }
  function glow(x,y,r,color,strength=1) {
    const light=c.createRadialGradient(x,y,0,x,y,r)
    light.addColorStop(0,'white')
    light.addColorStop(.065,'#c0faff')
    light.addColorStop(.22,color)
    light.addColorStop(1,'rgba(12,84,242,0)')
    c.globalAlpha=strength
    c.fillStyle=light
    c.fillRect(x-r,y-r,r*2,r*2)
    c.globalAlpha=1
  }
  let sparks=[],last=0
  function emit(x,y,dt){
    for(let j=0;j<Math.min(low?7:15,dt*(low?.25:.54));j++){
      const a=Math.random()*Math.PI*2, v=110+Math.random()**2*1170
      sparks.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-195,life:.12+Math.random()*.58,
        size:1.1+Math.random()*3.6,hot:Math.random()>.52})
    }
  }
  function paint(ms){
    const dt=Math.min(45,ms-last)
    last=ms
    c.clearRect(-192,-192,1920,1408)
    const heads=[]
    for(const [start,end,points] of tracks) {
      if(ms<start) continue
      const t=Math.min(1,(ms-start)/(end-start))
      c.save()
      const [x,y,u,v]=ribbon(points,t)
      c.clip()
      c.drawImage(logo,0,0)
      const power=Math.max(0,1-Math.max(0,ms-end)/260)
      if(power>0) {
        c.globalCompositeOperation='source-atop'
        const [a,b,h,k]=station(points,t-115/(end-start))
        const hot=c.createLinearGradient((x+u)/2,(y+v)/2,(a+h)/2,(b+k)/2)
        hot.addColorStop(0,'#fff')
        hot.addColorStop(.14,'#89eaff')
        hot.addColorStop(.52,'rgba(42,136,255,.55)')
        hot.addColorStop(1,'rgba(21,100,255,0)')
        c.globalAlpha=power
        c.fillStyle=hot
        c.fillRect(0,0,1536,1024)
        heads.push([(x+u)/2,(y+v)/2,power,x,y,u,v])
      }
      c.restore()
    }
    c.save()
    c.globalCompositeOperation='lighter'
    for(const [x,y,p,a,b,u,v] of heads){
      const flicker=p*(.73+Math.random()*.27)
      glow(x,y,206,'#115abe',flicker*.65)
      glow(x,y,84,'#52d9ff',flicker)
      c.save()
      c.translate(x,y)
      c.scale(4,.13)
      glow(0,0,68,'#7ccfff',flicker*.8)
      c.restore()
      c.strokeStyle='rgba(173,239,255,'+flicker+')'
      c.lineWidth=5
      c.beginPath();c.moveTo(a,b);c.lineTo(u,v);c.stroke()
      if(p===1)emit(x,y,dt)
    }
    sparks=sparks.filter(s=>s.life>0)
    for(const s of sparks) {
      const d=dt/1000
      s.life-=d
      s.vy+=1180*d
      s.x+=s.vx*d
      s.y+=s.vy*d
      s.vx*=1-d*1.35
      c.globalAlpha=Math.max(0,Math.min(1,s.life*3))
      c.strokeStyle=s.hot?'#ffb364':'#a7eaff'
      c.lineWidth=s.size
      c.beginPath();c.moveTo(s.x,s.y);c.lineTo(s.x-s.vx*.022,s.y-s.vy*.022);c.stroke()
    }
    c.restore()
  }
  return paint
}
