// اختبار اختياري (لا يدخل في بناء APK). التشغيل:  npm i playwright --no-save && npx playwright install chromium && node tests/e2e.js
let chromium;try{({chromium}=require('playwright'))}catch(e){({chromium}=require('/opt/npm-tools/node_modules/playwright'))}
const path=require('path'),fs=require('fs');
const URL='file://'+path.resolve(process.argv[2]||path.join(__dirname,'..','index.html'));
let pass=0,fail=0;const log=(ok,msg,extra='')=>{ok?pass++:fail++;console.log((ok?'PASS ':'FAIL ')+msg+(extra?'  ['+extra+']':''))};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
function seed(n){const a=[];for(let i=0;i<n;i++){a.push({id:'f'+i,name:'عائلة '+i+' '+(i%7===0?'أحمد':'علي'),members:(i%9)+1,base:(i%9)+1,page:String(100+(i%400)),notes:i%50===0?'ملاحظة '+i:'',links:(i%10===0&&i+2<n)?['f'+(i+1),'f'+(i+2)]:[],changes:[]})}return a}
(async()=>{
const b=await chromium.launch();
const ctx=await b.newContext({viewport:{width:390,height:800},hasTouch:true,isMobile:true});
await ctx.route('**/fonts.googleapis.com/**',r=>r.abort());
const page=await ctx.newPage();const errs=[];page.on('pageerror',e=>errs.push(e.message));page.on('console',m=>{if(m.type()==='error'&&!/fonts|ERR_FAILED|Failed to load/.test(m.text()))errs.push(m.text())});
const cdp=await ctx.newCDPSession(page);
const drag=async(x,y0,y1,steps=10)=>{await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y:y0}]});for(let i=1;i<=steps;i++)await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x,y:y0+(y1-y0)*i/steps}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})};
const tab=async t=>{await page.click(`nav button[data-t=${t}]`)};
const N=1300;
await page.goto(URL);
await page.evaluate(d=>localStorage.setItem('fam',JSON.stringify(d)),seed(N));
await page.reload();
log(errs.length===0,'تحميل الصفحة بدون أخطاء JS',errs.join('|'));
log(await page.evaluate(()=>DB.length)===N,'تحميل 1300 عائلة من localStorage');
await tab('stats');
log(await page.textContent('#s1')==='1300','الإحصائيات: عدد الأسر 1300');
const sumM=seed(N).reduce((s,f)=>s+f.members,0);
log(+(await page.textContent('#s2'))===sumM,'الإحصائيات: مجموع الأفراد صحيح',sumM);

// ---- بحث وتصفية
await tab('fam');await page.fill('#fq','عائلة');await sleep(300);
let cards=await page.locator('#fr .fam').count();
log(cards===30,'صفحة العوائل: 30 بطاقة فقط من 1300 (ترقيم تدريجي)',cards);
await page.click('#fr [data-a=more]');
cards=await page.locator('#fr .fam').count();log(cards===60,'زر عرض المزيد يضيف 30',cards);
await page.fill('#fq','أحمد');await sleep(300);
const exp=seed(N).filter(f=>f.name.includes('أحمد')).length;
const shown=await page.locator('#fr .fam').count();const moreTxt=(await page.locator('#fr [data-a=more]').textContent().catch(()=>''))||'';
log(shown===30&&moreTxt.includes(String(exp-30)),'البحث بالاسم يعيد العدد الصحيح ويعيد ضبط الترقيم',`exp=${exp} more="${moreTxt}"`);
await page.fill('#fq','1299');await sleep(300);
log(await page.locator('#fr .fam').count()===1,'بحث دقيق باسم واحد');
await page.fill('#fq','');await sleep(300);log((await page.textContent('#fr')).includes('اكتب اسم العائلة'),'مسح البحث يعيد رسالة التلميح');
// بحث بالصفحة + تطبيع الحروف
await tab('srch');await page.fill('#sq','أحمد');await sleep(300);
const a1=await page.locator('#sr .fam').count();await page.fill('#sq','احمد');await sleep(300);
log(a1>0&&a1===await page.locator('#sr .fam').count(),'تطبيع الهمزة: «أحمد» = «احمد»',a1);
// ---- المجموعات المرتبطة
await page.fill('#sq','عائلة 0 ');await sleep(300);
const sumBox=await page.locator('#sr .sum').count();
log(sumBox>=1,'العوائل المرتبطة تظهر مع الإجمالي',sumBox);
const grpTxt=await page.textContent('#sr .sum');
const gm=[0,1,2].reduce((s,i)=>s+seed(N)[i].members,0);
log(grpTxt.includes(String(gm)),'إجمالي أفراد المجموعة المرتبطة صحيح',gm);
// ---- أداء
const perf=await page.evaluate(()=>{const t={};let s=performance.now();for(let i=0;i<20;i++){find('عائلة')}t.find=(performance.now()-s)/20;
$('#sq').value='ا';LIM.srch=PAGE;s=performance.now();renderSrch();t.srch=performance.now()-s;
$('#fq').value='ا';LIM.fam=PAGE;s=performance.now();renderFam();t.fam=performance.now()-s;
s=performance.now();const all=find('ا');const seen=new Set();let g=0;for(const f of all){if(seen.has(f.id))continue;group(f).forEach(x=>seen.add(x.id));g++}t.groups=performance.now()-s;t.res=all.length;return t});
log(perf.find<30&&perf.srch<150&&perf.fam<100,'الأداء مع 1300: بحث/رسم ضمن الحدود',JSON.stringify(Object.fromEntries(Object.entries(perf).map(([k,v])=>[k,Math.round(v*10)/10]))));
await page.evaluate(()=>{$('#sq').value='';$('#fq').value='';LIM.fam=LIM.srch=PAGE});
// ---- إضافة / تعديل / ربط / حذف عبر الواجهة
await tab('home');await page.fill('#n','اختبار جديد');await page.fill('#m','5');await page.fill('#p','777');await page.fill('#t','ملاحظة <b>x</b>');await page.click('#add');
log(await page.evaluate(()=>DB.length)===N+1,'إضافة عائلة');
log(await page.evaluate(()=>JSON.parse(localStorage.fam).length)===N+1,'الإضافة محفوظة في localStorage');
log(await page.inputValue('#n')==='','تفريغ نموذج الإضافة بعد النجاح');
await tab('fam');await page.fill('#fq','اختبار جديد');await sleep(300);
log((await page.innerHTML('#fr')).includes('&lt;b&gt;x&lt;/b&gt;'),'الملاحظات تُهرَّب (لا XSS)');
await page.click('#fr [data-a=edit]');await page.fill('#e1','اسم معدل');await page.fill('#e3','888');await page.click('#ok');await sleep(100);
const rec=await page.evaluate(()=>DB.find(f=>f.page==='888'));log(rec&&rec.name==='اسم معدل','تعديل التفاصيل');
await page.fill('#fq','اسم معدل');await sleep(300);
await page.click('#fr [data-a=vars]');await page.click('#nm .num[data-n="3"]');await page.click('#va');
const rec2=await page.evaluate(()=>DB.find(f=>f.page==='888'));log(rec2.members===8&&rec2.base===8&&rec2.changes.length===1,'المتغيرات: +3 أفراد',JSON.stringify([rec2.members,rec2.base]));
await page.click('#vd');await page.click('#vd');
log(await page.evaluate(()=>DB.find(f=>f.page==='888').members)===2,'المتغيرات: -3 مرتين مع عدم النزول تحت الصفر الإضافي',await page.evaluate(()=>DB.find(f=>f.page==='888').members));
await page.click('#dc .btn.alt.big');
await page.click('#fr [data-a=link]');await page.fill('#lq','عائلة 10 ');await sleep(250);
const picks=await page.locator('#ll .pick').count();log(picks>0&&picks<=41,'نافذة الربط تحدّ من عدد النتائج',picks);
await page.locator('#ll .pick input').first().check();await page.click('#ok');await sleep(100);
log(await page.evaluate(()=>DB.find(f=>f.page==='888').links.length)===1,'ربط عائلة');
const lid=await page.evaluate(()=>DB.find(f=>f.page==='888').links[0]);
await page.click('#fr [data-a=del]');await page.click('#ok');await sleep(100);
log(await page.evaluate(()=>DB.length)===N,'حذف العائلة');
log(await page.evaluate(()=>DB.every(f=>!f.links.includes(DB.find(x=>x.page==='888')?.id))),'الحذف ينظف الروابط');
// حذف عائلة مرتبطة ينظف الروابط من الآخرين
await page.evaluate(()=>{});await page.fill('#fq','عائلة 0 ');await sleep(300);
const idDel=await page.evaluate(()=>DB[1].id);
await page.evaluate(id=>{delM(get(id))},idDel);await page.click('#ok');
log(await page.evaluate(id=>DB.every(f=>!f.links.includes(id)),idDel),'حذف عائلة مرتبطة يزيل الإشارة إليها من الجميع');
await page.evaluate(d=>{DB=JSON.parse(JSON.stringify(d));save();refresh()},seed(N));

// ---- السحب للتحديث
await page.evaluate(()=>{window.__marker=1;window.__cnt=0;const o=window.doRefresh;window.doRefresh=function(){window.__cnt++;return o()}});
await tab('fam');await page.fill('#fq','أحمد');await sleep(300);
await drag(195,150,420);await sleep(900);
log(await page.evaluate(()=>window.__cnt)===1,'السحب في صفحة العوائل ينفّذ تحديثاً واحداً');
log(await page.evaluate(()=>window.__marker)===1&&await page.evaluate(()=>cur)==='fam','لا إعادة تحميل كامل والصفحة الحالية محفوظة');
log(await page.inputValue('#fq')==='أحمد'&&await page.locator('#fr .fam').count()===30,'كلمة البحث ونتائج العوائل محفوظة بعد التحديث');
log(await page.evaluate(()=>document.getElementById('ptr').classList.contains('spin'))===false,'المؤشر يختفي بعد انتهاء التحديث');
await tab('stats');await drag(195,150,420);await sleep(900);
log(await page.evaluate(()=>window.__cnt)===2&&await page.evaluate(()=>cur)==='stats'&&await page.textContent('#s1')==='1300','السحب في الإحصائيات يحدّث الإحصائيات فقط');
await tab('home');await page.fill('#n','مسودة');await drag(195,200,480);await sleep(900);
log(await page.evaluate(()=>window.__cnt)===3&&await page.inputValue('#n')==='مسودة'&&await page.evaluate(()=>cur)==='home','السحب في الرئيسية يحفظ ما كُتب في النموذج');
await page.fill('#n','');
await tab('srch');await page.fill('#sq','عائلة 5');await sleep(300);const before=await page.locator('#sr .fam').count();
await drag(195,150,420);await sleep(900);
log(await page.inputValue('#sq')==='عائلة 5'&&await page.locator('#sr .fam').count()===before&&await page.evaluate(()=>window.__cnt)===4,'صفحة البحث: كلمة البحث ونتائجها محفوظة',before);
// تحديث فعلي عند تغير التخزين
await page.evaluate(()=>{const a=JSON.parse(localStorage.fam);a.push({id:'zz1',name:'عائلة بحث جديدة',members:3,base:3,page:'1',notes:'',links:[],changes:[]});localStorage.fam=JSON.stringify(a)});
await page.fill('#sq','بحث جديدة');await sleep(300);
log(await page.locator('#sr .fam').count()===0,'(قبل التحديث) البيانات الخارجية غير ظاهرة');
await drag(195,150,420);await sleep(900);
log(await page.locator('#sr .fam').count()===1&&await page.inputValue('#sq')==='بحث جديدة','التحديث يلتقط البيانات الجديدة في التخزين مع بقاء كلمة البحث');
// سحب قصير لا يفعّل
const c0=await page.evaluate(()=>window.__cnt);await drag(195,150,200);await sleep(700);
log(await page.evaluate(()=>window.__cnt)===c0,'سحب قصير لا يفعّل التحديث');
// سحب أثناء التمرير (scrollTop>0) لا يفعّل ويمرّر عادياً
await page.fill('#sq','ا');await sleep(300);await page.evaluate(()=>{M.scrollTop=400});await sleep(100);
await drag(195,150,420);await sleep(600);
log(await page.evaluate(()=>window.__cnt)===c0,'السحب أثناء التمرير داخل القائمة لا يفعّل التحديث');
// الاحتفاظ بمكان التمرير
await page.evaluate(()=>{M.scrollTop=500});const st=await page.evaluate(()=>M.scrollTop);
await page.evaluate(()=>runRefresh());await sleep(900);
const st2=await page.evaluate(()=>M.scrollTop);log(st>100&&Math.abs(st-st2)<2,'الاحتفاظ بمكان التمرير بعد التحديث',`${st}->${st2}`);
// منع التزامن
await page.evaluate(()=>{window.__cnt=0});await page.evaluate(()=>{runRefresh();runRefresh();runRefresh()});await sleep(900);
log(await page.evaluate(()=>window.__cnt)===1,'منع تنفيذ تحديثات متزامنة (3 طلبات → تنفيذ واحد)');
// عنصر داخلي قابل للتمرير يمنع التحديث
await page.evaluate(()=>{const d=document.createElement('div');d.id='inn';d.style.cssText='height:100px;overflow-y:auto';d.innerHTML='<div style="height:400px">x</div>';$('#sr').prepend(d);M.scrollTop=0});
await page.evaluate(()=>{window.__cnt=0});
const box=await page.locator('#inn').boundingBox();await drag(195,box.y+20,box.y+300);await sleep(700);
log(await page.evaluate(()=>window.__cnt)===0,'عنصر داخلي قابل للتمرير لا يفعّل التحديث');
// فشل التحديث لا يعطّل الواجهة
await page.evaluate(()=>{window.doRefresh=()=>{throw new Error('boom')}});await page.evaluate(()=>runRefresh());await sleep(900);
log(await page.evaluate(()=>busy)===false&&(await page.textContent('#toast')).includes('تعذّر التحديث'),'فشل التحديث: الواجهة تعمل ورسالة خطأ وbusy=false');

// ---- أخطاء التخزين
await page.reload();const n0=await page.evaluate(()=>DB.length);await page.evaluate(()=>{window.__orig=Storage.prototype.setItem;Storage.prototype.setItem=function(){const e=new Error('q');e.name='QuotaExceededError';throw e}});
await tab('home');await page.fill('#n','لن تُحفظ');await page.fill('#m','2');await page.fill('#p','5');await page.click('#add');
log((await page.textContent('#toast')).includes('المساحة ممتلئة')&&await page.evaluate(()=>unsaved)===true&&await page.evaluate(()=>DB.length)===n0+1,'امتلاء التخزين: رسالة واضحة والبيانات تبقى في الذاكرة');
await tab('fam');await drag(195,150,420);await sleep(900);
log(await page.evaluate(()=>DB.some(f=>f.name==='لن تُحفظ')),'التحديث لا يمسح التغييرات غير المحفوظة');
await page.evaluate(()=>{Storage.prototype.setItem=window.__orig});await drag(195,150,420);await sleep(900);
log(await page.evaluate(()=>unsaved)===false&&await page.evaluate(()=>JSON.parse(localStorage.fam).some(f=>f.name==='لن تُحفظ')),'بعد توفر المساحة يُحفظ المعلّق تلقائياً عند التحديث');
// تلف التخزين
await page.evaluate(()=>{localStorage.fam='{broken'});await page.reload();
log(errs.length===0&&await page.evaluate(()=>localStorage.fam_corrupt)==='{broken','تخزين تالف: لا انهيار وحفظ نسخة للإنقاذ',errs.join('|'));
await page.evaluate(d=>localStorage.setItem('fam',JSON.stringify(d)),seed(N));await page.reload();

// ---- نسخ احتياطي واستعادة
await tab('fam');
const [dl]=await Promise.all([page.waitForEvent('download'),page.click('#bk')]);
const bp=await dl.path();const bj=JSON.parse(fs.readFileSync(bp,'utf8'));
log(bj.version===1&&bj.app==='flour-families'&&bj.families.length===N,'النسخ الاحتياطي يصدّر 1300 عائلة بتنسيق متوافق',dl.suggestedFilename());
await page.evaluate(()=>{DB=[];save();refresh()});
await page.setInputFiles('#rf',bp);await page.waitForSelector('#ok');await page.click('#ok');await sleep(200);
log(await page.evaluate(()=>DB.length)===N&&await page.evaluate(()=>JSON.parse(localStorage.fam).length)===N,'الاستعادة تعيد 1300 عائلة وتحفظها');
log(await page.evaluate(()=>DB.filter(f=>f.links.length).length)===seed(N).filter(f=>f.links.length).length,'الاستعادة تحفظ الروابط');
const tm=await page.evaluate(async()=>{const s=performance.now();const j=JSON.stringify(DB);const r=cleanAll(JSON.parse(j));return performance.now()-s});log(tm<100,'تجهيز/تحقق نسخة 1300 عائلة سريع',Math.round(tm)+'ms');
// ملف خبيث
const evil={app:'flour-families',version:1,families:[{id:'"><img src=x onerror=window.__xss=1>',name:'<img src=x onerror=window.__xss=1>',members:'4',page:'1',links:['nope'],changes:[{t:'"><script>',n:3},{t:'add',n:2}]},{id:'a',name:'dup',members:2,page:'2'},{id:'a',name:'dup2',members:-5,page:'3',links:['a']},null,5]};
fs.writeFileSync('/tmp/evil.json',JSON.stringify(evil));
await page.setInputFiles('#rf',{name:'evil.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(evil))});await page.waitForSelector('#ok');
log((await page.textContent('#dc')).includes('تم تجاهل 2'),'الاستعادة تتجاهل السجلات غير الصالحة وتُبلغ');
await page.click('#ok');await tab('srch');await page.fill('#sq','img');await sleep(300);await page.fill('#sq','dup');await sleep(300);
const ids=await page.evaluate(()=>DB.map(f=>f.id));log(new Set(ids).size===ids.length&&ids.every(i=>/^[A-Za-z0-9_-]+$/.test(i)),'معرّفات الاستعادة فريدة وآمنة',ids.join(','));
await page.fill('#sq','img');await sleep(300);log(await page.evaluate(()=>window.__xss)===undefined&&(await page.evaluate(()=>document.querySelectorAll('#sr img,#sr script').length))===0,'ملف استعادة خبيث لا ينفّذ شيفرة (XSS)');
const dd=await page.evaluate(()=>DB.find(f=>f.name==='dup2'));log(dd&&dd.members===0&&dd.links.length===0,'تنظيف القيم السالبة والروابط الذاتية');
// ملف غير صالح
await page.setInputFiles('#rf',{name:'bad.json',mimeType:'application/json',buffer:Buffer.from('not json')});await sleep(300);
log((await page.textContent('#toast')).includes('غير صالح')&&await page.evaluate(()=>DB.length)===3,'ملف غير صالح لا يغيّر البيانات');
// فشل حفظ الاستعادة → تراجع
await page.evaluate(d=>{DB=d;save()},seed(50));
await page.evaluate(()=>{Storage.prototype.setItem=function(){const e=new Error('q');e.name='QuotaExceededError';throw e}});
await page.setInputFiles('#rf',{name:'ok.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(seed(5)))});await page.waitForSelector('#ok');await page.click('#ok');await sleep(200);
log(await page.evaluate(()=>DB.length)===50&&(await page.textContent('#toast')).includes('تعذّرت الاستعادة'),'فشل حفظ الاستعادة يعيد البيانات السابقة تلقائياً');
await page.evaluate(()=>{Storage.prototype.setItem=window.__orig});
// مسار Capacitor الأصلي (محاكاة)
await page.evaluate(()=>{window.__calls=[];window.Capacitor={isNativePlatform:()=>true,Plugins:{Filesystem:{writeFile:async o=>{__calls.push(['w',o.directory,o.encoding,o.path]);window.__d=o.data;return{uri:'file:///cache/'+o.path}},readFile:async o=>{__calls.push(['r']);return{data:window.__d}}},Share:{share:async o=>{__calls.push(['s',o.url])}}}}});
await tab('fam');await page.click('#bk');await sleep(200);const calls=await page.evaluate(()=>__calls);
log(calls.length===3&&calls[0][1]==='CACHE'&&calls[1][0]==='r'&&calls[2][1].startsWith('file:///cache/families-'),'مسار Android: writeFile ثم readFile (تحقق) ثم Share',JSON.stringify(calls[0]));
log(errs.length===0,'لا أخطاء JS طوال الاختبار',errs.join('|'));
console.log(`\n== ${pass} passed, ${fail} failed ==`);
await b.close();process.exit(fail?1:0)})().catch(e=>{console.log('CRASH',e);process.exit(2)});
