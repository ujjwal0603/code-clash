import { readFileSync, writeFileSync } from 'node:fs'
const frames = [
  [
    'home',
    'Start a room',
    'Choose Python, C++ or Java for Bug Hunt. Enter your nickname and copy the invitation to a friend. For a local game, paste it into a private window.',
  ],
  [
    'mobile',
    'Beat the clock',
    'When both players are ready, a shared countdown reveals the same bug. Choose a patch before your opponent. You get one answer and 90 seconds.',
  ],
  [
    'win',
    'Compare results',
    'The server locks the first correct patch and sends the result to both screens. See why the patch worked. A mutual rematch starts another puzzle.',
  ],
  [
    'cpp',
    'Write a solution in C++',
    'This test room shows a ten-minute Code Duel. Read the examples and edit the starter. The two players may use different languages.',
  ],
  [
    'java',
    'Meet the Java opponent',
    'The second player gets the same problem. Each player has five sample runs and three final attempts. The earlier correct submission wins, even when grading finishes out of order.',
  ],
  [
    'rating',
    'Explore the ladder',
    'A verified player starts at 1200. Equal opponents gain or lose 12 points in a decisive game. Open Explore Elo on the home page to try different ratings and wait times.',
  ],
].map(([id, title, text]) => ({
  id,
  title,
  text,
  src: 'data:image/png;base64,' + readFileSync('test-results/' + id + '.png').toString('base64'),
}))
writeFileSync(
  'CodeClash-Tour.html',
  `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>CodeClash · Game tour</title>
<style>*{box-sizing:border-box}body{background:#171725;color:#fff9e7;font-family:system-ui;margin:0}main{width:min(1440px,94%);margin:0 auto;padding:3vh 0}header,nav,section{display:flex;justify-content:space-between;align-items:center;gap:12px}header{margin-bottom:3vh}header b{font-size:25px;letter-spacing:-1px}span{color:#ff8356}aside{width:26%;padding:1rem}small{font:bold 13px monospace;color:#ffdf69}h1{font-size:clamp(32px,3.5vw,54px);letter-spacing:-.055em;line-height:1.05;margin:20px 0}p{line-height:1.55}figure{width:72%;margin:0;display:flex;justify-content:center;align-items:center;height:82vh;background:#333255;border-radius:16px;padding:12px}img{max-height:100%;max-width:100%;border-radius:10px}button{font:inherit;font-weight:700;padding:12px 15px;border:2px solid #10101c;border-radius:9px;color:#191923;background:#fff9e7;cursor:pointer}#next{background:#ff7848}button:disabled{opacity:.45}nav{justify-content:flex-start;margin-top:26px}#note{font-size:13px;color:#d5d0e6}.dots{display:flex;gap:7px}.dots button{border-radius:20px;background:#9894af;padding:0;width:16px;height:16px}.dots button.active{width:33px;background:#ffde5c}@media(max-width:800px){section{flex-direction:column}aside,figure{width:100%;padding:8px}aside{display:flex;flex-direction:column}figure{height:auto;min-height:240px}img{max-height:72vh}header b{font-size:20px}h1{margin:8px 0}p,nav{margin:6px 0}header{margin-bottom:10px}.dots{gap:2px}}</style></head>
<body><main><header><b><span>&lt;&gt;</span> CodeClash</b><div class="dots"></div></header><section><aside aria-live="polite"><small></small><h1></h1><p id="copy"></p><p id="note"></p><nav><button id="prev">← Back</button><button id="next">Next →</button></nav></aside><figure><img></figure></section></main>
<script>const frames=${JSON.stringify(frames)};const el=s=>document.querySelector(s);let i=0
frames.forEach((f,n)=>{const b=document.createElement('button');b.setAttribute('aria-label',f.title);b.onclick=()=>show(n);el('.dots').append(b)})
function show(n){i=(n+frames.length)%frames.length;const f=frames[i];el('img').src=f.src;el('img').alt=f.title+' game screenshot';el('small').textContent='GAME TOUR   /   0'+(i+1)+' OF 06';el('h1').textContent=f.title;el('#copy').textContent=f.text;el('#note').textContent=(i===3||i===4)?'Test accounts and a scripted local judge. No submitted code was executed.':'Captured from the local app in Chrome.';el('#prev').disabled=i===0;el('#next').textContent=i===5?'Restart ↻':'Next →';[...el('.dots').children].forEach((b,j)=>b.className=i===j?'active':'')}
el('#prev').onclick=()=>show(i-1);el('#next').onclick=()=>show(i+1);document.onkeydown=e=>{if(e.key==='ArrowRight')show(i+1);if(e.key==='ArrowLeft')show(i-1)};show(0)</script></body></html>`,
)
