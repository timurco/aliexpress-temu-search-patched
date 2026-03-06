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
 * دالة لاستخراج مفتاح API من Google Sheets
 * تختار المفتاح الأقل استخدامًا (أقدم تاريخ في عمود last_used)
 * @param {string} serviceName - اسم الخدمة المراد الحصول على مفتاح API لها
 * @returns {string} - مفتاح API
 */
function getApiKeyFromSheet(serviceName = 'serpapi') {
  try {
    // فتح ورقة البيانات
    const ss = SpreadsheetApp.openById(SHEET_ID);
    const sheet = ss.getSheetByName(API_KEYS_SHEET_NAME);
    
    if (!sheet) {
      throw new Error('لم يتم العثور على ورقة البيانات المحددة');
    }
    
    // الحصول على جميع البيانات
    const dataRange = sheet.getDataRange();
    const values = dataRange.getValues();
    
    // تجاهل الصف الأول (العناوين)
    let availableKeys = [];
    
    for (let i = 1; i < values.length; i++) {
      const row = values[i];
      const rowServiceName = row[0]; // عمود A: service
      const apiKey = row[1]; // عمود B: api_key
      const isActive = row[3]; // عمود D: active
      const lastUsed = row[5]; // عمود F: last_used
      
      // تحقق من أن المفتاح نشط ويتطابق مع الخدمة المطلوبة
      if (isActive === true && rowServiceName.toLowerCase() === serviceName.toLowerCase() && apiKey) {
        availableKeys.push({
          row: i + 1, // الصف الفعلي (الصفوف تبدأ من 1 في Sheets)
          key: apiKey,
          lastUsed: lastUsed || new Date(0) // إذا كان فارغًا، استخدم تاريخًا قديمًا جدًا
        });
      }
    }
    
    // إذا لم نجد أي مفاتيح نشطة
    if (availableKeys.length === 0) {
      throw new Error('لم يتم العثور على مفاتيح API نشطة للخدمة المطلوبة');
    }
    
    // ترتيب المفاتيح حسب تاريخ آخر استخدام (الأقدم أولاً)
    availableKeys.sort((a, b) => a.lastUsed - b.lastUsed);
    
    // اختيار المفتاح الأقدم استخدامًا
    const selectedKey = availableKeys[0];
    
    // تحديث تاريخ آخر استخدام
    const now = new Date();
    sheet.getRange(`${LAST_USED_COLUMN}${selectedKey.row}`).setValue(now);
    
    // تنسيق التاريخ ليشمل الساعة والدقائق
    sheet.getRange(`${LAST_USED_COLUMN}${selectedKey.row}`).setNumberFormat('yyyy-mm-dd hh:mm');
    
    // إرجاع المفتاح المختار
    return selectedKey.key;
    
  } catch (error) {
    Logger.log('خطأ في الحصول على مفتاح API: ' + error.message);
    throw error;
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
    // التحقق من صحة الطلب (يمكن إضافة المزيد من التحقق هنا)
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

/**
 * دالة لتحديث مفتاح API في ورقة البيانات
 * هذه الدالة غير مستخدمة في الخدمة العامة ولكن يمكن استخدامها للإدارة
 * @param {string} serviceName - اسم الخدمة
 * @param {string} newApiKey - مفتاح API الجديد
 * @param {boolean} isActive - حالة نشاط المفتاح
 * @returns {boolean} - نجاح أو فشل العملية
 */
function updateApiKey(serviceName, newApiKey, isActive = true) {
  try {
    // فتح ورقة البيانات
    const ss = SpreadsheetApp.openById(SHEET_ID);
    const sheet = ss.getSheetByName(API_KEYS_SHEET_NAME);
    
    if (!sheet) {
      throw new Error('لم يتم العثور على ورقة البيانات المحددة');
    }
    
    // البحث عن الصف الذي يحتوي على اسم الخدمة
    const dataRange = sheet.getDataRange();
    const values = dataRange.getValues();
    
    for (let i = 1; i < values.length; i++) {
      if (values[i][0].toLowerCase() === serviceName.toLowerCase()) {
        // وجدنا الخدمة، تحديث مفتاح API
        sheet.getRange(`${API_KEY_COLUMN}${i+1}`).setValue(newApiKey);
        sheet.getRange(`${ACTIVE_COLUMN}${i+1}`).setValue(isActive);
        sheet.getRange(`${LAST_USED_COLUMN}${i+1}`).setValue(new Date(0)); // تعيين تاريخ قديم ليتم اختياره أولاً
        sheet.getRange(`${LAST_USED_COLUMN}${i+1}`).setNumberFormat('yyyy-mm-dd hh:mm');
        return true;
      }
    }
    
    // إذا لم يتم العثور على الخدمة، إضافتها
    const lastRow = sheet.getLastRow();
    sheet.getRange(`${SERVICE_NAME_COLUMN}${lastRow+1}`).setValue(serviceName);
    sheet.getRange(`${API_KEY_COLUMN}${lastRow+1}`).setValue(newApiKey);
    sheet.getRange(`${ACTIVE_COLUMN}${lastRow+1}`).setValue(isActive);
    sheet.getRange(`${LAST_USED_COLUMN}${lastRow+1}`).setValue(new Date(0)); // تعيين تاريخ قديم ليتم اختياره أولاً
    sheet.getRange(`${LAST_USED_COLUMN}${lastRow+1}`).setNumberFormat('yyyy-mm-dd hh:mm');
    
    return true;
    
  } catch (error) {
    Logger.log('خطأ في تحديث مفتاح API: ' + error.message);
    return false;
  }
}
