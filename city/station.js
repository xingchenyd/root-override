// Rainport, platform 07. The world transform belongs to the camera. All
// measurements here are in world pixels, including the two collision planes.
const W=2240, H=1000, S=1.25, FORK=1850
const decks=[[70,620,540],[800,1440,540],[1620,2170,540],[70,2170,820]]
const steel='#101c30', black='#050917', edge='#37536b', aqua='#41ffeb',
  coral='#ff426c', amber='#ffb54a'
let scenery, engines, signs

function atlas(w,h,paint){
  const canvas=document.createElement('canvas')
  canvas.width=Math.round(w*S); canvas.height=Math.round(h*S)
  const c=canvas.getContext('2d')
  c.scale(canvas.width/w,canvas.height/h)
  paint(c)
  return canvas
}
function noise(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
function box(c,x,y,w,h,fill){c.fillStyle=fill;c.fillRect(x,y,w,h)}
function stroke(c,x,y,x1,y1,color,w=1){
  c.beginPath();c.moveTo(x,y);c.lineTo(x1,y1)
  c.strokeStyle=color;c.lineWidth=w;c.stroke()
}
function path(c,d,fill,border,width=1){
  const p=new Path2D(d)
  if(fill){c.fillStyle=fill;c.fill(p)}
  if(border){c.strokeStyle=border;c.lineWidth=width;c.stroke(p)}
}
function gradient(c,y,h,...colors){
  const g=c.createLinearGradient(0,y,0,y+h)
  colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col))
  return g
}
function glow(c,x,y,w,h,col){
  const g=c.createRadialGradient(x,y,0,x,y,w)
  g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00')
  c.save();c.translate(x,y);c.scale(1,h/w);c.translate(-x,-y)
  box(c,x-w,y-w,2*w,2*w,g);c.restore()
}
function label(c,x,y,txt,size,color,font='Consolas,monospace',align='left',max=999){
  c.fillStyle=color;c.font='bold '+size+'px '+font;c.textAlign=align
  c.fillText(txt,x,y,max)
}
const han='"Microsoft YaHei","PingFang TC","Noto Sans SC",sans-serif'
function tube(c,x,y,w,color,r=11){
  c.shadowColor=color;c.shadowBlur=r
  box(c,x,y,w,3,color);box(c,x+1,y+.4,w-2,1.2,'#fff9f0e0')
  c.shadowBlur=0
}
function stripe(c,x,y,w,h,col){
  c.save();c.beginPath();c.rect(x,y,w,h);c.clip()
  for(let u=x-h;u<x+w;u+=h*1.42)stroke(c,u,y+h+1,u+h*.8,y-1,col,h*.49)
  c.restore()
}
function bolts(c,x,y,dist,n){
  for(let i=0;i<n;i++){
    box(c,x+i*dist,y,3,4,black);box(c,x+i*dist,y,2,1.25,'#62819b')
  }
}
function cable(c,x,y,x2,y2,sag,w){
  c.beginPath();c.moveTo(x,y)
  c.quadraticCurveTo((x+x2)/2,(y+y2)/2+sag*2,x2,y2)
  c.strokeStyle='#060b1c';c.lineWidth=w;c.stroke()
  if(w>3){c.translate(0,-w*.28);c.strokeStyle='#293551';c.lineWidth=.85;c.stroke();c.translate(0,w*.28)}
}

// The dark cut-outs below the walkways frame the distant skyline. Keep the
// middle clear so the moving body, echo and authorization links read first.
function girders(c,a,b,y){
  c.save();c.translate(a,y)
  const w=b-a,lower=y===820
  if(lower){
    box(c,0,52,w,134,gradient(c,56,120,'#040716cf','#020714aa','#060a13'))
    for(let x=6;x<w-90;x+=114){
      box(c,x,60,98,112,black)
      box(c,x+3,60,92,80,gradient(c,60,80,'#050918','#14213c','#0a0d21'))
      for(let i=0;i<4;i++){
        box(c,x+9+i*19,60,13,110,'#081024')
        box(c,x+9+i*19,60,2,110,'#253454')
      }
      box(c,x+1,108,98,9,'#091125')
      stripe(c,x+66,111,31,5,'#8e6037')
      tube(c,x+12,128,38,x%3? '#1983af':'#ae5162')
    }
    for(let h of [74,86,145]){
      box(c,3,h,w-6,10,gradient(c,h,10,'#3c5068','#1b263d','#050813','#070d19'))
      for(let x=26;x<w-21;x+=88)box(c,x,h-1,7,12,'#101524')
    }
    for(let x=72;x<w-110;x+=292){
      path(c,`M${x-50} 53h184l-68 66v90h-50v-90z`,black,'#33405b')
      box(c,x+26,95,28,115,steel);box(c,x+50,98,4,113,'#223452')
      path(c,`M${x-27} 66h136l-34 31H${x+7}z`,'#25304a')
      stripe(c,x+17,80,47,8,'#d09b49')
      for(let s of [0,1]){
        const a=x+70*s
        stroke(c,a-18,69,a+20,96,'#080f20',4)
        bolts(c,a,74,7,2)
      }
      box(c,x+28,114,17,53,black)
      for(let k=0;k<6;k++)box(c,x+30,117+7*k,14,4,'#2c3b55')
      for(let k=0;k<4;k++)box(c,x+16,105+19*k,46,4,'#26304a')
      stroke(c,x+23,119,x+23,174,'#596f88',2)
      cable(c,x+60,59,x+104,129,10,6)
      cable(c,x+54,58,x+124,127,21,3)
      cable(c,x+59,63,x+329,55,31,6)
      cable(c,x+60,62,x+325,54,37,3)
      glow(c,x+148,69,96,28,'#060821ed')
    }
  }else{
    for(const dir of [1,-1]){
      const outside=dir===1?a===70:b===2170
      c.save();if(dir===-1){c.translate(w,0);c.scale(-1,1)}
      if(outside){
        path(c,'M-24 36H142L36 166V283H-20Z',black,'#25334d',2)
        path(c,'M50 71H98L50 128Z',gradient(c,71,57,'#0e172f','#394259'))
        box(c,-14,50,40,230,gradient(c,60,176,'#080f1f','#15233a','#070e1f'))
        box(c,23,62,7,213,'#22324b');box(c,27,68,1,212,'#4686a2')
        for(let v=70;v<257;v+=26)stripe(c,-12,v,23,14,'#76634f')
        box(c,-16,100,4,120,'#468493')
        for(let i=0;i<3;i++)box(c,34+i*4,138,2,135,'#080e1d')
        for(let i=0;i<7;i++){
          box(c,32,146+i*20,13,4,'#263452')
          bolts(c,-11,80+i*25,20,2)
        }
        path(c,'M28 66H84L38 119H28Z','#15213b','#36445a')
        stroke(c,33,66,33,124,'#4e596f')
        box(c,-7,115,11,47,black)
        box(c,-4,118,5,41,'#385771')
        tube(c,-6,158,8,'#dd537e')
      }else{
        path(c,'M12 48H199L166 68H83L64 85H40Z',black,'#233854')
        path(c,'M22 50H104L70 62H41Z','#20384c')
        stripe(c,45,61,30,8,'#d08834')
        for(let i=0;i<3;i++)cable(c,90+i*10,53,268,52,26+i*9,2+i)
        box(c,172,76,5,28,black)
      }
      c.restore()
    }
  }
  c.restore()
}

function balustrade(c,w){
  const cells=Math.round((w-16)/99), step=(w-16)/cells
  box(c,8,-56,w-16,43,gradient(c,-56,43,'#10162f59','#0d112a94','#0a1228f0'))
  for(let i=0;i<cells;i++){
    const x=8+step*i
    if(i%4===0){
      box(c,x+3,-42,step-5,27,'#10162ec7')
      for(let k=0;k<4;k++)box(c,x+9,-35+k*5,step-15,2,'#384262aa')
      stripe(c,x+step-27,-38,20,6,'#ad824f')
    }else{
      stroke(c,x,-52,x+step,-23,'#162541',2)
      stroke(c,x,-23,x+step,-52,'#071324',2)
    }
  }
  for(let y of [-57,-39,-25]){
    box(c,7,y,w-14,y===-57?6:3,'#070d1c')
    box(c,8,y,w-16,y===-57?1.7:1,'#485775')
  }
  for(let i=0;i<=cells;i++){
    const x=8+step*i
    box(c,x-4,-59,8,49,black);box(c,x-4,-59,2,41,'#455673')
    box(c,x-5,-63,10,6,steel);box(c,x-4,-62,8,2,'#7995ab')
    box(c,x-7,-22,14,8,black);box(c,x-5,-21,10,1,'#949cb7')
    if(i===0||i===cells)tube(c,x-4,-62,8,amber)
  }
}

function walkway(c,a,b,y){
  const width=b-a,r=noise(49*a+y)
  c.save();c.translate(a,y)
  balustrade(c,width)
  // Foreshortened wet floor with broken reflections from the vertical neons.
  c.save();c.beginPath();c.rect(0,-15,width,28);c.clip()
  box(c,0,-15,width,28,gradient(c,-15,27,'#18283e','#223d53','#111d37','#284767','#0c1d33'))
  for(let i=0;i<width/49;i++){
    const x=r()*width, extent=20+r()*66
    const color=['#2bcbe0','#e942a1','#aab7fa','#f39c54'][Math.floor(r()*4)]
    glow(c,x,-2,extent,12,color+'6b')
    for(let j=0;j<18;j++){
      const u=x+(r()-.5)*extent
      if(u>=0&&u<width-24)box(c,u,r()*24-14,1+r()*23,.4+r(),color+(j%3?'52':'84'))
    }
  }
  for(let x=30;x<width-18;x+=61){
    const lean=(x+a-1120)*.015
    stroke(c,x,-15,x+lean,12,'#080d1e',2);stroke(c,x+1,-15,x+lean+1,12,'#6d8ebd',1)
  }
  c.restore()
  box(c,0,-1,width,2,'#a5f5ffb8')
  box(c,0,10,width,50,black)
  box(c,1,10,width-2,3,'#90c6d6');box(c,1,13,width-2,2,'#50799d')
  box(c,1,15,width-2,5,'#121c38')
  const n=Math.round(width/134),span=width/n
  for(let i=0;i<n;i++){
    const x=span*i
    c.save();c.translate(x,0)
    box(c,2,17,span-4,35,gradient(c,17,35,'#273652','#121d34','#0c1529'))
    box(c,2,54,span-4,2,'#2c4058')
    bolts(c,5,19,(span-12)/2,3)
    bolts(c,5,46,(span-12)/2,3)
    path(c,'M5 24H25L43 42H87L79 48H31Z','#070d1d')
    stripe(c,12,24,17,6,'#845739')
    for(let j=0;j<5;j++){
      box(c,span-36,24+j*4,26,2,black)
      box(c,span-36,26+j*4,26,1,edge)
    }
    if((i+1)%3===0)label(c,41,36,'R // 07',10,'#7da1af')
    else {
      box(c,26,23,span-64,12,'#09142a')
      tube(c,33,26,span-78,(i%4===0&&n>5)?'#ffa83e':'#46edde')
      box(c,50,26,2,3,steel)
    }
    box(c,0,13,6,45,steel);box(c,0,14,1.3,44,edge)
    c.restore()
  }
  for(let i=0;i<width/2;i++)box(c,1+r()*(width-6),12+r()*42,1+r()*5,.65,r()>.46?'#00041170':'#9db5ff32')
  for(const dir of [1,-1]){
    c.save();if(dir===-1){c.translate(width,0);c.scale(-1,1)}
    path(c,'M0 7H53L42 18H32L9 43H0Z','#111625','#456282')
    stripe(c,1,9,37,9,'#dda142');tube(c,1,3,25,amber)
    c.restore()
  }
  c.restore()
}

function marquee(c,x,y,pink){
  c.save();c.translate(x,y)
  const color=pink?'#fd4a99':'#22ede2',light=pink?'#ffc3e3':'#b2fff7'
  for(let i of [12,196])box(c,i,-29,8,31,black)
  path(c,'M0 0H213L219 8V61L212 68H0Z','#040a1a',edge,2)
  glow(c,108,38,169,80,color+'33')
  box(c,5,5,208,57,'#080e24')
  box(c,8,8,45,50,color+'3d');box(c,8,8,2,50,color)
  c.shadowBlur=10;c.shadowColor=color
  if(pink){
    for(let i=0;i<3;i++)path(c,`M${16+i*5} 41q11 -13 24 -15l-5 -6m5 6l-2 8`,null,color,2)
    path(c,'M17 47H46L37 52H21Z',light)
  }else{
    for(let i=0;i<3;i++)path(c,`M18 ${30+i*9}l13 -9 13 9`,null,color,3)
  }
  label(c,63,40,pink?'千 代 電 機':'夜 行 鐵 道',26,light,han,'left',142)
  label(c,65,54,pink?'C H I Y O   E L E C T R I C':'N O C T U R N E   R A I L',9,color,'Consolas,monospace','left',135)
  c.shadowBlur=0
  for(let i=6;i<61;i+=2.8)box(c,6,i,207,1,'#08091357')
  tube(c,8,61,192,color)
  box(c,134,60,6,5,black)
  c.restore()
}

function branchY(x,dir){
  // A tangent-continuous switch. The train's support points sample this
  // same curve; a coach on the fork can be angled while its neighbour isn't.
  const u=Math.max(0,x-FORK)
  return 310+dir*.30*(Math.hypot(u,100)-100)
}
function rail(c,from,to,dir){
  const curve=(dy,width,col)=>{
    c.beginPath();c.moveTo(from,branchY(from,dir)+dy)
    for(let x=from;x<to;x+=10)c.lineTo(x,branchY(x,dir)+dy)
    c.lineTo(to,branchY(to,dir)+dy)
    c.lineWidth=width;c.strokeStyle=col;c.stroke()
  }
  curve(15,30,black);curve(24,4,'#2b3855');curve(29,1,'#445671')
  for(let x=from+1;x<to-10;x+=18){
    const y=branchY(x,dir)
    stroke(c,x,y+5,x+11,y+23,'#263353',5)
    stroke(c,x+2,y+6,x+13,y+22,'#485977')
  }
  curve(4,7,'#495872');curve(7,3,'#111b35')
  curve(0,2,'#aad8df')
  for(let x=from+7;x<to-16;x+=80){
    const y=branchY(x,dir)
    box(c,x,y+2,7,27,'#0a1329')
    box(c,x+1,y+4,4,2,'#8299ae')
    if(x+40<to)stroke(c,x+12,y+24,x+38,branchY(x+38,dir)+24,'#77b7d0',2)
  }
}
function trestles(c){
  for(let x of [168,520,910,1310,1710]){
    c.save();c.translate(x,333)
    path(c,'M-86 0H86L22 57V186H-22V57Z','#070e20','#304869',2)
    path(c,'M-63 9H-23V43ZM63 9H23V43Z',gradient(c,9,35,'#0f182a','#263a56'))
    stroke(c,-78,7,78,7,'#374864',2)
    for(const n of [-1,1]){
      stroke(c,n*54,11,n*27,32,'#1e2f4b',2)
      bolts(c,n*47,16,5,2)
      bolts(c,n*30,25,5,2)
    }
    box(c,-18,7,36,181,gradient(c,8,177,'#1e3144','#0e1932','#091027'))
    for(let i=0;i<13;i++)box(c,-13,23+11*i,26,5,'#071023')
    box(c,-17,24,3,142,'#37607d')
    stripe(c,-13,16,26,8,'#d49b4b')
    tube(c,-9,9,18,'#ff8058')
    box(c,18,36,3,130,'#425479')
    for(let i=0;i<7;i++)box(c,14,42+i*19,10,4,black)
    c.restore()
  }
  for(const x of [100,668,1292]){
    for(let i=0;i<3;i++)cable(c,x+8*i,324,x+290,324,40+i*4,2+i)
    box(c,x+80,349,6,16,black)
  }
  rail(c,0,FORK,0);rail(c,FORK,W,-1);rail(c,FORK,W,1)
}

function paintStation(c){
  trestles(c)
  for(const d of decks)girders(c,...d)
  for(const d of decks)walkway(c,...d)
  marquee(c,172,608,true)
  marquee(c,1810,608,false)
  // Warm/cool footprints of the hanging marquees on the wet lower level.
  for(const x of [278,1916]){
    const tint=x<1120?'#ff3584':'#2ed0e8'
    glow(c,x,822,174,14,tint+'50')
    const r=noise(x)
    for(let i=0;i<88;i++)box(c,x+r()*208-109,r()*17+812,2+r()*18,.5+r()*.8,tint+'5e')
  }
}

const LEN=235, GAP=6
function windowBay(c,x,r){
  const warm=r()<.45
  box(c,x,-47,24,18,'#050d22')
  const g=warm?gradient(c,-46,15,'#fff1be','#efbc85','#844f5c'):
    gradient(c,-46,15,'#ecfcf8','#97d6eb','#486686')
  box(c,x+1,-46,22,15,g)
  box(c,x+2,-46,20,1,'#fbffff')
  if(r()<.7){
    const k=x+7+r()*10
    c.fillStyle='#141a30de';c.beginPath();c.arc(k,-38,2.8,0,Math.PI*2);c.fill()
    box(c,k-3,-36,6,5,'#192134')
  }
  stroke(c,x+5,-34,x+11,-45,'#ffffff54',3)
  box(c,x+18,-45,1.5,14,'#222944')
}
function coach(c,car){
  c.translate(248,81)
  const cab=car!==1,tail=car===2
  const r=noise(231+car)
  if(tail){c.translate(-LEN,0);c.scale(-1,1)}
  // Recessed magnetic suspension.
  for(const x of [-215,-87]){
    box(c,x,-11,53,8,'#090e24')
    box(c,x+3,-7,46,3,'#658094')
    stripe(c,x+5,-8,39,4,'#121b33')
  }
  tube(c,-222,-3,184,'#52caff',15)
  for(const x of [-188,-108]){
    path(c,`M${x} -61l7 -6h39l5 6z`,'#344363','#132139')
    for(let j=0;j<6;j++)box(c,x+13+j*4,-66,2,3,steel)
  }
  const silver=gradient(c,-62,54,'#a4b6d7','#fcfdff','#c3dded','#718bb4','#415778','#92aac1','#495e85')
  const body=cab?
    'M-235 -10V-58Q-235 -63 -227 -63H-93Q-69 -63 -45 -47L-8 -26Q3 -18 -2 -13L-16 -9L-53 -7H-230Z':
    'M-235 -10V-58Q-235 -63 -227 -63H-6L0 -58V-8L-230 -7Z'
  path(c,body,silver,'#0a1531',1.7)
  box(c,-230,-61,cab?141:224,2,'#eff9ff')
  box(c,-230,-57,cab?146:224,1,'#7188a0')
  box(c,-233,-53,cab?153:231,26,'#152a47')
  box(c,-233,-22,cab?178:231,5,'#153562')
  box(c,-233,-23,cab?184:231,2,'#ff5a34')
  box(c,-232,-14,cab?207:230,2,'#a8ecff')
  for(let i=0;i<(cab?4:7);i++)windowBay(c,-203+i*27,r)
  if(cab){
    path(c,'M-88 -53H-71Q-62 -53 -46 -43L-20 -27H-39L-81 -27Z','#121d38')
    path(c,'M-69 -50H-62L-27 -30H-42Z',gradient(c,-51,22,'#448aa0','#a7dcf2','#8c9cc0'))
    path(c,'M-85 -25H-42L-25 -21H-73Z','#244473')
    path(c,'M-65 -56Q-43 -47 -9 -25L-11 -24Z','#daedf3')
    box(c,-82,-44,12,10,'#43cdff')
    label(c,-121,-14,'X 0 7',7,'#c7e9ff')
    const lamp=tail?'#ff2655':'#affbff'
    glow(c,-13,-20,26,15,lamp+'b1')
    tube(c,-24,-22,18,lamp,9)
    if(!tail){
      const light=c.createLinearGradient(0,0,143,0)
      light.addColorStop(0,'#a1fdffb0');light.addColorStop(1,'#c2fbff00')
      path(c,'M-7 -23L143 -39V2L-7 -19Z',light)
      stroke(c,-14,-20,132,-20,'#d9ffff81',1.2)
    }
  }
  for(const x of cab?[-230,-99]:[-230]){
    box(c,x,-54,22,42,'#213d58')
    box(c,x+1,-53,20,40,'#839cb5')
    box(c,x+3,-47,16,15,'#173558')
    box(c,x+4,-45,14,10,'#85d6dd')
    box(c,x+10,-52,2,40,'#162339')
    box(c,x+2,-24,18,1.5,'#fff9de')
    box(c,x+2,-23,18,2,'#ef4c2e')
  }
  for(let x=-210;x<-60;x+=32)stroke(c,x,-19,x+7,-30,'#fbffff25',3)
}
function drawTrain(c,t,p,dir){
  let front=80+1770*Math.min(p,1)+Math.max(0,p-1)*4700
  if(front<0)return
  c.save()
  const cars=[]
  for(let i=0;i<3&&front>-160;i++){
    const y=branchY(front,dir)
    let back=front-LEN
    for(let j=0;j<3&&front>FORK;j++){
      const dy=y-branchY(back,dir)
      back=front-Math.sqrt(LEN*LEN-dy*dy)
    }
    const angle=Math.atan2(y-branchY(back,dir),front-back)
    const prev=cars.at(-1)
    if(prev){
      // A bellows spans the angle between two coaches on the split. Draw it
      // underneath both profiles so the inside edge can compress freely.
      for(let k=0;k<11;k++){
        const h=11+4*k
        stroke(c,front+h*Math.sin(angle)-3,y-h*Math.cos(angle),
          prev.back+h*Math.sin(prev.angle)+3,prev.by-h*Math.cos(prev.angle),
          k%2?'#19223a':'#293450',5)
      }
    }
    cars.push({front,y,angle,back,by:branchY(back,dir)})
    front=back-GAP
  }
  for(let i=0;i<cars.length;i++){
    const car=cars[i]
    c.save();c.translate(car.front,car.y);c.rotate(car.angle)
    c.drawImage(engines[i],-248,-81,400,108)
    if(i===2){
      for(let j=0;j<3;j++){
        const dx=26+16*Math.cos(t*13+j)
        stroke(c,-LEN-j*6,-21+j*2,-LEN-dx,-22+j*2,'#ff486da3',1.3)
      }
    }
    for(let k=0;k<6;k++){
      const f=(t*2.7+k*3.32)%1
      const u=-37-f*174
      stroke(c,u,-2-k%2,u+11,-2-k%2,'#ecffffcc',.72)
    }
    c.restore()
  }
  c.restore()
}

function itinerary(c,dir,lit){
  const free=dir<0,tint=free?aqua:coral
  const colour=lit?tint:'#7591ab'
  c.translate(30,24)
  if(lit)glow(c,70,19,96,43,tint+'66')
  path(c,'M0 0H139L147 9V39H8L0 31Z','#070e21ec',colour,1.4)
  stripe(c,130,25,14,9,colour)
  c.save();c.translate(19,19);c.scale(1,dir)
  path(c,'M-9 -10L9 8H-4M9 8V-5',null,colour,3.2)
  c.restore()
  label(c,40,22,free?'自由港':'归档塔',19,lit?'#e4fcff':'#9cb2cc',han)
  label(c,41,33,free?'FREE HARBOUR':'ARCHIVE SPIRE',10,colour)
  if(lit)tube(c,8,38,138,tint)
}
function lightRoute(c,t,dir,root){
  const color=dir===-1?aqua:coral
  for(const i of [-1,1]){
    const chosen=dir===i
    const y=i===-1?114:418
    const board=signs[(chosen?2:0)+(i+1)/2]
    const to=branchY(2127,i)
    box(c,2125,Math.min(y+18,to),4,Math.abs(y+18-to),black)
    c.drawImage(board,2010-30,y-24,208,90)
  }
  c.beginPath();c.moveTo(FORK,310)
  for(let x=FORK;x<=W;x+=10)c.lineTo(x,branchY(x,dir))
  c.strokeStyle=color;c.lineWidth=root?4:3;c.stroke()
  for(let i=0;i<6;i++){
    const x=FORK+((i+t*1.2)%6)*64
    stroke(c,x,branchY(x,dir),x+10,branchY(x+10,dir),'#ffeeda',2.7)
  }
  c.save();c.translate(FORK,313)
  glow(c,0,0,61,24,color+'80')
  path(c,'M-11 0L0 -11 11 0 0 11Z',black,color,2)
  path(c,'M-4 0L0 -4 4 0 0 4Z',color)
  c.restore()
}

export function drawStation(c,time,progress,route,root){
  if(!scenery){
    scenery=atlas(W,H,paintStation)
    engines=[0,1,2].map(i=>atlas(400,108,k=>coach(k,i)))
    signs=[0,1,2,3].map(i=>atlas(208,90,k=>itinerary(k,i%2?1:-1,i>1)))
  }
  c.save()
  c.drawImage(scenery,0,0,W,H)
  const dir=route==='free'?-1:1
  lightRoute(c,time,dir,root)
  drawTrain(c,time,progress,dir)
  // Traveling reflections run along the tops of the steel plates. Slightly
  // different periods prevent all four strips from pulsing in unison.
  for(const [a,b,y] of decks){
    const t=(time*.18+a*.00057+y*.017)%1
    const x=a+46+t*(b-a-92)
    box(c,x-31,y+10,63,1.5,'#ceffffc7')
    box(c,x-17,y-5,21,1.8,'#adffff91')
    for(let j=0;j<7;j++){
      const f=(time*1.65+j*.71+a*.009)%1
      const dx=a+(b-a)*((j*.475+a*.015)%1)
      stroke(c,dx+3-f*3,y-6-f*(1-f)*19,dx,y-7,'#d8f8ff75',1)
      box(c,dx-3*f,y-6-3*f,2+6*f,.8,'#afefff78')
    }
  }
  for(let i=0;i<2;i++){
    const n=(time*.61+.38*i)%1
    const x=i?1810:172
    if(n<.03||n>.98)box(c,x+5,611,208,59,'#06112375')
    else box(c,x+8,615+50*n,202,2,'#ffffff24')
  }
  c.restore()
}
