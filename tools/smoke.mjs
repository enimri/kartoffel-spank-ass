// Starts a built version of the game, plays one slap and reports what happened. Exit code 1 if anything is wrong.
//   node tools/smoke.mjs <path to the program> [extra program arguments]
// Writes smoke.png (screenshot of a running round) to the current folder.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';
const [exe, ...extra] = process.argv.slice(2), port = 9351, sleep = ms => new Promise(r => setTimeout(r, ms));
const proc = spawn(exe, [`--remote-debugging-port=${port}`, ...extra], { stdio: ['ignore', 'pipe', 'pipe'] });
let log = ''; for (const s of [proc.stdout, proc.stderr]) s.on('data', d => { log += d; });
let gone = null; proc.on('exit', c => { gone = c; }); proc.on('error', e => { gone = String(e); });
const limit = setTimeout(() => finish({ fail: 'timed out' }), 90000);
function finish(r) {
  clearTimeout(limit); console.log(JSON.stringify(r, null, 1));
  const ok = !r.fail && r.state === 'play' && r.score > 0 && r.backup && !r.errors.length;
  if (!ok) console.log('program output:\n' + log.slice(-3000));
  proc.kill(); process.exit(ok ? 0 : 1);
}
try {
  let page; for (let i = 0; i < 90 && !page && gone === null; i++) { await sleep(500); try { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page'); } catch {} }
  if (!page) finish({ fail: `no window (exit code ${gone})` });
  const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => ws.addEventListener('open', r));
  const errors = [], pend = new Map(); let id = 0;
  ws.addEventListener('message', m => { const d = JSON.parse(m.data); if (pend.has(d.id)) pend.get(d.id)(d.result); if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text); });
  const send = (method, params = {}) => new Promise(r => { pend.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  await send('Runtime.enable'); await sleep(3000);
  const r = await send('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `(async () => {
    if (state === 'intro') finishIntro(); save.tutorialDone = true; persist(); startMode('classic'); await new Promise(r => setTimeout(r, 1500));
    const p = potatoes.find(q => q.kind === 'normal'); p.throwCd = 99; const b = buttPos(p); mouse.x = b.x; mouse.y = b.y; stun = 0; slap(); const points = score;
    await new Promise(r => setTimeout(r, 6000));
    return { info: deviceInfo(), state, score: points, in3D: G3.on, why2D: G3.lastErr, backup: !!window.desktop.readSave() }; })()` });
  const shot = await send('Page.captureScreenshot', { format: 'png' }); if (shot?.data) writeFileSync('smoke.png', Buffer.from(shot.data, 'base64'));
  finish(r.exceptionDetails ? { fail: JSON.stringify(r.exceptionDetails).slice(0, 800) } : { ...r.result.value, errors });
} catch (e) { finish({ fail: String(e.stack || e) }); }
