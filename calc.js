// فحص الحسابات والتحديث الفوري. التشغيل: node tests/calc.js
let chromium;try{({chromium}=require('playwright'))}catch(e){({chromium}=require('/opt/npm-tools/node_modules/playwright'))}
const path=require('path'),URL='file://'+path.resolve(process.argv[2]||path.join(__dirname,'..','index.html'));
let f=0;const ck=(ok,m,x='')=>{if(!ok)f++;console.log((ok?'PASS ':'FAIL ')+m+(x?' ['+x+']':''))};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const b=await chromium.launch(),ctx=await b.newContext({viewport:{width:390,height:800}});await ctx.route('**/fonts.googleapis.com/**',r=>r.abort());
const p=await ctx.newPage(),errs=[];p.on('pageerror',e=>errs.push(e.message));
await p.goto(URL);
// بيانات معطوبة كما في لقطة الشاشة: أفراد=1 والحصة=0
await p.evaluate(()=>localStorage.fam=JSON.stringify([{id:'a',name:'حسين جاسم عباس',members:1,base:0,page:'100',notes:'لا يوجد',links:['b'],changes:[]},{id:'b',name:'محمد',members:1,base:1,page:'1',notes:'',links:[],changes:[]}]));
await p.reload();
await p.click('nav [data-t=srch]');await p.fill('#sq','حسين');await sleep(300);
let t=await p.textContent('#sr');
ck(t.includes('18 كيلو')&&t.includes('500 د.ع'),'بيانات قديمة معطوبة تُصحَّح: مجموع المرتبطتين 18 كيلو و500',t.replace(/\s+/g,' ').slice(0,160));
// 1 + 1 - 1 = 1
await p.click('nav [data-t=fam]');await p.fill('#fq','حسين');await sleep(300);
await p.click('#fr [data-a=vars]');await p.click('#va');
let c=await p.textContent('#fr');ck(c.includes('18 كيلو'),'بعد +1 تتغير بطاقة العائلة فوراً (2 أفراد = 18 كيلو)');
await p.click('#vd');
c=await p.textContent('#fr');ck(c.includes('9 كيلو')&&await p.evaluate(()=>DB[0].members)===1&&await p.evaluate(()=>DB[0].base)===1,'بعد +1 ثم -1 يبقى العدد 1 والحصة 9 كيلو');
ck(await p.evaluate(()=>JSON.stringify(DB[0].changes))==='[{"t":"add","n":1},{"t":"del","n":1}]','كل عملية تسجّل إشعارها: إضافة 1 ثم حذف 1');
await p.click('#dc .btn.alt.big');
// صفحة البحث محدّثة فوراً دون أي إجراء إضافي
await p.click('nav [data-t=srch]');
t=await p.textContent('#sr');ck(t.includes('18 كيلو')&&t.includes('500 د.ع')&&t.includes('➕ تم إضافة 1 فرد')&&t.includes('➖ تم حذف 1 فرد'),'صفحة البحث تعرض الإشعارين فوراً والمجموع الصحيح');
// +3 ثم -1 → إشعاران بالرقم المختار
await p.click('nav [data-t=fam]');await p.click('#fr [data-a=vars]');await p.click('#nm .num[data-n="3"]');await p.click('#va');await p.click('#nm .num[data-n="1"]');await p.click('#vd');
ck(await p.evaluate(()=>[DB[0].members,DB[0].base,JSON.stringify(DB[0].changes)].join('|'))==='3|3|[{"t":"add","n":1},{"t":"del","n":1},{"t":"add","n":3},{"t":"del","n":1}]','العدد 2→... النتيجة 3 والإشعارات تحمل الأرقام المختارة');
await p.click('#dc .btn.alt.big');await p.click('nav [data-t=srch]');t=await p.textContent('#sr');
ck(t.includes('36 كيلو')&&t.includes('1,000 د.ع')&&t.includes('تم إضافة 3 أفراد')&&t.includes('تم حذف 1 فرد'),'صفحة البحث: المجموع 36 كيلو والإشعارات بالأرقام المختارة (3 أفراد / 1 فرد)',t.replace(/\s+/g,' ').slice(0,200));
// تعديل التفاصيل يحافظ على الاتساق
await p.click('nav [data-t=fam]');await p.click('#fr [data-a=edit]');await p.fill('#e2','5');await p.click('#ok');
ck(await p.evaluate(()=>DB[0].members===5&&DB[0].base===5)&&(await p.textContent('#fr')).includes('45 كيلو'),'تعديل عدد الأفراد يحدّث الحصة والمبلغ فوراً (5 = 45 كيلو)');
await p.click('#fr [data-a=vars]');ck(await p.evaluate(()=>$('#dlg').classList.contains('on')),'النافذة مفتوحة');
await p.goBack();await sleep(200);ck(!await p.evaluate(()=>$('#dlg').classList.contains('on'))&&await p.evaluate(()=>cur)==='fam','زر الرجوع يغلق النافذة ويبقى في نفس الصفحة');
await p.click('#fr [data-a=vars]');await p.click('#dc .btn.alt.big');await sleep(200);
await p.click('#fr [data-a=vars]');await p.goBack();await sleep(200);ck(!await p.evaluate(()=>$('#dlg').classList.contains('on')),'فتح/إغلاق متكرر ثم الرجوع يعمل بلا تعارض');
ck(errs.length===0,'لا أخطاء JS',errs.join('|'));
console.log(f?'FAILED':'ALL PASS');await b.close();process.exit(f?1:0)})();
