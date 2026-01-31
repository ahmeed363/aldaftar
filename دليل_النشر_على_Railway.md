# نشر تطبيق "الدفتر" على Railway - دليل سريع

## الخطوات

### 1. إنشاء حساب Railway
1. روح على: https://railway.app
2. سجّل دخول بـ GitHub
3. أكد البريد الإلكتروني

### 2. رفع المشروع على GitHub
```bash
# في مجلد المشروع
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/aldaftar.git
git push -u origin main
```

### 3. نشر على Railway
1. في Railway Dashboard، اضغط **"New Project"**
2. اختر **"Deploy from GitHub repo"**
3. اختر مشروع `aldaftar`
4. اضغط **"Deploy Now"**
5. انتظر حتى ينتهي البناء (~3 دقائق)

### 4. إعدادات البيئة
1. اضغط على المشروع
2. اذهب لـ **Variables**
3. أضف:
   - `NODE_ENV` = `production`

### 5. الحصول على الرابط
1. اضغط **Settings**
2. اضغط **Generate Domain**
3. انسخ الرابط (مثل: `https://aldaftar.up.railway.app`)

### 6. اختبار
1. افتح الرابط
2. سجّل حساب جديد
3. جرب التطبيق
4. ثبّت PWA من Chrome (Install app)

## ملاحظات

⚠️ **قاعدة البيانات:** البيانات قد تضيع عند إعادة التشغيل. للحل الدائم، استخدم Railway Volumes.

💰 **التكلفة:** مجاني لحد 5$ شهرياً (~500 ساعة تشغيل).

---

**الرابط جاهز للتسليم للعميل!** 🎉
