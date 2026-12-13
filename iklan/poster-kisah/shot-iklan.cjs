const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();
const p=await b.newPage({viewport:{width:1080,height:1080},deviceScaleFactor:1});
await p.goto('file://'+__dirname+'/poster-iklan.html');await p.waitForTimeout(600);
await p.screenshot({path:__dirname+'/bijaku-tanpa-iklan-1x1.png'});await b.close()})();
