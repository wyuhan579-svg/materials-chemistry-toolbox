const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const fs=require('node:fs/promises');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const assetOrigin='https://appassets.androidplatform.net/assets/toolbox/';
const apkAssets=process.argv[2]==='--apk-assets';
const original=process.argv[2]==='--original';
const practicesOnly=process.argv.includes('--practices-only');
const physicalChemistryOnly=process.argv.includes('--physchem-only');
const chemistryOnly=process.argv.includes('--chemistry-only');
const catalogOnly=process.argv.includes('--catalog-only');
const assetDirectory=path.resolve('web');
const main=original ? 'https://toolbox.tianmengjiaoyu.com.cn/' : apkAssets ? assetOrigin+'index.html' : pathToFileURL(path.resolve(process.argv[2] || 'web/index.html')).href;
const chrome=process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function wait(fn,ms=12000){
  const until=Date.now()+ms;let error;
  while(Date.now()<until){try{const x=await fn();if(x)return x;}catch(e){error=e;}await delay(50);}
  throw Error('Timed out: '+(error?.message||fn));
}
async function run(){
  await fs.mkdir("work",{recursive:true});
  const profile=await fs.mkdtemp(path.resolve('work/browser-'));
  const browser=spawn(chrome,['--headless=new','--remote-debugging-port=0','--no-first-run','--disable-extensions','--disable-background-networking','--user-data-dir='+profile,
    ...(original?['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']:[]),'about:blank'],{stdio:'ignore',windowsHide:true});
  let socket;
  try{
    const [port]=await wait(async()=>String(await fs.readFile(path.join(profile,'DevToolsActivePort'))).trim().split(/\r?\n/));
    const url='http://127.0.0.1:'+port+'/json/list';
    const [target]=await wait(async()=>{const x=await (await fetch(url)).json();return x.length?x:null;});
    socket=new WebSocket(target.webSocketDebuggerUrl);
    await new Promise((resolve,reject)=>{socket.onopen=resolve;socket.onerror=reject;});
    const awaiting=new Map(),errors=[],external=[];
    let id=0;
    async function serveAsset({requestId,request}) {
      const name = request.url.split(/[?#]/,1)[0].slice(assetOrigin.length);
      if (!request.url.startsWith(assetOrigin) || !/^[a-z][a-z0-9-]*\.(html|css|js|png|jpg)$/.test(name)) {
        await send('Fetch.failRequest',{requestId,errorReason:'BlockedByClient'});
        return;
      }
      const mime = {html:'text/html',css:'text/css',js:'text/javascript',png:'image/png',jpg:'image/jpeg'}[name.split('.').at(-1)];
      const body=(await fs.readFile(path.join(assetDirectory,name))).toString('base64');
      const responseHeaders=[{name:'Content-Type',value:mime.startsWith('image/')?mime:mime+'; charset=UTF-8'}];
      if (mime==='text/html') {
        const java=await fs.readFile('android/src/local/materialstoolbox/android/MainActivity.java','utf8');
        const policy=[...java.match(/String CONTENT_POLICY = ([\s\S]*?";)/)[1].matchAll(/"([^"]*)"/g)].map(match=>match[1]).join('');
        responseHeaders.push({name:'Content-Security-Policy',value:policy});
      }
      await send('Fetch.fulfillRequest',{requestId,responseCode:200,responseHeaders,body});
    }
    socket.onmessage=e=>{
      const payload=JSON.parse(e.data);
      if(payload.id){
        const f=awaiting.get(payload.id);
        if(f){
          awaiting.delete(payload.id);
          clearTimeout(f.timer);
          if(payload.error)f.reject(Error(payload.error.message));else f.resolve(payload.result);
        }
      }
      if(payload.method==='Runtime.exceptionThrown')errors.push(payload.params.exceptionDetails.exception?.description||payload.params.exceptionDetails.text);
      if(payload.method==='Network.requestWillBeSent'&&/^https?:/.test(payload.params.request.url)
          &&!(apkAssets&&(payload.params.request.url.startsWith(assetOrigin)
              || payload.params.request.url===new URL('/favicon.ico',assetOrigin).href)))external.push(payload.params.request.url);
      if(payload.method==='Fetch.requestPaused')serveAsset(payload.params).catch(error=>{
        // Chromium can cancel a paused request when an iframe is replaced during navigation.
        if(error.message!=='Invalid InterceptionId.')errors.push(error.message);
      });
    };
    const send=(method,params={})=>new Promise((resolve,reject)=>{
      const seq=++id;
      const timer=setTimeout(()=>{awaiting.delete(seq);reject(Error('Browser command timed out: '+method));},45000);
      timer.unref();
      awaiting.set(seq,{resolve,reject,timer});
      socket.send(JSON.stringify({id:seq,method,params}));
    });
    async function js(expression){
      const res=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
      if(res.exceptionDetails)throw Error(res.exceptionDetails.exception?.description||res.exceptionDetails.text);
      return res.result.value;
    }
    const click=s=>js('document.querySelector('+JSON.stringify(s)+').click(); true');
    const temp=(code)=>js(`(function(){
      const q=s=>document.querySelector(s);
      function change(sel,v,evt='input'){const node=q(sel);node.value=v;node.dispatchEvent(new Event(evt,{bubbles:true}));}
      ${code}
    })()`);
    const t=(selector)=>js('document.querySelector('+JSON.stringify(selector)+').textContent');
    async function tab(key){
      const group=['materials','testing','physchem','polymer','inorganic'].includes(key)?key:({xrd:'testing',tensile:'testing',corrosion:'physchem'}[key]??'materials');
      await js('location.hash='+JSON.stringify(key)+';true');
      await wait(()=>js(`location.hash==='#${key}' && current==='${key}' &&
        document.querySelector('[data-tab=${group}]').hasAttribute('aria-current')`));
      await delay(90);
    }
    async function shot(name){
      const {data}=await send('Page.captureScreenshot',{format:'png'});
      await fs.writeFile(path.join('work','merged-'+name+'.png'),Buffer.from(data,'base64'));
    }
    async function checkCatalog(){
      const frame=async file=>{
        await wait(()=>js('document.querySelector("#external iframe")?.src.includes('+JSON.stringify(file)+')'));
        return js('document.querySelector("#external iframe").src');
      };
      await send('Emulation.setDeviceMetricsOverride',{width:1365,height:900,deviceScaleFactor:1,mobile:false});
      await send('Page.navigate',{url:main});
      await wait(()=>js("current==='catalog' && document.querySelectorAll('#catalog-courses a').length===5"));
      assert.equal(await t('#title'),'课程总目录');
      assert.equal(await js("document.querySelector('#material-directory').hidden"),true);
      assert.equal(await js("document.querySelector('.tabs').hidden"),true);
      await shot('navigation-desktop-catalog');

      await send('Emulation.setDeviceMetricsOverride',{width:360,height:850,deviceScaleFactor:1,mobile:true});
      assert.ok(await js("document.documentElement.scrollWidth<=innerWidth"),'360px course catalog overflow');
      await js(`localStorage.setItem(recentStorageKey, JSON.stringify(['heat','unknown?chapter=invalid'])); renderRecentVisits(tabs); true`);
      assert.deepEqual(await js("[...document.querySelectorAll('.recent-links a')].map(link=>link.hash)"),['#heat']);
      assert.ok(await js("document.querySelector('#catalog-courses').getBoundingClientRect().bottom<=innerHeight"),'All five courses fit on the 360 × 850 first screen with recent visits present');
      await shot('navigation-mobile-catalog');
      await click('#catalog-courses a[href="#materials"]');
      await wait(()=>js("current==='materials'"));
      assert.equal(await js("document.querySelector('.tabs').hidden"),false);
      assert.equal(await js("document.querySelectorAll('.material-group[open]').length"),0);
      await click('#material-group-diffusion summary');
      assert.ok(await js("document.querySelector('#material-group-diffusion').open"));
      assert.equal(await js("document.querySelectorAll('#material-group-diffusion li').length"),5);
      await shot('navigation-mobile-materials');
      await click('#material-group-diffusion a[href="#fick"]');
      await frame('fick-laws.html');
      assert.equal(await t('#course-trail a:last-child'),'扩散');
      await click('#course-trail a:last-child');
      await wait(()=>js("current==='materials' && document.querySelector('#material-group-diffusion').open"));
      await click('.catalog-home');
      await wait(()=>js("current==='catalog'"));

      const search=entry=>temp(`change('#catalog-search',${JSON.stringify(entry)});`);
      await search('ＴＴＴ');
      assert.equal(await t('#catalog-results a strong'),'钢的热处理');
      await search('本目录中不存在的检索词');
      assert.match(await t('#catalog-status'),/没有匹配/);
      await click('#catalog-reset');
      assert.equal(await js("document.querySelector('#catalog-courses').hidden"),false);
      await search('泡点');
      assert.match(await t('#catalog-results a strong'),/气液平衡/);
      await click('#catalog-results a');
      const vapor=await frame('physical-chemistry.html');
      assert.equal(new URL(vapor).searchParams.get('chapter'),'thermo');
      assert.equal(new URL(vapor).searchParams.get('topic'),'vapor');
      await send('Page.navigate',{url:vapor});
      await wait(()=>js("document.querySelector('#pc-tab-thermo')?.getAttribute('aria-selected')==='true' && !document.querySelector('#pc-topic-vapor').hidden"));
      await click('#pc-topic-vapor .pc-jump-tools');
      assert.ok(await js("document.activeElement === document.querySelector('#pc-topic-vapor .pc-calc-picker select')"));
      const displayFlow=await js(`(() => {
        const el=document.querySelector('#pc-topic-vapor .pc-calculator');
        return el.querySelector('form').offsetTop < el.querySelector('canvas').offsetTop &&
          el.querySelector('canvas').offsetTop < el.querySelector('.pc-values').offsetTop;
      })()`);
      assert.ok(displayFlow,'controls, chart and selected readout order');
      await shot('navigation-mobile-chart');
      await click('#pc-topic-vapor .pc-return-lessons');
      assert.ok(await js("document.activeElement === document.querySelector('#pc-topic-vapor .pc-lesson summary')"));
      await click('#pc-tab-colloids');
      await wait(()=>js("!document.querySelector('#pc-panel-colloids').hidden && document.querySelector('#pc-tab-colloids').getAttribute('aria-selected')==='true'"));
      assert.equal(await js("document.querySelectorAll('#pc-panel-colloids .pc-lesson').length"),3);
      await send('Page.navigate',{url:main});
      await wait(()=>js("current==='catalog'"));
      await search('Boltzmann');
      await click('#catalog-results a[href="#physchem?chapter=statistical"]');
      const statFrame=await frame('physical-chemistry.html');
      assert.equal(new URL(statFrame).searchParams.get('chapter'),'statistical');
      await click('.catalog-home');
      await wait(()=>js("current==='catalog'"));
      await click('#catalog-reset');
      const recent=(hash)=>'.recent-links a[href="'+hash+'"]';
      const statRecent=recent('#physchem?chapter=statistical');
      assert.equal(await t(statRecent),'统计热力学');
      assert.equal(await t(recent('#physchem?chapter=thermo&topic=vapor')),'溶液与气液平衡');
      await click(statRecent);
      assert.equal(new URL(await frame('physical-chemistry.html')).searchParams.get('chapter'),'statistical');

      await send('Page.navigate',{url:main});
      await wait(()=>js("current==='catalog'"));
      await search('XPS');
      await click('#catalog-results a[href="#testing?q=XPS"]');
      await frame('materials-analysis-testing.html');
      await click('.catalog-home');
      await wait(()=>js("current==='catalog'"));
      await click('#catalog-reset');
      await click(recent('#testing?q=XPS'));
      const technique=await frame('materials-analysis-testing.html');
      assert.equal(new URL(technique).searchParams.get('q'),'XPS');
      await send('Page.navigate',{url:technique});
      await wait(()=>js("document.querySelector('#method-search')?.value==='XPS' && Boolean(document.querySelector('.method-card'))"));
      assert.match(await t('#status-bar'),/XPS/);

      await send('Page.navigate',{url:main});
      await wait(()=>js("current==='catalog'"));
      await search('Carothers');
      await click('#catalog-results a[href="#polymer?chapter=step"]');
      const polymer=await frame('polymer-chemistry.html');
      assert.equal(new URL(polymer).searchParams.get('chapter'),'step');
      await send('Page.navigate',{url:polymer});
      await wait(()=>js("document.querySelector('#chem-heading')?.textContent==='缩聚与逐步聚合'"));
      assert.equal(await js("document.querySelector('.chem-directory').open"),false);
      await click('.chem-directory summary');
      assert.equal(await js("document.querySelector('.chem-directory').open"),true);
      await click('[data-chapter=copolymer]');
      assert.equal(await js("document.querySelector('.chem-directory').open"),false);
      assert.match(await t('[data-chem-current]'),/共聚/);
      assert.ok(await js("document.querySelector('div[data-lesson-chapter=copolymer] .pc-secondary-legend')?.textContent.includes('累计 F₁')"));
      assert.ok(await js("document.documentElement.scrollWidth<=innerWidth"),'360px chemistry chapter overflow');
      await shot('navigation-mobile-chemistry');
      await send('Page.navigate',{url:new URL('#xrd?peak=2&sample=bcc&ignored=1',main).href});
      await frame('practice.html');
      await click('.catalog-home');
      await wait(()=>js("current==='catalog'"));
      await click(recent('#xrd?sample=bcc&peak=2'));
      const xrdParameters=new URL(await frame('practice.html')).searchParams;
      assert.equal(xrdParameters.get('sample'),'bcc');
      assert.equal(xrdParameters.get('peak'),'2');
      assert.equal(xrdParameters.has('ignored'),false);
      await send('Emulation.setDeviceMetricsOverride',{width:320,height:700,deviceScaleFactor:1,mobile:true});
      await send('Page.navigate',{url:main});
      await wait(()=>js("current==='catalog'"));
      assert.ok(await js("document.documentElement.scrollWidth<=innerWidth"),'320px course catalog overflow');
      await send('Emulation.setDeviceMetricsOverride',{width:1365,height:950,deviceScaleFactor:1,mobile:false});
    }
    async function checkChemistry(){
      const current = '#chem-content > [data-lesson-chapter]:not([hidden])';
      const active = current+' .pc-calculator:not([hidden])';
      await send('Emulation.setDeviceMetricsOverride',{width:360,height:850,deviceScaleFactor:1,mobile:true});
      for(const [id,file,count] of [['polymer','polymer-chemistry.html',7],['inorganic','inorganic-chemistry.html',8]]){
        await send('Page.navigate',{url:main});
        await wait(()=>js("Boolean(document.querySelector('#catalog-courses a[href=\"#inorganic\"]'))"));
        await click('#catalog-courses a[href="#'+id+'"]');
        await wait(()=>js('document.querySelector("#external iframe")?.src.includes('+JSON.stringify(file)+')'));
        assert.equal(await js("document.querySelector('.tabs [aria-current=page]').dataset.tab"),id);
        assert.ok(await js("document.documentElement.scrollWidth<=innerWidth"),'Five main tabs at 360px');
        await send('Page.navigate',{url:new URL(file,main).href});
        await wait(()=>js('document.querySelectorAll(".chem-course-nav button").length==='+count));
        assert.equal(await js("document.querySelectorAll('.chem-course-nav h2').length"),3);
        const chapters = await js("[...document.querySelectorAll('.chem-course-nav button')].map(b=>b.dataset.chapter)");
        for(const name of chapters){
          await click('[data-chapter='+name+']');
          await wait(()=>js(`document.querySelector('${active} canvas').toDataURL().length>2800`));
          assert.ok(await js("document.documentElement.scrollWidth<=innerWidth"),id+' '+name+' at 360px');
          assert.equal(await js("document.querySelectorAll('.pc-quiz').length"),0);
        }

        if(id==='polymer'){
          await click('[data-chapter=fundamentals]');
          assert.match(await t(active+' .pc-values'),/36 kg\/mol.*64\.444 kg\/mol.*1\.7901/s);
          await click(current+' .pc-lesson:nth-child(2) summary');
          await click(current+' .pc-lesson:nth-child(2) [data-step=all]');
          assert.equal(await js(`document.querySelectorAll('${current} .pc-lesson:nth-child(2) li:not([hidden])').length`),4);
          await click('[data-chapter=step]');
          await temp(`change('${active} input[name=r]',1); change('${active} input[name=p]',99);`);
          assert.match(await t(active+' .pc-values'),/当前数均聚合度 Xₙ100/);
          await click('[data-chapter=radicals]');
          assert.match(await t(active+' .pc-values'),/0\.044091 mmol\/\(L·s\)/);
          await click('[data-chapter=copolymer]');
          assert.match(await t(active+' .pc-values'),/37\.162%.*62\.838%/s);
          await temp(`change('${active} input[name=r1]',1); change('${active} input[name=r2]',1);`);
          assert.match(await t(active+' .pc-values'),/50%.*50%.*50%.*任意组成均恒比/s);
          await js(`document.querySelector('${active} canvas').scrollIntoView({block:'center'})`);
          await shot('mobile-chemistry-copolymer');
          await click('[data-chapter=mechanisms]');
          assert.match(await t(active+' .pc-values'),/单体分子数75.*Xₙ150.*10\.81 kg\/mol/s);
          await click('[data-chapter=modification]');
          assert.match(await t(active+' .pc-values'),/凝胶临界 p_c50%.*84\.388%/s);
          await temp(`change('${current} .pc-calc-picker select',1,'change');`);
          assert.match(await t(active+' .pc-values'),/83\.472/);
        }else{
          await click('[data-chapter=bonding]');
          await temp(`change('${active} input[name=Z]',24);`);
          assert.match(await t(active+' .pc-values'),/Cr.*4s\[1\].*3d\[5\]/s);
          await temp(`change('${current} .pc-calc-picker select',1,'change');`);
          assert.match(await t(active+' .pc-values'),/H₂O.*折线形.*104\.5°/s);
          await temp(`change('${active} select[name=species]',6,'change');`);
          assert.match(await t(active+' .pc-values'),/SF₆.*正八面体/);
          await js(`document.querySelector('${active} canvas').scrollIntoView({block:'center'})`);
          await shot('mobile-chemistry-molecular-shape');
          await click('[data-chapter=acid]');
          assert.match(await t(active+' .pc-values'),/4\.7605.*8\.7295/s);
          const previous = await js(`document.querySelector('${active} input[name=ratio]').value`);
          await temp(`const g=q('${active} canvas');const r=g.getBoundingClientRect();g.dispatchEvent(new MouseEvent('click',{clientX:r.left+.67*r.width,clientY:r.top+.48*r.height,bubbles:true}));`);
          assert.notEqual(await js(`document.querySelector('${active} input[name=ratio]').value`),previous);
          await click('[data-chapter=precipitation]');
          assert.match(await t(active+' .pc-values'),/0\.19996 μmol\/L.*99\.8 μmol\/L/s);
          await click('[data-chapter=coordination]');
          assert.match(await t(active+' .pc-values'),/91\.557%/);
          await temp(`change('${current} .pc-calc-picker select',1,'change');`);
          assert.match(await t(active+' .pc-values'),/高自旋.*4 \/ 2.*未成对电子4/s);
          await temp(`change('${active} input[name=delta]',250);`);
          assert.match(await t(active+' .pc-values'),/低自旋.*6 \/ 0.*未成对电子0/s);
          await js(`document.querySelector('${active} canvas').scrollIntoView({block:'center'})`);
          await shot('mobile-chemistry-crystal-field');
          await click('[data-chapter=mainGroup]');
          assert.match(await t(active+' .pc-values'),/HCO₃⁻97\.986%/);
        }
      }
      const invariants=await js(`(() => {
        let mass=0, solubility=0, count=0;
        for (let i=-8;i<=-2;i+=0.15) for (let j=-6;j<=-2;j+=0.2){
          const A=10**j,C=10**i,K=1.8e-10;
          const p=chemSilverEquilibrium(A,C,K);
          mass=Math.max(mass,Math.abs(A-p.ag-p.solid),Math.abs(C-p.chloride-p.solid));
          if(p.solid>0)solubility=Math.max(solubility,Math.abs(p.ag*p.chloride/K-1));
          count++;
        }
        const gel=chemGelFraction(3,.65);
        const m=chemModels.radical, a=Object.fromEntries(m.fields.map(([name,,,value])=>[name,value]));
        const rate=m.evaluate(a).chart.at;
        const history=chemFeedHistory(.73,1,1);
        return {mass,solubility,count,gel,below:chemGelFraction(4,.3),identity:history(.949),rateRatio:rate(8)/rate(2),
          low:chemCrystalOccupancy(6,false),high:chemCrystalOccupancy(6,true)};
      })()`);
      assert.ok(invariants.count>700&&invariants.mass<1e-13&&invariants.solubility<1e-9);
      assert.ok(Math.abs(invariants.gel-(1-(.35/.65)**3))<1e-10);
      assert.equal(invariants.below,0);
      assert.ok(Math.abs(invariants.identity-.73)<1e-13);
      assert.ok(Math.abs(invariants.rateRatio-2)<1e-12);
      assert.equal(invariants.low.unpaired,0);
      assert.equal(invariants.high.unpaired,4);
      await send('Emulation.setDeviceMetricsOverride',{width:1365,height:1050,deviceScaleFactor:1,mobile:false});
    }
    async function checkPhysicalChemistry(){
      await send('Page.navigate',{url:new URL('physical-chemistry.html',main).href});
      await wait(()=>js("document.querySelectorAll('.pc-lesson').length===23"));
      assert.equal(await js("document.querySelectorAll('#pc-tabs button').length"),6);
      assert.match(await t('#pc-panel-thermo .pc-values'),/-4\.292.*平衡常数 K56\.484.*正向/s);
      await temp("change('#pc-panel-thermo input[name=dg]',-2000);change('#pc-panel-thermo input[name=T]',1);");
      assert.match(await t('#pc-panel-thermo .pc-values'),/× 10\^\d+/);
      assert.doesNotMatch(await t('#pc-panel-thermo .pc-values'),/Infinity|NaN/);
      await click('#pc-panel-thermo button[type=reset]');
      await wait(async()=>/56\.484/.test(await t('#pc-panel-thermo .pc-values')));
      const firstLesson='#pc-panel-thermo .pc-lesson:first-child';
      assert.match(await t(firstLesson+' .pc-step-count'),/第 1 步/);
      await click(firstLesson+' [data-step=next]');
      assert.match(await t(firstLesson+' .pc-step-count'),/第 2 步/);
      assert.equal(await js("document.querySelectorAll('#pc-panel-thermo .pc-lesson:first-child li:not([hidden])').length"),1);
      await click(firstLesson+' [data-step=all]');
      assert.equal(await js("document.querySelectorAll('#pc-panel-thermo .pc-lesson:first-child li:not([hidden])').length"),4);
      await wait(()=>js("document.querySelector('#pc-panel-thermo .pc-chart').toDataURL().length>3500"));
      await shot('offline-physical-chemistry');
      await temp("change('#pc-panel-thermo input[name=q]',0);");
      assert.match(await t('#pc-panel-thermo .pc-error'),/反应商/);
      assert.equal(await js("document.querySelector('#pc-panel-thermo .pc-chart').hidden"),true);
      await click('#pc-panel-thermo button[type=reset]');
      await wait(()=>js("!document.querySelector('#pc-panel-thermo .pc-chart').hidden"));
      await click('#pc-tab-kinetics');
      assert.match(await t('#pc-panel-kinetics .pc-values'),/0\.30119 mol\/L.*34\.657 s/s);
      await temp("change('#pc-panel-kinetics input[name=time]',0);");
      assert.match(await t('#pc-panel-kinetics .pc-values'),/1 mol\/L.*100%/s);
      await click('#pc-tab-surface');
      assert.match(await t('#pc-panel-surface .pc-values'),/覆盖率 θ50%/);
      await temp("change('#pc-panel-surface input[name=activity]',0.5);");
      assert.match(await t('#pc-panel-surface .pc-values'),/66\.667%/);
      await click('#pc-tab-electro');
      assert.match(await t('#pc-panel-electro .pc-values'),/1\.07042 V/);
      await temp("change('#pc-panel-electro input[name=electrons]',1.5);");
      assert.match(await t('#pc-panel-electro .pc-error'),/须为整数/);
      await click('#pc-panel-electro button[type=reset]');
      await wait(()=>js("!document.querySelector('#pc-panel-electro .pc-chart').hidden"));
      for (const [id, expected, answer] of [
        ['thermo', /-1\.7183 kJ\/mol/, 0],
        ['kinetics', /8\.9064/, 2],
        ['surface', /14\.4 kPa/, 1],
        ['electro', /0\.098791 g.*300 C/s, 1],
      ]) {
        const panel = '#pc-panel-' + id;
        const active = panel + ' .pc-calculator:not([hidden])';
        await click('#pc-tab-' + id);
        await temp(`change('${panel} select',1,'change');`);
        assert.match(await t(active + ' .pc-values'), expected);
        await wait(()=>js(`document.querySelector('${active} .pc-chart').toDataURL().length>3500`));
        await click(panel + ' .pc-quiz summary');
        await click(panel + ' .pc-quiz button');
        assert.match(await t(panel + ' .pc-quiz-feedback'), /请先选择/);
        await click(panel + ' .pc-quiz input[value="' + (answer + 1) % 3 + '"]');
        await click(panel + ' .pc-quiz button');
        assert.match(await t(panel + ' .pc-quiz-feedback'), /再对照/);
        await click(panel + ' .pc-quiz input[value="' + answer + '"]');
        await click(panel + ' .pc-quiz button');
        assert.match(await t(panel + ' .pc-quiz-feedback'), /答对了/);
      }
      await temp("change('#pc-panel-electro input[name=efficiency]',0);");
      assert.match(await t('#pc-panel-electro .pc-calculator:not([hidden]) .pc-values'), /质量 m0 g.*300 C/s);
      await click('#pc-tab-surface');
      await temp("change('#pc-panel-surface input[name=radius]',5);");
      assert.match(await t('#pc-panel-surface .pc-calculator:not([hidden]) .pc-values'), /28\.8 kPa/);
      await click('#pc-tab-kinetics');
      await temp("change('#pc-panel-kinetics input[name=target]',300);");
      assert.match(await t('#pc-panel-kinetics .pc-calculator:not([hidden]) .pc-values'), /k₂\/k₁1log₁₀/);
      await click('#pc-tab-thermo');
      await temp("change('#pc-panel-thermo input[name=fraction]',0);");
      assert.match(await t('#pc-panel-thermo .pc-calculator:not([hidden]) .pc-values'), /Gₘ0 kJ\/mol/);
      await temp("change('#pc-panel-thermo input[name=fraction]',1);");
      assert.match(await t('#pc-panel-thermo .pc-calculator:not([hidden]) .pc-values'), /Gₘ0 kJ\/mol/);
      await click('#pc-panel-thermo .pc-calculator:not([hidden]) button[type=reset]');
      await wait(async()=>/1\.718/.test(await t('#pc-panel-thermo .pc-calculator:not([hidden]) .pc-values')));
      await shot('offline-physical-chemistry-mixing');
      await temp("change('#pc-panel-thermo select',0,'change');");
      assert.match(await t('#pc-panel-thermo .pc-calculator:not([hidden]) .pc-values'), /56\.484/);
      await temp("change('#pc-panel-thermo select',1,'change');");
      assert.match(await t('#pc-panel-thermo .pc-calculator:not([hidden]) .pc-values'), /1\.718/);
      for (const [id, expected, lines] of [
        ['thermo', /活度 aᵦ0\.27211.*μᵦᴱ2\.56 kJ\/mol/s, 2],
        ['kinetics', /13\.733 s.*57\.735%/s, 3],
        ['surface', /25\.433 mm.*上升/s, 0],
        ['electro', /1\.9297 A\/m².*0\.2 mmol\/L.*-41\.35/s, 0],
      ]) {
        const panel = '#pc-panel-' + id;
        const lesson = panel + ' .pc-lesson:last-child';
        const active = panel + ' .pc-calculator:not([hidden])';
        await click('#pc-tab-' + id);
        await click(lesson + ' summary');
        await click(lesson + ' .pc-lesson-tools');
        assert.equal(await js(`document.querySelector('${panel} select').selectedIndex`), 2);
        assert.match(await t(active + ' .pc-values'), expected);
        assert.equal(await js(`document.querySelectorAll('${active} .pc-chart-legend li').length`), lines);
        await wait(()=>js(`document.querySelector('${active} canvas').toDataURL().length>3500`));
        await click(lesson + ' summary');
      }
      const newChemistry = await js(`(() => {
        const regular = (omega, xB) => pcChapterCalculators.thermo.evaluate({T:1000,omega,xB}).chart.series[1].at(xB);
        const sequential = (first, second, elapsed) => pcChapterCalculators.kinetics.evaluate({first,second,elapsed});
        const same = sequential(0.1,0.1,10);
        const near = sequential(0.1,0.10000000001,10);
        const inverse = sequential(0.04,0.12,20);
        const inversePeak = Math.log(3)/0.08;
        const at = (result,t) => result.chart.series.map(line=>line.at(t));
        const mass = Array.from({length:31},(_,i)=>at(inverse,i*50).reduce((s,x)=>s+x,0));
        const h = pcChapterCalculators.surface.evaluate({gamma:72,density:1000,tube:0.5,angle:90}).chart.at;
        const electro = (film,percent) => pcChapterCalculators.electro.evaluate({T:298.15,electrons:1,bulk:1,diffusivity:2,film,percent});
        const endpoint = electro(100,100);
        return {ideal:regular(0,0.3), pure:regular(4,1), dilute:regular(4,1e-8)/1e-8,
          same:at(same,10), near:at(near,10), start:at(same,0), mass,
          derivative:0.04*at(inverse,inversePeak)[0]-0.12*at(inverse,inversePeak)[1],
          height90:h(90), heightPair:h(30)+h(150), zero:electro(100,0).chart.at(0),
          thinFilm:electro(50,80).values[0][1], endpoint:endpoint.values[3][1], limitPoint:endpoint.chart.point,
          limitSample:endpoint.chart.at(endpoint.chart.to)};
      })()`);
      assert.equal(newChemistry.ideal,0.3);
      assert.equal(newChemistry.pure,1);
      assert.ok(Math.abs(newChemistry.dilute - Math.exp(4000/(8.314462618*1000))) < 1e-7);
      assert.deepEqual(newChemistry.start,[100,0,0]);
      assert.ok(Math.abs(newChemistry.same[1]-100/Math.E)<1e-10);
      assert.ok(Math.abs(newChemistry.near[1]-100/Math.E)<1e-7);
      assert.ok(newChemistry.mass.every(value=>Math.abs(value-100)<1e-10));
      assert.ok(Math.abs(newChemistry.derivative)<1e-12);
      assert.equal(newChemistry.height90,0);
      assert.ok(Math.abs(newChemistry.heightPair)<1e-12);
      assert.equal(newChemistry.zero,0);
      assert.match(newChemistry.thinFilm,/3\.8594 A\/m²/);
      assert.match(newChemistry.endpoint,/−∞/);
      assert.equal(newChemistry.limitPoint,null);
      assert.ok(Number.isFinite(newChemistry.limitSample));
      await click('#pc-tab-electro');
      await send('Emulation.setDeviceMetricsOverride',{width:360,height:850,deviceScaleFactor:1,mobile:true});
      await click('#pc-panel-electro .pc-lesson:last-child summary');
      await click('#pc-panel-electro .pc-lesson:last-child [data-step=all]');
      assert.ok(await js("document.documentElement.scrollWidth<=innerWidth"),'360px physical chemistry overflow');
      await shot('mobile-physical-chemistry');
      await click('#pc-panel-electro .pc-lesson:last-child .pc-lesson-tools');
      await temp("change('#pc-panel-electro input[name=percent]',100);");
      assert.match(await t('#pc-panel-electro .pc-calculator:not([hidden]) .pc-chart-note'), /99\.99%/);
      assert.ok(await js("document.documentElement.scrollWidth<=innerWidth"),'360px concentration polarization overflow');
      await shot('mobile-physical-chemistry-concentration');
      await click('#pc-panel-electro .pc-jump-tools');
      assert.equal(await js("document.activeElement === document.querySelector('#pc-panel-electro select')"),true);
      await wait(()=>js("document.querySelector('#pc-panel-electro select').getBoundingClientRect().top >= document.querySelector('#pc-tabs').getBoundingClientRect().bottom"));
      await shot('mobile-physical-chemistry-tools');
      await send('Emulation.setDeviceMetricsOverride',{width:1365,height:1050,deviceScaleFactor:1,mobile:false});
      await click('#pc-tab-thermo');
      await click('[aria-controls=pc-topic-foundations]');
      assert.equal(await js("document.querySelectorAll('#pc-topic-foundations .pc-lesson').length"),3);
      assert.match(await t('#pc-topic-foundations .pc-calculator:not([hidden]) .pc-values'), /2\.0171 kJ.*1\.455 kJ.*5\.7631 J\/K/s);
      const foundation='#pc-topic-foundations';
      await click(foundation+' .pc-lesson:nth-child(2) summary');
      await click(foundation+' .pc-lesson:nth-child(2) [data-step=all]');
      assert.equal(await js("document.querySelectorAll('#pc-topic-foundations .pc-lesson:nth-child(2) li:not([hidden])').length"),4);
      await click(foundation+' .pc-lesson:nth-child(2) .pc-lesson-tools');
      assert.match(await t(foundation+' .pc-calculator:not([hidden]) .pc-values'), /-91\.963 kJ\/mol/);
      await click('[aria-controls=pc-topic-vapor]');
      assert.equal(await js("document.querySelector('#pc-topic-foundations').hidden"),true);
      assert.match(await t('#pc-topic-vapor .pc-values'), /气液两相.*0\.37023.*0\.59001.*36\.295%/s);
      await wait(()=>js("document.querySelector('#pc-topic-vapor canvas').toDataURL().length>3500"));
      await temp("const graph=q('#pc-topic-vapor canvas'); const rect=graph.getBoundingClientRect(); graph.dispatchEvent(new MouseEvent('click',{clientX:rect.left+rect.width*.32,clientY:rect.top+rect.height*.45,bubbles:true}));");
      assert.notEqual(await js("document.querySelector('#pc-topic-vapor input[name=z]').value"),'0.45');
      await temp("change('#pc-topic-vapor input[name=A]',1.5);");
      assert.match(await t('#pc-topic-vapor .pc-values'), /共沸点xₐ=yₐ=/);
      await click('#pc-topic-vapor .pc-model-action');
      assert.match(await t('#pc-topic-vapor .pc-values'), /当前相区共沸.*需由总焓或过程确定/s);
      assert.equal(await js("document.querySelector('#pc-panel-thermo > .pc-grid').hidden"),true);
      await send('Emulation.setDeviceMetricsOverride',{width:360,height:850,deviceScaleFactor:1,mobile:true});
      await js("document.querySelector('#pc-topic-vapor .pc-calculator canvas').scrollIntoView({block:'center'})");
      assert.ok(await js("document.documentElement.scrollWidth<=innerWidth"),'360px VLE overflow');
      await shot('mobile-physical-chemistry-vapor');
      await click('[aria-controls=pc-topic-ellingham]');
      assert.match(await t('#pc-topic-ellingham .pc-values'), /Fe₂O₃.*-19\.566 · 氧化不利/s);
      await temp("change('#pc-topic-ellingham input[name=logP]',-10);");
      assert.match(await t('#pc-topic-ellingham .pc-values'), /Fe₂O₃[^·]*· 氧化有利/);
      await click('#pc-tab-electro');
      await click('[aria-controls=pc-topic-electrolyte]');
      assert.match(await t('#pc-topic-electrolyte .pc-calculator:not([hidden]) .pc-values'), /1 mmol\/kg \/ 0\.96362.*3 mmol\/kg \/ 0\.87951/s);
      await temp("change('#pc-topic-electrolyte select',1,'change');");
      assert.match(await t('#pc-topic-electrolyte .pc-calculator:not([hidden]) .pc-values'), /12\.618 mS\/m.*27\.114 mS\/m/s);
      await click('[aria-controls=pc-topic-pourbaix]');
      assert.match(await t('#pc-topic-pourbaix .pc-values'), /Fe\(OH\)₃\(am\) 固态稳定/);
      await temp("change('#pc-topic-pourbaix input[name=E]',-1);");
      assert.match(await t('#pc-topic-pourbaix .pc-values'), /Fe\(s\) 金属稳定.*低于析氢平衡线/s);
      await temp("change('#pc-topic-pourbaix input[name=E]',0.2);change('#pc-topic-pourbaix input[name=pH]',1);");
      assert.match(await t('#pc-topic-pourbaix .pc-values'), /Fe²⁺ 溶解态/);
      await temp("change('#pc-topic-pourbaix input[name=pH]',7);");
      await wait(()=>js("document.querySelector('#pc-topic-pourbaix canvas').toDataURL().length>4500"));
      await js("document.querySelector('#pc-topic-pourbaix canvas').scrollIntoView({block:'center'})");
      assert.ok(await js("document.documentElement.scrollWidth<=innerWidth"),'360px Pourbaix overflow');
      await shot('mobile-physical-chemistry-pourbaix');
      assert.equal(await js("document.querySelectorAll('.pc-quiz').length"),4,'No added exercises');
      const phaseChecks = await js(`(() => {
        let checks=0, error=0, curveError=0;
        for (const A of [0,.5,.9,1.1,1.5,1.8]) for(const P of [50,101.325,150]) {
          const model=pcVleEquilibrium(P,A);
          for(let i=1;i<100;i++){
            const z=i/100, low=model.bubble(z), high=model.dew(z);
            if(high<low-1e-7)throw new Error('inverted VLE envelope');
            if(high-low<1e-7)continue;
            const T=(low+high)/2, state=pcVleState(model,z,T);
            error=Math.max(error,Math.abs(state.x*(1-state.vaporFraction)+state.y*state.vaporFraction-z));
            curveError=Math.max(curveError,Math.abs(model.bubble(state.x)-T),Math.abs(model.dew(state.y)-T));
            checks++;
          }
        }
        const azeo=pcVleEquilibrium(101.325,1.5);
        const atAzeo=pcVleState(azeo,azeo.azeotrope,azeo.bubble(azeo.azeotrope));
        const atPure=pcVleState(azeo,0,azeo.bubble(0));
        const area = points=>Math.abs(points.reduce((sum,a,i)=>{
          const b=points[(i+1)%points.length];return sum+a[0]*b[1]-a[1]*b[0];
        },0))/2;
        const polygonErrors=[-10,-6,-2].map(logA=>{
          const regions=pcExtraModels.pourbaix.evaluate({pH:7,E:0,logA}).chart.regions;
          return Math.abs(regions.reduce((sum,r)=>sum+area(r.points),0)-14*2.6);
        });
        return {checks,error,curveError,atAzeo,atPure,polygonErrors,janaf:pcJanafAt(pcOxides[1][3],1000)};
      })()`);
      assert.ok(phaseChecks.checks>1700&&phaseChecks.error<1e-9&&phaseChecks.curveError<1e-8);
      assert.equal(phaseChecks.atAzeo.phase,'共沸');
      assert.equal(phaseChecks.atAzeo.vaporFraction,undefined);
      assert.equal(phaseChecks.atPure.phase,'纯组分气液共存');
      assert.equal(phaseChecks.janaf,-561.866);
      assert.ok(phaseChecks.polygonErrors.every(error=>error<1e-10));

      await click('#pc-tab-statistical');
      await wait(()=>js("!document.querySelector('#pc-panel-statistical').hidden && document.querySelectorAll('#pc-panel-statistical .pc-chart').length===2"));
      assert.match(await t('#pc-panel-statistical .pc-values'),/8\.2758%.*3\.6519 J\/\(mol·K\)/s);
      assert.ok(await js("document.documentElement.scrollWidth<=innerWidth"),'360px physical chemistry statistical tab overflow');
      await click('#pc-tab-colloids');
      await wait(()=>js("!document.querySelector('#pc-panel-colloids').hidden && document.querySelectorAll('#pc-panel-colloids .pc-lesson').length===3"));
      assert.match(await t('#pc-panel-colloids .pc-calculator:not([hidden]) .pc-values'),/6\.7966 nm/);
      assert.ok(await js("document.documentElement.scrollWidth<=innerWidth"),'360px physical chemistry colloids tab overflow');
      await send('Page.navigate',{url:new URL('statistical-thermodynamics.html',main).href});
      await wait(()=>js("document.querySelectorAll('.pc-chart').length===2"));
      assert.match(await t('.pc-values'),/8\.2758%.*3\.6519 J\/\(mol·K\)/s);
      await temp("change('input[name=g1]',2);");
      assert.match(await t('.pc-values'),/15\.287%/);
      assert.ok(await js("document.documentElement.scrollWidth<=innerWidth"),'360px statistical thermodynamics overflow');
      assert.equal(await js("document.querySelectorAll('.pc-quiz').length"),0);
      await send('Page.navigate',{url:new URL('colloid-chemistry.html',main).href});
      await wait(()=>js("document.querySelectorAll('.pc-lesson').length===3"));
      assert.match(await t('.pc-calculator:not([hidden]) .pc-values'),/6\.7966 nm/);
      await temp("change('input[name=salt]',8);");
      assert.match(await t('.pc-calculator:not([hidden]) .pc-values'),/3\.3983 nm/);
      await temp("change('select',1,'change');");
      assert.match(await t('.pc-calculator:not([hidden]) .pc-values'),/0\.87353 μm²\/s/);
      await temp("change('select',2,'change');change('input[name=logC]',2);");
      assert.match(await t('.pc-calculator:not([hidden]) .pc-values'),/胶束中所含的表面活性剂92 mmol\/L/);
      assert.ok(await js("document.documentElement.scrollWidth<=innerWidth"),'360px colloid overflow');
      assert.equal(await js("document.querySelectorAll('.pc-quiz').length"),0);
      await send('Emulation.setDeviceMetricsOverride',{width:1365,height:1050,deviceScaleFactor:1,mobile:false});
      await send('Page.navigate',{url:new URL('physical-chemistry.html',main).href});
      await wait(()=>js("Boolean(document.querySelector('#pc-panel-kinetics .pc-topic-link'))"));
      await click('#pc-tab-kinetics');
      assert.equal(await js("document.querySelector('#pc-panel-kinetics .pc-topic-link').getAttribute('href')"), 'index.html#fick');
      await click('#pc-panel-kinetics .pc-topic-link');
      await wait(()=>js("location.hash==='#fick' && current==='fick'"));
    }
    await send('Page.enable');await send('Runtime.enable');await send('Network.enable');
    if(apkAssets) await send('Fetch.enable',{patterns:[{urlPattern:'*'}]});
    else if(!original) await send('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
    if(apkAssets) await send('Page.addScriptToEvaluateOnNewDocument',{source:
      "window.MaterialsAndroid={savePng: data=>{window.androidExport=data;},pickCsv: kind=>{window.androidCsvPick=kind;},saveCsv:(text,name)=>{window.androidCsvSave={text,name};}};"
    });
    await send('Emulation.setDeviceMetricsOverride',{width:1365,height:950,deviceScaleFactor:1,mobile:false});
    await send('Page.navigate',{url:original?main:new URL('#materials',main).href});
    if(original){
      await wait(()=>js("document.querySelector('#dislocationBasicPlayButton')!==null && Boolean(document.querySelector('#sceneHost canvas'))"),22000);
      await click('[data-module=dislocations]');
      await temp("change('#dislocationGlideSlider',2.18);");
      await click('#dislocationBasicPlayButton');
      await wait(()=>js("Number(document.querySelector('#dislocationGlideSlider').value)<2.12"));
      assert.match(await t('#dislocationBasicPlayButton'),/暂停/);
      await click('#dislocationBasicPlayButton');
      await click('[data-dislocation-experiment=fcc]');
      await click('[data-fcc-dislocation=shockley]');
      await temp("change('#dislocationFormationSlider',99);");
      await click('#dislocationFormationPlayButton');
      await wait(()=>js("document.querySelector('#dislocationFormationSlider').value==='100'"));
      assert.match(await t('#dislocationFormationPlayButton'),/播放形成/);
      assert.match(await t('#dislocationStageReadout'),/层错/);
      await click('[data-dislocation-experiment=frank-read]');
      await temp("change('#dislocationFrankReadSlider',98);");
      await click('#dislocationFrankReadPlayButton');
      await wait(()=>js("Number(document.querySelector('#dislocationFrankReadSlider').value)<25"));
      assert.equal(await js("document.querySelectorAll('video,audio').length"),0);
      assert.equal(external.some(url=>/\.(mp4|m3u8|webm)(?:$|\?)/i.test(url)),false);
      await click('[data-module=ternary-phase]');
      assert.equal(await js("document.querySelector('#ternaryDiagramSelect').options.length"),4);
      await click('#ternaryApplySectionButton');
      assert.match(await t('#ternarySectionStatus'),/水平截面.*相区交线/);
      await click('[data-ternary-section-mode=vertical]');
      await click('#ternaryApplySectionButton');
      assert.match(await t('#ternarySectionStatus'),/垂直截面.*相区交线/);
      console.log('PASS original online: basic bounce, FCC finish, F-R repeat; no video elements or media requests; four diagram types and both ternary sections.');
      return;
    }
    if(catalogOnly){
      await checkCatalog();
      assert.deepEqual(errors,[],'Browser runtime errors');
      assert.deepEqual(external,[],'Unexpected network activity');
      console.log('PASS course catalog: '+(apkAssets?'simulated WebView':'offline browser'));
      return;
    }
    if(chemistryOnly){
      await checkChemistry();
      assert.deepEqual(errors,[],'Browser runtime errors');
      assert.deepEqual(external,[],'Unexpected network activity');
      console.log('PASS polymer/inorganic chemistry: '+(apkAssets?'simulated WebView':'offline browser'));
      return;
    }
    if(physicalChemistryOnly){
      await checkPhysicalChemistry();
      assert.deepEqual(errors,[],'Browser runtime errors');
      assert.deepEqual(external,[],'Unexpected network activity');
      console.log('PASS physical chemistry: '+(apkAssets?'simulated WebView':'offline browser'));
      return;
    }
    if(!practicesOnly){
    await wait(()=>js("!document.querySelector('#material-directory').hidden"));
    assert.deepEqual(await js("[...document.querySelectorAll('.tabs [data-tab]')].map(x=>x.dataset.tab)"),['materials','physchem','testing','polymer','inorganic']);
    assert.deepEqual(await js("[...document.querySelectorAll('#material-directory a')].map(a=>a.hash.slice(1)).sort()"),
      ['indices','structures','defects','slip','binary','iron','ternary','solidification','diffusion','fick','fit','heat',
        'nucleation','annealing','freeenergy','interfaces','aging','markers','reciprocal','pointdefects','data-diffusion','data-annealing'].sort());
    await shot('offline-material-directory');
    await click('#material-directory a[href="#indices"]');
    await wait(()=>js("document.querySelector('#index-layer')?.value==='1'"));
    assert.ok(await js("Boolean(document.querySelector('.brand-mark svg'))"),'Brand icon renders inline SVG');
    assert.equal(await js("document.querySelector('.brand-mark').textContent.includes('⬡')"),false,'Brand icon has no tofu glyph');
    assert.match(await t('#results'),/满足晶带定律/);
    await shot('offline-desktop');
    const image=()=>js("document.querySelector('#scene').toDataURL()");
    let before=await image();
    await js("document.querySelector('#scene').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}))");
    await delay(95);
    assert.notEqual(await image(),before,'Keyboard rotates model');
    const bounds=await js("JSON.stringify(document.querySelector('#scene').getBoundingClientRect())").then(JSON.parse);
    const mx=Math.round(bounds.x+bounds.width*.5),my=Math.round(bounds.y+bounds.height*.45);
    await send('Input.dispatchMouseEvent',{type:'mousePressed',x:mx,y:my,button:'left',clickCount:1});
    await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:mx+105,y:my+35,buttons:1});
    await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:mx+105,y:my+35,button:'left',clickCount:1});
    await delay(95);assert.notEqual(await image(),before,'Pointer rotates model');
    await click('#camera-reset');await click('#save');
    if(apkAssets) assert.match(await js('window.androidExport'),/^data:image\/png;base64,iVBORw0KGgo/);
    await click('#index-system [data-value=hex]');
    assert.match(await t('#results'),/0\.0000|1\.6330/);
    await temp("change('#ix-plane input',2);");
    assert.match(await t('#index-status'),/h \+ k \+ i = 0/);
    await temp("change('#ix-plane input',0);change('#index-layer',0);");
    assert.match(await t('#results'),/1\.6330/);
    await click('#index-system [data-value=cubic]');
    await temp("change('#index-layer',99);");
    assert.match(await t('#index-status'),/晶胞外/);
    await click('#index-mode [data-value=dir]');
    assert.match(await t('#results'),/晶向/);
    const slipDiagram=()=>js("document.querySelector('#slip-projection').toDataURL()");
    const slipRows=()=>js("document.querySelectorAll('#slip-rows tr').length");
    const readSlipAxis=()=>js("['x','y','z'].map(axis=>Number(document.querySelector('#slip-axis-'+axis).value))");
    const setSlipAxis=async (u,v,w)=>{
      await temp(`change('#slip-axis-x',${u});change('#slip-axis-y',${v});change('#slip-axis-z',${w});`);
      await click('#slip-form button[type=submit]');
    };
    const slipPanelOpen=()=>js("!!document.querySelector('#slip-panel')?.getClientRects().length");
    await click('a.material-related');
    await wait(slipPanelOpen);
    assert.equal(await js("location.hash"),'#slip');
    assert.equal(await js("document.querySelector('#index-controls')"),null);
    await temp("change('#slip-structure','fcc','change');");
    await setSlipAxis(0,0,1);
    assert.equal(await slipRows(),12,'FCC {111}⟨110⟩ systems');
    assert.match(await t('#slip-summary'),/0\.4082/);
    assert.match(await t('#slip-summary'),/8\s*(?:个|组|套)/,'All FCC [001] maxima are counted');
    assert.match(await t('#slip-selected'),/54\.7/,'FCC [001] angle to a {111} pole');
    assert.match(await t('#slip-selected'),/45(?:\.\d+)?\s*°/,'FCC [001] angle to a maximally stressed ⟨110⟩ axis');
    await wait(async()=>(await slipDiagram()).length>4000);
    const initialSlipDiagram=await slipDiagram();
    const initialSlipReadout=await t('#slip-selected');
    await click('#slip-net');
    await wait(async()=>(await slipDiagram())!==initialSlipDiagram);
    assert.equal(await t('#slip-selected'),initialSlipReadout,'The projection grid does not change the calculation');
    await click('#slip-net');
    await wait(async()=>(await slipDiagram())===initialSlipDiagram);
    await click('#slip-rows tr:last-child [data-slip-id]');
    await wait(async()=>(await slipDiagram())!==initialSlipDiagram);
    assert.notEqual(await t('#slip-selected'),initialSlipReadout,'Selecting a row updates the linked angle readout');
    await setSlipAxis(0,0,0);
    assert.match(await t('#slip-message'),/零|非零/,'Zero loading direction is rejected');
    await setSlipAxis(0,0,1);
    assert.match(await t('#slip-summary'),/0\.4082/,'Valid direction restores calculations');
    await temp(`
      const canvas=q('#slip-projection');
      const rect=canvas.getBoundingClientRect();
      const radius=Math.min(canvas.clientWidth,canvas.clientHeight)/2-27;
      const clientX=rect.left+canvas.clientLeft+canvas.clientWidth/2+radius/2;
      const clientY=rect.top+canvas.clientTop+canvas.clientHeight/2;
      canvas.dispatchEvent(new MouseEvent('click',{clientX,clientY,bubbles:true}));
    `);
    await wait(async()=>Math.abs((await readSlipAxis())[0])>.5);
    const pickedSlipAxis=await readSlipAxis();
    assert.ok(Math.abs(pickedSlipAxis[0]-.8)<.035 && Math.abs(pickedSlipAxis[1])<.035 &&
      Math.abs(pickedSlipAxis[2]-.6)<.035,'Disk click maps to the inverse stereographic direction');
    await setSlipAxis(0,0,1);
    await temp("change('#slip-structure','bcc','change');change('#slip-family','all','change');");
    assert.equal(await slipRows(),48,'BCC families total');
    assert.match(await t('#slip-summary'),/0\.4714/,'BCC [001] maximum includes the {112} family');
    for(const [family,count] of [['110',12],['112',12],['123',24]]){
      await temp(`change('#slip-family','${family}','change');`);
      assert.equal(await slipRows(),count,`BCC {${family}}⟨111⟩ systems`);
    }
    await temp("change('#slip-family','110','change');");
    assert.match(await t('#slip-summary'),/0\.4082/,'Restricting BCC to {110} updates the maximum');
    await js("window.scrollTo(0,0);true");
    await delay(170);
    await shot('offline-slip-projection');
    await tab('indices');
    assert.equal(await slipPanelOpen(),false,'Returning to geometry closes the separate slip page');
    assert.ok(await js("document.querySelector('#index-mode')?.getClientRects().length"),'Index controls are visible again');
    await tab('structures');
    assert.equal(await slipPanelOpen(),false,'Slip tools do not leak into other pages');
    await temp("change('#structure-mode','oct','change');");
    assert.match(await t('#results'),/0\.414/);
    await temp("change('#structure','bcc','change');change('#structure-mode','tet','change');");
    assert.match(await t('#results'),/0\.291/);
    await temp("change('#structure','hcp','change');change('#structure-mode','stack','change');");
    assert.match(await t('#results'),/A → B → A/);
    await click('#cs-family [data-value=ionic]');
    assert.equal(await js("document.querySelector('#structure').options.length"),9);
    for(const key of ['cscl','nacl','blende','wurtzite','caf','perov','rutile','silica','spinel']){
      await temp(`change('#structure','${key}','change');change('#structure-mode','coord','change');`);
      assert.match(await t('#results'),/配位壳/);
    }
    await temp("change('#focus','O');");
    assert.match(await t('#results'),/1 Mg \+ 3 Al/);
    await tab('defects');
    await temp("change('#df-kind','screw','change');");
    assert.match(await t('#results'),/b ∥ ξ/);
    await click('#df-play');
    await wait(()=>js("Number(document.querySelector('#df-time').value)>52"));
    await click('#df-play');
    await temp("change('#df-time',99);");
    await click('#df-play');
    await wait(()=>js("Number(document.querySelector('#df-time').value)<97"));
    assert.match(await t('#df-play'),/暂停滑移/);
    await click('#df-play');
    await click('#df-family [data-value=fcc]');
    await temp("change('#df-kind','shockley','change');change('#df-time',85);");
    assert.match(await t('#results'),/层错带/);
    assert.match(await t('#results'),/ABCAB│ABCA/);
    await temp("change('#df-kind','frank','change');change('#df-time',85);");
    assert.match(await t('#results'),/形成层错环/);
    await click('#df-family [data-value=source]');
    await click('#df-source-frames [data-value="0.42"]');
    assert.match(await t('#results'),/达到临界半圆/);
    await click('#df-source-frames [data-value="0.66"]');
    assert.match(await t('#results'),/反平行线段逐渐靠近/);
    await shot('frank-read-before-release');
    await click('#df-source-frames [data-value="0.72"]');
    assert.match(await t('#results'),/接触湮灭 · 闭合环脱离.*已释放位错环1/s);
    assert.ok(await js(`(() => {
      const before=frankReadGeometry(frankReadRelease-1e-6);
      const after=frankReadGeometry(frankReadRelease);
      const n=frankReadSamples, same=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])<1e-5);
      const outside=before.source.slice(n,-n);
      const inside=[...before.source.slice(0,n+1),...before.source.slice(-n)];
      return after.loop.length===outside.length && after.source.length===inside.length
        && after.loop.every((p,i)=>same(p,outside[i]))
        && after.source.every((p,i)=>same(p,inside[i]))
        && same(after.loop[0],after.loop.at(-1)) && same(after.loop[0],after.source[n]);
    })()`));
    await temp("change('#df-time',90);");
    assert.match(await t('#results'),/已释放位错环1/);
    await shot('frank-read-after-release');
    await click('#df-source-frames [data-value="1"]');await click('#df-step');
    assert.match(await t('#results'),/钉扎段开始弓出.*已释放位错环1/s);
    await click('#df-reset');
    assert.match(await t('#results'),/已释放位错环0/);
    await tab('ternary');
    assert.equal(await js("document.querySelector('#tern-type').options.length"),6);
    assert.equal(await js("document.querySelector('#tern-type option[value=p3]').disabled"),true);
    await click('#tern-palette [data-value=LB]');
    await click('#tern-only');await click('#tern-only');
    await click('#tern-drag');
    const tb=await js("JSON.stringify(document.querySelector('#scene').getBoundingClientRect())").then(JSON.parse);
    const tx=tb.x+tb.width/2,ty=tb.y+tb.height/2;
    await send('Input.dispatchMouseEvent',{type:'mousePressed',x:tx,y:ty,button:'left',clickCount:1});
    await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:tx+70,y:ty-26,buttons:1});
    await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:tx+70,y:ty-26,button:'left',clickCount:1});
    assert.equal(await js("document.querySelector('#tern-home').hidden"),false);
    await click('#tern-home');await click('#tern-drag');
    for(const key of ['imm','lim','ppeIn','ppe','eep']){
      const temps = ['ppeIn','ppe','eep'].includes(key) ? [0.55, 0.40, 0.20] : [0.55];
      for (const tVal of temps) {
        await temp(`change('#tern-type','${key}','change');change('#tern-t',${tVal});`);
        await click('#tern-form button[type=submit]');
        assert.match(await t('#slice-name'),/等温截面/);
        assert.ok(await js("document.querySelector('#slice').toDataURL().length>2500"));
        assert.ok(await js(`(() => {
          const regs = sectionRegions(ternaryTypes['${key}'], ${tVal});
          if (!regs.length) return false;
          let area = 0;
          for (const r of regs) {
            for (const pt of r.p) if (pt.some(v => !Number.isFinite(v))) return false;
            area += Math.abs(signedArea(r.p));
          }
          return area > 0.49;
        })()`), `Valid ternary slice geometry for ${key} at T=${tVal}`);
      }
      await click('#tern-mode [data-value=vertical]');
      await click('#tern-form button[type=submit]');
      assert.match(await t('#slice-name'),/垂直截面/);
      assert.ok(await js("document.querySelector('#slice').toDataURL().length>2500"));
      await click('#tern-mode [data-value=horizontal]');
    }
    await temp("change('#tern-t',1.03)");
    await click('#tern-form button[type=submit]');
    assert.match(await t('#tern-status'),/0\.04–1\.02/);
    await click('#tern-mode [data-value=vertical]');
    await temp("change('#tern-1-0',95)");
    await click('#tern-form button[type=submit]');
    assert.match(await t('#tern-status'),/合计须为 100%/);
    await temp("change('#tern-1-0',100);change('#tern-1-1',0)");
    await click('#tern-form button[type=submit]');
    assert.match(await t('#tern-status'),/两个不同/);
    await temp("change('#tern-1-0',20);change('#tern-1-1',50);change('#tern-1-2',30)");
    await click('#tern-form button[type=submit]');
    assert.match(await t('#results'),/A20% · B50% · C30%/);
    await shot('offline-ternary');
    await click('#tern-clear');
    assert.equal(await js("document.querySelector('#slice-wrap').hidden"),true);
    assert.equal(await t('#tern-projection-toggle'),'凝固过程');
    assert.ok(await js("document.querySelector('.intro').contains(document.querySelector('#tern-projection-toggle'))&&document.querySelector('#tern-projection-toggle').offsetHeight>=48"));
    await click('#tern-projection-toggle');
    assert.equal(await js("document.querySelector('#tern-projection').hidden"),false);
    assert.match(await t('#tern-projection-comp'),/A60%/);
    assert.equal(await js("document.querySelector('#tern-lecture')"),null);
    assert.match(await js("document.querySelector('#tern-projection-canvas').getAttribute('aria-label')"),/BC 边 L → β \+ γ/);
    await temp("change('#tern-type','ppe','change')");
    const setCoursePoint=async (a,b,c)=>{
      await temp(`change('#tern-projection-A',${a});change('#tern-projection-B',${b});change('#tern-projection-C',${c});`);
      await click('#tern-projection-form button[type=submit]');
    };
    await setCoursePoint(20,53,27);
    assert.match(await t('#tern-projection-comp'),/^A20% · B53% · C27%$/);
    assert.match(await t('#tern-overlap-result'),/e₁ → P 共晶.*P 点四相包共晶.*P → p₂ 包晶/);
    assert.deepEqual(await js("[...document.querySelectorAll('[data-reaction-edge]')].map(key=>key.textContent)"),
      ['AB 包晶','AC 共晶','BC 包晶']);
    assert.equal(await js("new Set([...document.querySelectorAll('[data-reaction-edge]')].map(key=>getComputedStyle(key,'::before').borderTopColor)).size"),3);
    assert.match(await js("document.querySelector('#tern-projection-canvas').getAttribute('aria-label')"),
      /AB 边 L \+ α → β.*AC 边 L → α \+ γ.*BC 边 L \+ γ → β/);
    assert.match(await t('#tern-projection-steps'),/L → γ.*L → α \+ γ.*L \+ α → β \+ γ.*L \+ γ → β.*γ 先耗尽.*L → β.*凝固结束.*固态单析.*固态双析/s);
    assert.ok(await js("document.querySelector('#tern-cooling-curve').toDataURL().length>2500"));
    const overview=await js("['#tern-projection-canvas','#tern-cooling-curve'].map(id=>document.querySelector(id).toDataURL())");
    await click('#tern-step-next');
    assert.match(await t('#tern-step-current'),/第 1 \/.*液态冷却/);
    await click('#tern-step-next');
    assert.match(await t('#tern-step-current'),/第 2 \/.*匀晶/);
    const highlighted=await js("['#tern-projection-canvas','#tern-cooling-curve'].map(id=>document.querySelector(id).toDataURL())");
    assert(highlighted.every((value,i)=>value!==overview[i]));
    await click('#tern-step-back');
    assert.match(await t('#tern-step-current'),/第 1 \//);
    await click('#tern-step-all');
    await shot('offline-projection-course');
    const reactionMap=await js("document.querySelector('#tern-projection-canvas').toDataURL()");
    await click('#tern-projection-areas [data-value=residual]');
    assert.equal(await js("document.querySelector('#tern-projection-areas [data-value=residual]').getAttribute('aria-pressed')"),'true');
    assert.match(await t('#tern-residual-result'),/经过 P 点四相反应后，在 P → p₂ 上 γ 先耗尽，剩余液相/);
    assert.notEqual(await js("document.querySelector('#tern-projection-canvas').toDataURL()"),reactionMap);
    const grooveMap=await js("document.querySelector('#tern-projection-canvas').toDataURL()");
    await click('#tern-projection-areas [data-value=p-residual]');
    assert.match(await t('#tern-p-residual-result'),/α 先耗尽，P 点反应后剩余液相.*沿 P → p₂ 继续包晶/);
    assert.equal(await js("document.querySelector('#tern-residual-result').hidden"),true);
    assert.notEqual(await js("document.querySelector('#tern-projection-canvas').toDataURL()"),grooveMap);
    await js("document.querySelector('#tern-projection-canvas').scrollIntoView({block:'center'}); true");
    await shot('offline-projection-p-residual');
    await click('#tern-projection-areas [data-value=residual]');
    await setCoursePoint(40,56,4);
    assert.match(await t('#tern-residual-result'),/p₁ → P 上 α 先耗尽，剩余液相 52\.23%/);
    assert.match(await t('#tern-projection-steps'),/沿包晶线转变.*包晶后继续匀晶.*L → β/s);
    await shot('offline-projection-residual');
    assert.equal(await js("document.querySelector('#tern-region-guide').open"),false);
    await click('#tern-region-guide summary');
    await wait(()=>js("document.querySelectorAll('#tern-region-grid canvas').length===6 && [...document.querySelectorAll('#tern-region-grid canvas')].every(c=>c.toDataURL().length>2500)"));
    assert.match(await t('#tern-region-grid'),/初晶区.*共晶／包晶区.*四相平衡反应区.*固相单相区.*固态单析区.*固态双析区/s);
    assert.match(await t('#tern-region-grid'),/BC L \+ γ → β/);
    assert.doesNotMatch(await t('#tern-region-grid'),/粗色段/);
    await shot('offline-projection-guide');
    await temp("change('#tern-type','eep','change')");
    assert.match(await t('#tern-region-grid'),/BC L → β \+ γ/);
    assert.equal(await t('[data-reaction-edge].tern-bc-key'),'BC 共晶');
    await setCoursePoint(32,50,18);
    assert.match(await t('#tern-overlap-result'),/p₁ → P 包晶.*产物固溶体继续匀晶.*P → e₂ 共晶/);
    assert.match(await t('#tern-projection-steps'),/35\.91% 降至 35\.34%/);
    assert.doesNotMatch(await t('#tern-projection-steps'),/四相包共晶/);
    await click('#tern-projection-areas [data-value=residual]');
    assert.match(await t('#tern-residual-result'),/α 先耗尽.*35\.91%.*继续匀晶后接入共晶/);
    await temp("change('#tern-type','ppeIn','change')");
    assert.equal(await js("document.querySelector('#tern-type').selectedOptions[0].textContent"),'两包一共型 · AB、AC 包晶');
    assert.deepEqual(await js("[...document.querySelectorAll('[data-reaction-edge]')].map(key=>key.textContent)"),
      ['AB 包晶','AC 包晶','BC 共晶']);
    assert.match(await t('#tern-region-grid'),/AB L \+ α → β.*AC L \+ α → γ.*BC L → β \+ γ/s);
    await click('#tern-projection-areas [data-value=residual]');
    await setCoursePoint(35,61,4);
    assert.match(await t('#tern-residual-result'),/p₁ → P 上 α 先耗尽，剩余液相/);
    assert.match(await t('#tern-projection-steps'),/沿包晶线转变.*包晶后继续匀晶.*L → β.*凝固结束.*最终组织/s);
    await setCoursePoint(35,8,57);
    assert.match(await t('#tern-residual-result'),/p₂ → P 上 α 先耗尽，剩余液相/);
    assert.match(await t('#tern-projection-steps'),/沿包晶线转变.*包晶后继续匀晶.*L → γ.*凝固结束.*最终组织/s);
    await js("document.querySelector('#tern-projection-canvas').scrollIntoView({block:'center'}); true");
    await shot('offline-projection-two-residuals');
    await setCoursePoint(20,39,41);
    assert.match(await t('#tern-projection-steps'),/L \+ α → γ.*包晶后继续匀晶.*L → β \+ γ.*凝固结束/s);
    assert.doesNotMatch(await t('#tern-projection-steps'),/四相包共晶/);
    await setCoursePoint(39,45,16);
    assert.match(await t('#tern-projection-steps'),/四相包共晶.*液相在四相反应阶段耗尽，α 尚有剩余/s);
    await click('#tern-projection-areas [data-value=p-residual]');
    assert.match(await t('#tern-p-residual-result'),/在 P 点终凝，剩余液相 0%/);
    await temp("change('#tern-type','ppe','change')");
    await click('#tern-region-guide summary');
    await click('#tern-projection-areas [data-value="reaction"]');
    assert.equal(await js("document.querySelector('#tern-projection-areas [data-value=reaction]').getAttribute('aria-pressed')"),'true');
    await setCoursePoint(36,22,42);
    assert.match(await t('#tern-projection-steps'),/L → γ.*L → α \+ γ.*液相在四相反应阶段耗尽.*γ \+ \(α \+ γ\) \+ \(β \+ γ\) \+ αⅡ \+ βⅡ/s);
    assert.doesNotMatch(await t('#tern-projection-steps'),/沿出线/);
    await setCoursePoint(34,47,19);
    assert.match(await t('#tern-projection-steps'),/L → α.*L \+ α → β.*L \+ α → β \+ γ.*L \+ γ → β.*液相先耗尽.*固态保留 β \+ γ.*固态双析/s);
    assert.doesNotMatch(await t('#tern-projection-steps'),/包晶后继续匀晶/);
    await temp("const canvas=q('#tern-projection-canvas');const bounds=canvas.getBoundingClientRect();const [x,y]=projectionScale(canvas).map([.14,.57,.29]);canvas.dispatchEvent(new MouseEvent('click',{clientX:bounds.left+canvas.clientLeft+x,clientY:bounds.top+canvas.clientTop+y,bubbles:true}));");
    assert.ok(await js("['A','B','C'].every((s,i)=>Math.abs(Number(document.getElementById('tern-projection-'+s).value)-[14,57,29][i])<.5)"));
    assert.match(await t('#tern-projection-steps'),/沿出线继续包晶.*γ 先耗尽.*最终组织/s);
    assert.doesNotMatch(await t('#tern-projection-steps'),/四相包共晶/);
    await click('#tern-projection-areas [data-value=residual]');
    assert.match(await t('#tern-residual-result'),/P → p₂ 上 γ 先耗尽，剩余液相/);
    await temp("change('#tern-projection-A',27.475);change('#tern-projection-B',24.375);change('#tern-projection-C',48.15);");
    await click('#tern-projection-form button[type=submit]');
    assert.match(await t('#tern-projection-steps'),/L 与 α 同时耗尽.*凝固结束.*最终组织/s);
    assert.match(await t('#tern-residual-result'),/未发生原固相先耗尽并留液/);
    await click('#tern-projection-areas [data-value=p-residual]');
    assert.match(await t('#tern-p-residual-result'),/b′c′ 为 L 与 α 同时耗尽的分界.*在 P 点终凝/);
    await click('#tern-projection-form button[type=submit]');
    assert.equal(await t('#tern-projection-status'),'');
    assert.equal(await js("document.querySelector('#tern-type option[value=p3]').disabled"),false);
    await temp("change('#tern-type','p3','change')");
    assert.deepEqual(await js("[...document.querySelectorAll('[data-reaction-edge]')].map(key=>key.textContent)"),
      ['AB 共晶','AC 包晶','BC 包晶']);
    assert.match(await js("document.querySelector('#tern-projection-canvas').getAttribute('aria-label')"),
      /AB 边 L → α \+ β.*AC 边 L \+ α → γ.*BC 边 L \+ β → γ/);
    await setCoursePoint(37,26,37);
    assert.match(await t('#tern-overlap-result'),/e₁ → P 共晶.*P 点四相包晶.*P → p₁ 包晶/);
    assert.match(await t('#tern-projection-steps'),/L → α \+ β.*L \+ α \+ β → γ.*β 先耗尽.*L \+ α → γ.*凝固结束.*固态双析.*最终组织/s);
    await click('#tern-projection-areas [data-value=p-residual]');
    assert.match(await t('#tern-p-residual-result'),/β 先耗尽，P 点反应后剩余液相 42\.38%，沿 P → p₁/);
    await js("document.querySelector('#tern-projection-canvas').scrollIntoView({block:'center'}); true");
    await delay(180);
    await shot('offline-projection-one-in-two-out');
    await setCoursePoint(17,46,37);
    assert.match(await t('#tern-p-residual-result'),/α 先耗尽，P 点反应后剩余液相 36\.73%，沿 P → p₂/);
    assert.match(await t('#tern-projection-steps'),/α 先耗尽.*沿出线继续包晶.*L \+ β → γ/s);
    await setCoursePoint(20,34.25,45.75);
    assert.match(await t('#tern-p-residual-result'),/α 和 β 同时耗尽，P 点反应后剩余液相 50\.00%.*继续匀晶/);
    assert.doesNotMatch(await t('#tern-projection-steps'),/沿出线继续包晶/);
    await setCoursePoint(35,35,30);
    assert.match(await t('#tern-p-residual-result'),/在 P 点终凝，剩余液相 0%/);
    await click('#tern-projection-toggle');
    assert.equal(await js("document.querySelector('#tern-type').value"),'ppe');
    assert.equal(await js("document.querySelector('#tern-type option[value=p3]').disabled"),true);
    await click('#tern-projection-toggle');
    assert.equal(await js(`(() => {
      let checked=0;
      for(const key of ["ppe","eep","ppeIn","p3"]){
        const model=projectionModel(ternaryTypes[key],false);
        const outlets=courseInvariantLiquidTriangles(model);
        const overlap=outlets[0].points;
        const peritectics=model.lines.filter(line=>line.consumes!==null);
        const bands=peritectics.map(line=>coursePeritecticLiquidBand(model,line));
        for(const [i,band] of bands.entries()){
          const line=peritectics[i],prime=model.hot[line.pair.find(id=>id!==line.consumes)];
          if(!projectionSame(band.dashed.at(-1),model.invariant.point)||!projectionSame(band.polygon[2],model.invariant.point))return -18;
          if(!projectionSame(band.polygon[3],prime))return -19;
        }
        for(let a=0;a<=100;a++)for(let b=0;b<=100-a;b++){
          const p=[a/100,b/100,(100-a-b)/100],trace=projectionTrace(model,p);
          const frozen=trace.findIndex(step=>step.title==="凝固结束");
          if(frozen<0||trace.at(-1).title!=="最终组织"||!trace.at(-1).reaction||
             trace.slice(0,frozen).some(step=>step.title.startsWith("固态")))return -1;
          const mixed=courseOverlappingGrooves(model,trace);
          const polygonWeights=outlets.map(({line,points})=>({line,weights:projectionWeights(p,points)}));
          const entry=polygonWeights.find(({weights})=>weights.every(f=>f>1e-6));
          const onAlphaTie=!model.ternaryPeritectic&&projectionParameter(p,model.hot[0],model.invariant.point)!==null;
          if(entry&&!mixed?.viaP&&!onAlphaTie||mixed?.viaP&&polygonWeights.every(({weights})=>weights.some(f=>f< -1e-6)))return -12;
          const pStep=trace.find(s=>s.invariant===model.invariant.name);
          const pResidue=pStep?.liquidFraction??0;
          if(entry&&(Math.abs(pResidue-entry.weights[2])>1e-6||pStep.outlet!==entry.line)||
            polygonWeights.every(({weights})=>weights.some(f=>f < -1e-6))&&pResidue>1e-6)return -25;
          if(model.ternaryPeritectic&&projectionWeights(p,courseInvariantPolygon(model)).every(f=>f>1e-6)&&!pStep)return -26;
          const exits=courseGrooveResiduals(trace);
          if(mixed&&!mixed.viaP&&(key==="ppe"||key==="p3"||!exits.length))return -13;
          let bandsContainingPoint=0;
          for(const [i,{polygon}] of bands.entries()){
            if(!p.every(v=>v>1e-6)||polygon.some((v,j)=>projectionParameter(p,v,polygon[(j+1)%polygon.length])!==null))continue;
            const [p0,p1,p2,p3]=polygon;
            const shaded=projectionInside(p,[p0,p1,p2])||projectionInside(p,[p0,p2,p3]);
            if(shaded!==exits.some(s=>s.branch===peritectics[i]))return -20;
            if(shaded&&projectionWeights(p,model.hot).every(f=>f>1e-6))return -22;
            if(shaded)bandsContainingPoint++;
          }
          if(bandsContainingPoint>1)return -24;
          let higher=trace[0].temperature[0],previousLiquid=1;
          for(const step of trace){
            const [start,end]=step.temperature;
            if(!Number.isFinite(end)||start!==higher||end>start||step.plateau&&end!==start)return -2;
            higher=end;
            if(!step.enter)continue;
            for(const [weights,tie] of [[step.enter,step.fromTie],[step.leave,step.tie]]){
              if(weights.some(f=>f< -1e-6)||p.some((v,i)=>
                Math.abs(tie.reduce((sum,point,j)=>sum+point[i]*weights[j],0)-v)>1e-5))return -3;
            }
            if(step.leave[2]>step.enter[2]+1e-6)return -4;
            if(step.enter[2]>previousLiquid+1e-6)return -14;
            previousLiquid=step.leave[2];
            const parent=step.branch.pair.indexOf(step.branch.consumes);
            let fractions=step.enter;
            for(const progress of [.25,.5,.75,1]){
              const current=progress===1?step.leave:projectionWeights(p,step.fromTie.map((v,i)=>projectionMix(v,step.tie[i],progress)));
              if(current[2]>fractions[2]+1e-6||current.slice(0,2).some((f,i)=>
                i===parent?f>fractions[i]+1e-6:f<fractions[i]-1e-6))return -15;
              fractions=current;
            }
            if(step.exitTie&&projectionMix(...step.exitTie,step.liquidFraction).some((v,i)=>Math.abs(v-p[i])>1e-6))return -16;
          }
          checked++;
        }
        const atP=projectionTrace(model,model.invariant.point);
        if(atP.some(step=>step.invariant==="P")||atP.at(-1).title!=="最终组织")return -5;
        const direct=courseRegionGeometry(model,"direct-overlap",mask=>!!(mask&courseRegionFlags.directOverlap));
        if((key==="eep"||key==="ppeIn")!==Boolean(direct.contours.length))return -21;
        for(const {line,points} of outlets){
          const after=projectionTrace(model,V.avg(points)).find(step=>step.invariant==="P");
          if(!after?.peritecticLiquid||after.outlet!==line||Math.abs(after.liquidFraction-1/3)>1e-6)return -8;
        }
        const centroid=V.avg(overlap),after=projectionTrace(model,centroid).find(step=>step.invariant==="P");
        if(!after?.peritecticLiquid||Math.abs(after.liquidFraction-1/3)>1e-6)return -8;
        if(courseGrooveResiduals(projectionTrace(model,centroid)).length)return -9;
        const postP=key==="p3"?V.avg(outlets[1].points):key==="ppeIn"?centroid:[.20,.53,.27];
        const postPExits=courseGrooveResiduals(projectionTrace(model,postP));
        if(key==="ppe"?postPExits.length!==1||postPExits[0].branch!==outlets[0].line:postPExits.length!==0)return -23;
        const abProbe=key==="p3"?[.30,.17,.53]:key==="ppeIn"?[.35,.61,.04]:[.40,.56,.04];
        const otherProbe=key==="p3"?[.10,.39,.51]:key==="ppeIn"?[.35,.08,.57]:[.14,.57,.29];
        const abExit=courseGrooveResiduals(projectionTrace(model,abProbe));
        if(abExit.length!==1||abExit[0].branch!==peritectics[0])return -10;
        const otherExit=courseGrooveResiduals(projectionTrace(model,otherProbe));
        if(key==="eep"?otherExit.length!==0:otherExit.length!==1||otherExit[0].branch!==peritectics[1])return -11;
        const testCanvas=document.createElement("canvas");
        testCanvas.style.cssText="position:fixed;left:-5000px;top:0;width:420px;height:410px";
        document.body.append(testCanvas);
        const {map,w}=projectionScale(testCanvas);
        try{
          const grooveProbes=key==="p3"?bands.map(({polygon})=>V.avg(polygon)):[abProbe,otherProbe];
          const probes=[...grooveProbes,postP,centroid,V.avg(model.hot),[-.03,.52,.51]];
          const read=()=>{
            const dpr=testCanvas.width/w,ctx=testCanvas.getContext("2d");
            return probes.map(p=>{
              const [x,y]=map(p);
              return [...ctx.getImageData(Math.round(x*dpr),Math.round(y*dpr),1,1).data];
            });
          };
          paintProjection(testCanvas,model,null,[],-1,"test-base");
          const plain=read();
          paintProjection(testCanvas,model,null,[],-1,"residual");
          const shaded=read();
          // Detect the ochre tint independently of antialiasing on the guide strokes.
          const tint=([r,,b])=>r-b;
          const changed=plain.map((rgba,i)=>tint(shaded[i])-tint(rgba));
          if(changed[0]<15||(key==="eep"?changed[1]>3:changed[1]<15)||
            (key==="ppe"?changed[2]<15:changed[2]>3)||changed.slice(3).some(delta=>delta>3))
            return {key,plain,shaded};
          paintProjection(testCanvas,model,null,[],-1,"p-residual");
          const pShade=read();
          const purple=([r,g,b])=>r+b-2*g;
          const pChanged=plain.map((rgba,i)=>purple(pShade[i])-purple(rgba));
          const green=([r,g,b])=>2*g-r-b;
          const secondTint=key==="p3"?green(pShade[2])-green(plain[2]):pChanged[2];
          if(secondTint<12||pChanged[3]<12||[0,1,4,5].some(i=>pChanged[i]>5))return {key,plain,pShade};
        }finally{testCanvas.remove();}
        for(const line of model.lines){
          const {range,tie,parent}=courseBinarySegment(model,line);
          const tangent=projectionSub(line.to.point,line.from.point);
          for(let i=1;i<20;i++){
            const [s0,s1,l]=courseTie(line,i/20);
            const hit=projectionRay(l,projectionSub(l,tangent),s0,s1);
            if(!hit||hit.factor<=0||(parent===0?hit.along<=1:parent===1?hit.along>=0:hit.along<0||hit.along>1))return -17;
          }
          const invariantAt=point=>projectionTrace(model,point).find(step=>step.branch===line&&step.plateau);
          if(range.some(invariantAt)||!invariantAt(projectionMix(...range,.5)))return -6;
          if(parent>=0&&!invariantAt(projectionMix(tie[1-parent],tie[2],.5))?.peritecticLiquid)return -7;
        }
      }
      return checked;
    })()`),20604);
    await click('#tern-projection-example');
    assert.match(await t('#tern-projection-comp'),/A48% · B35% · C17%/);
    assert.equal(await js("document.querySelector('.settings').hidden"),true);
    assert.match(await t('#tern-projection-steps'),/沿包晶线转变.*包晶后继续匀晶.*沿两相共晶线.*三元共晶/s);
    await click('#tern-projection-steps li:nth-child(2) button');
    assert.equal(await js("document.querySelector('#tern-projection-steps li:nth-child(2) button').getAttribute('aria-pressed')"),'true');
    assert.ok(await js("document.querySelector('#tern-projection-canvas').toDataURL().length>2500"));
    await shot('offline-projection');
    await temp("const canvas=q('#tern-projection-canvas'); const bounds=canvas.getBoundingClientRect(); const [x,y]=projectionScale(canvas).map([.2,.65,.15]); canvas.dispatchEvent(new MouseEvent('click',{clientX:bounds.left+canvas.clientLeft+x,clientY:bounds.top+canvas.clientTop+y,bubbles:true}));");
    const clicked=await js("['A','B','C'].map(s=>Number(document.getElementById('tern-projection-'+s).value))");
    assert(clicked.every((v,i)=>Math.abs(v-[20,65,15][i])<.5));
    assert(Math.abs(clicked.reduce((a,b)=>a+b,0)-100)<1e-6);
    await click('#tern-projection-single');
    assert.match(await t('#tern-projection-steps'),/凝固结束.*固态单析.*α → α \+ βⅡ/s);
    await click('#tern-projection-double');
    assert.match(await t('#tern-projection-steps'),/凝固结束.*固态双析.*α → α \+ βⅡ \+ γⅡ.*起析温度可以不同/s);
    assert.equal(await js("document.querySelector('.settings').hidden"),false);
    await temp("change('#tern-projection-A',95);");
    await click('#tern-projection-form button[type=submit]');
    assert.match(await t('#tern-projection-status'),/合计须为 100%/);
    await click('#tern-projection-toggle');
    assert.equal(await js("document.querySelector('#tern-projection').hidden"),true);
    await tab('solidification');
    assert.equal(await js("document.querySelector('#tern-projection').hidden"),false);
    await click('#tern-projection-toggle');
    await wait(()=>js("location.hash==='#ternary' && current==='ternary' && document.querySelector('#tern-projection').hidden"));
    for(const [key,filename] of [['iron','iron-carbon-thermal-lab.html'],['heat','steel-heat-treatment.html'],['testing','materials-analysis-testing.html'],['physchem','physical-chemistry.html'],['diffusion','diffusion.html'],['fick','fick-laws.html']]){
      await tab(key);
      const expected=new URL(filename,main).href;
      assert.equal(await js("document.querySelector('#external iframe').src.split(/[?#]/, 1)[0]"),expected);
      const tree=await send('Page.getFrameTree');
      assert.equal(tree.frameTree.childFrames[0].frame.url.split(/[?#]/,1)[0],expected);
      if(apkAssets){
        assert.equal(await js("document.querySelector('#external-actions').hidden"),true);
        assert.equal(await js("document.querySelector('#external-actions').innerHTML"),'');
      }else{
        assert.equal(await js("document.querySelector('#external-actions').hidden"),false);
        assert.match(await t('#external-actions'),/独立打开/);
      }
    }
    for(const width of [360,390,768]){
      await send('Emulation.setDeviceMetricsOverride',{width,height:850,deviceScaleFactor:1,mobile:true});
      for(const key of ['materials','indices','structures','defects','slip','ternary','solidification','iron','heat','testing','physchem','diffusion','fick']){
        await tab(key);
        assert.ok(await js('document.documentElement.scrollWidth<='+String(width+1)),width+'px overflow in '+key);
      }
      assert.ok(await js("document.querySelector('#external iframe').getBoundingClientRect().height>=450"));
      assert.equal(await js("getComputedStyle(document.documentElement).overflowY"),'hidden');
      await tab('ternary');await click('#tern-projection-toggle');
      await temp("change('#tern-type','ppe','change')");
      assert.ok(await js("document.documentElement.scrollWidth<=innerWidth"),width+'px projection overflow');
      if(width===360){
        assert.equal(await js("getComputedStyle(document.querySelector('.tern-projection-key')).gridTemplateColumns.split(' ').length"),2);
        await js("document.querySelector('#tern-projection-canvas').scrollIntoView({block:'start'});true");
        await shot('mobile-projection-colors');
      }
      await click('#tern-region-guide summary');
      assert.ok(await js("document.documentElement.scrollWidth<=innerWidth"),width+'px projection guide overflow');
      if(width===360)await shot('mobile-projection-guide');
      await click('#tern-region-guide summary');
      if(width===360){
        await temp("change('#tern-type','p3','change')");
        await setCoursePoint(37,26,37);
        await click('#tern-projection-areas [data-value=p-residual]');
        assert.ok(await js("document.documentElement.scrollWidth<=innerWidth"),"360px peritectic projection overflow");
        await js("document.querySelector('#tern-projection-canvas').scrollIntoView({block:'start'});true");
        await shot('mobile-projection-one-in-two-out');
      }
      await click('#tern-projection-toggle');
    }
    await tab('heat');await tab('testing');
    await js('history.back(); true');
    await wait(()=>js("location.hash==='#heat' && current==='heat'"));
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:850,deviceScaleFactor:1,mobile:true});
    await tab('indices');await shot('offline-mobile');
    await send('Emulation.setDeviceMetricsOverride',{width:360,height:850,deviceScaleFactor:1,mobile:true});
    await tab('slip');
    await wait(slipPanelOpen);
    await setSlipAxis(1,1,1);
    assert.ok(await js("document.documentElement.scrollWidth<=innerWidth"),'360px slip calculator overflow');
    await js("document.querySelector('#slip-projection').scrollIntoView({block:'start'});true");
    await shot('mobile-slip-projection');
    await tab('indices');
    await send('Emulation.setDeviceMetricsOverride',{width:390,height:850,deviceScaleFactor:1,mobile:true});
    await send('Page.navigate',{url:new URL('iron-carbon-thermal-lab.html',main).href});
    await wait(()=>js("document.querySelector('#phase-readout')?.textContent.length>0"));
    const carbonBefore=await t('#phase-readout');
    await temp("change('#carbon',0.77);");
    await wait(async()=>(await t('#phase-readout'))!==carbonBefore);
    assert.ok(await js("document.querySelector('#phase-chart').toDataURL().length>2500"));
    await click('[data-carbon="4.30"]');
    await js("[...document.querySelectorAll('#stages button')].find(button=>button.textContent.includes('共晶转变')).click(); true");
    assert.match(await t('#phase-tie-readout'),/2\.11 和 6\.69/);
    await temp("change('#carbon',0.0005);");
    assert.match(await t('#phase-readout'),/^0\.0005% C/);
    assert.match(await t('#stages'),/铁素体 α/);
    assert.doesNotMatch(await t('#stages'),/三次渗碳体/);
    assert.match(await t('#room-result'),/室温铁素体单相/);
    await temp("change('#carbon',0.17);");
    await js("[...document.querySelectorAll('#stages button')].find(button=>button.textContent.includes('包晶转变')).click(); true");
    assert.match(await t('#stage-detail'),/L 与 δ 同时耗尽/);
    await temp("change('#carbon',2.11);");
    assert.match(await t('#stages'),/二次渗碳体开始析出/);
    await send('Page.navigate',{url:new URL('steel-heat-treatment.html',main).href});
    await wait(()=>js("!!document.querySelector('#hs-group-quench button')"));
    const routeBefore=await t('#hs-target-name');
    await click('#hs-group-quench button');
    await wait(async()=>(await t('#hs-target-name'))!==routeBefore);
    assert.ok(await js("document.querySelector('#hs-steps').textContent.length>20"));
    await click('#hs-open-grades');
    assert.ok(await js("document.querySelector('#hs-grades-dialog').matches(':modal')"));
    await temp("change('#grade-search','42CrMo');");
    assert.equal(await js("document.querySelectorAll('#grade-list button').length"),1);
    await click('#hs-grades-dialog [data-dialog-close]');
    await click('#hs-open-tables');
    await js("document.querySelector('#hs-struct-details').open=true;true");
    await click('#hs-struct-body tr[data-id=\'temper-high\']');
    assert.match(await t('#hs-steps'),/600 ℃/);
    await send('Emulation.setDeviceMetricsOverride',{width:360,height:850,deviceScaleFactor:1,mobile:true});
    await click('#hs-open-grades');
    await temp("change('#grade-search','');");
    assert.ok(await js("document.querySelector('#grade-list').getBoundingClientRect().height>=80"),'Mobile #grade-list must not collapse');
    await click('#hs-grades-dialog [data-dialog-close]');
    await send('Page.navigate',{url:new URL('steel-heat-treatment.html?embed=1',main).href});
    await wait(()=>js("!!document.querySelector('.sources.is-page-switch')"));
    assert.equal(await js("document.documentElement.classList.contains('is-embed')"),true);
    assert.equal(await js("getComputedStyle(document.querySelector('.sources.is-page-switch')).display"),'none');
    await send('Emulation.setDeviceMetricsOverride',{width:1365,height:950,deviceScaleFactor:1,mobile:false});
    await send('Page.navigate',{url:new URL('materials-analysis-testing.html',main).href});
    await wait(()=>js("!!document.querySelector('#method-trigger-om')"));
    await temp("change('#method-search','EDX');");
    assert.equal(await js("document.querySelector('.method-card').dataset.methodId"),'eds');
    await click('#method-trigger-eds');
    await wait(()=>js("document.querySelector('#method-panel-eds canvas').toDataURL().length > 4000"));
    await shot('offline-testing');
    for(const [id,leftLabel,rightLabel] of [['ftir','C–H','C–O'],['xps','分量 B','分量 A'],['nmr','环境 B','环境 A']]){
      await temp(`change('#method-search','${id}');`);
      await wait(()=>js(`!!document.querySelector('#method-trigger-${id}')`));
      await click(`#method-trigger-${id}`);
      await js(`document.querySelector('#method-panel-${id}').scrollIntoView({block:'center'}); true`);
      await wait(()=>js(`document.querySelector('#method-panel-${id} canvas')?.toDataURL().length > 4000`));
      const xPos=await js(`(() => {
        const canvas=document.querySelector('#method-panel-${id} canvas');
        const readout=document.querySelector('#method-panel-${id} .plot-readout');
        const rect=canvas.getBoundingClientRect();
        let leftX=null, rightX=null;
        for(let py=rect.top+20; py<rect.bottom-20; py+=10){
          for(let px=rect.left+20; px<rect.right-10; px+=6){
            canvas.dispatchEvent(new PointerEvent('pointermove',{clientX:px,clientY:py,bubbles:true}));
            const txt=readout.textContent;
            if(leftX===null && txt.includes('${leftLabel}')) leftX=px;
            if(rightX===null && txt.includes('${rightLabel}')) rightX=px;
          }
        }
        return {leftX,rightX};
      })()`);
      assert.ok(xPos.leftX!==null && xPos.rightX!==null && xPos.leftX < xPos.rightX, `xReverse failed for ${id}: ${JSON.stringify(xPos)}`);
    }
    await checkPhysicalChemistry();
    await checkChemistry();
    await send('Page.navigate',{url:new URL('diffusion.html',main).href});
    await wait(()=>js("document.querySelector('#diff-target')?.textContent.includes('相界跃变跨过目标')"));
    assert.match(await t('#diff-slice'), /825 ℃.*0\.0103 wt% C.*0\.3621 wt% C/);
    assert.match(await t('#diff-probe'), /γ 侧.*0\.3621 wt% C.*α 侧.*0\.0103 wt% C/);
    await wait(()=>js("document.querySelector('#diff-plot').toDataURL().length>6000"));
    await shot('offline-diffusion-moving');
    const zoomDepth = await js("Number(document.querySelector('#diff-depth').max)");
    await click('#diff-zoom');
    assert.ok(await js("Number(document.querySelector('#diff-depth').max)") > zoomDepth);
    await click('#diff-zoom');
    assert.equal(await js("Number(document.querySelector('#diff-depth').max)"), zoomDepth);
    const numeric = await js(`(() => {
      const solver = carbonDiffusion;
      const p = {temperature:825, surface:.9, core:.006, hours:4};
      const model = solver.solve(p);
      const b = model.boundary;
      const timeScaling = solver.solve({...p,hours:16}).boundary / b;
      const h = 1e-5;
      const fluxDifference = (-model.leftD*(model.leftAt(b)-model.leftAt(b-h)) +
        model.rightD*(model.rightAt(b+h)-model.rightAt(b))) / (h/1000);
      const reaction = b/1000/(2*p.hours*3600)*(model.slice.gamma-model.slice.alpha);
      const q = {temperature:950, surface:1.1, core:.2, hours:4};
      const one = solver.solve(q);
      const benchmark = one.sample(2*Math.sqrt(one.leftD*q.hours*3600)*1000);
      const depth = solver.targetDepth(one,.4,q.surface,q.core).depth;
      let cases = 0;
      for (let temp=735; temp<912; temp++) {
        const s = feCarbonEquilibrium.solidSlice(temp);
        for (const core of [0,s.alpha/2,s.alpha]) {
          for (const surface of [s.gamma+(s.carbide-s.gamma)*.00001,(s.gamma+s.carbide)/2,s.carbide]) {
            const example = solver.solve({temperature:temp,core,surface,hours:4});
            const xb = example.boundary;
            if (!(xb > 0) || Math.abs(example.leftAt(xb)-s.gamma)>1e-10 ||
              Math.abs(example.rightAt(xb)-s.alpha)>1e-10 || example.sample(example.maxDepth)<core) return {temp,core,surface};
            cases++;
          }
        }
      }
      return {fluxError:Math.abs(fluxDifference-reaction)/reaction,timeScaling,benchmark,
        atTarget:one.sample(depth),cases};
    })()`);
    assert.equal(numeric.cases, 1593, JSON.stringify(numeric));
    assert.ok(numeric.fluxError < 0.0005, 'Carbon flux balance at the moving interface');
    assert.ok(Math.abs(numeric.timeScaling-2) < 1e-10);
    assert.ok(Math.abs(numeric.benchmark-(.2+.9*.157299207)) < 2e-7);
    assert.ok(Math.abs(numeric.atTarget-.4) < 1e-8);
    await temp(`
      const canvas=q('#diff-plot'), rect=canvas.getBoundingClientRect(), a=diffLayout();
      canvas.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:rect.left+canvas.clientLeft+a.carbon(1),
        clientY:rect.top+canvas.clientTop+a.temperature(845)}));
    `);
    const selectedTemperature = await js("document.querySelector('#diff-controls input[name=temperature]').valueAsNumber");
    assert.ok(Math.abs(selectedTemperature-845) <= 1, 'Selecting temperature from the plot');
    const gammaBoundary = await js("feCarbonEquilibrium.solidSlice("+selectedTemperature+").gamma.toFixed(4)");
    assert.ok((await t('#diff-slice')).includes('Cγ '+gammaBoundary+' wt% C'));
    assert.ok((await t('#diff-probe')).includes('γ 侧 '+gammaBoundary+' wt% C'));
    await temp(`
      const canvas=q('#diff-plot'), rect=canvas.getBoundingClientRect(), a=diffLayout();
      canvas.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:rect.left+canvas.clientLeft+a.side+12,
        clientY:rect.top+canvas.clientTop+a.depth(Number(q('#diff-depth').max)*.85,Number(q('#diff-depth').max))}));
    `);
    assert.match(await t('#diff-probe'), /α 铁素体/);
    await temp("change('#diff-controls input[name=surface]',0.05);");
    assert.match(await t('#diff-error'), /超出模型范围/);
    assert.equal(await js("document.querySelector('#diff-depth').disabled"), true);
    await click('[data-example=single]');
    assert.match(await t('#diff-boundary'), /γ 奥氏体 单相/);
    assert.match(await t('#diff-target'), /浓度曲线交点/);
    await shot('offline-diffusion-single');
    await send('Emulation.setDeviceMetricsOverride',{width:360,height:850,deviceScaleFactor:1,mobile:true});
    await click('[data-example=moving]');
    await wait(()=>js("document.querySelector('#diff-plot').width===document.querySelector('#diff-plot').clientWidth"));
    assert.ok(await js("document.documentElement.scrollWidth<=innerWidth"), '360px diffusion view overflow');
    await js("document.querySelector('#diff-plot').scrollIntoView({block:'center'})");
    await shot('mobile-diffusion');
    await send('Emulation.setDeviceMetricsOverride',{width:1365,height:1000,deviceScaleFactor:1,mobile:false});
    await click('[data-diff-view=bank]');
    assert.equal(await js("document.querySelector('#bank-answer').hidden"),true);
    assert.match(await t('#bank-type'),/四相/);
    await click('#bank-reveal');
    assert.equal(await js("document.querySelectorAll('#bank-interfaces tr').length"),3);
    assert.match(await t('#bank-sequence'),/δ → γ → β → α/);
    await wait(()=>js("document.querySelector('#bank-plot').toDataURL().length>7000"));
    await shot('offline-diffusion-bank');
    const bankCases = await js(`(() => {
      let total=0;
      for(let seed=1; seed<=100; seed++){
        const example=libraryCase(seed);
        for(const T of [example.center-100,example.center,example.center+100]){
          const a=librarySlice(example,T,4), b=librarySlice(example,T,16);
          if(a.edges.length!==example.type.count-1 ||
            Math.abs(a.layers[0].at(0)-a.surface)>1e-10 ||
            Math.sign(a.surface-a.core)!==(example.type.reverse?-1:1)) return -1;
          for(let i=0;i<a.edges.length;i++){
            const e=a.edges[i];
            const left=e.before.at(e.eta),right=e.after.at(e.eta);
            const flux=(e.before.slope-e.after.slope)*Math.exp(-(e.eta**2))/Math.sqrt(Math.PI);
            if(Math.abs(left-e.outer)>1e-10||Math.abs(right-e.inner)>1e-10||
              Math.abs(flux-(left-right)*e.eta)>1e-10||
              Math.abs(b.edges[i].depth-2*e.depth)>1e-10||
              i>0&&a.edges[i-1].depth>=e.depth) return -2;
          }
          total++;
        }
      }
      return total;
    })()`);
    assert.equal(bankCases,300,'Bank interface mass balances and time scaling');
    const oldSeed = await js("document.querySelector('#bank-form [name=seed]').valueAsNumber");
    await temp("change('#bank-form [name=kind]','3','change');");
    await click('#bank-random');
    assert.notEqual(await js("document.querySelector('#bank-form [name=seed]').valueAsNumber"),oldSeed);
    assert.equal(await js("document.querySelector('#bank-answer').hidden"),true);
    assert.match(await t('#bank-type'),/反向扩散/);
    await click('#bank-reveal');
    assert.match(await t('#bank-sequence'),/α → β → γ → δ/);
    await temp("change('#bank-form [name=seed]',419618);");
    await click('#bank-form button[type=submit]');
    assert.match(await t('#bank-type'),/四相.*三道相界/);
    await click('#bank-reveal');
    await temp("change('#bank-range',Number(q('#bank-range').value)+21);");
    const rangeTemp = await js("document.querySelector('#bank-range').value");
    assert.equal(await t('#bank-temp-value'),rangeTemp+' ℃');
    await temp(`
      const canvas=q('#bank-plot'), rect=canvas.getBoundingClientRect(), a=bankLayout(canvas.clientWidth,canvas.clientHeight);
      canvas.dispatchEvent(new MouseEvent('click',{bubbles:true,clientX:rect.left+canvas.clientLeft+a.side+10,
        clientY:rect.top+canvas.clientTop+a.x(bankModel.edges[0].depth)}));
    `);
    assert.match(await t('#bank-probe'),/δ.*→ γ/);
    await send('Emulation.setDeviceMetricsOverride',{width:360,height:850,deviceScaleFactor:1,mobile:true});
    await wait(()=>js("document.querySelector('#bank-plot').width===document.querySelector('#bank-plot').clientWidth"));
    assert.ok(await js("document.documentElement.scrollWidth<=innerWidth"),'360px bank view overflow');
    await js("document.querySelector('#bank-plot').scrollIntoView({block:'center'})");
    await shot('mobile-diffusion-bank');
    await send('Page.navigate',{url:new URL('fick-laws.html',main).href});
    await wait(()=>js("document.querySelector('#fick-readout')?.textContent.includes('接合面')"));
    assert.equal(await js("document.querySelectorAll('.diff-theory details[id^=fick-]').length"),4);
    await temp("change('#fick-case','carburize','change');");
    assert.match(await t('#fick-readout'),/表面 c = 0\.900/);
    await temp("change('#fick-case','gaussian','change');");
    assert.match(await t('#fick-readout'),/归一化总剂量为 1/);
    await temp("change('#fick-time',16);");
    const analytic = await js(`(() => {
      const g=fickCases.gaussian.concentration,s=fickCases.sine.concentration;
      let area=0;
      for(let i=0;i<2000;i++) area+=g(-10+(i+.5)*.01,.5)*.01;
      return [area,g(0,.5)/g(0,2),s(0,.3,2),s(4,.3,2),fickCases.couple.concentration(0,.25)];
    })()`);
    assert.ok(Math.abs(analytic[0]-1)<1e-10 && Math.abs(analytic[1]-2)<1e-10);
    assert.ok(analytic.slice(2).every(value=>Math.abs(value-.5)<1e-12));
    await temp("change('#fick-case','sine','change');change('#fick-mode','3','change');");
    assert.match(await t('#fick-readout'),/n = 3.*剩余振幅/);
    assert.ok(await js("document.documentElement.scrollWidth<=innerWidth"),'360px Fick view overflow');
    await shot('mobile-fick-laws');
    }
    await send('Page.navigate',{url:new URL('#materials',main).href});
    await wait(()=>js("!document.querySelector('#material-directory')?.hidden && current==='materials'"));
    for(const key of ['binary','fit','xrd','tensile','corrosion']){
      await tab(key);
      await wait(async()=>{
        const tree=await send('Page.getFrameTree');
        return tree.frameTree.childFrames?.[0]?.frame.url.includes('practice.html?lab='+key);
      });
    }
    const practiceUrl=key=>new URL('practice.html?lab='+key,main).href;
    await send('Emulation.setDeviceMetricsOverride',{width:1365,height:1000,deviceScaleFactor:1,mobile:false});
    await send('Page.navigate',{url:practiceUrl('xrd')});
    await wait(()=>js("document.querySelector('#xrd-readout')?.textContent.includes('43.')"));
    assert.equal(await js("document.querySelectorAll('#xrd-table tr').length"),5);
    await temp("change('#xrd-hkl','111');");
    await click('#xrd-form button');
    assert.match(await t('#xrd-feedback'), /正确.*0\.36/);
    await temp("change('#xrd-sample','bcc','change');change('#xrd-hkl','-1 0 1');");
    await click('#xrd-form button');
    assert.match(await t('#xrd-feedback'), /正确.*0\.286/);
    const xrdNumeric=await js("xrdPeaks(xrdSamples.bcc).map(p=>p.n)");
    assert.deepEqual(xrdNumeric,[2,4,6,8,10]);
    await shot('practice-xrd');
    await send('Page.navigate',{url:practiceUrl('tensile')});
    await wait(()=>js("document.querySelectorAll('.practice-image').length===2 && [...document.querySelectorAll('.practice-image')].every(img=>img.complete && img.naturalWidth>800)"));
    await click('#tensile-reveal');
    assert.match(await t('#tensile-feedback'), /0\.342|284/);
    await temp("change('#tensile-feature','neck','change');change('#tensile-probe',18);");
    await click('#tensile-check');
    assert.match(await t('#tensile-feedback'), /位置接近.*535 MPa/);
    await temp("change('#tensile-case','brittle','change');");
    await click('#tensile-reveal');
    assert.match(await t('#tensile-feedback'), /没有可分辨的颈缩/);
    await js("document.querySelector('#fracture-head').scrollIntoView({block:'start'})");
    await shot('practice-tensile-fracture');
    await send('Page.navigate',{url:practiceUrl('binary')});
    await wait(()=>js("document.querySelector('#binary-readout')?.textContent.includes('α + β')"));
    assert.match(await t('#binary-organ'), /共晶组织.*61\.290%/);
    await temp("change('#binary-c',45);change('#binary-t',720);");
    assert.match(await t('#binary-readout'), /L → α \+ β.*平台后 α \+ β/);
    await temp("change('#binary-kind','peritectic','change');change('#binary-c',45);change('#binary-t',850);");
    assert.match(await t('#binary-readout'), /L \+ α → β.*平台后 β \+ L/);
    assert.match(await t('#binary-organ'), /平台后保留液相/);
    await temp("change('#binary-c',25);");
    assert.match(await t('#binary-readout'), /平台后 α \+ β/);
    assert.match(await t('#binary-organ'), /平台后保留 α/);
    const massBalance=await js(`(() => {
      let checked=0;
      for(const kind of Object.keys(binaryModels))for(let c=0;c<=100;c+=2)for(let T=403;T<=1398;T+=13){
        const state=binaryState(kind,c,T);
        if(state.tie){
          const cCheck=state.tie.reduce((sum,x,i)=>sum+x*state.phases[i][1],0);
          if(Math.abs(cCheck-c)>1e-8 || state.phases.some(([,w])=>w<0 || w>1))return false;
          checked++;
        }
      }
      return checked;
    })()`);
    assert.ok(massBalance>1000);
    assert.match(await js("binaryCooling('iso',0).markers[0].label"), /L → α/);
    await temp("change('#binary-kind','eutectic','change');change('#binary-c',33);change('#binary-t',650);");
    await shot('practice-binary');
    await send('Page.navigate',{url:practiceUrl('fit')});
    await wait(()=>js("document.querySelectorAll('#fit-table tr').length===7"));
    await click('#fit-run');
    assert.match(await t('#fit-compare'), /全点最优 D/);
    assert.ok(await js(`(() => {
      const m=fitCases.A, list=m.depths.map((x,i)=>[x,fitProfile(m,x,Math.log10(m.d))+fitNoise[i]]);
      return fitError(m,list,fitOptimal(m,list))<=fitError(m,list,fitOptimal(m,[list[2]]));
    })()`));
    await click('#fit-noise');
    await click('#fit-run');
    assert.match(await t('#fit-trial-result'), /D = 1\.400e-11.*0\.0000/);
    await shot('practice-diffusion-fit');
    await send('Page.navigate',{url:practiceUrl('corrosion')});
    await wait(()=>js("document.querySelector('#evans-result')?.textContent.includes('E_corr')"));
    const dragStart=await js(`(() => {
      const m=evansIntersection(evansDefaults),canvas=pId('evans-plot'),box=canvas.getBoundingClientRect();
      const u=-.1, lo=-2.9, hi=m.logJ+1.5, low=-.83, high=-.02;
      return [box.left+canvas.clientLeft+51+(u-lo)/(hi-lo)*(canvas.clientWidth-68),
        box.top+canvas.clientTop+29+(high-m.anodic(u))/(high-low)*(canvas.clientHeight-62)];
    })()`);
    const [dragX,dragY]=dragStart;
    await send('Input.dispatchMouseEvent',{type:'mousePressed',x:dragX,y:dragY,button:'left',buttons:1,clickCount:1});
    await send('Input.dispatchMouseEvent',{type:'mouseMoved',x:dragX,y:dragY-27,button:'left',buttons:1});
    await send('Input.dispatchMouseEvent',{type:'mouseReleased',x:dragX,y:dragY-27,button:'left',buttons:0,clickCount:1});
    assert.ok(await js("document.querySelector('#evans-form [name=ea]').valueAsNumber>-.6"));
    assert.match(await t('#evans-result'), /j_corr/);
    await temp("change('#evans-form input[name=ea]',.4);change('#evans-form input[name=ec]',-.8);");
    assert.match(await t('#evans-note'), /外推方向/);
    await click('#evans-reset');
    await wait(()=>js("document.querySelector('#evans-form [name=ea]').valueAsNumber===-.65 && document.querySelector('#evans-result').textContent.includes('E_corr')"));
    await shot('practice-corrosion');
    await send('Emulation.setDeviceMetricsOverride',{width:360,height:850,deviceScaleFactor:1,mobile:true});
    for(const key of ['xrd','tensile','binary','fit','corrosion']){
      await send('Page.navigate',{url:practiceUrl(key)});
      await wait(()=>js(`document.readyState==='complete' && new URLSearchParams(location.search).get('lab')==='${key}' &&
        document.querySelector('main canvas')?.width===document.querySelector('main canvas')?.clientWidth`));
      assert.ok(await js("document.documentElement.scrollWidth<=innerWidth"),'360px practice overflow in '+key);
    }
    await shot('mobile-practice-corrosion');
    await send('Page.navigate',{url:new URL('#materials',main).href});
    await wait(()=>js("current==='materials' && !document.querySelector('#material-directory').hidden"));
    assert.deepEqual(await js("[...document.querySelectorAll('.material-group summary strong')].map(label=>label.textContent)"),
      ['晶体与缺陷','热力学与相图','凝固与偏析','扩散','界面与组织','固态相变与热处理']);
    await click('#material-group-solidification summary');
    assert.equal(await js("document.querySelector('#material-group-solidification').open"),true);
    const routes=[
      ['nucleation',3,'凝固与偏析'],['annealing',2,'界面与组织'],['freeenergy',2,'热力学与相图'],
      ['interfaces',3,'界面与组织'],['aging',2,'固态相变与热处理'],['markers',2,'扩散'],
    ];
    for(const [key,,group] of routes){
      assert.equal(await js(`document.querySelector('#material-directory a[href="#${key}"]').closest('details').querySelector('summary strong').textContent`),group);
      await tab(key);
      await wait(async()=>{
        const tree=await send('Page.getFrameTree');
        return tree.frameTree.childFrames?.[0]?.frame.url.includes('fundamentals.html?lab='+key);
      });
    }
    const fUrl=key=>new URL('fundamentals.html?lab='+key,main).href;
    const fPanel='#fundamentals-panels section[role=tabpanel]:not([hidden])';
    const fValues=()=>t(fPanel+' .fundamentals-results');
    const fSketch=fPanel+' figure:last-child canvas';
    const fSketchLabel=()=>js(`document.querySelector('${fSketch}').getAttribute('aria-label')`);
    const fSketchImage=()=>js(`document.querySelector('${fSketch}').toDataURL()`);
    const fSet=(name,value)=>temp(`change('${fPanel} input[name=${name}]',${value});`);
    const fOpen=async key=>{
      await send('Page.navigate',{url:fUrl(key)});
      await wait(()=>js(`new URLSearchParams(location.search).get('lab')==='${key}' &&
        Boolean(document.querySelector('${fPanel} dd')?.textContent)`));
    };
    const fTab=async i=>{
      await click('#fundamentals-tab-'+i);
      await wait(()=>js(`!document.getElementById('fundamentals-panel-${i}').hidden &&
        Boolean(document.querySelector('#fundamentals-panel-${i} dd')?.textContent)`));
    };
    for(const [key,count] of routes){
      await fOpen(key);
      assert.equal(await js("document.querySelectorAll('#fundamentals-tabs button').length"),count);
      for(let i=0;i<count;i++){
        await fTab(i);
        assert.ok(await js("document.documentElement.scrollWidth<=innerWidth"),'360px overflow in '+key+' topic '+i);
        assert.equal(await js(`document.querySelectorAll('${fPanel} details:not([open])').length`),2);
      }
    }
    await send('Emulation.setDeviceMetricsOverride',{width:1365,height:1000,deviceScaleFactor:1,mobile:false});
    await fOpen('nucleation');
    await fSet('angle',90);
    assert.match(await fValues(),/0\.5000/);
    await fTab(1);
    await fSet('k',.5);
    await fSet('solid',.75);
    assert.match(await fValues(),/3\.200 wt%.*4\.000 wt%.*1\.600 wt%.*2\.000 wt%/);
    await shot('fundamentals-scheil');
    await fTab(2);
    assert.match(await fValues(),/有成分过冷区/);
    assert.ok(await js(`(() => {
      const m=fConstitutional(.55,4,4);
      return m.extent>m.peak && m.peak>0 && Math.abs(m.liquidus(m.extent)-m.actual(m.extent))<1e-8;
    })()`));
    const ingot=await fSketchImage();
    await shot('fundamentals-ingot');
    await fSet('gradient',35);
    assert.match(await fValues(),/无成分过冷区/);
    assert.equal(await fSketchImage(),ingot,'Ingot morphology is an independent schematic');
    await fOpen('annealing');
    await fSet('seconds',0);
    assert.match(await fValues(),/再结晶分数0\.0%/);
    assert.match(await fSketchLabel(),/拉长晶粒/);
    await fSet('seconds',80);
    assert.match(await fSketchLabel(),/变形晶粒.*再结晶晶粒/);
    await shot('fundamentals-partial-recrystallization');
    await fSet('seconds',1800);
    assert.match(await fValues(),/再结晶分数100\.0%/);
    assert.match(await fSketchLabel(),/等轴晶粒/);
    await fTab(1);
    await fSet('minutes',144);
    assert.match(await fValues(),/平均晶粒直径20 μm/);
    await fOpen('freeenergy');
    await fSet('bulk',.5);
    assert.match(await fValues(),/两相共存.*50\.0%.*50\.0%/);
    await fSet('temperature',1900);
    assert.match(await fValues(),/两相区已闭合/);
    await fTab(1);
    assert.match(await fValues(),/旋节区内/);
    await shot('fundamentals-free-energy');
    await fOpen('interfaces');
    await fSet('angle',0);
    assert.match(await fValues(),/∞/);
    await fTab(1);
    assert.match(await fSketchLabel(),/晶界在颗粒间弓出/);
    await fSet('radius',3);
    assert.match(await fSketchLabel(),/晶界越过颗粒/);
    await fSet('fraction',0);
    assert.match(await fValues(),/钉扎压力0 kPa/);
    assert.equal(await fSketchLabel(),'无颗粒钉扎');
    await fTab(2);
    assert.match(await fValues(),/120°.*120°/);
    await fSet('ratio',2.1);
    assert.match(await fValues(),/有限角度平衡消失/);
    await fOpen('aging');
    await fSet('age',0);
    assert.match(await fSketchLabel(),/过饱和固溶体/);
    await fSet('age',65);
    assert.match(await fValues(),/过时效/);
    assert.match(await fSketchLabel(),/颗粒粗化，平均间距变宽/);
    await fTab(1);
    await fSet('radius',20);
    assert.match(await fValues(),/门槛较低的机制切过/);
    assert.match(await fSketchLabel(),/接近、切入颗粒、通过后/);
    await fSet('radius',40);
    assert.match(await fValues(),/两机制门槛相同/);
    assert.match(await fSketchLabel(),/两种门槛相同，分别示意/);
    await fSet('radius',80);
    assert.match(await fValues(),/门槛较低的机制绕过/);
    assert.match(await fSketchLabel(),/接近、颗粒间弓出、脱离后留环/);
    await shot('fundamentals-orowan');
    await send('Emulation.setDeviceMetricsOverride',{width:360,height:850,deviceScaleFactor:1,mobile:true});
    await wait(()=>js("innerWidth===360"));
    await js(`document.querySelector('${fSketch}').scrollIntoView({block:'center'});true`);
    assert.ok(await js("document.documentElement.scrollWidth<=innerWidth"),'360px dislocation mechanism overflow');
    await shot('mobile-fundamentals-orowan');
    await send('Emulation.setDeviceMetricsOverride',{width:1365,height:1000,deviceScaleFactor:1,mobile:false});
    await fOpen('markers');
    await fSet('kappa',0);
    assert.match(await fValues(),/标记面0 μm/);
    await fSet('kappa',-.65);
    assert.match(await fValues(),/标记面-109/);
    await fTab(1);
    await fSet('broadening',.2);
    await fSet('composition',.5);
    assert.match(await fValues(),/1\.200e-11/);
    await fSet('composition',.7);
    await shot('fundamentals-matano');
    await send('Page.navigate',{url:new URL('#materials',main).href});
    await wait(()=>js("current==='materials' && !document.querySelector('#material-directory').hidden"));
    const appliedRoutes=[
      ['reciprocal','晶体与缺陷','reciprocal.html'],
      ['pointdefects','晶体与缺陷','fundamentals.html?lab=pointdefects'],
      ['data-diffusion','扩散','data-workbench.html?kind=carburizing'],
      ['data-annealing','界面与组织','data-workbench.html?kind=recrystallization'],
    ];
    for(const [key,group,file] of appliedRoutes){
      assert.equal(await js(`document.querySelector('#material-directory a[href="#${key}"]').closest('details').querySelector('summary strong').textContent`),group);
      await tab(key);
      await wait(async()=>{
        const tree=await send('Page.getFrameTree');
        return tree.frameTree.childFrames?.[0]?.frame.url.includes(file);
      });
    }
    const appliedUrl=file=>new URL(file,main).href;
    await send('Page.navigate',{url:appliedUrl('reciprocal.html')});
    await wait(()=>js("document.querySelectorAll('#rec-readout dd').length===4"));
    await click('#rec-align');
    assert.match(await t('#rec-readout'),/0 nm⁻¹.*落在 Ewald 球面/);
    assert.ok(await js(`(() => {
      const {a,indices}=xrdSamples.fcc;
      const sample=recGeometry(a,indices[0],.15406,0);
      const bragg=recGeometry(a,indices[0],.15406,90+sample.theta);
      return Math.abs(bragg.error)<1e-10 && Math.abs(sample.d-a/Math.sqrt(3))<1e-10 &&
        recAllowed("fcc",[1,1,1])&&!recAllowed("fcc",[1,1,0])&&recAllowed("bcc",[1,1,0]);
    })()`));
    await shot('applied-ewald');
    await temp("change('#rec-sample','bcc','change');change('#rec-peak',2,'change');");
    await click('#rec-xrd');
    await wait(()=>js("document.querySelector('#xrd-readout')?.textContent.includes('峰 3')"));
    assert.equal(await js("document.querySelector('#xrd-sample').value"),'bcc');
    await send('Page.navigate',{url:appliedUrl('reciprocal.html')});
    await wait(()=>js("document.querySelector('#rec-peak')?.options.length===5"));
    await temp("change('#rec-sample','bcc','change');change('#rec-peak',4,'change');change('#rec-wavelength',.25);");
    assert.equal(await js("document.querySelector('#rec-align').disabled"),true);
    assert.match(await t('#rec-readout'),/无一阶解/);
    await fOpen('pointdefects');
    assert.equal(await js("document.querySelectorAll('#fundamentals-tabs button').length"),3);
    await temp("change('#fundamentals-panel-0 select[name=type]',1);");
    assert.match(await fValues(),/阳离子空位2.*阴离子空位2.*间隙阳离子0.*总有效电荷0/);
    await temp("change('#fundamentals-panel-0 select[name=type]',2);");
    assert.match(await fValues(),/阴离子空位0.*间隙阳离子2.*总有效电荷0/);
    assert.ok(await js(`(() => {
      const sign=i=>(Math.floor(i/8)+i%8)%2;
      const [va,interstitial]=diluteDefectFractions(2,850,1.8,1.5);
      return defectCountSites.every(([a,b])=>sign(a)===1&&sign(b)===0) &&
        Math.abs(va/interstitial-1.5)<1e-12 && diluteDefectFractions(1,950,1.8,1)[0]>diluteDefectFractions(1,750,1.8,1)[0];
    })()`));
    await fTab(2);
    assert.match(await fValues(),/固定载流子.*S\/m/);
    await shot('applied-ionic');
    for(const [kind,count] of [['carburizing',9],['recrystallization',7]]){
      await send('Page.navigate',{url:appliedUrl('data-workbench.html?kind='+kind)});
      await wait(()=>js(`document.querySelectorAll('#data-table tbody tr').length===${count}`));
      assert.match(await t('#data-source'),/图 (2|4)/);
      const before = await js("dataSquaredError(dataState.params)");
      await click('#data-fit');
      assert.ok(await js("dataSquaredError(dataState.params)")<=before);
      await click('#data-table button[data-point="3"]');
      assert.match(await t('#data-readout'),/橙点 4.*残差/);
      if(kind==='recrystallization')await shot('applied-recrystallization-data');
      else await shot('applied-carburizing-data');
      const columns=await js("dataCase.columns.join(',')");
      const validCsv=columns+'\r\n2,0.5\r\n1,0.8\r\n';
      if(apkAssets){
        await click('#data-import');
        assert.equal(await js("window.androidCsvPick"),kind);
        await js(`window.dispatchEvent(new CustomEvent('materials-csv-import',{detail:{kind:${JSON.stringify(kind)},text:${JSON.stringify(validCsv)}}}));true`);
      }else{
        await temp(`
          const transfer=new DataTransfer();
          transfer.items.add(new File([${JSON.stringify(validCsv)}],'sample.csv',{type:'text/csv'}));
          q('#data-file').files=transfer.files;
          q('#data-file').dispatchEvent(new Event('change',{bubbles:true}));
        `);
      }
      await wait(()=>js("document.querySelectorAll('#data-table tbody tr').length===2"));
      assert.match(await t('#data-source'),/本机导入/);
      await js("dataImport(dataCase.columns.join(',')+'\\n1,1\\n1,2');true");
      assert.match(await t('#data-feedback'),/重复/);
      assert.equal(await js("dataState.points[0][1]"),.8);
      await temp("change('#data-params input[name=material]','本机测试工况');change('#data-params input[name=temperature]',850);");
      await click('#data-table button[data-point="1"]');
      await click('#data-save');
      await send('Page.reload');
      await wait(()=>js("document.querySelector('#data-params input[name=material]')?.value==='本机测试工况'"));
      assert.equal(await js("document.querySelector('#data-params input[name=temperature]').valueAsNumber"),850);
      assert.match(await t('#data-readout'),/橙点 2/);
      if(!apkAssets)await js("URL.createObjectURL=blob=>{window.csvBlob=blob;return 'blob:mock';}; HTMLAnchorElement.prototype.click=function(){};true");
      await click('#data-export');
      const exported=await js(apkAssets?"window.androidCsvSave.text":"window.csvBlob.text()");
      assert.equal(exported.split('\r\n')[0],columns+',model,residual');
      assert.deepEqual(await js(`dataReadCsv(${JSON.stringify(exported)},dataCase)`),[[1,0.8],[2,0.5]]);
      const saved=await js("localStorage.getItem(dataStorageKey)");
      await click('#data-reset');
      assert.equal(await js("document.querySelectorAll('#data-table tbody tr').length"),count);
      assert.match(await t('#data-feedback'),/已保存的工况/);
      assert.equal(await js("localStorage.getItem(dataStorageKey)"),saved);
      await send('Page.reload');
      await wait(()=>js("document.querySelector('#data-params input[name=material]')?.value==='本机测试工况'"));
      assert.equal(await js("document.querySelectorAll('#data-table tbody tr').length"),2);
      assert.match(await t('#data-readout'),/橙点 2/);
      await js("localStorage.removeItem(dataStorageKey);true");
    }
    await send('Emulation.setDeviceMetricsOverride',{width:360,height:850,deviceScaleFactor:1,mobile:true});
    for(const [, ,file] of appliedRoutes){
      await send('Page.navigate',{url:appliedUrl(file)});
      await wait(()=>js("document.readyState==='complete' && Boolean(document.querySelector('canvas')?.clientWidth)"));
      assert.ok(await js("document.documentElement.scrollWidth<=innerWidth"),'360px overflow in '+file);
    }
    await shot('mobile-applied-data');
    assert.deepEqual(errors,[],'Browser runtime errors');
    assert.deepEqual(external,[],'Unexpected network activity');
    console.log('PASS '+(apkAssets?'simulated WebView asset origin and CSP':'local file:// with Chromium offline')+
      '. New physical chemistry derivations, plots and model limits, data workbenches, CSV, Ewald/XRD, point defects, 360px layouts, and existing checks.');
  }finally{socket?.close();browser.kill();}
}
run().catch(e=>{console.error(e);process.exitCode=1;});

