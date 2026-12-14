'use strict'
const $ = selector => document.querySelector(selector)
const flowers = [
  // 花名、生长秒数、花语、培育配方（花束顺序不限）
  ['白雏菊',12,'藏在心底的喜欢'], ['粉郁金香',18,'初见就心动'],
  ['向日葵',24,'你在的方向有光'], ['蓝绣球',28,'想和你一起看海'],
  ['红玫瑰',32,'今天也喜欢你'], ['薰衣草',35,'想念有了香气'],
  ['橘虞美人',36,'一起去看落日',[0,1,2]], ['粉芍药',40,'春天为你停留',[0,1,4]],
  ['白百合',42,'长长久久的陪伴',[0,3,5]], ['紫鸢尾',46,'等一场好消息',[1,3,5]],
  ['金玫瑰',48,'你是珍贵的日常',[2,4,6]], ['星光花',52,'把星星摘给你',[3,8,9]],
  ['心愿蔷薇',55,'所有愿望都有你',[4,7,10]], ['暮光蝶兰',60,'岁岁朝朝都心动',[5,11,12]]
]
const guests = ['小兔米粒','小熊黄油','松鼠果果']
const requests = [
  '想在早餐桌上放两朵花，等睡懒觉的人醒来。',
  '烤好了蜂蜜蛋糕，就差几朵花装点野餐篮啦。',
  '想给新搬来的邻居送一份见面礼。',
  '今天想给自己送花，没有什么特别的理由。',
  '湖边的长椅空着，想把花留给下一个路过的人。',
  '攒了一冬天的松果，今天想换一捧春天。'
]
const letters = [
  ['一朵花的路程','采摘第一丛花',s=>s.picked>0,'刚才那朵花，从种子到开花，只走了一小段路。\n\n我从「想送你一束花」走到「想给你种一座花园」，也只用了一瞬间。希望你点开它的时候，刚好也笑了一下。'],
  ['留一朵给自己','完成第一份订单',s=>s.orders>0,'你总是记得别人喜欢什么。\n\n所以下次经过花店，记得也指给我看，你最喜欢橱窗里的哪一朵。剩下的事交给我。'],
  ['藏在缎带里','亲手扎一束花',s=>s.made>0,'花店老板问我，卡片上写什么。\n\n我写了满满一张，又觉得卡片太小，只好抽出来，重新写了四个字。\n\n还想见你。'],
  ['一起发呆','在庭院摆上长椅',s=>s.owned.includes(1),'长椅做得有点宽，是因为我偷偷给自己留了一个位置。\n\n你看花，我坐在旁边。什么都不用说，等风把花瓣吹到我们身上。'],
  ['落在屋顶的星星','在星夜里收获星光花',s=>s.wish,'今晚数到第七颗星星的时候，我许了个愿。\n\n想和你有很多很多个，一起出门散步，顺路买点水果，再牵着手回家的晚上。'],
  ['春天不会过期','采摘过全部 14 种花',s=>s.seen.every(Boolean),'十四种花都开过了。最后一朵开的时候，我最想做的事，还是把手机递给你说，快看。\n\n往后要是有哪一天觉得累了，就回这里坐一会儿。你多久不来都没关系。花会等你，我也会。']
]
const decor = [['原野',0],['蔷薇长椅',90],['许愿喷泉',145],['花藤拱门',185],['晴昼',0],['晚霞',100],['星夜',180]]
const paths = {
  plus:'M12 5v14M5 12h14',close:'M5 5l14 14M5 19 19 5',
  sound:'M3 9h4l5-5v16l-5-5H3z M16 8q4 4 0 8 M19 5q7 7 0 14',
  mute:'M3 9h4l5-5v16l-5-5H3z M16 9l6 6m-6 0 6-6',
  lock:'M7 10V7a5 5 0 0 1 10 0v3 M5 10h14v11H5z M12 15v2',
  drop:'M12 2C9 7 5 11 5 15a7 7 0 0 0 14 0c0-4-4-8-7-13Z',
  back:'M15 5l-7 7 7 7',arrow:'M9 5l7 7-7 7'
}
const svg = id => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="${id==='drop'?'currentColor':'none'}" stroke="currentColor" stroke-width="${id==='plus'?3.5:2.4}" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[id]}"/></svg>`
const sprite = (i,type='item')=>`<i class="${type}" aria-hidden="true" style="background-position:${i%4*100/3}% ${Math.floor(i/4)*100/3}%"></i>`
const flower = i=>sprite(i,'plant')
const money = n=>`<span class="money">${sprite(7)}${n}</span>`
const blank = ()=>flowers.map(()=>0)
const storeKey = 'huajian-garden-1'
const initial = {
  coins:80, xp:0, picked:0, orders:0, made:0, want:[0,1], bag:blank(), seen:blank(),
  seeds:[0,1,2,3,4,5], owned:[0,4], prop:0, theme:4, read:[], bouquets:[], sound:true,
  beds:[0,1,3,2,4,5,null,1,'lock'].map((id,i)=>typeof id==='number'
    ? {id, end:i===7?Date.now()+16000:0} : id)
}
let s=initial, canSave=true
try { s=JSON.parse(localStorage.getItem(storeKey)) || initial } catch { canSave=false }
// 新花种只追加到旧图鉴和花篮末尾，保留已经采到的花。
for (const counts of [s.bag,s.seen]) while (counts.length<flowers.length) counts.push(0)
const dialog=$('dialog'), content=$('#content'), toast=$('#toast')
let toastTimer, tipTimer, audio, pickBed=-1, mix=[], wrap=0
const level=()=>1+Math.floor(s.xp/10)
const stock=()=>s.bag.reduce((a,b)=>a+b,0)
const available=i=>s.seeds.includes(i)
const ready=()=>s.want.every(i=>s.bag[i]>0)
const reward=()=>50+5*(s.want[0]+s.want[1])
const emptyBed=()=>s.beds.indexOf(null)
const unread=()=>letters.filter((l,i)=>l[2](s)&&!s.read.includes(i)).length

function notify(text) {
  clearTimeout(toastTimer)
  ;(dialog.open?dialog:document.body).append(toast)
  toast.textContent=text
  toast.classList.add('show')
  toastTimer=setTimeout(()=>toast.classList.remove('show'),2300)
}
function chime(notes=[523,659]) {
  if (!s.sound || !window.AudioContext) return
  try {
    if (!audio) audio=new AudioContext()
    if (audio.state==='suspended') audio.resume()
    notes.forEach((n,i)=>{
      const osc=audio.createOscillator(), gain=audio.createGain(), at=audio.currentTime+i*.085
      osc.frequency.value=n
      gain.gain.setValueAtTime(.001,at)
      gain.gain.exponentialRampToValueAtTime(.065,at+.016)
      gain.gain.exponentialRampToValueAtTime(.0001,at+.65)
      osc.connect(gain).connect(audio.destination)
      osc.start(at)
      osc.stop(at+.68)
    })
  } catch { /* 无音频支持时仍可游玩 */ }
}
function save(message='',xp=0) {
  const prev=level()
  s.xp+=xp
  if (level()>prev) {
    s.coins+=25
    message+=` · Lv.${level()} 奖励 25 金币`
  }
  if (canSave) try { localStorage.setItem(storeKey, JSON.stringify(s)) } catch { canSave=false }
  render()
  if (message) notify(message)
}
function particles(el,html,count=1) {
  const {left,top,width,height}=el.getBoundingClientRect()
  for(let i=0;i<count;i++) {
    const p=document.createElement('b')
    p.className='particle'
    p.innerHTML=html
    p.style.left=left+width/2+'px'
    p.style.top=top+height*.43+'px'
    p.style.setProperty('--dx',count>1?(Math.random()-.5)*110+'px':'0px')
    p.style.animationDelay=i*.05+'s'
    document.body.append(p)
    setTimeout(()=>p.remove(),1700)
  }
}
const plots=s.beds.map((_,i)=>{
  const b=document.createElement('button')
  b.onclick=()=>act(i)
  $('#beds').append(b)
  return b
})
function updateBeds() {
  const now=Date.now()
  s.beds.forEach((p,i)=>{
    const b=plots[i], sec=p && p.end?Math.max(0,Math.ceil((p.end-now)/1000)):0
    const stage=!p?'empty':p==='lock'?'closed':!sec?'ripe':sec<=flowers[p.id][1]*.55?'bud':'young'
    const key=stage+(p && p.id)
    if (key!==b.dataset.key) {
      b.dataset.key=key
      b.className='plot '+stage
      if (!p || p==='lock') {
        b.innerHTML=p?`<span class="locked">${svg('lock')}</span>`:`<span class="plus">${svg('plus')}</span>`
        b.ariaLabel=(p?'扩建':'播种')+'第'+(i+1)+'块花圃'
      } else {
        const id=sec?(stage==='bud'?15:14):p.id
        b.innerHTML=`<span class="flower ${sec?'sprout':''}">${flower(id)}</span>`+
          (sec?`<span class="timer">${svg('drop')}<b></b></span>`:`<i class="shine" style="animation-delay:-${i*.36}s"></i><i class="shine"></i>`)
        b.ariaLabel=(sec?'浇水':'采摘')+' · '+flowers[p.id][0]
      }
    }
    if (sec) b.querySelector('b').textContent=sec+'s'
  })
}
function render() {
  $('#coins b').textContent=s.coins
  $('#level').textContent='Lv.'+level()
  $('#xp').style.width=s.xp%10*10+'%'
  $('#sound').innerHTML=svg(s.sound?'sound':'mute')
  $('#sound').ariaLabel=s.sound?'关闭音效':'开启音效'
  $('#mail').classList.toggle('dot',unread()>0)
  $('#order').innerHTML=`<span class="guest">${sprite(9+s.orders%3)}${ready()?'交付':'订单'}</span>
    <span class="needs">${s.want.map(i=>`<span class="need ${s.bag[i]?'fine':''}">${flower(i)}${s.bag[i]?'✓':'0/1'}</span>`).join('')}</span>`
  $('#order').classList.toggle('done',ready())
  $('#order').ariaLabel='花店订单 · '+s.want.map(i=>flowers[i][0]).join('、')
  $('#bagCount').textContent=stock()||''
  $('#bagCount').hidden=!$('#bagCount').textContent
  $('#ornament').hidden=!s.prop
  $('#ornament').innerHTML=s.prop?sprite(11+s.prop):''
  $('#garden').className=['','sunset','night'][s.theme-4]
  $('#sky').hidden=s.theme!==6
  updateBeds()
  if (!tipTimer) guide()
}
function guide() {
  let t=''
  if (!s.picked) t='花开啦，点花朵采摘吧！'
  else if (s.prop) t=''
  else if (!s.orders && ready()) t='花齐啦，去交订单吧！'
  else if (!s.orders) t='小兔还想要'+flowers[s.want.find(i=>!s.bag[i])][0]+'哦'
  else if (!s.made) t=stock()<3?'再摘一丛就能扎花束啦':'去花艺台试试扎花束吧'
  $('#tip').textContent=t
}
function act(i) {
  const p=s.beds[i]
  if (!p) return seeds(i)
  if (p==='lock') return expand()
  if (Date.now()<p.end) return water([i])
  const {id}=p, first=!s.seen[id], old=unread()
  s.picked++
  s.bag[id]+=2
  s.seen[id]++
  s.beds[i]=null
  if (id===11 && s.theme===6) s.wish=true
  particles(plots[i],flower(id)+' +2')
  chime([523,659,784])
  save(unread()>old?'信箱里多了一封花笺':first?'图鉴点亮了'+flowers[id][0]:'',1)
}
function water(ids) {
  let n=0
  ids.forEach(i=>{
    const p=s.beds[i]
    if (p && p.end>Date.now()) {
      p.end-=10000
      particles(plots[i],svg('drop'),4)
      n++
    }
  })
  if (!n) return notify('没有需要浇水的花苗，点空地播种吧')
  chime([740,988])
  save()
}

function panel(title,html) {
  $('#title').textContent=title
  content.innerHTML=html
  toast.classList.remove('show')
  if (!dialog.open) dialog.showModal()
  content.scrollTop=0
}
const button=(action,label,style='primary',disabled=false)=>`<button class="${style}" data-do="${action}" ${disabled?'disabled':''}>${label}</button>`
const row=(action,img,title,sub='',right=svg('arrow'),disabled=false)=>button(action,
  `${img}<span>${title}<small>${sub}</small></span>${right}`,'row',disabled)
const card=(i,action,sub,locked=false)=>button(action,
  `${flower(i)}<b>${flowers[i][0]}</b><small>${sub}</small>`,'card'+(locked?' dim':''))
const grid=html=>`<div class="grid">${html}</div>`
const back=(action,title)=>button(action,svg('back')+title,'link')
const recipeName=i=>flowers[i][3].map(id=>flowers[id][0]).join(' + ')
const names=ids=>ids.map(i=>flowers[i][0]).join('、')
function profile() {
  const build=document.documentElement.dataset.build
  panel('花笺小筑',`<div class="intro">${sprite(8)}<b>花园等级 Lv.${level()}　·　${s.xp%10} / 10</b>
    <p>采摘 ${s.picked} 次　交付 ${s.orders} 单　花束 ${s.made} 束</p></div>
    ${row('seeds',sprite(0),'点空地播种，点开花的花丛采摘','每次采得 2 朵。浇水加速 10 秒，离开也会长大，花不会枯萎。')}
    ${row('order',sprite(9),'给小动物送花','用订单和花束赚金币，能扩建花圃、装扮庭院。每升一级另得 25 金币。')}
    ${row('bouquet',sprite(2),'把 3 朵花扎成花束','按配方搭配可获得新花种，所有种子都能反复播种。')}
    ${row('mail',sprite(4),'偶尔看看信箱','有几封信，等花开了再给你。')}
    <p class="note">${canSave?(build?'进度保存在本机 · 花园版本 '+build:'进度自动保存在当前浏览器里'):'当前无法保存，关闭后进度会丢失'}</p>`)
}
function seeds(i=emptyBed()) {
  pickBed=i
  panel('种子袋',`<p class="note">${i<0?'花圃满了，先采摘或扩建吧':`选一颗种子，种进第 ${i+1} 块花圃`}</p>
    ${grid(flowers.map(([name,time],id)=>card(id,available(id)?'sow '+id:'info '+id,available(id)?time+' 秒开花':'查看配方',!available(id))).join(''))}`)
}
function sow(id) {
  if (!available(id) || s.beds[pickBed]!==null) return notify('先采摘一丛花，腾出空地吧')
  s.beds[pickBed]={id,end:Date.now()+flowers[id][1]*1000}
  dialog.close()
  chime([392,523])
  save('种下了'+flowers[id][0]+'，浇水可以加速')
}
function expand() {
  panel('扩建花圃',`<div class="intro">${sprite(3)}<b>再开一块地，多种一丛花</b><p>现有 ${money(s.coins)}</p></div>
    ${s.coins>=130?button('buybed','扩建　'+money(130)):button('order','还差 '+(130-s.coins)+' 金币，去接订单')}`)
}
function buybed() {
  if (s.beds[8]!=='lock'||s.coins<130) return
  s.coins-=130
  s.beds[8]=null
  dialog.close()
  chime([523,659,784,1046])
  save('第九块花圃开放啦')
}
function bag() {
  const ids=s.seeds.filter(i=>s.bag[i])
  panel('我的花篮',ids.length?grid(ids.map(i=>card(i,'info '+i,'花材 × '+s.bag[i])).join(''))+
    button('bouquet','去扎花束')+button('order','查看订单','link')
    :`<div class="intro">${sprite(5)}<b>花篮还空着</b><p>点花圃里开好的花，收集花材吧。</p></div>${button('close','回花园')}`)
}
function book() {
  panel('花卉图鉴',`<p class="note">已采摘 ${s.seen.filter(Boolean).length} / 14 种 · 点花看花语与配方</p>`+
    grid(flowers.map((_,i)=>card(i,'info '+i,s.seen[i]?'采摘 '+s.seen[i]+' 次':available(i)?'待采摘':'查看配方',!s.seen[i])).join('')))
}
function info(i) {
  const [name,t,meaning,recipe]=flowers[i]
  panel(name,back('book','图鉴')+`<div class="intro">${flower(i)}<b>${meaning}</b>
    <p>花篮里有 ${s.bag[i]} 朵 · ${t} 秒开花</p></div>`+
    (recipe?`<p class="note">花艺台配方 · 顺序不限</p>${grid(recipe.map(id=>card(id,'info '+id,'已有 '+s.bag[id]+' 朵')).join(''))}`:'')+
    (available(i)?button('plant '+i,emptyBed()>=0?'播种'+name:'回花园腾出空地'):button('bouquet','去花艺台培育')))
}
function plant(i) {
  pickBed=emptyBed()
  if (pickBed<0) return dialog.close()
  sow(i)
}
function order() {
  const n=s.orders, missing=s.want.find(i=>!s.bag[i])
  panel('花店订单',`<div class="intro">${sprite(9+n%3)}<b>${guests[n%3]}</b><p>${requests[n%requests.length]}</p></div>
    ${s.want.map(i=>row('info '+i,flower(i),flowers[i][0],'需要 1 朵',s.bag[i]?'<b class="fine">已备好</b>':'待采摘')).join('')}
    <p class="note">报酬　${money(reward())}　·　2 经验</p>
    ${ready()?button('deliver','交付鲜花'):button('findFlower '+missing,'去收集'+flowers[missing][0])}`)
}
function findFlower(id) {
  const idx=s.beds.findIndex(p=>p && p.id===id)
  if (idx===-1 && emptyBed()>=0) return info(id)
  dialog.close()
  if (idx===-1) return notify('先采摘一丛花，再种下'+flowers[id][0])
  plots[idx].animate([{opacity:1},{opacity:.4},{opacity:1}],{duration:600,iterations:3})
  notify(s.beds[idx].end<=Date.now()?'点闪动的花朵采摘吧':'花还在生长，浇水会更快哦')
}
function deliver() {
  if (!ready()) return
  const gain=reward(), old=unread()
  s.want.forEach(i=>s.bag[i]--)
  s.coins+=gain
  s.orders++
  const n=s.orders
  // 只派发已解锁的花，两个品种始终不同
  const a=(2*n)%s.seeds.length, b=(a+1+n%3)%s.seeds.length
  s.want=[s.seeds[a],s.seeds[b]]
  dialog.close()
  chime([659,784,988,1318])
  particles($('#order'),money(gain))
  save('订单完成，金币 +'+gain+(unread()>old?' · 收到花笺':''),2)
}

const papers=['桃粉','晴蓝','麦黄']
const preview=(ids,tone)=>`<div class="bunch tone${tone}"><div class="cone"></div>
    ${ids.map(id=>flower(id)).join('')}</div>`
const match=()=>flowers.findIndex(f=>f[3] && f[3].every(i=>mix.includes(i)))
const price=()=>30+mix.reduce((n,i)=>n+i,0)
function bouquet() {
  const id=match(), full=mix.length===3
  const ids=s.seeds.filter(i=>s.bag[i]>0)
  const label=id>=0&&!available(id)?'新品种 · '+flowers[id][0]:full?'花艺奖励　'+money(price()):'选 3 朵花，点上方花朵可放回'
  panel('花艺台',`<div class="tabs">${button('recipes','培育配方','link')}${button('gallery','我的花束','link')}</div>
    <div class="arrange">${mix.length?preview(mix,wrap):sprite(2)}
    <div class="colors">${papers.map((p,i)=>button('color '+i,p,'swatch tone'+i+(i===wrap?' chosen':''))).join('')}</div></div>
    <div class="slots">${[0,1,2].map(i=>mix[i]!=null?`<button class="slot" aria-label="放回${flowers[mix[i]][0]}" data-do="remove ${i}">${flower(mix[i])}</button>`:'<span class="slot">＋</span>').join('')}</div>
    <p class="note">${label}</p>
    ${full?button('tie','扎好花束'):ids.length?grid(ids.map(i=>{
      const count=s.bag[i]-mix.filter(n=>n===i).length
      return button('add '+i,flower(i)+`<small>${flowers[i][0]} ×${count}</small>`,'card',!count)
    }).join('')):button('close','回花园采摘')}
    ${!full&&ids.length&&stock()<3?'<p class="note">花材不足 3 朵，再去采一些吧</p>':''}`)
}
function recipes() {
  panel('培育配方',back('bouquet','花艺台')+'<p class="note">把三种花扎成一束，永久解锁新花种</p>'+
    flowers.map(([name,t,m,r],i)=>r?row('recipe '+i,flower(i),name,recipeName(i),available(i)?'已解锁':r.every(id=>s.bag[id])?'<b class="fine">可制作</b>':svg('arrow')):'').join(''))
}
function recipe(i) {
  const ids=flowers[i][3]
  if (!ids.every(id=>s.bag[id])) return info(i)
  mix=[...ids]
  bouquet()
}
function tie() {
  if (mix.length!==3 || mix.some(id=>s.bag[id]<mix.filter(i=>i===id).length)) return
  const id=match(), isNew=id>=0&&!available(id), gain=price()
  if (isNew) s.seeds.push(id)
  mix.forEach(i=>s.bag[i]--)
  s.bouquets.unshift({ids:mix,tone:wrap})
  if (s.bouquets.length>12) s.bouquets.pop()
  s.made++
  s.coins+=gain
  const art=preview(mix,wrap)
  mix=[]
  save('',3)
  chime([523,659,784,1046,1318])
  panel(isNew?'培育成功':'花束完成',art+`<div class="intro">
    ${isNew?flower(id)+`<b>获得花种 · ${flowers[id][0]}</b>`:'<b>第 '+s.made+' 束花，已放入作品集</b>'}
    <p>花艺奖励　${money(gain)}　·　3 经验</p></div>`+
    (isNew?button('info '+id,'查看新花种'):button('gallery','看我的花束'))+button('close','回花园','link'))
}
function gallery() {
  panel('我的花束',back('bouquet','花艺台')+(s.made?'<p class="note">这里珍藏最近的 12 束花</p>'+
    s.bouquets.map(({ids,tone},i)=>`<div class="work">${preview(ids,tone)}<div>第 ${s.made-i} 束 · ${papers[tone]}<small>${names(ids)}</small></div></div>`).join('')
    :'<p class="note">第一束花的位置，给你留好了。</p>'))
}

function styleGarden() {
  panel('庭院装扮',`<p class="note">余额　${money(s.coins)}　·　解锁后可以随时换回</p>`+
    decor.map(([name,cost],i)=>{
      const used=s.prop===i||s.theme===i
      const img=i>=4?`<span class="scenery t${i}"></span>`:i?sprite(11+i):flower(14)
      return row('choose '+i,img,name,'',used?'使用中':s.owned.includes(i)?'换上':money(cost),used)
    }).join(''))
}
function choose(i) {
  const [name,cost]=decor[i]
  if (s.owned.includes(i)) return equip(i)
  panel(name,back('style','庭院装扮')+`<div class="intro">${i<4?sprite(11+i):`<span class="scenery t${i}"></span>`}
    <b>永久解锁 · ${money(cost)}</b><p>现有 ${money(s.coins)}</p></div>`+
    (cost>s.coins?button('order','还差 '+(cost-s.coins)+' 金币，去接订单'):button('equip '+i,'解锁并换上')))
}
function equip(i) {
  const [name,cost]=decor[i]
  if (!s.owned.includes(i)) {
    if (s.coins<cost) return
    s.coins-=cost
    s.owned.push(i)
  }
  if (i<4) s.prop=i
  else s.theme=i
  dialog.close()
  chime([587,740,880])
  save('换上了'+name)
}
function mail() {
  panel('小筑信箱',`<p class="note">已收到 ${letters.filter(l=>l[2](s)).length} / ${letters.length} 封花笺</p>`+
    letters.map(([title,hint,test],i)=>row('read '+i,sprite(4),test(s)?title:'尚未寄出',hint,!test(s)?svg('lock'):s.read.includes(i)?'已读':'<b class="red">新信</b>',!test(s))).join(''))
}
function read(i) {
  const [title,hint,test,body]=letters[i]
  if (!test(s)) return
  if (!s.read.includes(i)) {
    s.read.push(i)
    save()
  }
  chime([523,784,880,784,659])
  panel(title,`<article>${flower([0,1,4,7,11,13][i])}${body}<em>♥</em></article>`+back('mail','回信箱'))
}
// 花园擂台。按本地日期出牌，同一局重试时可以换思路。
const spirits=[
  ['向日葵','日轮','晴光激活时追加 24，否则追加 12','#ffa817'],
  ['虞美人','流火','叠加灼烧，每回合多打 5 点','#ff8b36'],
  ['红玫瑰','绯红突袭','追加 10，对手半血以下追加 35','#ff2857'],
  ['蓝绣球','绣球雨','受击存活时回复 18 点生命','#57dfff'],
  ['白百合','花瓣盾','抵挡本回合 22 点伤害','#88e787'],
  ['紫鸢尾','蝶影','每种激活羁绊追加 9 点伤害','#be95ff'],
  ['星光花','星坠','追加 18 点伤害，无视减伤','#00eee1'],
  ['粉芍药','春回','本回合每种激活羁绊抵挡 10 点','#ff73ab'],
  ['薰衣草','安眠香','本回合对手攻击降低 60%','#bd79ff']
]
const bonds=[
  ['晴光','全队伤害 +25% / 55%'],['甘露','每回合回血 6 / 13'],['星辉','每三回合追加 42 / 90 伤害'],
  ['花火','前两回合伤害 +18 / 40'],['守护','生命 +38 / 80'],['蝶舞','每回合叠加 3 / 7 伤害']
]
const blessings=[
  ['晨曦','晴光人数 +1'],['细雨','甘露人数 +1'],['星愿','星辉人数 +1'],
  ['蜂蜜罐','生命 +45'],['双生花','每三回合伤害翻倍'],['乘胜追击','对手低于半血时伤害翻倍']
]
const rivals=[
  ['小兔米粒','每三回合打出双倍伤害'],['小熊黄油','前两回合减伤一半'],
  ['松鼠果果','每回合攻击增加 4 点'],['熊王黄油','半血后狂暴，攻击增加 18 点']
]
const today=()=>{
  const d=new Date()
  return Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000
}
const traits=id=>[Math.floor(id/3),id%3+3]
function counts({team,gifts}) {
  const n=[0,0,0,0,0,0]
  for(const [id] of team) for(const k of traits(id)) n[k]++
  for(const g of gifts) if(g<3) n[g]++
  return n
}
const newRun=seed=>({seed,round:0,team:[[seed%9,1]],gifts:[]})
const isBoost=r=>r===1||r===4
function draft({round,seed,team,gifts}) {
  let x=Math.imul(seed+round*557,2654435761)
  function draw(ids){
    x=(Math.imul(x,1664525)+1013904223)>>>0
    return ids[Math.floor(x/4294967296*ids.length)]
  }
  const boost=isBoost(round)
  const owned=id=>team.some(t=>t[0]===id)
  const pool=(boost?blessings:spirits).map((_,i)=>i).filter(i=>boost?!gifts.includes(i):!owned(i))
  const picks=[]
  if(!boost) {
    const n=counts({team,gifts})
    picks.push(team.length===4?draw(team.filter(t=>t[1]<3))[0]:draw(pool.filter(i=>traits(i).some(k=>n[k]))))
  }
  while(picks.length<3) picks.push(draw(pool.filter(i=>!picks.includes(i))))
  const k=draw([0,1,2])
  return {boost,picks:picks.slice(k).concat(picks.slice(0,k))}
}
function recruit(run,id,slot=run.team.length) {
  if(isBoost(run.round)) run.gifts.push(id)
  else {
    const same=run.team.find(t=>t[0]===id)
    if(same) same[1]++
    else run.team[slot]=[id,run.round>=5?2:1]
  }
}
const challenger=({round,seed})=>round===7?3:round*(1+seed%2)%3
const opponent=i=>sprite(i===3?10:9+i)
const life=run=>100+([0,0,38,80][counts(run)[4]])+(run.gifts.includes(3)?45:0)
const strength=[13,13,19,23,26,30,34,39], vitality=[90,103,199,283,352,444,550,684]
function duel(run) {
  const {round:r,gifts,team}=run, n=counts(run), rival=challenger(run)
  const bonus=(k,a,b)=>n[k]>=3?b:n[k]===2?a:0
  const active=n.filter(v=>v>=2).length
  const power=team.reduce((v,[,lv])=>v+lv*6,4)
  const max=life(run)
  const target=vitality[r]
  const attack=strength[r]
  const frames=[]
  let hp=max, enemy=target, burn=0
  for(let i=1;hp>0&&enemy>0;i++) {
    const [id,lv]=team[team.length-1-(i-1)%team.length], third=i%3===0
    const half=enemy<=target/2
    if(id===1) burn+=5*lv
    const skill=[n[0]>=2?24:12,0,half?35:10,0,0,active*9,18,0,0][id]*lv
    const shield=id===4?22*lv:id===7?active*10*lv:0
    const stars=third?bonus(2,42,90):0
    let hit=power+skill+burn+stars+bonus(5,3,7)*i+(i<=2?bonus(3,18,40):0)
    hit*=1+bonus(0,.25,.55)
    const double=third&&gifts.includes(4), finish=half&&gifts.includes(5)
    if(double) hit*=2
    if(finish) hit*=2
    if(rival===1&&i<=2&&id!==6) hit/=2
    hit=Math.round(hit)
    enemy=Math.max(0,enemy-hit)
    const counter=attack+(rival===0&&third?attack:rival===2?4*(i-1):rival===3&&enemy<target/2?18:0)
    const loss=enemy===0?0:Math.max(0,counter-shield-(id===8?Math.round(counter*Math.min(1,.6*lv)):0))
    hp=Math.max(0,hp-loss)
    const heal=hp&&enemy?Math.min(max-hp,bonus(1,6,13)+(id===3?18*lv:0)):0
    hp+=heal
    const triggers=[stars&&'星辉',double&&'双生花',finish&&'乘胜追击',i<=2&&n[3]>=2&&'花火']
    frames.push({id,hp,enemy,hit,loss,heal,bonus:triggers.filter(Boolean).join(' + ')})
  }
  return {frames,win:hp>0}
}
const fairy=id=>`<i class="fairy" aria-hidden="true" style="background-position:${id%3*50}% ${Math.floor(id/3)*50}%"></i>`
const star=lv=>'★'.repeat(lv)
const skillText=(id,lv)=>spirits[id][2].replace(/\d+/g,v=>id===8?Math.min(100,v*lv):v*lv)
const isOver=run=>run.lost||run.round===8
let run, incoming
function arenaScreen(html) {
  panel('花园擂台',`<div id="league">${html}</div>`)
}
function battlefield() {
  const r=run.round, boss=challenger(run), hp=life(run)
  const meter=(who,label,value)=>`<div class="meter"><b>${label}</b><span><i id="${who}"></i><strong>${value}</strong></span></div>`
  return `<div class="meadow ${boss===3?'finale':''}">
    <div class="versus">${meter('ours','小猫队',hp)}<b>第 ${r+1} / 8 波</b>${meter('theirs',rivals[boss][0],vitality[r])}</div>
    <div id="ally">${sprite(8)}</div>
    <div id="rival">${boss===3?'<b>首领</b>':''}${opponent(boss)}</div>
    <div class="party">${run.team.map(([id])=>`<div id="actor${id}">${fairy(id)}</div>`).join('')}</div>
    <div id="cast" role="status">对手攻击 ${strength[r]} · ${rivals[boss][1]}</div>
  </div>`
}
function roster() {
  const n=counts(run)
  const units=run.team.map(([id,lv])=>`<span>${spirits[id][0]} <b>${star(lv)}</b></span>`)
  const links=bonds.map(([name],k)=>n[k]?`<span class="bond b${k} ${n[k]>=2?'lit':''}">${name} ${n[k]}</span>`:'')
  return `<div class="roster">${units.join('')}</div>
    <div class="links">${links.join('')}</div>
    <details><summary>羁绊 2 / 3 人生效 · ${run.gifts.map(i=>blessings[i][0]).join('、')||'查看技能'}</summary>
    ${bonds.map(([name,text],i)=>`<div class="${n[i]>=2?'fine':''}"><b>${name}</b>　${text}</div>`).join('')}
    <hr>每波满血开战。小猫攻击 4，每颗星加 6 攻击。小花仙从右往左轮流放技能，同名升星不加羁绊人数。
    ${run.team.map(([id,lv])=>`<div><b>${spirits[id][0]} · ${spirits[id][1]}</b>　${skillText(id,lv)}</div>`).join('')}
    ${run.gifts.map(id=>`<div><b>${blessings[id][0]}</b>　${blessings[id][1]}</div>`).join('')}</details>`
}
function pickCard(id) {
  const same=run.team.find(t=>t[0]===id)
  const lv=same?same[1]+1:run.round>=5?2:1
  const [name,skill]=spirits[id], n=counts(run)
  const tags=traits(id).map(i=>{
    const count=n[i]+(same?0:1)
    return `<span class="b${i} ${count>=2?'lit':''}">${bonds[i][0]}${run.team.length<4?' '+count:''}</span>`
  })
  return button('sign '+id,`${fairy(id)}<b>${name}</b><strong>${same?'升至 ':''}${star(lv)}</strong>
    <span class="tags">${tags.join('')}</span><b>${skill}</b><small>${skillText(id,lv)}</small>`,'pick')
}
function lineup() {
  const {boost,picks}=draft(run)
  const title=boost?'选择一项强化':run.team.length===4?'升星或换一位精灵':'招募一位小花仙'
  const cards=picks.map(i=>boost?button('sign '+i,`${[flower(2),flower(3),flower(11),sprite(10),sprite(2),sprite(11)][i]}<b>${blessings[i][0]}</b><small>${blessings[i][1]}</small>`,'pick'):pickCard(i))
  arenaScreen(battlefield()+roster()+`<div class="pickTitle">${title}</div><div class="draft">${cards.join('')}</div>
    <div class="caption">${run.last||'三选一，自动开战 · 不消耗花园资源'}</div>`)
}
function sign(id) {
  if(!isBoost(run.round)&&run.team.length===4&&!run.team.some(t=>t[0]===id)) {
    incoming=id
    const options=run.team.map(([old,lv],i)=>{
      const team=run.team.slice()
      team[i]=[id,2]
      const n=counts({...run,team})
      const after=bonds.flatMap(([name],k)=>n[k]>=2?[name+n[k]]:[])
      return row('swapIn '+i,fairy(old),'换下'+spirits[old][0]+' '+star(lv),'换后 · '+(after.join(' ')||'无羁绊'))
    })
    arenaScreen(`<div class="entry">${fairy(id)}${spirits[id][0]} ★★ 要换下谁？</div>`+options.join('')+button('lineup','重新选牌','link'))
  } else startFight(id)
}
function results() {
  const won=!run.lost
  arenaScreen(`<div class="podium">${won?sprite(8):opponent(challenger(run))}<h2>${won?'擂台冠军':'止步第 '+(run.round+1)+' 波'}</h2>
    ${run.last}<small>${run.peak||''}</small></div><div class="finalTeam">${run.team.map(([id])=>fairy(id)).join('')}</div>`+roster()+
    button('rematch','原局再战')+button('shuffle','换一批精灵','link')+'<div class="caption">每日首胜 +60 金币 · 明天换新阵容</div>')
}
$('#arena').onclick=()=>{
  run=s.arena
  if(!run||isOver(run)&&run.day!==today()) run=newRun(today())
  if(isOver(run)) results()
  else lineup()
}
function startFight(id,slot) {
  recruit(run,id,slot)
  const {frames,win}=duel(run), r=run.round, boss=challenger(run)
  const reward=win&&r===7&&s.arenaWin!==today()
  if(reward) { s.arenaWin=today(); s.coins+=60 }
  const last=win?`战胜${rivals[boss][0]} · 剩余生命 ${frames[frames.length-1].hp}${reward?' · +60 金币':''}`
    :`${rivals[boss][0]}还剩 ${frames[frames.length-1].enemy} 生命 · ${rivals[boss][1]}`
  // 先保存结算，关掉弹窗或切到后台后也不会丢掉这一波。
  const best=frames.reduce((a,b)=>a.hit>b.hit?a:b)
  const peak=`最高一击 · ${spirits[best.id][1]}${best.bonus?' + '+best.bonus:''} · ${best.hit} 伤害`
  s.arena={...run,day:today(),round:r+Number(win),lost:!win,last,peak}
  save()
  arenaScreen(battlefield()+roster()+'<div id="playby" aria-live="polite">精灵集结中…</div>'+button('advance','跳过动画','link'))
  animateFight(frames)
}
function advance() {
  run=s.arena
  if(isOver(run)) results()
  else lineup()
}
async function animateFight(frames) {
  const field=$('.meadow'), ally=$('#ally'), foe=$('#rival'), max=life(run), target=vitality[run.round]
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
  const live=()=>dialog.open&&field.isConnected
  function number(el,text,color) {
    const b=document.createElement('strong')
    b.textContent=text
    b.style.color=color
    el.append(b)
    setTimeout(()=>b.remove(),900)
  }
  function bar(sel,hp,full) {
    $(sel).style.width=hp/full*100+'%'
    $(sel).nextElementSibling.textContent=hp
  }
  if(matchMedia('(prefers-reduced-motion: reduce)').matches) {
    await wait(750)
    if(live()) advance()
    return
  }
  await wait(360)
  for(const [i,f] of frames.entries()) {
    if(!live()) return
    const {id,hp,enemy,hit,loss,heal,bonus}=f
    const [name,skill,,color]=spirits[id], actor=$('#actor'+id)
    const dx=foe.offsetLeft+foe.offsetWidth/2-actor.offsetLeft-actor.parentElement.offsetLeft-actor.offsetWidth/2
    const cast=$('#cast')
    cast.textContent=name+' · '+skill+(bonus?' ✦ '+bonus:'')
    cast.style.color=color
    const move=['translateY(-28px) rotate(18deg)','rotate(360deg)',`translate(${dx-24}px,-10px) rotate(25deg)`,'translateY(-16px) scale(1.35)','scale(1.55)','translate(24px,-25px) rotate(-22deg)','translateY(-38px)','translateY(-20px) rotate(30deg)','rotate(-25deg) scale(1.3)'][id]
    actor.style.zIndex=3
    actor.firstElementChild.animate({transform:['none',move,'none']},650).onfinish=()=>actor.style.zIndex=''
    ally.animate({transform:['none','translateX(15px)','none']},450)
    const guard=[3,4,7].includes(id)
    const center=guard?ally:foe
    const ring=document.createElement('span')
    ring.className='aura'
    ring.style.color=color
    center.append(ring)
    ring.animate({transform:['scale(.3)','scale(1.3)','scale(1.55)'],opacity:[0,1,0]},{duration:520,delay:120}).onfinish=()=>ring.remove()
    for(let k=0;k<9;k++) {
      const p=document.createElement('i'), a=k*2*Math.PI/9
      p.className='spell'
      p.textContent='✹✦❀♦✧❧★✿☾'[id]
      p.ariaHidden='true'
      p.style.color=color
      actor.append(p)
      const x=guard?ally.offsetLeft+ally.offsetWidth/2-actor.parentElement.offsetLeft-actor.offsetLeft-actor.offsetWidth/2:dx
      const y=center.offsetTop+center.offsetHeight/2-actor.parentElement.offsetTop-actor.offsetTop-actor.offsetHeight/2
      const from=id===6?dx+55:id===3?x+Math.cos(a)*64:0
      const startY=id===6||id===3?-95:-12
      const spread=guard?30:8
      p.animate({transform:[`translate(${from}px,${startY}px) scale(.3)`,`translate(${x+Math.cos(a)*spread}px,${y+Math.sin(a)*spread}px)`,`translate(${x+Math.cos(a)*47}px,${y+Math.sin(a)*47}px) rotate(80deg)`],opacity:[.9,1,0]},{duration:680,delay:k*15}).onfinish=()=>p.remove()
    }
    await wait(365)
    if(!live()) return
    bar('#theirs',enemy,target)
    number(foe,'−'+hit,'#ffdf68')
    foe.animate({transform:['none','translateX(9px) rotate(10deg)','none'],filter:['none','brightness(2)','none']},260)
    $('#playby').textContent=`第 ${i+1} 回合 · 造成 ${hit} 伤害`
    chime([523+id*28,784+id*18])
    await wait(280)
    if(!live()) return
    if(enemy) {
      const lunge=['translate(-65%,-35%)','translateX(-65%) scale(1.15)','translateX(-80%) rotate(-23deg)','translateX(-95%) scale(1.25)']
      foe.animate({transform:['none',lunge[challenger(run)],'none']},330)
      if(loss) ally.animate({transform:['none','translateX(-8px) rotate(-15deg)','none']},{duration:230,delay:110})
      bar('#ours',hp,max)
      number(ally,loss?'−'+loss:'格挡','#ffc2b1')
      if(heal) number(actor,'+'+heal,'#a2ff80')
      $('#playby').textContent+=` · 承伤 ${loss}${heal?' · 回复 '+heal:''}`
    }
    if(!hp||!enemy) {
      cast.textContent=enemy?'惜败 · 调整阵容再战':'胜利 · 剩余生命 '+hp
      cast.style.color='white'
      chime(enemy?[470,330]:[659,784,988,1318])
    }
    await wait(!hp||!enemy?1120:460)
  }
  if(live()) advance()
}

const actions={
  sign,lineup,advance,swapIn:i=>startFight(incoming,i),
  rematch:()=>{run=newRun(run.seed);lineup()},
  shuffle:()=>{run=newRun(Math.floor(Math.random()*1000000));lineup()},
  close:()=>dialog.close(),seeds,sow,buybed,info,plant,book,order,deliver,findFlower,mail,read,
  bouquet,recipes,recipe,tie,gallery,style:styleGarden,choose,equip,
  add:i=>{ if (mix.length<3 && s.bag[i]>mix.filter(id=>id===i).length) mix.push(i); bouquet() },
  remove:i=>{ mix.splice(i,1); bouquet() },
  color:i=>{ wrap=i; bouquet() }
}
content.onclick=e=>{
  const b=e.target.closest('button')
  if (!b || b.disabled) return
  const [name,id]=b.dataset.do.split(' ')
  actions[name](id===undefined?undefined:+id)
}
$('#close').innerHTML=svg('close')
$('#close').onclick=actions.close
dialog.onclick=e=>{ if (e.target===dialog) dialog.close() }
dialog.onclose=()=>{ mix=[] }
$('#profile').onclick=$('#coins').onclick=profile
$('#mail').onclick=mail
$('#order').onclick=order
$('#water').onclick=()=>water(plots.map((_,i)=>i))
$('#sound').onclick=()=>{
  s.sound=!s.sound
  chime()
  save(s.sound?'已开启音效':'已关闭音效')
}
function petalHeart() {
  if ($('.love')||matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const scale=Math.min($('#garden').offsetWidth/65,8)
  for(let i=0;i<42;i++) {
    const a=i*Math.PI/21
    const x=16*Math.sin(a)**3, y=13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a)
    const p=document.createElement('i')
    p.className='love'
    p.style.cssText=`--x:${x*scale-6}px;--y:${(-y-10)*scale}px;--angle:${a}rad;animation-delay:${i*9}ms`
    p.onanimationend=()=>p.remove()
    $('#effects').append(p)
  }
}
$('#ornament').onclick=()=>{
  petalHeart()
  notify(['','留一个位置，等你一起看花。','许个愿吧，小猫会替你保密。','想和你牵着手，从花下走过。'][s.prop])
  chime([587,740,880])
}
let pats=0
$('#kitten').onclick=()=>{
  const tips=['浇水一次，快长十秒！','试试白雏菊、郁金香和向日葵','喵，信箱里有秘密哦','今天也最喜欢你啦']
  $('#tip').textContent=tips[pats++%tips.length]
  chime([880,1108])
  if (pats%4===0) petalHeart()
  else particles($('#kitten'),'♥',3)
  clearTimeout(tipTimer)
  tipTimer=setTimeout(()=>{ tipTimer=null; guide() },3200)
}
;[['种子',0,()=>seeds()],['花篮',5,bag],['花艺',2,()=>{mix=[];bouquet()}],['图鉴',1,book],['装扮',3,styleGarden]].forEach(([label,id,fn])=>{
  const b=document.createElement('button')
  b.innerHTML=sprite(id)+label+(id===5?'<small id="bagCount"></small>':'')
  b.onclick=fn
  $('nav').append(b)
})
for (let i=0;i<36;i++) {
  const star=document.createElement('i')
  star.style.cssText=`top:${Math.random()*98}%;left:${Math.random()*100}%;animation-delay:-${Math.random()*3}s`
  $('#sky').append(star)
  if (i<12) {
    const leaf=document.createElement('i')
    leaf.className='petal'
    leaf.style.cssText=`left:${Math.random()*105}%;animation-delay:-${Math.random()*19}s;animation-duration:${10+Math.random()*11}s`
    $('#effects').append(leaf)
  }
}
// 启动新版时先读取并显示已有进度，玩家操作后再写回。
if (s===initial) save()
else render()
$('#launch').remove()
if (!canSave) notify('当前无法存档，关闭后会丢失进度')
setInterval(updateBeds,500)
document.addEventListener('visibilitychange',updateBeds)
