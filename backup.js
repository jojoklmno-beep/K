// اختبارات النسخ الاحتياطي والاستعادة (مسار Android محاكى + حقن أعطال). التشغيل: node tests/backup.js
let chromium;try{({chromium}=require('playwright'))}catch(e){({chromium}=require('/opt/npm-tools/node_modules/playwright'))}
const path=require('path'),URL='file://'+path.resolve(process.argv[2]||path.join(__dirname,'..','index.html'));
let pass=0,fail=0;const ck=(ok,m,x='')=>{ok?pass++:fail++;console.log((ok?'PASS ':'FAIL ')+m+(x?' ['+x+']':''))};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const canon=o=>JSON.stringify(o,(k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.keys(v).sort().reduce((a,x)=>(a[x]=v[x],a),{}):v);
const seed=n=>Array.from({length:n},(_,i)=>({id:'f'+i,name:'عائلة '+i,members:(i%6)+1,base:(i%6)+1,page:String(100+i),notes:i%5?'':'ملاحظة '+i,links:i%4===0&&i+1<n?['f'+(i+1)]:[],changes:[]}));
(async()=>{
const b=await chromium.launch(),ctx=await b.newContext({viewport:{width:390,height:800}});await ctx.route('**/fonts.googleapis.com/**',r=>r.abort());
await ctx.addInitScript(()=>{window.__fs={};window.__slow=0;window.__fault=null;window.__shared=[];
window.Capacitor={isNativePlatform:()=>true,Plugins:{Filesystem:{
writeFile:async o=>{if(__slow)await new Promise(r=>setTimeout(r,__slow));let d=o.data;if(__fault==='trunc')d=d.slice(0,d.length-20);__fs[o.path]=d;return{uri:'file:///c/'+o.path}},
readFile:async o=>({data:__fault==='readmis'?__fs[o.path]+' ':__fs[o.path]})},
Share:{share:async o=>{if(__fault==='share')throw new Error('x');__shared.push(o.url)}}}}});
const p=await ctx.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(URL);await p.evaluate(d=>localStorage.fam=JSON.stringify(d),seed(30));await p.reload();
const idle=()=>p.waitForFunction(()=>io===false);
const state=()=>p.evaluate(()=>DB).then(canon);
const backup=async()=>{await p.click('nav [data-t=fam]');await p.click('#bk');await idle();return p.evaluate(()=>{const k=Object.keys(__fs);return{name:k[k.length-1],data:__fs[k[k.length-1]]}})};
const restore=async(data,confirm=true)=>{await p.setInputFiles('#rf',{name:'b.json',mimeType:'application/json',buffer:Buffer.from(data)});await p.waitForSelector('#ok',{timeout:3000}).catch(()=>{});if(confirm&&await p.locator('#dlg.on #ok').count()){await p.click('#dlg #ok');await idle()}await sleep(50)};
const toast=()=>p.textContent('#toast');
const find=async q=>{await p.click('nav [data-t=fam]');await p.fill('#fq',q);await sleep(200)};
const mem=id=>p.evaluate(i=>DB.find(f=>f.id===i)?.members,id);

// ===== 1) 4 → 5 ثم نسخة مباشرة ثم حذف ثم استعادة
await p.evaluate(()=>{DB.find(f=>f.id==='f3').members=4;DB.find(f=>f.id==='f3').base=4;save();refresh()});
await find('عائلة 3');await p.click('#fr [data-a=vars]');await p.click('#va');await p.click('#dc .btn.alt.big');
ck(await mem('f3')===5,'تعديل العائلة من 4 إلى 5 أفراد');
const snap1=await state();const f1=await backup();                         // بلا أي انتظار يدوي
ck(f1.data&&JSON.parse(f1.data).families.find(f=>f.id==='f3').members===5,'ملف النسخة يحتوي 5 أفراد');
await find('عائلة 3');await p.click('#fr [data-a=del]');await p.click('#ok');
ck(await mem('f3')===undefined,'حذف العائلة');
await restore(f1.data);
ck(await mem('f3')===5&&await state()===snap1,'الاستعادة تعيد العائلة بخمسة أفراد والحالة مطابقة تماماً');
ck((await toast()).includes('✓')&&(await toast()).includes('والتحقق'),'رسالة نجاح الاستعادة بعد التحقق',await toast());
// ===== 2) تعديل الاسم/الصفحة/الملاحظات (التطبيق لا يحفظ أسماء أفراد، فقط اسم رب الأسرة وعددهم)
await find('عائلة 7');await p.click('#fr [data-a=edit]');await p.fill('#e1','اسم جديد معدّل');await p.fill('#e3','999');await p.fill('#e4','ملاحظة جديدة');await p.fill('#e2','7');await p.click('#ok');
const snap2=await state();const f2=await backup();
await p.evaluate(()=>{DB=DB.slice(0,3);save();refresh()});
await restore(f2.data);
ck(await state()===snap2&&await p.evaluate(()=>{const f=DB.find(x=>x.id==='f7');return f.name==='اسم جديد معدّل'&&f.page==='999'&&f.notes==='ملاحظة جديدة'&&f.members===7&&f.base===7}),'تعديل الاسم والصفحة والملاحظات والعدد ثم نسخ واستعادة');
// ===== 3) عدة تعديلات متتالية بلا أي انتظار ثم نسخة فوراً
await find('عائلة 5');await p.click('#fr [data-a=vars]');
await p.click('#nm .num[data-n="3"]');await p.click('#va');await p.click('#vd');await p.click('#nm .num[data-n="2"]');await p.click('#va');await p.click('#va');await p.click('#vd');
await p.click('#dc .btn.alt.big');
await p.click('#fr [data-a=edit]');await p.fill('#e1','سريع');await p.click('#ok');
await p.click('#bk');await idle();
const f3=await p.evaluate(()=>{const k=Object.keys(__fs);return __fs[k[k.length-1]]});
ck(canon(JSON.parse(f3).families)===await state(),'تعديلات متتالية سريعة ثم نسخة فوراً: الملف = الحالة الحالية تماماً');
// ===== 4) حذف عائلة مرتبطة واستعادتها
const snap4=await state();const f4=await backup();
await find('عائلة 4');await p.click('#fr [data-a=del]');await p.click('#ok');
ck(await p.evaluate(()=>DB.every(f=>!f.links.includes('f4'))),'حذف عائلة مرتبطة ينظف الروابط');
await restore(f4.data);
ck(await state()===snap4&&await p.evaluate(()=>DB.find(f=>f.id==='f4').links.includes('f5')),'استعادة عائلة محذوفة مع علاقاتها');
// ===== 5) تكرار: دورات عشوائية
let bad=0,N=150;
for(let i=0;i<N;i++){
 const op=i%3;
 if(op===0){const nm=await p.evaluate(k=>DB[k%DB.length].name,i);await find(nm);await p.click('#fr [data-a=vars]');await p.click(`#nm .num[data-n="${(i%4)+1}"]`);await p.click(i%2?'#va':'#vd');await p.click('#dc .btn.alt.big')}
 else if(op===1){await p.evaluate(k=>{const f=DB[k%DB.length];f.members=(k*7)%12;f.base=f.members;f.notes='n'+k;f.links=DB[(k+3)%DB.length].id!==f.id?[DB[(k+3)%DB.length].id]:[];save();refresh()},i)}
 else{await p.evaluate(k=>{const f=DB[k%DB.length];DB=DB.filter(x=>x!==f);DB.forEach(x=>x.links=x.links.filter(l=>l!==f.id));DB.push({id:'n'+k,name:'جديد '+k,members:(k%5)+1,base:(k%5)+1,page:String(k),notes:'',links:[],changes:[{t:'add',n:1}]});save();refresh()},i)}
 const sn=await state();const fb=await backup();
 await p.evaluate(()=>{DB=[];save();refresh()});                          // حذف كامل
 await restore(fb.data);
 const ok=(await state())===sn&&await p.evaluate(()=>localStorage.fam===JSON.stringify(DB));
 if(!ok)bad++;
}
ck(bad===0,`تكرار ${N} دورة (تعديل → نسخة → حذف → استعادة): لا فشل متقطع`,`فشل=${bad}`);
// ===== 6) المطابقة بعد إعادة تحميل الصفحة
const snap6=await state();await p.reload();ck(await state()===snap6,'الحالة المستعادة هي نفسها المحفوظة بعد إعادة التشغيل');
// ===== 7) أسماء ملفات فريدة ونقرة مزدوجة
const n1=(await backup()).name,n2=(await backup()).name;ck(n1!==n2&&/families-\d{4}-\d\d-\d\d_\d\d-\d\d-\d\d/.test(n1),'اسم ملف النسخة يحمل التاريخ والوقت ولا يتكرر',n1+' | '+n2);
{const b0=await p.evaluate(()=>Object.keys(__fs).length);for(let i=0;i<6;i++){await p.click('#bk');await idle()}ck(await p.evaluate(()=>Object.keys(__fs).length)===b0+6,'6 نسخ متتالية بسرعة تعطي 6 ملفات مختلفة (لا استبدال)')}
const before=await p.evaluate(()=>Object.keys(__fs).length);await p.click('nav [data-t=fam]');await p.evaluate(()=>{$('#bk').click();$('#bk').click()});await idle();
ck(await p.evaluate(()=>Object.keys(__fs).length)===before+1,'نقرتان سريعتان على النسخ = ملف واحد فقط');
// ===== 8) النجاح لا يظهر قبل اكتمال الكتابة
await p.evaluate(()=>{__slow=400;$('#toast').textContent=''});await p.click('#bk');await sleep(150);
ck(!(await toast()).includes('✓'),'لا رسالة نجاح أثناء الكتابة');await idle();ck((await toast()).includes('✓')&&(await toast()).includes('عائلة'),'رسالة النجاح بعد اكتمال الكتابة والتحقق',await toast());await p.evaluate(()=>{__slow=0});
// ===== 9) حقن أعطال النسخ
for(const [flt,label] of [['trunc','كتابة ملف مبتور'],['readmis','عدم تطابق القراءة الراجعة'],['share','فشل نافذة المشاركة']]){
 await p.evaluate(f=>{__fault=f;$('#toast').textContent=''},flt);await p.click('#bk');await idle();
 const t=await toast();ck(t.includes('فشل')&&!t.includes('✓'),`فشل النسخ بسبب «${label}» يُعلَن ولا تظهر رسالة نجاح`);
}
await p.evaluate(()=>{__fault=null});
// ===== 10) حقن أعطال الاستعادة
const good=await backup();const snapG=await state();const rawG=await p.evaluate(()=>localStorage.fam);
await p.evaluate(()=>{DB.find(f=>true).members=99;save()});const snapD=await state();const rawD=await p.evaluate(()=>localStorage.fam);
// أ) فشل الكتابة (امتلاء)
await p.evaluate(()=>{window.__o=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='fam'&&v!==window.__rb){const e=new Error('q');e.name='QuotaExceededError';throw e}return window.__o.call(this,k,v)};window.__rb=localStorage.fam});
await restore(good.data);ck(await state()===snapD&&await p.evaluate(()=>localStorage.fam)===rawD&&(await toast()).includes('تعذّرت'),'فشل الكتابة أثناء الاستعادة: لا يتغير شيء + رسالة');
await p.evaluate(()=>{Storage.prototype.setItem=window.__o});
// ب) فساد صامت: التخزين يحفظ قيمة مختلفة أول مرة
await p.evaluate(()=>{let n=0;window.__o2=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='fam'&&n++===0)return window.__o2.call(this,k,'[]');return window.__o2.call(this,k,v)}});
await restore(good.data);ck(await state()===snapD&&await p.evaluate(()=>localStorage.fam)===rawD&&(await toast()).includes('تعذّرت'),'فساد صامت في التخزين: يكتشفه التحقق ويتراجع كاملاً');
await p.evaluate(()=>{Storage.prototype.setItem=window.__o2});
// ج) ملف معدَّل (مجموع/Checksum)
const tam=JSON.parse(good.data);tam.families[0].members+=5;
await restore(JSON.stringify(tam),false);ck(await state()===snapD&&(await toast()).includes('تالف')&&await p.locator('#dlg.on').count()===0,'ملف معدَّل يدوياً يُرفض ولا يغيّر البيانات');
const tam2=JSON.parse(good.data);tam2.count=3;await restore(JSON.stringify(tam2),false);ck(await state()===snapD&&(await toast()).includes('تالف'),'عدد عائلات لا يطابق المحتوى يُرفض');
// د) ملف مبتور/غير JSON
await restore(good.data.slice(0,good.data.length-40),false);ck(await state()===snapD&&(await toast()).includes('غير صالح'),'ملف مبتور يُرفض ولا يغيّر البيانات');
// هـ) ملف قديم بلا checksum يعمل (توافق خلفي)
const legacy=JSON.stringify({app:'flour-families',version:1,families:JSON.parse(good.data).families});
await restore(legacy);ck(await state()===snapG,'نسخ احتياطية قديمة (بلا checksum) ما زالت تُستعاد');
// و) نافذة التأكيد تعرض التاريخ والأعداد
await p.setInputFiles('#rf',{name:'b.json',mimeType:'application/json',buffer:Buffer.from(good.data)});await p.waitForSelector('#ok');
const dtxt=await p.textContent('#dc');ck(/تاريخ النسخة \d{4}-\d\d-\d\d \d\d:\d\d:\d\d/.test(dtxt)&&dtxt.includes('البيانات الحالية'),'نافذة الاستعادة تعرض تاريخ النسخة وعدد العوائل/الأفراد الحالي والمستعاد',dtxt.replace(/\s+/g,' ').slice(0,150));
await p.click('#dlg .btn.alt');
// ===== 11) النسخ أثناء امتلاء التخزين: تُصدَّر البيانات الحديثة مع تنبيه
await p.evaluate(()=>{window.__o3=Storage.prototype.setItem;Storage.prototype.setItem=function(k){if(k==='fam'){const e=new Error('q');e.name='QuotaExceededError';throw e}return window.__o3.apply(this,arguments)};DB[0].members=42;DB[0].base=42;unsaved=true});
const fq=await backup();await p.evaluate(()=>{Storage.prototype.setItem=window.__o3});
ck(JSON.parse(fq.data).families[0].members===42&&(await toast()).includes('تنبيه'),'امتلاء التخزين: النسخة تحوي آخر تعديل (في الذاكرة) مع تنبيه واضح');
ck(errs.length===0,'لا أخطاء JS',errs.join('|'));
console.log(`\n== ${pass} passed, ${fail} failed ==`);await b.close();process.exit(fail?1:0)})().catch(e=>{console.log('CRASH',e);process.exit(2)});
