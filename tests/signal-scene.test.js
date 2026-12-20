import test from 'node:test';
import assert from 'node:assert/strict';
import { drawCastleSignal } from '../src/castle-signal.js';
import { signalScene } from '../src/signal-scene.js';
import { sfx } from '../src/sfx.js';

test('local scan identifies both players and the archive before the chat', t => {
  const elements = new Map(), active = new Set();
  const root = {
    querySelector(key) {
      if (!elements.has(key)) elements.set(key, {...root});
      return elements.get(key);
    },
    style: {setProperty() {}},
    classList: {toggle(name,on){ if(on)active.add(name);else active.delete(name); }},
  };
  globalThis.matchMedia=()=>({matches:false});
  t.after(()=>delete globalThis.matchMedia);
  t.mock.method(sfx,'play',()=>{});
  const update=signalScene(root,[{id:'her',name:'فاطمه'},{id:'him',name:'مهشید'}],id=>id);
  update(1);
  assert.ok(!active.has('matched'));
  update(7.5);
  assert.ok(active.has('matched'));
  assert.match(elements.get('.signal-pair').innerHTML,/فاطمه.*مهشید/);
  update(9.4);
  assert.match(elements.get('.signal-events').textContent,/14 shared memories/);
});

test('the wireframe assembles from glyphs and clears before camera arrival',()=>{
  for(const [w,h] of [[360,640],[1440,900]]){
    const ops=[];
    const canvas=new Proxy({}, {get(target,key){
      if(key==='createRadialGradient')return ()=>({addColorStop(){}});
      return (...args)=>{ops.push(key);assert.ok(args.every(a=>typeof a!=='number'||Number.isFinite(a)));};
    }});
    drawCastleSignal(canvas,w,h,.25);
    assert.ok(ops.includes('fillText'));
    ops.length=0;
    drawCastleSignal(canvas,w,h,2);
    assert.ok(ops.includes('arc') && ops.includes('lineTo'));
    ops.length=0;
    drawCastleSignal(canvas,w,h,3.5);
    assert.equal(ops.length,0);
  }
});
