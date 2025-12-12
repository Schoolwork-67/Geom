// main.js — loads wasm pkg (built by wasm-pack), renders canvas, handles input & audio
// Make sure you ran: wasm-pack build --target web --out-dir pkg
import init, { update_player, generate_level_preset } from './pkg/geometry_wasm.js';

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');

let wasmReady = false;
let obstacles = [];
let worldLength = 4000;
let worldOffset = 0;
let speed = 420;
let gravity = 900;
let jump_impulse = 450;

const playerW = 36, playerH = 36;
let player = { x: 180, y: canvas.height - 120 - playerH, vy: 0, alive: true, on_ground: true };

let running = false;
let lastTs = 0;

// simple audio: test pluck (sine) via WebAudio
let audioCtx = null;
function ensureAudio(){
  if(!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  return audioCtx;
}
function playPluck(freq=440, dur=0.2){
  const ctx = ensureAudio();
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = 'sine';
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.001, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  o.connect(g); g.connect(ctx.destination);
  o.start(); o.stop(ctx.currentTime + dur + 0.02);
}

// draw initial
ctx.fillStyle = '#02161b';
ctx.fillRect(0,0,canvas.width,canvas.height);

// init wasm and load initial level
(async () => {
  await init();
  wasmReady = true;
  await loadLevel(document.getElementById('levelSelect').value);
  drawFrame();
})();

async function loadLevel(name){
  if(!wasmReady) return;
  const preset = await generate_level_preset(name);
  // preset = { length, obstacles: [ {x,y,w,h,type} ] }
  obstacles = preset.obstacles.map(o => ({ x:o.x, y:o.y, w:o.w, h:o.h, type: o.r#type || o.type || 'spike' }));
  worldLength = preset.length || 4000;
  if(name === 'Madness'){ speed = 560; gravity = 980; }
  else if(name === 'Timewarp'){ speed = 480; gravity = 920; }
  else if(name === 'Electro'){ speed = 680; gravity = 1040; }
  else { speed = 420; gravity = 900; }
  resetRun();
}

function resetRun(){
  player.x = 180; player.y = canvas.height - 120 - playerH; player.vy = 0; player.alive = true; player.on_ground = true;
  worldOffset = 0; running = false; lastTs = 0;
}

async function step(dt, do_jump=false){
  // call wasm update_player
  const res = await update_player(player.x, player.y, player.vy, playerW, playerH, do_jump, dt, gravity, jump_impulse, obstacles);
  player.x = res.x; player.y = res.y; player.vy = res.vy; player.on_ground = res.on_ground;
  if(!res.alive){ player.alive = false; running = false; }
  worldOffset += speed * dt;
}

function drawFrame(){
  // clear
  ctx.fillStyle = '#02161b';
  ctx.fillRect(0,0,canvas.width,canvas.height);

  // background lines
  ctx.strokeStyle = 'rgba(255,255,255,0.03)';
  for(let i=0;i<20;i++){
    const y = 40 + i*22 + Math.sin((worldOffset/200)+i)*6;
    ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(canvas.width,y); ctx.stroke();
  }

  // ground
  ctx.fillStyle = '#091b1e';
  ctx.fillRect(0, canvas.height - 80, canvas.width, 80);

  // obstacles
  for(const ob of obstacles){
    const sx = ob.x - worldOffset + 200;
    if(sx + ob.w < -200 || sx > canvas.width + 200) continue;
    drawObstacle(ob, sx);
  }

  // player
  ctx.fillStyle = '#ffd166';
  roundRect(ctx, player.x, player.y, playerW, playerH, 8, true);

  requestAnimationFrame(drawFrame);
}

function drawObstacle(ob, sx){
  if(ob.type === 'spike' || ob.type === 'spikeTower'){
    const ground = canvas.height - 80;
    const h = ob.h || 40;
    const w = ob.w || 24;
    ctx.fillStyle = '#ff5c5c';
    ctx.beginPath(); ctx.moveTo(sx, ground); ctx.lineTo(sx + w/2, ground - h); ctx.lineTo(sx + w, ground); ctx.closePath(); ctx.fill();
  } else if(ob.type === 'platform'){
    const y = canvas.height - 120 + (ob.y || 0);
    ctx.fillStyle = '#6ee7b7';
    roundRect(ctx, sx, y, ob.w, ob.h, 6, true);
  } else {
    ctx.fillStyle = '#ff6b6b';
    ctx.fillRect(sx, canvas.height - 80 - ob.h, ob.w, ob.h);
  }
}

function roundRect(ctx, x, y, w, h, r, fill=true){
  ctx.beginPath();
  ctx.moveTo(x+r, y);
  ctx.arcTo(x+w, y, x+w, y+h, r);
  ctx.arcTo(x+w, y+h, x, y+h, r);
  ctx.arcTo(x, y+h, x, y, r);
  ctx.arcTo(x, y, x+w, y, r);
  ctx.closePath();
  if(fill) ctx.fill();
  else ctx.stroke();
}

// Input
let wantJump = false;
window.addEventListener('keydown', async (e) => {
  if(e.code === 'Space' || e.code === 'ArrowUp'){ e.preventDefault(); wantJump = true; if(!audioCtx) ensureAudioOnUserGesture(); playSound(); }
  if(e.key === 'r') { resetRun(); }
});
window.addEventListener('keyup', (e)=> { if(e.code === 'Space' || e.code === 'ArrowUp') wantJump = false; });

canvas.addEventListener('pointerdown', (e)=> { wantJump = true; ensureAudioOnUserGesture(); playSound(); });
canvas.addEventListener('pointerup', (e)=> { wantJump = false; });

document.getElementById('startBtn').addEventListener('click', ()=> { ensureAudioOnUserGesture(); if(!running){ running = true; lastTs = performance.now(); runLoop(); } });
document.getElementById('restartBtn').addEventListener('click', ()=> resetRun());
document.getElementById('levelSelect').addEventListener('change', (ev)=> loadLevel(ev.target.value));

// simple audio context init
let audioCtx = null;
function ensureAudioOnUserGesture(){
  if(audioCtx) return;
  audioCtx = new (window.AudioContext || window.webkitAudioContext)();
}

// tiny click sound to acknowledge audio
function playSound(){
  if(!audioCtx) return;
  const o = audioCtx.createOscillator(); const g = audioCtx.createGain();
  o.type = 'sine'; o.frequency.value = 660;
  g.gain.setValueAtTime(0.001, audioCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.08, audioCtx.currentTime + 0.01);
  g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.12);
  o.connect(g); g.connect(audioCtx.destination);
  o.start(); o.stop(audioCtx.currentTime + 0.14);
}

// game loop uses wasm for physics update
async function runLoop(ts){
  if(!lastTs) lastTs = ts;
  const dt = Math.min((ts - lastTs)/1000, 0.04);
  lastTs = ts;
  if(running && wasmReady){
    // use step with do_jump = wantJump
    await step(dt, wantJump);
    wantJump = false; // only one impulse per input
  }
  if(running) requestAnimationFrame(runLoop);
}

async function step(dt, do_jump=false){
  if(!wasmReady) return;
  const res = await update_player(player.x, player.y, player.vy, playerW, playerH, do_jump, dt, gravity, jump_impulse, obstacles);
  player.x = res.x; player.y = res.y; player.vy = res.vy; player.on_ground = res.on_ground;
  if(!res.alive){ player.alive = false; running = false; }
  worldOffset += speed * dt;
}

// helpers for initial load
// The index.html will call wasm-pack build to produce ./pkg/geometry_wasm.js (see README)
window.wasmReadyFlag = false;
(async function waitWasm(){
  // wait until wasm object is prepared by import (the import runs at top)
  while(!wasmReady){
    await new Promise(r=>setTimeout(r,50));
  }
})();

// load level on select
document.getElementById('levelSelect').value = 'Beginner';

// Expose some debug
window.__GD = { resetRun, loadLevel, step, player, obstacles };
