import {port} from './engine.js'
import {verb} from './agent.js'
export const clean=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const head=(tag,name)=>'<small>'+tag+'</small><h2>'+name+'</h2>'
const button=(key,name,hot=false)=>'<button data-act="'+key+'" class="'+(hot?'hot':'')+'">'+name+'</button>'
const row=(...btns)=>'<div class="act">'+btns.join('')+'</div>'
const back=button('back','返回')
const label={share:'共用城市',take:'新任管理员',joint:'双重签署',lost:'记忆归档'}
export const clock=v=>String(Math.floor(v/60)).padStart(2,'0')+':'+String(Math.floor(v%60)).padStart(2,'0')
export const icons={
 street:'<svg viewBox="0 0 48 48"><path d="M4 43l2-10 11-6v-6l-4-4 1-11 11-4 12 5-4 6 1 6-5 4v5l10 4 5 11H28l-4-9-4 9z"/><path fill="#072431" d="M16 12h17l-2 6H20z"/></svg>',
 root:'<svg viewBox="0 0 48 48"><path d="M24 2 47 24 24 46 1 24zM6 24q18 19 36 0Q24 5 6 24Z" fill-rule="evenodd"/><path d="m24 13 6 11-6 11-6-11z"/></svg>',
 share:'<svg viewBox="0 0 48 48"><path d="M2 32h10v10H2zM36 32h10v10H36zM18 6h12v12H18zM21 32h6v10h-6z"/><path d="M24 12v25M7 37V24h34v13" fill="none" stroke="currentColor" stroke-width="3"/></svg>'}
function entry(p){
 const moves=clean(verb[p.move])+(p.second?' → '+clean(verb[p.second]):'')
 return '<details><summary><time>'+clock(p.t)+'</time>'+(p.role==='root'?'城控':'地面')+'　'+moves+'　'+clean(p.source)+'</summary>'+clean(p.reason)+(p.second&&p.source==='本地执行'?' · 仅后一步由 Qwen 建议':'')+(p.ms?' · '+clean(p.ms)+' ms':'')+'</details>'
}
export function display(mode,{prefs,g,ready,records,report,signed}){
 const toggle=(k,n)=>'<div class="row"><span>'+n+'</span><button data-act="toggle" data-pref="'+k+'" class="toggle" aria-pressed="'+!!prefs[k]+'">'+(prefs[k]?'开':'关')+'</button></div>'
 switch(mode){
 case 'pause':return head('PAUSED   /   '+clock(g.t),'列车已暂停')+
   '<p>你在'+(g.mine?'管理席，零号控制身体。':'地面，零号控制城市。')+'当前终点为<strong>'+port(g.route)+'</strong>。列车抵达分岔口时要通往自由港。</p>'+
   row(button('back','继续　Esc',true),button('how','操作指引'),button('settings','设置'),button('leave','退出本局'))
 case 'leave':return head('DISCONNECT','退出这趟列车？')+'<p>本局未签署的记录将丢失。</p>'+row(back,button('menu','回主菜单',true))
 case 'how':return head('01   /   LAST TRAIN','一具身体，两个意识')+
 '<p>末班车运载着全城的记忆。到达分岔口时，<strong>自由港</strong>是你的胜利，归档塔是零号的胜利。加减速会改变剩余行程的消耗速度。行程条上两枚菱形是中途站，经过时会按当前航向转送街区记忆并切换道岔位置。</p>'+
 '<h3>在地面　·　拿走印记</h3><p>A / D 移动，W 跳上高台，S 落下，空格冲刺。靠近金色印记按住 E 截获管理权，或在上层中央夺权塔按住 E。零号将接管你留下的身体。</p>'+
 '<p>也能直接去发亮的道岔按住 E。手动转轨会让你升任管理员，道岔随即换边并锁定 6 秒。</p>'+
 '<h3>在空中　·　给过去的你授权</h3><p>直接点闸门封路、点加速或减速改变车速。每次下令都会暴露印记，零号也能截获。按 R 可提前让位。</p>'+
 '<p>拖一条线，从<strong>残影板、压力板或监视器</strong>连到道岔、闸门或速度设备。也可以依次点击两端。新接线替换旧线，持续 12 秒，换位不会清除。车速设备启用后需散热 10 秒。</p>'+
 '<p><strong>拖走下方的 SPACE</strong>，地面角色的空格键将改为驱动接入的设备。换回身体后你也会失去冲刺。</p><p>残影板只认影子，压力板只认身体，监视器能看见上下两层。转轨归触发信号的意识。交接前最后 2.5 秒的动作会循环 13 秒，你的脚步仍能替你改轨。</p>'+
 row(back,!g?button('start','进入城市',true):button('resume','继续',true))
 case 'settings':return head('SYSTEM   /   PREFERENCES','系统设置')+
 toggle('audio','声音')+toggle('guide','首次夺权慢镜引导')+toggle('model','本机 Qwen 参与规划')+toggle('motion','雨幕与镜头闪光')+
 '<p>'+(ready?'本机 Qwen 已就绪。每一步仍受实际权限与现场条件约束。':'当前使用本地规划。Windows 完整包可启用 Qwen。')+' 引导和规划设置在下一局生效。</p>'+row(back)
 case 'sign':return head('TERMINAL   /   FREEPORT','列车驶入自由港')+
 '<p>记忆已送达。零号把最后一枚印记留给了你。</p><p><strong>将印记拖给接收者</strong>，或先点击印记再点击接收者。</p>'+
 '<button id="crown" data-act="claim" class="'+(signed?'ready':'')+'">◈　ROOT</button><div class="signers">'+
 button('take',icons.root+'自己保管')+button('share',icons.share+'交给全城')+
 (g.stats.echoes&&g.stats.steals?button('joint',icons.street+'与零号共管'):'')+'</div>'
 case 'result':{
  const r=report,s=r.stats
  return head('FINAL   /   '+(r.ending==='lost'?'ARCHIVE':'FREEPORT'),clean(label[r.ending]))+
   '<p>'+({share:'每一盏灯都有了自己的开关。你再也看不见那只眼睛了。',take:'从这一刻起，城里每一道仰望的目光，都落在你身上。',joint:'两枚签名同时亮起。从此，任何一方都无法独自清除一段记忆。',lost:'列车没有停。归档塔里，多出了一份名为「自由」的只读记录。'})[r.ending]+'</p>'+
   '<p>'+r.districts.map(d=>clean(d.name)+' · '+port(d.route)).join('　/　')+'</p>'+
   '<p><strong>'+clock(r.t)+'</strong>　'+r.swaps+' 次换位　'+s.turns+' 次转轨　'+s.echoes+' 次残影触发</p>'+
   row(button('start','重新出发',true),button('review','复盘'),button('menu','主菜单'))
 }
 case 'log':return head('MEMORY   /   LOCAL','交接记录')+(records.length?records.map((r,i)=>'<button data-act="record" data-i="'+i+'" class="record"><span>'+clean(r.date)+'　'+clean(label[r.ending])+'</span><i>'+clock(r.t)+'　›</i></button>').join(''):'<p>完成一局后，交接、转轨与零号的行动记录会保存在当前浏览器。</p>')+row(back)
 case 'review':return head('TRACE   /   '+clock(report.t),'零号的行动记录')+
  '<p>共 '+report.swaps+' 次换位，'+report.stats.turns+' 次转轨。Qwen 在多个可行行动中作出 '+report.stats.models+' 次选择。箭头后为下一步意图，现场变化可能使它取消。</p>'+
  '<div class="report">'+report.plans.map(entry).join('')+'</div><h3>城市事件</h3><div class="report">'+report.history.map(e=>'<div><time>'+clock(e.t)+'</time>'+clean(e.text)+'</div>').join('')+'</div>'+row(back,button('save','导出 JSON',true))
 }
 return ''
}
