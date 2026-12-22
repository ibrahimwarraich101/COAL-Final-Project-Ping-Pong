const $ = id => document.getElementById(id);
const court = document.querySelector('canvas');
const ctx = court.getContext('2d');
const W = court.width, H = court.height;
const background = document.createElement('canvas');
background.width = W;
background.height = H;
const sky = background.getContext('2d');

// Paint the static landscape once, keeping the playing surface high contrast.
const gradient = sky.createLinearGradient(0,0,0,H);
gradient.addColorStop(0,'#100e27');
gradient.addColorStop(.75,'#462160');
gradient.addColorStop(1,'#151127');
sky.fillStyle = gradient;
sky.fillRect(0,0,W,H);
for(let i=0;i<140;i++){
  sky.fillStyle = i%3 ? '#cec1ff66' : '#ffffff99';
  sky.fillRect((i*367)%W,(i*i*31)%320,2,2);
}
sky.save();
sky.beginPath();
sky.arc(480,320,105,0,Math.PI*2);
sky.clip();
for(let y=215;y<370;y+=13){
  sky.fillStyle = `hsl(${32-(y-215)*.46} 86% 63% / .52)`;
  sky.fillRect(370,y,220,12-(y-215)/18);
}
sky.restore();
for(let layer=0;layer<2;layer++){
  sky.beginPath();
  sky.moveTo(0,H);
  for(let x=0;x<=W;x+=6){
    const y=330+layer*38-Math.abs(x-480)*.19+26*Math.sin(x*.018+layer*4)+12*Math.cos(x*.05+layer);
    sky.lineTo(x,Math.round(y/5)*5);
    sky.lineTo(x+6,Math.round(y/5)*5);
  }
  sky.lineTo(W,H);
  sky.fillStyle=layer?'#161129':'#30204d';
  sky.fill();
  sky.strokeStyle='#8053b9';
  sky.stroke();
}
sky.fillStyle='#151028';
sky.fillRect(0,374,W,76);
sky.strokeStyle='#7144a580';
sky.beginPath();
for(let x=-1600;x<2600;x+=130){
  sky.moveTo(480+(x-480)*.26,374);
  sky.lineTo(x,H);
}
for(const y of [374,380,390,404,425,449]){
  sky.moveTo(0,y);
  sky.lineTo(W,y);
}
sky.stroke();
sky.fillStyle='#ffffff46';
for(let y=0;y<H;y+=24) sky.fillRect(478,y,4,12);

const keys = new Set(), pointers = new Map();
const paddles = [225,225], scores = [0,0];
let solo=true, state, ball, delay, last;
const clamp = (n,min,max) => Math.max(min,Math.min(max,n));
function serve(direction){
  ball={x:480,y:225,vx:direction*410,vy:(Math.random()>.5?1:-1)*(100+Math.random()*130)};
  delay=.65;
}
function setState(next, message){
  state=next;
  $('status').textContent=message;
  $('play').textContent={ready:'▶ Start match',playing:'Ⅱ Pause',paused:'▶ Resume',over:'▶ Play again'}[next];
  keys.clear();
  pointers.clear();
  last=performance.now();
  draw();
}
function reset(){
  scores.fill(0);
  paddles.fill(225);
  $('left').textContent=$('right').textContent='0';
  serve(Math.random()>.5?1:-1);
  setState('ready','Ready to play');
}
function toggle(){
  if(state==='over') reset();
  if(state==='playing') setState('paused','Match paused');
  else setState('playing','Match in progress');
}
function mode(cpu){
  if(solo!==cpu){
    solo=cpu;
    $('solo').setAttribute('aria-pressed',solo);
    $('duo').setAttribute('aria-pressed',!solo);
    $('opponent').textContent=solo?'CPU':'Player 2';
    $('second').hidden=solo;
    $('hint').textContent=solo?'Drag on court to move':'Drag on your side';
    reset();
  }
}
$('solo').onclick=()=>mode(true);
$('duo').onclick=()=>mode(false);
$('second').hidden=true;
$('play').onclick=toggle;
$('reset').onclick=reset;
window.addEventListener('keydown',e=>{
  if(e.code==='Space' && e.target.tagName!=='BUTTON'){
    e.preventDefault();
    if(!e.repeat) toggle();
  }
  if(['KeyW','KeyS','ArrowUp','ArrowDown'].includes(e.code)){
    e.preventDefault();
    keys.add(e.code);
  }
});
window.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',()=>{if(state==='playing') setState('paused','Match paused')});
function drag(e){
  const rect=court.getBoundingClientRect();
  const side=pointers.get(e.pointerId);
  if(side!==undefined) paddles[side]=clamp((e.clientY-rect.top)*H/rect.height,44,H-44);
}
court.onpointerdown=e=>{
  if(state!=='playing') return;
  court.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,solo||e.offsetX<court.clientWidth/2?0:1);
  drag(e);
};
court.onpointermove=drag;
court.onlostpointercapture=e=>pointers.delete(e.pointerId);

function step(dt){
  const arrows=Number(keys.has('ArrowDown'))-Number(keys.has('ArrowUp'));
  const ws=Number(keys.has('KeyS'))-Number(keys.has('KeyW'));
  paddles[0]=clamp(paddles[0]+(ws||(solo?arrows:0))*550*dt,44,H-44);
  const target=ball.vx>0?ball.y:225;
  const move=solo?clamp(target-paddles[1],-300*dt,300*dt):arrows*550*dt;
  paddles[1]=clamp(paddles[1]+move,44,H-44);
  if(delay>0){delay-=dt;return}
  const oldX=ball.x;
  ball.x+=ball.vx*dt;
  ball.y+=ball.vy*dt;
  if(ball.y<10||ball.y>H-10){
    ball.y=clamp(ball.y,10,H-10);
    ball.vy*=-1;
  }
  const side=ball.vx<0?0:1;
  const face=side?W-52:52;
  const offset=ball.y-paddles[side];
  if((side ? oldX < face && ball.x >= face : oldX > face && ball.x <= face) && Math.abs(offset)<=53){
    ball.x=face;
    const angle=offset/53*1.02;
    const speed=Math.min(880,Math.hypot(ball.vx,ball.vy)*1.065);
    ball.vx=(side?-1:1)*Math.cos(angle)*speed;
    ball.vy=Math.sin(angle)*speed;
  }
  if(ball.x < -10 || ball.x > W+10){
    const winner=ball.x<0?1:0;
    $(winner?'right':'left').textContent=++scores[winner];
    serve(winner? -1:1);
    if(scores[winner]===7) setState('over',(winner?$('opponent').textContent:'Player 1')+' wins!');
  }
}
function draw(){
  ctx.drawImage(background,0,0);
  ctx.shadowBlur=16;
  for(let i=0;i<2;i++){
    ctx.fillStyle=ctx.shadowColor=i?'#ff7188':'#baff59';
    ctx.fillRect(i?W-42:28,paddles[i]-44,14,88);
  }
  ctx.fillStyle=ctx.shadowColor='white';
  ctx.beginPath();
  ctx.arc(ball.x,ball.y,10,0,Math.PI*2);
  ctx.fill();
  ctx.shadowBlur=0;
}
function frame(time){
  if(state==='playing'){
    let remaining=Math.min(.05,(time-last)/1000);
    while(remaining>0 && state==='playing'){
      const dt=Math.min(remaining,1/120);
      step(dt);
      remaining-=dt;
    }
    draw();
  }
  last=time;
  requestAnimationFrame(frame);
}
reset();
requestAnimationFrame(frame);
