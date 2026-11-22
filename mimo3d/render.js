const { chromium } = require('playwright'); const fs=require('fs');
(async()=>{
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const p=await b.newPage({viewport:{width:1080,height:1920}});
 p.on('pageerror',e=>console.log('ERR',e.message));
 await p.goto('http://localhost:8765/index.html?w=1080'); await p.waitForFunction(()=>window.ready,{timeout:60000});
 fs.mkdirSync('out',{recursive:true}); const N=120; const t0=Date.now();
 for(let i=0;i<N;i++){await p.evaluate(t=>renderAt(t),i/24);
   const d=await p.evaluate(()=>document.querySelector('canvas').toDataURL('image/png'));
   fs.writeFileSync(`out/f${String(i).padStart(4,'0')}.png`,Buffer.from(d.split(',')[1],'base64'));
   if(i%20==0)console.log(i,((Date.now()-t0)/1000).toFixed(0)+'s');}
 await b.close();})();
