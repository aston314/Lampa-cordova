const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const original = fs.readFileSync(path.join(root, 'plugins/cordova_enhance.js'), 'utf8');
const info = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8'));
const direct = info.direct_url;
const prefixes = ['https://gh-proxy.com/', 'https://v4.gh-proxy.org/', 'https://gh-proxy.org/'];
const repo = 'aston314/Lampa-cordova';
function harness(lang, requests) {
  const urls=[],timeouts=[],badges=[],installs=[],bells=[]; let timer=0; const pending=new Map();
  const silent={log(){},warn(){},error(){}};
  const ctx={console:silent,Date,localStorage:{getItem(){return lang;}},CURRENT_REPO:repo,CURRENT_BUILD_CODE:info.versionCode-1,
    document:{addEventListener(){},getElementById(){return null;}},addEventListener(){},
    setTimeout(fn,ms){if(ms===50){fn();return ++timer;}pending.set(++timer,fn);return timer;},clearTimeout(id){pending.delete(id);},
    XMLHttpRequest:function(){this.open=(method,url)=>{urls.push(url);};this.abort=()=>{};this.send=()=>{timeouts.push(this.timeout);const response=requests.shift();assert(response,'unexpected request');if(response==='network')this.onerror();else if(response==='timeout')this.ontimeout();else if(response==='first-byte'){const fn=[...pending.values()].at(-1);assert(fn);fn();}else{this.status=response.status;this.responseText=response.body;this.response=response.blob;this.onload();}};}};
  ctx.window=ctx;vm.createContext(ctx);
  const suffix='})();';assert(original.trimEnd().endsWith(suffix));
  vm.runInContext(original.trimEnd().slice(0,-suffix.length)+`window.testHooks={checkUpdate:checkUpdate,download:startUpdateDownload,routes:updateRoutes,valid:validUpdateInfo};
  renderHeaderUpdateBadge=function(info,urls,ver){window.badge(info,urls,ver)};
  computeBlobSha256=function(blob,callback){callback(null,blob.hash)};
  proceedToInstall=function(blob,url,ring,stop){window.install(blob,url);stop()};\n})();`,ctx);
  ctx.badge=(...a)=>badges.push(a);ctx.install=(...a)=>installs.push(a);
  ctx.Lampa={Storage:{get(){return lang;}},Loading:{start(){},setText(){},stop(){}},Bell:{push(x){bells.push(x);}}};
  return {ctx,urls,timeouts,badges,installs,bells};
}
const success={status:200,body:JSON.stringify(info)};
let h=harness('zh',[{status:503},'timeout',{status:200,body:'<html>'},success]);h.ctx.testHooks.checkUpdate();
assert.equal(h.urls.length,4);prefixes.forEach((p,i)=>assert(h.urls[i].startsWith(p)));assert(h.urls[3].startsWith('https://raw.githubusercontent.com/'));assert.deepEqual(h.timeouts,[6000,6000,6000,6000]);assert.equal(h.badges.length,1);assert.deepEqual(Array.from(h.badges[0][1]),[direct,...prefixes.map(p=>p+direct)]);
h=harness('en',['network',success]);h.ctx.testHooks.checkUpdate();assert(h.urls[0].startsWith('https://raw.githubusercontent.com/'));assert(h.urls[1].startsWith(prefixes[0]));assert.equal(h.badges[0][1][0],prefixes[0]+direct);
h=harness('zh',[{status:200,body:JSON.stringify({...info,versionCode:info.versionCode-2})},success]);h.ctx.testHooks.checkUpdate();assert.equal(h.urls.length,2);assert.equal(h.badges.length,1);
h=harness('zh',[{status:200,body:JSON.stringify({...info,direct_url:'https://malicious.example/file.apk'})},success]);h.ctx.testHooks.checkUpdate();assert.equal(h.badges.length,1);assert.equal(h.urls.length,2);
h=harness('zh',[success]);h.ctx.CURRENT_BUILD_CODE=info.versionCode;h.ctx.testHooks.checkUpdate();assert.equal(h.badges.length,0);assert.equal(h.urls.length,1);
const routes=[...prefixes.map(p=>p+direct),direct];h=harness('zh',['first-byte',{status:200,blob:{hash:'bad'}},{status:502},{status:200,blob:{hash:info.sha256}}]);h.ctx.testHooks.download(routes,info.version,info);assert.deepEqual(h.urls,routes);assert.equal(h.installs.length,1);assert.equal(h.installs[0][1],direct);assert.equal(h.bells.length,0);assert(h.timeouts.every(t=>t>0&&t<=180000));
h=harness('zh',['network','timeout',{status:403},{status:200,blob:{hash:'bad'}}]);h.ctx.testHooks.download(routes,info.version,info);assert.equal(h.installs.length,0);assert.equal(h.bells.length,1);assert.equal(h.urls.length,4);
assert.equal(info.mirror_url,prefixes[0]+direct);assert(!original.includes('ghfast.top'));
assert(fs.readFileSync(path.join(root,'.github/workflows/lampa-apk.yml'),'utf8').includes('mirror_url = f"https://gh-proxy.com/{direct_url}"'));
console.log('7 update route scenarios passed: metadata fallback, language priority, stale data, invalid URL, current version, APK failover and SHA failure.');
