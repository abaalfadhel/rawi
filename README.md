# RAWI AI

## التشغيل
    pip install -r requirements.txt
    CONTROL_PASSWORD=... uvicorn main:app --port 8000
التحكم `/control`، العرض `/live`، الإنتاج `/`.
إنشاء الجلسة من زر «إنشاء جلسة عرض» في لوحة التحكم ينسخ رابط `/live?session=...`. افتح الرابط على iPhone واضغط «تفعيل شاشة العرض والصوت» لمرة واحدة لتفويض Safari.

## النشر
ارفع المجلد إلى GitHub ثم Deploy من Railway. المتغيرات في `.env.example` (المطلوب: CONTROL_PASSWORD).
للاحتفاظ بالملفات والجلسة: أضف Volume واجعل DATA_DIR يشير إليه.

## الاختبارات
    pip install -r requirements-dev.txt && python -m pytest
    pip install playwright && playwright install chromium && python tests/smoke_browser.py

## قيود
- لا يمكن التقاط صوت أو صورة YouTube من داخل iframe.
- عند عدم دعم ترميز MP4 يتم التسجيل بالوقت الحقيقي، وقد يخرج WebM.
- Safari/iOS يتطلب تفعيلاً لمرة واحدة للمقطع والصوت. بدون اللمسة الأولى قد يمنع النظام التشغيل التلقائي.

---
# ملاحظات النشر الأصلية (الملفات صارت في مجلدات: ارفعها بنفس الهيكل)
2. Railway: New Project ثم Deploy from GitHub repo.
3. Variables: CONTROL_PASSWORD (كلمة سر طويلة)، ELEVENLABS_API_KEY ، ELEVENLABS_VOICE_ID ، DATA_DIR=/data
4. أضف Volume على الخدمة بمسار /data حتى ما تنمسح المقاطع.
5. Settings ثم Networking ثم Generate Domain.
- موبايل البث:  https://رابطك/live
- موبايل التحكم: https://رابطك/control
