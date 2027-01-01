'use strict'
const slider = document.querySelector('#bend')
const frames = slider.dataset.frames.split(',')
const model = document.querySelector('#pose')
function setPose() {
  const n = slider.valueAsNumber
  model.src = 'media/' + frames[n] + '.webp'
  slider.style.setProperty('--progress',(100*n/(frames.length-1))+'%')
  const description = n === 0 ? 'Straight' : n === frames.length - 1 ? 'Curved' : 'Pose ' + (n+1)
  model.alt = 'CAD view of the Y4 aircraft with its arm ' + (n===0 ? 'straight.' : 'bending upward, pose '+(n+1)+' of '+frames.length+'.')
  slider.setAttribute('aria-valuetext', description)
}
// Start fetching the other CAD poses on approach; the initial image remains
// a normal, directly visible figure even without scripting or WebGL.
function warmPoses(){
  for (const frame of frames) {
    const image=new Image()
    image.src='media/'+frame+'.webp'
  }
  slider.removeEventListener('pointerenter',warmPoses)
  slider.removeEventListener('focus',warmPoses)
}
slider.addEventListener('pointerenter',warmPoses)
slider.addEventListener('focus',warmPoses)
// Step through the pre-rendered CAD poses only on request.
const posePlay = document.querySelector('#pose-play')
let timer, direction=-1
function animatePose(active){
  clearInterval(timer)
  posePlay.setAttribute('aria-pressed',String(active))
  posePlay.title=active?'Pause arm motion':'Play arm motion'
  posePlay.querySelector('use').setAttribute('href',active?'#pause':'#play')
  if(!active)return
  warmPoses()
  clips.forEach(video=>video.pause())
  timer=setInterval(()=>{
    if(slider.valueAsNumber===0)direction=1
    if(slider.valueAsNumber===frames.length-1)direction=-1
    slider.valueAsNumber+=direction
    setPose()
  },115)
}
posePlay.addEventListener('click',()=>animatePose(posePlay.getAttribute('aria-pressed')!=='true'))
slider.addEventListener('input',()=>{animatePose(false);setPose()})
slider.addEventListener('pointerdown',()=>animatePose(false))
document.addEventListener('visibilitychange',()=>{if(document.hidden)animatePose(false)})
if('IntersectionObserver' in window){
  new IntersectionObserver(([entry])=>{if(!entry.isIntersecting)animatePose(false)}).observe(model)
}
setPose()

// Independent stills ordered by extension. No shared clock or distance scale.
const reachSlider=document.querySelector('#reach-stage')
const tongue=document.querySelector('#tongue-frame')
const arm=document.querySelector('#arm-frame')
const tongueLabel=document.querySelector('.tongue-label')
const gripperLabel=document.querySelector('.gripper-label')
const reachCompare=document.querySelectorAll('.reach-compare')
// Gripper light centers in the 960 × 540 bench crop. The tongue label
// identifies the visible shaft, never an estimated tip inside the liquid.
const stages=[
  [573,269,null,'The bill is separated from the nectar reservoir by a small gap.'],
  [441,296,null,'The tongue begins to emerge from the bill.'],
  [366,330,60,'The tongue is visible in the gap between the bill and the reservoir.'],
  [285,352,57,'The tongue reaches the opening in the nectar reservoir.'],
  [198,305,56,'The tongue extends into the reservoir.'],
  [99,256,55,'The tongue extends left from the bill into the nectar reservoir.']
]
function showReach(){
  const i=reachSlider.valueAsNumber
  const [x,y,at,description]=stages[i]
  tongue.src='media/tongue-'+i+'.webp'
  tongue.alt=description
  arm.src='media/arm-'+i+'.webp'
  arm.alt='Bench test, stage '+(i+1)+' of '+stages.length+'. '+(i===0?'The gripper is close to the drum.':'The arm extends to the left of the airframe.')
  tongueLabel.hidden=at===null
  if(at!==null)tongueLabel.style.setProperty('--x',at+'%')
  gripperLabel.style.setProperty('--x',Math.max(12,x/9.6)+'%')
  gripperLabel.style.setProperty('--y',(y/5.4+5)+'%')
  reachSlider.style.setProperty('--progress',(i*100/(stages.length-1))+'%')
  reachSlider.setAttribute('aria-valuetext',(i+1)+' of '+stages.length+'. '+description)
  for(const button of reachCompare){
    const subject=button.closest('.tongue-photo')?'tongue':'arm'
    button.setAttribute('aria-label','Show '+(i===0?'longer':'shorter')+' extension. Compare via '+subject+' close-up.')
  }
}
for(const button of reachCompare)button.addEventListener('click',()=>{
  reachSlider.valueAsNumber=reachSlider.valueAsNumber===0?stages.length-1:0
  showReach()
})
reachSlider.addEventListener('input',showReach)
for(const [id,value] of [['reach-short',0],['reach-long',stages.length-1]]){
  document.getElementById(id).addEventListener('click',()=>{
    reachSlider.valueAsNumber=value
    showReach()
  })
}
showReach()
document.querySelector('#inspiration').classList.add('interactive-reach')
window.addEventListener('pageshow',showReach)
function preloadReach(){
  for(let i=0;i<stages.length;i++)for(const subject of ['tongue','arm']){
    const image=new Image()
    image.src='media/'+subject+'-'+i+'.webp'
  }
}
if('IntersectionObserver' in window){
  const preload=new IntersectionObserver(([entry])=>{
    if(!entry.isIntersecting)return
    preload.disconnect()
    preloadReach()
  },{rootMargin:'600px'})
  preload.observe(reachSlider)
}else preloadReach()

const clips = [...document.querySelectorAll('video')]
const statusLine = document.querySelector('#status')
let activeCue = null
const offlineClips = new WeakMap()
// A static host can return the whole MP4 instead of a seekable byte range.
// Fall back to a local blob only when native seeking demonstrably failed.
async function seekToCue(video, time) {
  const task={video}
  activeCue=task
  video.currentTime=time
  await video.play()
  if (activeCue!==task || video.paused || video.seeking || video.currentTime>=time-.4) return
  if (video.seekable.length && video.seekable.end(video.seekable.length-1)>=time) {
    video.currentTime=time
    return
  }
  if (!/^https?:/.test(video.currentSrc)) return
  video.pause()
  statusLine.textContent='Loading the clip for frame seeking…'
  if (!offlineClips.has(video)) {
    const request=fetch(video.currentSrc,{mode:'same-origin'}).then(response=>{
      if(!response.ok || !response.headers.get('Content-Type')?.includes('video/')) throw new Error('Clip unavailable')
      return response.blob()
    }).then(blob=>URL.createObjectURL(blob)).catch(error=>{offlineClips.delete(video);throw error})
    offlineClips.set(video,request)
  }
  const url=await offlineClips.get(video)
  if(activeCue!==task)return
  video.src=url
  video.currentTime=time
  await video.play()
}
for (const video of clips) {
  video.addEventListener('play',()=>{
    if(activeCue?.video!==video)activeCue=null
    animatePose(false)
    clips.filter(other=>other!==video).forEach(other=>other.pause())
    statusLine.textContent = ''
  })
  video.addEventListener('error',()=>{
    statusLine.textContent = 'This video could not load. Try reloading the page.'
  })
}
document.querySelectorAll('button[data-time]').forEach(button=>{
  button.addEventListener('click',async ()=>{
    const video = document.getElementById(button.dataset.for)
    try { await seekToCue(video, Number(button.dataset.time)) }
    catch (error) {
      if (error.name !== 'AbortError') statusLine.textContent='Use the video controls to start playback.'
    }
  })
})

// Chapter feedback follows native seeking as well as chapter clicks.
for(const player of clips){
  const cues=[...document.querySelectorAll('button[data-for="'+player.id+'"]')]
  if(!cues.length)continue
  const updateCue=()=>{
    const current=cues.filter(b=>player.currentTime>=Number(b.dataset.time)-.05).at(-1)
    for(const cue of cues){
      if(cue===current && !player.ended)cue.setAttribute('aria-current','step')
      else cue.removeAttribute('aria-current')
    }
  }
  player.addEventListener('timeupdate',updateCue)
  player.addEventListener('ended',updateCue)
}
for(const link of document.querySelectorAll('[data-start]')){
  link.addEventListener('click',event=>{
    if(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)return
    const player=document.getElementById(link.dataset.start)
    seekToCue(player,0).catch(error=>{
      if(error.name!=='AbortError')statusLine.textContent='Use the player to start the flight.'
    })
  })
}

// The iframe keeps its own renderer and motion state. On small screens the
// expanded panel needs extra space below the assembly.
const viewer = document.querySelector('#model iframe')
window.addEventListener('message',event=>{
  if(event.source !== viewer.contentWindow || event.data?.type !== 'skysipper-controls') return
  // Local file frames have opaque origins. The exact frame check above still applies.
  if(location.protocol!=='file:' && event.origin!==location.origin) return
  if(typeof event.data.expanded!=='boolean') return
  viewer.parentElement.classList.toggle('with-controls',event.data.expanded)
})

// The tests were recorded separately. Do not splice them into a single apparent run.
function chooseRecording(id,play=true) {
  for(const key of ['deploy','retract']){
    const selected=key===id
    const player=document.getElementById(key)
    const control=document.getElementById('play-'+key)
    control.setAttribute('aria-pressed',String(selected))
    document.getElementById(key+'-view').hidden=!selected
    if(!selected)player.pause()
    else if(play){
      player.currentTime=0
      player.play().catch(()=>{statusLine.textContent='Use the player to start this recording.'})
    }
  }
}
chooseRecording('deploy',false)
for(const key of ['deploy','retract']) document.getElementById('play-'+key).addEventListener('click',()=>chooseRecording(key))

const cases=JSON.parse(document.querySelector('#ws-data').textContent)
const deployment=document.querySelector('#ws-deploy')
const pitch=document.querySelector('#ws-pitch')
const figure=document.querySelector('#ws-image')
const explanations=[
  'Only the three segments bend. Length and pitch stay fixed.',
  'Retraction brings the tip closer to the pitch axis.',
  'Pitch extends vertical reach at a fixed arm length.',
  'Deployment adds reach near the base. Pitch extends it above and below the aircraft.'
]
const settings=['bending alone','bending and deployment','bending and base pitch','bending, deployment and base pitch']
// A/B/C/D each have a separate measured occupancy mask. D is not the union of B and C.
function updateWorkspace(){
  const index=Number(deployment.checked)+2*Number(pitch.checked)
  const state=cases[index]
  figure.src=state.image
  figure.alt='Arm-tip workspace with '+settings[index]+'. '+explanations[index]
  document.querySelector('#ws-volume').value=state.volume.toFixed(3)
  document.querySelector('#ws-gain').textContent=index?'+'+state.gain.toFixed(1)+'% vs. bending only':'Baseline'
  document.querySelector('#ws-length').textContent=deployment.checked?'0–500 mm':'Fixed at 500 mm'
  document.querySelector('#ws-angle').textContent=pitch.checked?'−90° to +90°':'Fixed at 0°'
  document.querySelector('#ws-detail').textContent=explanations[index]
  document.querySelector('#extra-key').hidden=!index
}
for(const input of [deployment,pitch]) input.addEventListener('change',updateWorkspace)
window.addEventListener('pageshow',updateWorkspace)
updateWorkspace()
// Preload the alternative cases only once the section approaches the viewport.
if('IntersectionObserver' in window){
  const observer=new IntersectionObserver(([entry])=>{
    if(!entry.isIntersecting)return
    observer.disconnect()
    for(const {image} of cases){const img=new Image();img.src=image}
  },{rootMargin:'360px'})
  observer.observe(figure)
}

// Each contact has a native player and a usable fallback without JavaScript.
const stage=document.querySelector('.contact-stage')
const entries=[...document.querySelectorAll('[data-contact]')]
const rates=[...document.querySelectorAll('#compliance [data-speed]')]
let selected, rate=1
function reflectRate(){
  rate=selected.playbackRate
  for(const button of rates){
    button.setAttribute('aria-controls',selected.id)
    button.setAttribute('aria-pressed',String(Number(button.dataset.speed)===rate))
  }
}
function playSelected(){
  activeCue=null
  selected.defaultPlaybackRate=selected.playbackRate=rate
  reflectRate()
  selected.play().catch(error=>{
    if(error.name!=='AbortError')statusLine.textContent='Use the player to start this clip.'
  })
}
function selectContact(id,play){
  selected=document.getElementById(id)
  for(const item of entries){
    const current=item.dataset.contact===id
    const video=document.getElementById(item.dataset.contact)
    item.setAttribute('aria-pressed',String(current))
    video.closest('article').hidden=!current
    if(!current)video.pause()
  }
  if(play){
    selected.currentTime=0
    playSelected()
    // On phones the lower choices may be off screen from the player.
    const bounds=selected.getBoundingClientRect()
    if(bounds.top<bar.offsetHeight || bounds.bottom>innerHeight){
      stage.scrollIntoView({block:'start',behavior:'instant'})
    }
  }else reflectRate()
}
for(const item of entries){
  const player=document.getElementById(item.dataset.contact)
  item.addEventListener('click',()=>selectContact(player.id,true))
  player.addEventListener('ratechange',()=>{if(selected===player)reflectRate()})
}
for(const button of rates)button.addEventListener('click',()=>{
  rate=Number(button.dataset.speed)
  if(selected.ended)selected.currentTime=0
  playSelected()
})
selectContact(entries[0].dataset.contact,false)
document.querySelector('.contact-gallery').classList.add('ready')

// Copy only the paper text, excluding the heading and interface labels.
const copyButton=document.querySelector('#copy-abstract')
const abstract=document.querySelector('#abstract-text')
const copyResult=document.querySelector('#copy-result')
const copyLabel=copyButton.querySelector('span')
const abstractToggle=document.querySelector('#abstract-toggle')
const abstractSection=document.querySelector('#abstract')
function displayAbstract(expanded){
  abstract.classList.toggle('collapsed',!expanded)
  abstractToggle.setAttribute('aria-expanded',String(expanded))
  abstractToggle.querySelector('span').textContent=expanded?'Show less':'Read more'
}
abstractToggle.addEventListener('click',()=>{
  const expand=abstractToggle.getAttribute('aria-expanded')!=='true'
  const outside=abstractSection.getBoundingClientRect().top<bar.offsetHeight
  displayAbstract(expand)
  if(outside || (expand && abstract.getBoundingClientRect().bottom>innerHeight)){
    abstractSection.scrollIntoView({block:'start',behavior:'instant'})
  }
  queueLocation()
})
displayAbstract(false)
abstractToggle.hidden=false
let clearCopy
copyButton.hidden=false
copyButton.addEventListener('click',async()=>{
  const text=[...abstract.querySelectorAll('p')].map(p=>p.textContent).join('\n\n')
  clearTimeout(clearCopy)
  try{
    await navigator.clipboard.writeText(text)
    copyLabel.textContent='Copied'
    copyResult.textContent='Abstract copied.'
  }catch{
    // A local file or a browser without clipboard permission can still select text.
    displayAbstract(true)
    const range=document.createRange()
    range.selectNodeContents(abstract)
    const selection=window.getSelection()
    selection.removeAllRanges()
    selection.addRange(range)
    copyLabel.textContent='Selected'
    copyResult.textContent='Abstract selected. Use your device’s Copy command.'
  }
  clearCopy=setTimeout(()=>{copyLabel.textContent='Copy';copyResult.textContent=''},3000)
})

// Keep the active section in sync with manual scrolling and deep links.
const bar=document.querySelector('.topbar')
const links=[...bar.querySelectorAll('nav a')]
const sections=links.map(link=>document.querySelector(link.hash))
const toggle=document.querySelector('#nav-toggle')
const toggleText=toggle.querySelector('span')
const mobileNav=matchMedia('(max-width:740px)')
function setMenu(open){
  toggle.setAttribute('aria-expanded',String(open))
}
function closeMenu(){
  if(toggle.getAttribute('aria-expanded')==='true')setMenu(false)
}
toggle.addEventListener('click',()=>setMenu(toggle.getAttribute('aria-expanded')!=='true'))
document.addEventListener('keydown',event=>{
  if(event.key==='Escape' && toggle.getAttribute('aria-expanded')==='true'){
    closeMenu()
    toggle.focus({preventScroll:true})
  }
})
document.addEventListener('click',event=>{if(!bar.contains(event.target))closeMenu()})
document.addEventListener('focusin',event=>{if(!bar.contains(event.target))closeMenu()})
mobileNav.addEventListener('change',closeMenu)
window.addEventListener('hashchange',closeMenu)
bar.classList.add('menu-ready')
let pending=false
let activeIndex
function syncLocation(){
  pending=false
  const marker=bar.offsetHeight+Math.min(160,innerHeight*.25)
  let index=sections.findLastIndex(section=>section.getBoundingClientRect().top<=marker)
  if(scrollY+innerHeight>=document.documentElement.scrollHeight-2)index=sections.length-1
  if(index===activeIndex)return
  activeIndex=index
  const label=index<0?'Sections':links[index].textContent.trim()
  toggleText.textContent=label
  toggle.setAttribute('aria-label',index<0?'Sections':'Sections, current section '+label)
  links.forEach((link,i)=>{
    if(i===index)link.setAttribute('aria-current','location')
    else link.removeAttribute('aria-current')
  })
}
function queueLocation(){
  if(!pending)requestAnimationFrame(syncLocation)
  pending=true
}
window.addEventListener('scroll',queueLocation,{passive:true})
window.addEventListener('resize',queueLocation)
window.addEventListener('pageshow',queueLocation)
for(const link of bar.querySelectorAll('a')){
  link.addEventListener('click',()=>{
    closeMenu()
    activeCue=null
    clips.forEach(v=>v.pause())
    animatePose(false)
    statusLine.textContent=''
  })
}
syncLocation()
