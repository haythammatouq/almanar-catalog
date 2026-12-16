import type { Metadata } from "next";
import { asLocale } from "@/i18n/server";
import { ui } from "@/content/ui";
import "../pages.css";

/** Describes the site's actual behaviour. Update it if a backend, analytics or cookies are added. */
const copy = {
  ar: [
    ["ما الذي نجمعه", "لا يجمع هذا الموقع بيانات شخصية ولا يخزنها. لا نستخدم ملفات تعريف الارتباط لأغراض التتبع أو الإعلانات، ولا أدوات تحليلات من جهات خارجية."],
    ["نموذج الاستفسار", "عند تعبئة نموذج الاستفسار، تُجهَّز البيانات داخل متصفحك فقط لتكوين رسالة واتساب. لا تُرسل البيانات إلى خوادمنا، ويتم الإرسال فقط عندما تضغط زر الإرسال داخل تطبيق واتساب. تخضع المحادثة بعد ذلك لسياسة خصوصية واتساب."],
    ["التخزين المحلي", "يحفظ الموقع علامة مؤقتة في تخزين الجلسة بمتصفحك حتى لا تتكرر شاشة البداية خلال الزيارة نفسها، وتُحذف عند إغلاق المتصفح."],
    ["الروابط الخارجية", "يحتوي الموقع على روابط إلى واتساب وفيسبوك وخرائط Google. تخضع هذه الخدمات لسياساتها الخاصة."],
    ["التواصل", "لأي استفسار حول الخصوصية، تواصل معنا على الرقم 0799920995."],
  ],
  en: [
    ["What we collect", "This website does not collect or store personal data. We do not use tracking or advertising cookies, or third-party analytics."],
    ["Inquiry form", "When you fill in the inquiry form, your details are assembled in your browser only, to compose a WhatsApp message. Nothing is sent to our servers; a message is sent only when you press send inside WhatsApp, after which WhatsApp's privacy policy applies."],
    ["Local storage", "The site keeps a temporary flag in your browser's session storage so the opening screen is not repeated during the same visit. It is cleared when you close the browser."],
    ["External links", "The site links to WhatsApp, Facebook and Google Maps. These services have their own policies."],
    ["Contact", "For any privacy question, contact us on +962 79 992 0995."],
  ],
} as const;

export async function generateMetadata({ params }: PageProps<"/[lang]/privacy">): Promise<Metadata> {
  const { lang } = await params;
  return { title: ui.footer.privacy[asLocale(lang)] };
}

export default async function PrivacyPage({ params }: PageProps<"/[lang]/privacy">) {
  const { lang } = await params;
  const l = asLocale(lang);
  return (
    <>
      <header className="page-hero wrap"><h1>{ui.footer.privacy[l]}</h1></header>
      <section className="wrap section--tight legal" style={{ paddingTop: 0 }}>
        {copy[l].map(([h, p]) => (<div key={h}><h2>{h}</h2><p>{p}</p></div>))}
      </section>
    </>
  );
}
