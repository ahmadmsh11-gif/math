const { chromium } = require('playwright'); const fs=require('fs');
(async()=>{
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:1080,height:1920}});
 p.on('pageerror',e=>console.log('ERR',e.message));
 await p.goto('http://localhost:8765/index.html?w=1080'); await p.waitForFunction(()=>window.ready);
 for (const L of ['bg','fg']) { const edge=await p.evaluate(L=>renderLayer(L,4.0),L);
   const d=await p.evaluate(()=>document.querySelector('canvas').toDataURL('image/png'));
   fs.writeFileSync(`../lab_${L}.png`,Buffer.from(d.split(',')[1],'base64')); console.log(L,'edgeY',edge); }
 await b.close();})();
