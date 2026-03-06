# استخدام Google Sheets كقاعدة بيانات للمفاتيح

هذا الدليل يوضح كيفية إعداد Google Sheets كقاعدة بيانات لتخزين مفاتيح API واستخدامها في الإضافة.

## الخطوة 1: إنشاء جدول بيانات Google Sheets

1. انتقل إلى [Google Sheets](https://sheets.google.com) وقم بإنشاء جدول بيانات جديد
2. قم بتسمية الورقة الأولى "API_Keys"
3. أضف العناوين التالية في الصف الأول:
   - A1: `service` (اسم الخدمة)
   - B1: `api_key` (مفتاح API)
   - C1: `description` (وصف اختياري)
   - D1: `active` (نشط أم لا)
   - E1: `created_at` (تاريخ الإنشاء)
   - F1: `last_used` (آخر استخدام)

4. أضف مفاتيح API الخاصة بك في الصفوف التالية:
   - A2: `serpapi` (اسم الخدمة)
   - B2: `YOUR_API_KEY_1` (مفتاح API الأول)
   - C2: `مفتاح أساسي` (وصف اختياري)
   - D2: `TRUE` (نشط)
   - E2: `=NOW()` (تاريخ الإنشاء)
   - F2: (اتركه فارغًا، سيتم تحديثه تلقائيًا)

   يمكنك إضافة مفاتيح إضافية في الصفوف التالية:
   - A3: `serpapi` (اسم الخدمة)
   - B3: `YOUR_API_KEY_2` (مفتاح API الثاني)
   - C3: `مفتاح احتياطي` (وصف اختياري)
   - D3: `TRUE` (نشط)
   - E3: `=NOW()` (تاريخ الإنشاء)
   - F3: (اتركه فارغًا، سيتم تحديثه تلقائيًا)

## الخطوة 2: إنشاء Google Apps Script

1. في جدول البيانات، انقر على "Extensions" > "Apps Script"
2. قم بحذف الكود الموجود في المحرر واستبدله بالكود التالي:

```javascript
/**
 * Google Apps Script لإدارة مفاتيح API بشكل آمن
 * يتم نشر هذا الملف كخدمة ويب في Google Apps Script
 * ويتم استخدامه للحصول على مفتاح API من Google Sheets
 */

// تكوين ورقة البيانات
const SHEET_ID = 'YOUR_SHEET_ID'; // استبدل بمعرف ورقة البيانات الخاصة بك
const API_KEYS_SHEET_NAME = 'API_Keys';
const SERVICE_NAME_COLUMN = 'A';
const API_KEY_COLUMN = 'B';
const ACTIVE_COLUMN = 'D';
const LAST_USED_COLUMN = 'F';

/**
 * دالة مساعدة للحصول على مفتاح API من ورقة البيانات
 * @param {string} serviceName - اسم الخدمة
 * @returns {string|null} - مفتاح API أو null إذا لم يتم العثور عليه
 */
function getApiKeyFromSheet(serviceName) {
  try {
    // الحصول على ورقة البيانات
    const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(API_KEYS_SHEET_NAME);
    
    // الحصول على جميع البيانات
    const data = sheet.getDataRange().getValues();
    
    // البحث عن صفوف تطابق اسم الخدمة وتكون نشطة
    const matchingRows = data.filter((row, index) => {
      // تخطي صف العنوان
      if (index === 0) return false;
      
      const rowService = row[0]; // العمود A: service
      const isActive = row[3];   // العمود D: active
      
      return rowService === serviceName && isActive === true;
    });
    
    if (matchingRows.length === 0) {
      return null;
    }
    
    // اختيار المفتاح الأقل استخدامًا
    const sortedRows = matchingRows.sort((a, b) => {
      const lastUsedA = a[5] ? new Date(a[5]) : new Date(0); // العمود F: last_used
      const lastUsedB = b[5] ? new Date(b[5]) : new Date(0);
      
      return lastUsedA - lastUsedB; // ترتيب تصاعدي حسب آخر استخدام
    });
    
    // الحصول على المفتاح الأقل استخدامًا
    const selectedRow = sortedRows[0];
    const apiKey = selectedRow[1]; // العمود B: api_key
    
    // تحديث وقت آخر استخدام
    const rowIndex = data.findIndex(row => 
      row[0] === selectedRow[0] && // service
      row[1] === selectedRow[1]    // api_key
    );
    
    if (rowIndex > 0) { // تأكد من أنه ليس صف العنوان
      const now = new Date();
      sheet.getRange(rowIndex + 1, 6).setValue(now); // العمود F: last_used (مؤشر الصف يبدأ من 1)
    }
    
    return apiKey;
  } catch (error) {
    console.error('خطأ في الحصول على مفتاح API:', error);
    return null;
  }
}

/**
 * نقطة نهاية خدمة الويب للحصول على مفتاح API
 * @param {Object} e - كائن الطلب
 * @returns {Object} - استجابة JSON تحتوي على مفتاح API
 */
function doGet(e) {
  // إعداد استجابة JSON
  const output = ContentService.createTextOutput();
  output.setMimeType(ContentService.MimeType.JSON);
  
  try {
    // التحقق من صحة الطلب
    const serviceName = e.parameter.service || 'serpapi';
    
    // الحصول على مفتاح API
    const apiKey = getApiKeyFromSheet(serviceName);
    
    if (!apiKey) {
      // إرجاع رسالة خطأ
      const errorResponse = JSON.stringify({
        status: 'error',
        message: 'لم يتم العثور على مفتاح API'
      });
      
      output.setContent(errorResponse);
      return output;
    }
    
    // إرجاع مفتاح API كاستجابة JSON
    const successResponse = JSON.stringify({
      status: 'success',
      key: apiKey,
      service: serviceName,
      timestamp: new Date().toISOString()
    });
    
    output.setContent(successResponse);
    return output;
    
  } catch (error) {
    // إرجاع رسالة خطأ
    const errorResponse = JSON.stringify({
      status: 'error',
      message: error.message || 'حدث خطأ غير معروف'
    });
    
    output.setContent(errorResponse);
    return output;
  }
}

/**
 * دالة للتعامل مع طلبات OPTIONS (مطلوبة لـ CORS)
 * @param {Object} e - كائن الطلب
 * @returns {Object} - استجابة مع رؤوس CORS
 */
function doOptions(e) {
  const output = ContentService.createTextOutput();
  output.setMimeType(ContentService.MimeType.JSON);
  return output;
}
```

## الخطوة 3: نشر Google Apps Script كخدمة ويب

1. انقر على "Deploy" > "New deployment"
2. اختر "Web app" كنوع النشر
3. أدخل وصفًا للنشر (مثل "API Key Service")
4. في "Execute as"، اختر "Me"
5. في "Who has access"، اختر "Anyone" للسماح بالإضافة بالوصول إلى الخدمة
6. انقر على "Deploy"
7. انسخ عنوان URL الذي تم إنشاؤه (سيبدأ بـ `https://script.google.com/macros/s/...`)

## الخطوة 4: تحديث عنوان URL في ملفات المشروع

بعد نشر Google Apps Script كخدمة ويب، ستحصل على عنوان URL فريد. قم بتحديث هذا العنوان في الملفات التالية:

1. في ملف `background.js`:
```javascript
// Google Sheets API URL للحصول على مفتاح API
const API_KEY_SHEETS_URL = 'https://script.google.com/macros/s/AKfycbwhLyh4c55n-DPMPFNKpmAvQ6aqgeNP2cHbQjt1w83I2bv-pCSpxxOS1FTzz9q9kRQ/exec';
```

2. في ملف `server/test_api_key.js`:
```javascript
// تحديث هذا المتغير بعنوان URL الخاص بخدمة الويب الخاصة بك
const GOOGLE_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbwhLyh4c55n-DPMPFNKpmAvQ6aqgeNP2cHbQjt1w83I2bv-pCSpxxOS1FTzz9q9kRQ/exec';
```

## الخطوة 5: اختبار الاتصال

بعد تحديث عنوان URL، يمكنك اختبار الاتصال باستخدام ملف `test_api_key.js`:

```bash
node server/test_api_key.js
```

إذا كان كل شيء يعمل بشكل صحيح، ستظهر رسالة نجاح مشابهة لما يلي:

```
بدء اختبار الاتصال بـ Google Sheets API...
جاري الاتصال بـ: https://script.google.com/macros/s/AKfycbwhLyh4c55n-DPMPFNKpmAvQ6aqgeNP2cHbQjt1w83I2bv-pCSpxxOS1FTzz9q9kRQ/exec
وقت الاستجابة: 1922ms
استجابة API: {
  status: 'success',
  key: 'ebe9c04ed774964234c50aeccdd7e71a13dbf9102f7e9de1e30074aca67b3fdd',
  service: 'serpapi',
  timestamp: '2025-03-01T14:43:29.393Z'
}
✅ تم الحصول على مفتاح API بنجاح!
مفتاح API: ebe9...3fdd (64 حرف)
🎉 اكتمل الاختبار بنجاح!
```

## ملاحظات هامة

1. **تدوير المفاتيح**: النظام الآن يستخدم المفتاح الذي لم يتم استخدامه لأطول فترة، مما يساعد على توزيع الاستخدام بين المفاتيح المتعددة.

2. **تتبع الاستخدام**: يتم تحديث عمود `last_used` تلقائيًا في كل مرة يتم فيها استخدام المفتاح، مما يساعد على تتبع استخدام المفاتيح.

3. **إضافة مفاتيح متعددة**: يمكنك إضافة العديد من مفاتيح API لنفس الخدمة، وسيقوم النظام باختيار المفتاح الأقل استخدامًا تلقائيًا.

4. **تعطيل المفاتيح**: يمكنك تعطيل مفتاح بتغيير قيمة عمود `active` إلى `FALSE`.

5. **الأمان**: تأكد من ضبط إعدادات الوصول بشكل صحيح لمنع الوصول غير المصرح به إلى مفاتيح API الخاصة بك.

6. **حدود الاستخدام**: انتبه إلى أن Google Apps Script له حدود استخدام يومية، فتأكد من أن استخدامك لا يتجاوز هذه الحدود.

## ملاحظات مهمة حول CORS

عند استخدام Google Apps Script كخدمة ويب، يتم التعامل مع CORS تلقائيًا عند استخدام `ContentService.createTextOutput()`. لا يلزم إضافة رؤوس CORS يدويًا، وفي الواقع، لا توجد طريقة مباشرة للقيام بذلك في Google Apps Script.

## اختبار آلية اختيار المفتاح الأقل استخداماً

لاختبار أن النظام يقوم بجلب المفتاح الذي لم يُستخدم في المرة الأخيرة، يمكنك اتباع الخطوات التالية:

### الخطوة 1: إضافة مفاتيح اختبارية متعددة

أولاً، تحتاج إلى إضافة عدة مفاتيح API اختبارية إلى جدول Google Sheets الخاص بك. قمنا بإنشاء سكريبت خاص لهذا الغرض:

1. افتح محرر Google Apps Script المرتبط بجدول البيانات الخاص بك
2. أنشئ ملفًا جديدًا وانسخ محتوى ملف `server/add_test_keys.js` إليه
3. قم بتحديث متغير `SHEET_ID` بمعرف جدول البيانات الخاص بك
4. قم بإزالة التعليق عن السطر الأخير (`addMultipleTestKeys()`) لتنفيذ السكريبت
5. قم بتشغيل السكريبت لإضافة 3 مفاتيح اختبارية إلى جدول البيانات

### الخطوة 2: اختبار آلية التناوب

بعد إضافة المفاتيح الاختبارية، يمكنك استخدام سكريبت `test_key_rotation.js` لاختبار آلية التناوب:

```bash
node server/test_key_rotation.js
```

هذا السكريبت سيقوم بإجراء 5 طلبات متتالية للحصول على مفاتيح API، مع تأخير بين كل طلب. إذا كانت آلية التناوب تعمل بشكل صحيح، فيجب أن ترى أن المفاتيح المُسترجعة تتبع نمط "الأقل استخداماً".

### كيف تعمل آلية اختيار المفتاح الأقل استخداماً؟

آلية اختيار المفتاح الأقل استخداماً تعمل كما يلي:

1. عند طلب مفتاح API، يقوم النظام بالبحث عن جميع المفاتيح النشطة للخدمة المطلوبة
2. يتم ترتيب هذه المفاتيح حسب تاريخ آخر استخدام (الأقدم أولاً)
3. يتم اختيار المفتاح الذي لم يُستخدم منذ أطول فترة
4. يتم تحديث تاريخ آخر استخدام للمفتاح المختار إلى الوقت الحالي

هذه الآلية تضمن توزيع الاستخدام بالتساوي بين جميع المفاتيح المتاحة، مما يساعد على تجنب تجاوز حدود الاستخدام لأي مفتاح فردي.

### مثال على نتائج الاختبار الناجح

عند تشغيل سكريبت الاختبار مع وجود 3 مفاتيح اختبارية، يجب أن تظهر نتائج مشابهة لما يلي:

```
=== تحليل النتائج ===

المفاتيح المُسترجعة:
1. 1234...abcd (2025-03-01T14:55:01.171Z)
2. 5678...efgh (2025-03-01T14:55:05.217Z)
3. 90ab...ijkl (2025-03-01T14:55:09.008Z)
4. 1234...abcd (2025-03-01T14:55:13.784Z)
5. 5678...efgh (2025-03-01T14:55:17.532Z)

عدد المفاتيح الفريدة: 3 من أصل 5 طلب

تحليل نمط التناوب:
المفتاح 1234...abcd: ظهر 2 مرة
المفتاح 5678...efgh: ظهر 2 مرة
المفتاح 90ab...ijkl: ظهر 1 مرة

✅ التناوب متوازن: جميع المفاتيح تستخدم بشكل متساوٍ تقريبًا
```

هذا يدل على أن آلية التناوب تعمل بشكل صحيح، حيث يتم استخدام المفاتيح بالتناوب حسب تاريخ آخر استخدام.
