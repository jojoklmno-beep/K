# توزيع الطحين

تطبيق Android (Capacitor + HTML/CSS/JS) — المعرّف: `com.tawzee.flour`. البيانات محفوظة محلياً في `localStorage` ولا يوجد خادم.

## بناء APK Release موقّع على GitHub
1. ارفع كل ملفات المجلد إلى جذر المستودع (يجب أن يوجد `.github/workflows/android.yml`).
2. من Settings ← Secrets and variables ← Actions أضف أربعة أسرار (نفس مفتاح التوقيع دائماً):
   `ANDROID_KEYSTORE_BASE64` (ملف jks بصيغة base64) و `ANDROID_KEYSTORE_PASSWORD` و `ANDROID_KEY_ALIAS` و `ANDROID_KEY_PASSWORD`.
3. افتح Actions ← Build Signed Android Release ← Run workflow (يعمل تلقائياً أيضاً عند أي push على main).
4. بعد النجاح نزّل الـ artifact باسم `tawzee-altaheen-release-signed` وفيه `app-release.apk` (يتحقق البناء من التوقيع تلقائياً).

> مهم: إن كان المثبّت على الهاتف نسخة Debug سابقة (`app-debug.apk`) فتوقيعها يختلف عن Release، وأندرويد سيطلب إزالة القديمة قبل التثبيت، **وإزالتها تمسح البيانات**. اضغط «نسخ احتياطي» في صفحة العوائل واحفظ الملف قبل ذلك، ثم «استعادة البيانات» بعد التثبيت. بعد ذلك التحديثات بنفس مفتاح التوقيع تُثبَّت فوق القديمة دون فقد البيانات.

الملفان `android.yml` و `workflow-android.yml.txt` في الجذر نسخة بناء Debug قديمة (لا تعمل ما لم تُنقل إلى `.github/workflows`)، وقد تُركا كما هما.

## الاختبار (اختياري)
`node tests/e2e.js` — يشغّل 56 فحصاً (و`node tests/calc.js` للحسابات و`node tests/backup.js` للنسخ الاحتياطي والاستعادة) على متصفح Chromium (1300 عائلة، بحث، ربط، نسخ احتياطي/استعادة، السحب للتحديث، امتلاء التخزين).
