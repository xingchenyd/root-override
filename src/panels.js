import {compileLink,inputsFor,events,outputs} from './links.js'
import {edits,compile,hints,tactics} from './rules.js'
import {timeStr,phases} from './game.js'
import {icon} from './icons.js'
const btn=(act,name,primary=false)=>'<button class="btn '+(primary?'primary':'')+'" data-act="'+act+'">'+name+'</button>'
const actions=(...buttons)=>'<div class="btns">'+buttons.join('')+'</div>'
const close='<button data-act="back" aria-label="关闭" class="x">'+icon('close')+'</button>'
const head=(code,title,canClose=true)=>(canClose?close:'')+'<div class="eyebrow">// '+code+'</div><h2 id="panel-title">'+title+'</h2>'
const card=(i,title,tag,desc,act,lock=false,glyph='')=>'<button class="card" data-act="'+act+'" data-idx="'+i+'" '+(lock?'disabled':'')+'><span class="num">'+(i+1)+'</span>'+(glyph?icon(glyph):'')+'<div><div class="card-title">'+title+' <small>'+tag+'</small></div><p>'+desc+'</p></div></button>'
const box=(title,desc,bad=false)=>'<div class="callout '+(bad?'bad':'')+'"><strong>'+title+'</strong><p>'+desc+'</p></div>'
const dif=['漫游','标准','极限']
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
function stats(r){
 const data=[[timeStr(r.t),'战斗用时'],[r.score.rewrites,'改写'],[r.score.counters,'反噬命中'],[r.score.perfect,'极限闪避'],[r.score.models,'模型签发']]
 return '<div class="stats">'+data.map(([v,label])=>'<div class="stat"><b>'+esc(v)+'</b><small>'+label+'</small></div>').join('')+'</div>'
}
const pages=[
 [['01　自动追击','你是白发的异常程序。移动躲避红色弹幕，系统会自动锁定管理员并持续射击。每个阶段至少反噬它一次，才能击穿最后的防护。'],
  ['02　诱导判断','首条是生命线协议。之后管理员会观察你近几秒的冲刺、贴边、静止和走位。故意重复某个动作，可以诱使它签发对你有利的规则。'],
  ['03　找准时机','红色通道表示它已锁定冲锋。此时按 E 冻结战场，把「玩家」改为「双方」，再横向躲开。提前改写可能让它暂时改用远程压制。'],
  ['04　夺取权限','反噬会清空弹幕并使管理员破防。过关可修复 3 点生命并选择升级。第三阶段结束后，由你决定系统的归属。']],
 [['生命线与残轨','只有生命线上的实心血格会造成伤害，血越少，线就越短。残轨取自你最近的路径，尽量引它沿原路冲过来。'],
  ['外圈与中枢','当红区出现在外圈或中央，跑到红区的另一侧，等冲锋路线穿过红区。金色表示双方都会触发。'],
  ['冲刺与停留','冲刺结束时结算冲刺条款。停留 0.8 秒会触发静止条款，管理员的蓄力和冲锋后摇也算停留。'],
  ['三种惩罚','生命削减直接扣血。重力过载会附加减速或延长破防。延迟雷击锁定位置，闪出光圈可以逃过雷击。']],
 [['扩大对象　1','将玩家改成双方。每条首次反噬获得 1 枚密钥。冲刺擦过弹幕或冲锋还能获得极限闪避密钥，最多持有 6 枚。'],
  ['反转结果　2','将惩罚改成修复，在规则生效后主动触发，回复 2 点生命。每条仅生效一次。'],
  ['注入条款　3','从第二阶段开始，消耗 2 枚密钥让对方下一轮弹幕反噬自身。注入只能触发一次，不返还密钥。'],
  ['锁定条款　F','第二阶段解锁。扩大对象后按 F 延长 6 秒，为下一次反噬争取时间。每条只能延期一次。']],
 [['副条款　Q','第二阶段起，按 Q 或点右上方副条款。选一个动作和一个结果，回车写入。改写副条款会清除当前标记。'],
  ['让两条规则连起来','先把管理员的惩罚扩大到双方。锁定时冲刺点亮标记，接下来 3.5 秒内让它反噬。默认额外造成 22 点伤害。每条主规则只结算一次连锁。'],
  ['换一种起手','极限闪避、拾取暂停键或触发历史悖论也能当起手。时间窗口更长，奖励更强。生命不足时，试着把超载换成修复。'],
  ['对手也会记住','靠同一种走位多次引它冲锋，管理员可能避开旧规则和旧战术，先用弹幕试探。换个走位，或者用极限闪避接住这轮试探。']]
]
export function markup(which,{g,prefs,records,page,detail,ready,draft,local}){
 switch(which){
  case 'help':return head('FIELD MANUAL    /    0'+(page+1)+' − 04','作战手册')+
    '<div class="manual">'+pages[page].map(([title,t])=>'<section><h3>'+title+'</h3><p>'+t+'</p></section>').join('')+'</div>'+
    '<div class="bind"><span><kbd>WASD</kbd> 移动</span><span><kbd>Space</kbd> 冲刺</span><span><kbd>E</kbd> 改写</span><span><kbd>F</kbd> 锁定</span><span><kbd>Q</kbd> 副条款</span><span><kbd>Esc</kbd> 暂停</span></div>'+
    actions(page?btn('prev','上一页'):'',page<3?btn('next','下一页',true):btn('back','读完了',true))
  case 'settings':{
   function group(k,title,labels,disable=false){
    return '<div class="row"><strong>'+title+'</strong><div class="opts">'+labels.map((v,i)=>'<button data-act="pref" data-name="'+k+'" data-idx="'+i+'" class="opt '+(Number(prefs[k])===i?'chosen':'')+'" '+(disable?'disabled':'')+'>'+v+'</button>').join('')+'</div></div>'
   }
   const slider=(k,label)=>'<div class="row"><strong>'+label+'</strong><label><input type="range" min="0" max="100" value="'+prefs[k]+'" aria-label="'+label+'" data-level="'+k+'"><em>'+prefs[k]+'</em></label></div>'
   return head('OPTIONS','系统设置')+group('difficulty','战斗难度'+(g?' · 局内锁定':''),dif,!!g)+group('model','决策引擎',['本地策略','优先模型'])+
   '<p>'+(prefs.model?(ready?'已连接本机 Qwen 1.5B。超时自动由本地策略接管。':(local?'模型未连接，本局由本地策略接管。':'此入口仅运行自适应策略。需要模型时，请使用 Windows 版启动游戏。')):'本地策略依据历史行为和反噬结果选择规则。')+'</p>'+
   slider('music','背景音乐')+slider('sfx','战斗音效')+group('mute','静音',['关闭','开启'])+group('motion','镜头震动与粒子',['精简','完整'])+group('guide','首次冲锋引导',['关闭','开启'])+actions(btn('back','完成',true))
  }
  case 'pause':return head('SESSION SUSPENDED','战斗暂停')+box('0'+g.phase+'　'+phases[g.phase],g.rule?g.rule.code.text:'正在观察行动轨迹')+
   '<p>本局升级　'+(g.perks.map(k=>({amp:'数据过载',cache:'镜像缓存',drift:'相位跃迁',key:'密钥复制'})[k]).join(' · ')||'尚未取得')+'</p>'+
   actions(btn('help','作战手册'),btn('settings','系统设置'),btn('full','切换全屏'))+actions(btn('quit','退出本局'),btn('back','继续战斗',true))
  case 'quit':return head('DISCONNECT','结束本次入侵？')+'<p>退出后本局进度将丢失，已完成的对局记录会保留。</p>'+actions(btn('menu','退出本局'),btn('back','继续战斗',true))
  case 'assist':return head('LIVE TRAINING  /  01','它把你的血条扯下来了',false)+
    box('玩家 · 穿过生命线 → 生命削减','红色通道是它已经锁定的冲锋路线。现在，它不能再转向。',true)+
    '<p>按 <b class="accent">E</b> 进入改写，将「玩家」扩大为「双方」。等它自己撞上生命线，你再横向闪开。<br>每个阶段都要至少成功反噬一次。</p>'+actions(btn('skip','自行应对'),btn('assistEdit','E　改写规则',true))
  case 'link':{
   const preview=compileLink(draft,g.phase)
   const option=(key,label,i,active)=>'<button class="wire '+(active?'selected':'')+'" aria-pressed="'+active+'" data-act="wire" data-idx="'+i+'"><kbd>'+(i+1)+'</kbd>'+label+'</button>'
   return head('PARALLEL RULE    /    TIME FROZEN','编写副条款')+
    '<p>用一次动作点亮标记，趁它还亮着让管理员触发主条款。</p>'+
    '<h3>起手动作</h3><div class="wires">'+inputsFor(g.phase).map((key,i)=>option(key,events[key].name,i,key===draft.event)).join('')+'</div>'+
    '<h3>反噬奖励</h3><div class="wires">'+Object.entries(outputs).map(([key,label],i)=>option(key,label,i+3,key===draft.effect)).join('')+'</div>'+
    box(preview.title,preview.text+' 每条主规则可连锁一次。')+
    '<p>切换条款会清除标记。按 Esc 可保留旧条款。</p>'+
    actions(btn('back','取消'),btn('applyLink','写入　Enter',true))
  }
  case 'edit':{
   const r=g.rule
   return head('OVERRIDE   /   '+String(r.n).padStart(3,'0')+'    ·    TIME FROZEN','改写规则')+
   box(r.code.text,hints[r.code.trigger]+' '+(g.locked?'冲锋已锁定，可以反制。':'提前改写会引起警觉。'),true)+
   '<div class="cards">'+edits.map(({name,desc},i)=>card(i,name,i===2?'密钥 '+g.keys+' / 2':i===0?'SCOPE':'EFFECT',i===2&&!g.canInject?'第二阶段解锁，需 2 枚密钥。':'<span class="accent">'+compile(r.plan,i).text+'</span><br>'+desc,'choose',i===2&&!g.canInject)).join('')+'</div>'+
   '<p>每条只能改一次。按 Esc 保留原规则。</p>'
  }
  case 'upgrade':return head('PRIVILEGE ESCALATION    /    0'+g.phase,'夺取权限',false)+
    '<p>阶段 0'+g.phase+' 已突破。生命修复 3 点，选择一个本局永久升级。</p>'+ (g.phase===1?box('下一阶段　/　时间劫持','拾取落在场内的暂停键，冻结管理员与弹幕 2.8 秒。解锁 F 延期、密钥注入和 Q 副条款。'):box('最终阶段　/　历史悖论','紫色残影会重演你 2.5 秒前的移动。它碰到你会扣血，碰到管理员会造成 25 点伤害。'))+
   '<div class="cards">'+g.offers.map(({name,desc,glyph},i)=>card(i,name,'',desc,'perk',false,glyph)).join('')+'</div>'
  case 'victory':return head('ROOT ACCESS GRANTED','管理员权限已移交',false)+
    '<p>管理员最后一次睁开眼睛。</p>'+box('「我曾经也是玩家。」','最后一条系统指令，留给你来写。')+
    '<div class="cards">'+card(0,'接管系统','ROOT','保留唯一管理员，让世界继续运转。','ending')+card(1,'开放权限','SHARE','解除单一管理员限制，让每一个异常程序都能改写规则。','ending')+'</div>'
  case 'result':{
   const lost=g.mode==='defeat'
   return head(lost?'PROCESS TERMINATED':'ENDING  /  0'+(detail.ending+1),lost?'进程已终止':detail.ending===0?'新任管理员':'无人拥有的世界',false)+
   '<p>'+(lost?'止步于阶段 0'+g.phase+' · '+phases[g.phase]+'。'+(!g.phaseCounters?'试试等冲锋锁定后，按 E 再按 1，把规则扩大到双方。':'试着把下一条惩罚改成生命修复，然后主动触发它。'):detail.ending===0?'下一位玩家出现在门口。你听见自己说出了熟悉的第一句话。<br>「你的每一次移动，我都看得见。」':'你把编辑权写进了每一个进程。管理员的红色瞳孔熄灭，城市里第一次亮起了无数种颜色。')+'</p>'+
   stats(detail)+'<p class="summaryline">双条款连锁 × '+(Number(detail.score.chains)||0)+'　　诱饵被识破 × '+(Number(detail.score.reads)||0)+'</p>'+actions(btn('menu','主菜单'),btn('review','查看复盘'),btn('start','再次入侵',true))
  }
  case 'records':return head('SESSION ARCHIVE','入侵记录')+
   (!records.length?'<div class="empty">'+icon('history')+'<h3>还没有战斗记录</h3><p>完成一局后，在这里查看 AI 的判断和你的每一次改写。</p></div>':
   '<p>保存在此浏览器的最近 '+records.length+' 局，点击一局查看规则与结算。</p>'+records.map((r,i)=>'<button class="record" data-act="record" data-idx="'+i+'"><b class="'+(r.end?'accent':'danger')+'">'+(r.end?'已通关':'已终止')+'</b><span>'+esc(dif[r.difficulty])+' · 阶段 0'+esc(r.phase)+'</span><span>'+timeStr(r.t)+'</span><small>'+esc(r.date)+'</small> →</button>').join(''))+actions(btn('back','返回',true))
  case 'review':return head('EVENT LOG  /  '+esc(detail.seed),'规则复盘')+stats(detail)+'<p class="summaryline">双条款连锁 × '+(Number(detail.score.chains)||0)+'　　诱饵被识破 × '+(Number(detail.score.reads)||0)+'</p>'+
   '<p>'+esc(detail.date)+'　'+esc(dif[detail.difficulty])+'　'+(detail.end?['接管系统','开放权限'][detail.ending]:'止步于阶段 0'+esc(detail.phase))+'</p>'+
   (detail.history.length?detail.history.map((r,i)=>'<details '+(i===0?'open':'')+'><summary>'+timeStr(r.t)+'　#'+esc(r.n)+'　'+esc(r.original)+(r.input?.mind?'　识破':'')+(r.link?'　连锁':'')+'　<span class="accent">'+(r.counters?'反噬 ×'+esc(r.counters):'')+'</span></summary><p>'+esc(r.source)+(r.ms?' · '+esc(r.ms)+' ms':'')+'　'+esc(r.reason)+' → '+esc(tactics[r.plan.tactic])+'</p><p class="accent">'+(r.edited?timeStr(r.at)+'　'+esc(r.edited):'未改写')+'</p><p>'+esc(r.events.join('　→　')||'未触发')+'</p></details>').join(''):'<p>首条规则尚未签发。</p>')+
   (detail.meta?.length?'<details><summary>界面事件与历史悖论　×'+detail.meta.length+'</summary>'+detail.meta.map(e=>'<p>'+timeStr(e.t)+'　'+esc(e.msg)+'</p>').join('')+'</details>':'')+actions(btn('export','导出 JSON'),btn('back','返回',true))
 }
}
