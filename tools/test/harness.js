// Playwright helper: serves three.js / OrbitControls / jsPDF from tools/vendor (CDNs are blocked in the sandbox).
const fs=require('fs'); const path=require('path');
const ROOT=path.resolve(__dirname,'../..');
const vendor=path.join(ROOT,'tools/vendor');
async function route(page){
  await page.route(/three\.min\.js|OrbitControls\.js|jspdf[^/]*\.js/i, r=>{
    const u=r.request().url(); const files=fs.readdirSync(vendor);
    const f=/Orbit/i.test(u)?files.find(n=>/Orbit/i.test(n)):/jspdf/i.test(u)?files.find(n=>/jspdf/i.test(n)):files.find(n=>/^three/i.test(n)&&!/Orbit/i.test(n));
    if(!f) return r.abort(); r.fulfill({path:path.join(vendor,f),contentType:'application/javascript'});
  });
}
module.exports={route,ROOT};
