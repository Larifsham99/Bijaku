const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();
const p=await b.newPage({viewport:{width:1080,height:1350},deviceScaleFactor:1});
await p.goto('file://'+__dirname+'/poster.html');await p.waitForTimeout(600);
await p.screenshot({path:__dirname+'/bijaku-kisah-4x5.png'});await b.close()})();
