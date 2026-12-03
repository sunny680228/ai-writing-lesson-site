const tabs=[...document.querySelectorAll('[role="tab"]')];
const panels=[...document.querySelectorAll('[role="tabpanel"]')];
function activateTab(id,push=true){
  if(!document.getElementById(id)) id='home';
  tabs.forEach(tab=>{const active=tab.dataset.tab===id;tab.setAttribute('aria-selected',String(active));tab.tabIndex=active?0:-1});
  panels.forEach(panel=>{const active=panel.id===id;panel.hidden=!active;panel.classList.toggle('is-active',active)});
  if(push) history.replaceState(null,'',`#${id}`);
  window.scrollTo({top:0,behavior:'smooth'});
}
tabs.forEach((tab,index)=>{tab.addEventListener('click',()=>activateTab(tab.dataset.tab));tab.addEventListener('keydown',event=>{if(!['ArrowLeft','ArrowRight'].includes(event.key))return;event.preventDefault();const next=(index+(event.key==='ArrowRight'?1:-1)+tabs.length)%tabs.length;tabs[next].focus();activateTab(tabs[next].dataset.tab)})});
document.querySelectorAll('[data-go]').forEach(button=>button.addEventListener('click',()=>activateTab(button.dataset.go)));
window.addEventListener('hashchange',()=>activateTab(location.hash.slice(1),false));
activateTab(location.hash.slice(1)||'home',false);

const slideData=[...document.querySelectorAll('.slide-gallery figure')].map((figure,index)=>({src:figure.querySelector('img').src,alt:figure.querySelector('img').alt,caption:figure.querySelector('figcaption').textContent,page:index+12}));
const modal=document.getElementById('slideModal');const modalImage=document.getElementById('modalImage');const modalCaption=document.getElementById('modalCaption');let currentSlide=0;
function openSlide(page){currentSlide=Math.max(0,Math.min(slideData.length-1,page-12));const data=slideData[currentSlide];modalImage.src=data.src;modalImage.alt=data.alt;modalCaption.textContent=data.caption;modal.showModal()}
document.querySelectorAll('[data-slide]').forEach(button=>button.addEventListener('click',()=>openSlide(Number(button.dataset.slide))));
document.querySelector('.modal-close').addEventListener('click',()=>modal.close());document.querySelector('.modal-arrow.prev').addEventListener('click',()=>openSlide(slideData[(currentSlide-1+slideData.length)%slideData.length].page));document.querySelector('.modal-arrow.next').addEventListener('click',()=>openSlide(slideData[(currentSlide+1)%slideData.length].page));modal.addEventListener('click',event=>{if(event.target===modal)modal.close()});

function setupFloatingTool(root,toggle,panel){const close=panel.querySelector('.panel-close');function setOpen(open){root.classList.toggle('is-collapsed',!open);toggle.setAttribute('aria-expanded',String(open))}toggle.addEventListener('click',()=>setOpen(root.classList.contains('is-collapsed')));close.addEventListener('click',()=>setOpen(false));let drag=null;panel.querySelector('.drag-handle').addEventListener('pointerdown',event=>{if(event.target.closest('button,input'))return;drag={x:event.clientX,y:event.clientY,left:panel.offsetLeft,top:panel.offsetTop};event.currentTarget.setPointerCapture(event.pointerId)});panel.querySelector('.drag-handle').addEventListener('pointermove',event=>{if(!drag)return;const left=Math.max(0,Math.min(innerWidth-panel.offsetWidth,drag.left+event.clientX-drag.x));const top=Math.max(64,Math.min(innerHeight-panel.offsetHeight,drag.top+event.clientY-drag.y));panel.style.left=`${left}px`;panel.style.right='auto';panel.style.top=`${top}px`});panel.querySelector('.drag-handle').addEventListener('pointerup',()=>drag=null);return setOpen}
const annotationRoot=document.getElementById('annotationTool');const annotationSetOpen=setupFloatingTool(annotationRoot,document.getElementById('annotationToggle'),document.getElementById('annotationPanel'));
let mode = 'browse';
document.getElementById('jump-mooncake-prep').addEventListener('click', () => {
  activateTab('toolbox');
  requestAnimationFrame(() => {
    const heading = document.getElementById('mooncake-prep');
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ block: 'center' });
  });
});
function bindPromptCopy(name) {
  document.getElementById(`copy-${name}`).addEventListener('click', async () => {
  const prompt = document.getElementById(`${name}-prompt`);
  const status = document.getElementById(`copy-${name}-status`);
  try {
    await navigator.clipboard.writeText(prompt.textContent);
    status.textContent = '已複製';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(prompt);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    status.textContent = document.execCommand('copy') ? '已複製' : '已選取提示詞，可手動複製。';
  }
  });
}
bindPromptCopy('mooncake');
bindPromptCopy('structure');
const quickAnnotation = document.getElementById('annotationQuick');
quickAnnotation.addEventListener('click', () => {
  const next = mode === 'browse' ? 'draw' : 'browse';
  document.querySelector(`.modes [data-mode="${next}"]`).click();
});
let color = '#f4d35e';
let size = 18;
const annotationLayers = new Map();

for (const panel of panels) {
  const canvas = document.createElement('canvas');
  canvas.className = 'page-annotation';
  canvas.setAttribute('aria-hidden', 'true');
  panel.append(canvas);
  annotationLayers.set(panel, canvas);
  const ctx = canvas.getContext('2d');
  let pointer = null;
  let last;

  new ResizeObserver(() => {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height || (width === canvas.width && height === canvas.height)) return;
    const previous = document.createElement('canvas');
    previous.width = canvas.width;
    previous.height = canvas.height;
    previous.getContext('2d').drawImage(canvas, 0, 0);
    canvas.width = width;
    canvas.height = height;
    ctx.drawImage(previous, 0, 0);
  }).observe(panel);

  function stroke(event) {
    const rect = canvas.getBoundingClientRect();
    const point = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    const erasing = mode === 'erase';
    ctx.globalCompositeOperation = erasing ? 'destination-out' : 'source-over';
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = erasing ? size * 1.6 : size;
    ctx.lineCap = 'round';
    ctx.beginPath();
    if (last) {
      ctx.moveTo(last.x, last.y);
      ctx.lineTo(point.x, point.y);
      ctx.stroke();
    } else {
      ctx.arc(point.x, point.y, ctx.lineWidth / 2, 0, 2 * Math.PI);
      ctx.fill();
    }
    last = point;
  }
  canvas.addEventListener('pointerdown', event => {
    if (pointer !== null || event.button !== 0) return;
    pointer = event.pointerId;
    canvas.setPointerCapture(pointer);
    last = null;
    stroke(event);
  });
  canvas.addEventListener('pointermove', event => {
    if (event.pointerId === pointer) stroke(event);
  });
  canvas.addEventListener('lostpointercapture', () => { pointer = null; });
}

for (const button of document.querySelectorAll('.modes button')) {
  button.addEventListener('click', () => {
    mode = button.dataset.mode;
    quickAnnotation.textContent = mode === 'browse' ? '啟用畫筆' : '切回瀏覽';
    quickAnnotation.setAttribute('aria-pressed', String(mode !== 'browse'));
    document.getElementById('main').dataset.annotationMode = mode;
    document.querySelectorAll('.modes button').forEach(control => {
      control.classList.toggle('is-active', control === button);
    });
  });
}
for (const button of document.querySelectorAll('.colors button')) {
  button.addEventListener('click', () => {
    color = button.dataset.color;
    document.querySelectorAll('.colors button').forEach(control => {
      control.classList.toggle('is-active', control === button);
    });
  });
}
document.getElementById('brushSize').addEventListener('input', event => {
  size = Number(event.target.value);
});
document.getElementById('clearCanvas').addEventListener('click', () => {
  const canvas = annotationLayers.get(panels.find(panel => !panel.hidden));
  if (canvas) canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
});

const timerRoot=document.getElementById('timerTool');const timerPanel=document.getElementById('timerPanel');setupFloatingTool(timerRoot,document.getElementById('timerToggle'),timerPanel);const minutesInput=document.getElementById('timerMinutes');const secondsInput=document.getElementById('timerSeconds');const display=document.getElementById('timerDisplay');const startButton=document.getElementById('timerStart');let remaining=300,interval=null,soundOn=true,scale=1,colorIndex=0;const timerColors=['#dce7df','#d9e2ea','#e7dfe9','#eadfda'];
function readInputs(){return Math.max(0,Number(minutesInput.value||0)*60+Number(secondsInput.value||0))}function renderTime(){const duration=readInputs(); const fraction=duration ? Math.min(1, remaining/duration) : 0; timerPanel.style.setProperty('--remaining-angle', `${fraction*360}deg`);const min=Math.floor(remaining/60);const sec=remaining%60;display.textContent=`${String(min).padStart(2,'0')}:${String(sec).padStart(2,'0')}`;timerPanel.classList.toggle('warning',remaining<=10)}function beep(long=false){if(!soundOn)return;try{const audio=new AudioContext();const osc=audio.createOscillator();const gain=audio.createGain();osc.frequency.value=long?520:760;gain.gain.setValueAtTime(.12,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+(long?.6:.12));osc.connect(gain).connect(audio.destination);osc.start();osc.stop(audio.currentTime+(long?.6:.12))}catch{}}
function stopTimer(){clearInterval(interval);interval=null;startButton.textContent=remaining>0?'繼續':'開始'}startButton.addEventListener('click',()=>{if(interval){stopTimer();return}if(remaining<=0)remaining=readInputs();startButton.textContent='暫停';interval=setInterval(()=>{remaining=Math.max(0,remaining-1);renderTime();if(remaining<=10&&remaining>0)beep();if(remaining===0){beep(true);stopTimer()}},1000)});document.getElementById('timerReset').addEventListener('click',()=>{clearInterval(interval);interval=null;remaining=readInputs();startButton.textContent='開始';renderTime()});[minutesInput,secondsInput].forEach(input=>input.addEventListener('change',()=>{if(!interval){remaining=readInputs();renderTime()}}));document.getElementById('timerSound').addEventListener('click',event=>{soundOn=!soundOn;event.currentTarget.setAttribute('aria-pressed',String(soundOn));event.currentTarget.textContent=`聲音：${soundOn?'開':'關'}`});document.getElementById('timerColor').addEventListener('click',()=>{colorIndex=(colorIndex+1)%timerColors.length;timerPanel.style.background=timerColors[colorIndex]});function setScale(next){scale=Math.max(.75,Math.min(1.35,next));timerPanel.style.setProperty('--timer-scale',scale)}document.getElementById('timerSmaller').addEventListener('click',()=>setScale(scale-.1));document.getElementById('timerLarger').addEventListener('click',()=>setScale(scale+.1));document.getElementById('timerFullscreen').addEventListener('click',()=>{if(!document.fullscreenElement)timerRoot.requestFullscreen?.();else document.exitFullscreen?.()});renderTime();
