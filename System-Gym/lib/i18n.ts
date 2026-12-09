export type Lang = 'ar' | 'en';

export const PAGE_TITLE_EN: Record<string, string> = {
  'الرئيسية': 'Dashboard',
  'الأعضاء': 'Members',
  'الاشتراكات': 'Subscriptions',
  'تنتهي قريباً': 'Expiring Soon',
  'الحضور / QR': 'Attendance & QR',
  'المالية': 'Finance',
  'المصروفات': 'Expenses',
  'الكباتن': 'Coaches',
  'الخطط': 'Plans',
  'المتجر والكاشير': 'POS & Store',
  'حسابات الكاشير': 'Staff Accounts',
  'التقارير': 'Reports',
  'المساعد الذكي': 'Smart Insights',
};

const API_LABEL_EN: Record<string, string> = {
  'نشط': 'Active',
  'مجمد': 'Frozen',
  'منتهي': 'Expired',
  'جديد': 'New',
  'بدون باقة': 'No Plan',
  'باقة غير محددة': 'Unassigned Plan',
  'عضو غير معروف': 'Unknown Member',
  'اشتراك جديد': 'New Subscription',
  'دفعة مستلمة': 'Payment Received',
  'تسجيل حضور': 'Check-in',
  'الباقة الشهرية': 'Monthly Plan',
  'باقة الاحتراف': 'Pro Plan',
  'الباقة السنوية': 'Annual Plan',
  'عضو': 'Member',
  'باقة': 'Plan',
  'بطاقة': 'Card',
  'نقدي': 'Cash',
  'كاش': 'Cash',
  'مسح QR': 'QR Scan',
  'يدوي': 'Manual',
  'تحويل بنكي': 'Bank Transfer',
  'محفظة': 'Wallet',
  'مدفوع بالكامل': 'Paid in Full',
  'مدفوع جزئياً': 'Partially Paid',
  'غير مدفوع': 'Unpaid',
  'كابتن': 'Coach',
  'إيجار': 'Rent',
  'رواتب': 'Salaries',
  'صيانة': 'Maintenance',
  'مرافق وكهرباء': 'Utilities',
  'أخرى': 'Other',
};

const AR_TO_EN_MONTHS: Record<string, string> = {
  'يناير': 'Jan',
  'فبراير': 'Feb',
  'مارس': 'Mar',
  'أبريل': 'Apr',
  'ابريل': 'Apr',
  'مايو': 'May',
  'يونيو': 'Jun',
  'يوليو': 'Jul',
  'أغسطس': 'Aug',
  'اغسطس': 'Aug',
  'سبتمبر': 'Sep',
  'أكتوبر': 'Oct',
  'اكتوبر': 'Oct',
  'نوفمبر': 'Nov',
  'ديسمبر': 'Dec',
};

export function translatePageTitle(title: string, lang: Lang): string {
  if (lang === 'ar') return title;
  return PAGE_TITLE_EN[title] || title;
}

export function translateApiText(text: string | undefined | null, lang: Lang): string {
  if (!text) return '';
  if (lang === 'ar') return text;
  if (API_LABEL_EN[text]) return API_LABEL_EN[text];

  let out = text;
  Object.entries(API_LABEL_EN).forEach(([ar, en]) => {
    if (out.includes(ar)) {
      out = out.split(ar).join(en);
    }
  });
  Object.entries(AR_TO_EN_MONTHS).forEach(([ar, en]) => {
    if (out.includes(ar)) {
      out = out.split(ar).join(en);
    }
  });
  out = out.replace(/ج\.م/g, 'EGP');
  return out;
}

export function formatCurrencyLabel(lang: Lang): string {
  return lang === 'ar' ? 'ج.م' : 'EGP';
}
