const {chromium}=require('playwright');(async()=>{const b=await chromium.launch();
const p=await b.newPage({viewport:{width:1080,height:1080},deviceScaleFactor:1});
await p.goto('file://'+__dirname+'/poster-percuma-b.html');await p.waitForTimeout(600);
await p.screenshot({path:__dirname+'/bijaku-percuma-1x1-b.png'});await b.close()})();
