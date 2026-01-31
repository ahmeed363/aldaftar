@echo off
title تجهيز تطبيق الدفتر
echo جاري تثبيت المكتبات اللازمة للدفتر...
echo قد يستغرق هذا بضع دقائق...
echo.
npm install && npm run build
echo.
echo تم تجهيز التطبيق بنجاح!
echo يمكنك الآن تشغيل البرنامج باستخدام (تشغيل_الدفتر.bat)
pause
