import { brand } from "@/config/brand";
import type { Locale } from "@/i18n/config";

/** Opening WhatsApp prepares a message; it never confirms that one was sent. */
export function whatsappUrl(message: string, number: string = brand.contact.whatsappNumber) {
  const digits = number.replace(/\D/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export const messages = {
  general: {
    ar: "مرحبًا، أرغب بالاستفسار عن منتجات مؤسسة المنار الدولية لصناعة الدهانات والمعاجين.",
    en: "Hello, I would like to inquire about the products of Al Manar International Paints & Putties Establishment.",
  },
  b2b: {
    ar: "مرحبًا، أرغب بمناقشة فرص التعاون التجاري والتوزيع مع مؤسسة المنار الدولية.",
    en: "Hello, I would like to discuss business cooperation and distribution opportunities with Al Manar International.",
  },
} as const;

export function productMessage(locale: Locale, productName: string, size?: string) {
  // Size is only included when the visitor actually selected one (never invented).
  if (locale === "ar") {
    return size ? `مرحبًا، أرغب بالاستفسار عن منتج ${productName} بحجم ${size}.` : `مرحبًا، أرغب بالاستفسار عن منتج ${productName}.`;
  }
  return size ? `Hello, I would like to inquire about ${productName} in size ${size}.` : `Hello, I would like to inquire about ${productName}.`;
}

export type InquiryFields = {
  name: string;
  company?: string;
  businessType?: string;
  phone: string;
  email?: string;
  location?: string;
  interests?: string;
  requirements?: string;
  message?: string;
};

export function inquiryMessage(locale: Locale, f: InquiryFields) {
  const L = locale === "ar"
    ? { intro: messages.b2b.ar, name: "الاسم", company: "الشركة", type: "نوع النشاط", phone: "الهاتف", email: "البريد الإلكتروني", location: "الموقع", interests: "المنتجات أو الفئات المطلوبة", req: "الاحتياجات التقديرية", msg: "الرسالة" }
    : { intro: messages.b2b.en, name: "Name", company: "Company", type: "Business type", phone: "Phone", email: "Email", location: "Location", interests: "Products or categories of interest", req: "Estimated requirements", msg: "Message" };
  const rows: [string, string | undefined][] = [
    [L.name, f.name], [L.company, f.company], [L.type, f.businessType], [L.phone, f.phone],
    [L.email, f.email], [L.location, f.location], [L.interests, f.interests],
    [L.req, f.requirements], [L.msg, f.message],
  ];
  return [L.intro, "", ...rows.filter(([, v]) => v && v.trim()).map(([k, v]) => `${k}: ${v!.trim()}`)].join("\n");
}
