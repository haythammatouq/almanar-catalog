import type { Metadata } from "next";
import { asLocale } from "@/i18n/server";
import { about } from "@/content/company";
import { ui } from "@/content/ui";
import "../pages.css";

/**
 * Communicates only the stated commitments. Modules for facilities, stages,
 * certificates and factory media are added when approved material exists.
 */
const commitments = [
  { title: { ar: "جودة التصنيع", en: "Manufacturing quality" }, body: { ar: "الالتزام بمعايير الجودة في مختلف مراحل التصنيع.", en: "Commitment to quality standards at every stage of manufacturing." } },
  { title: { ar: "اختيار المواد الخام", en: "Raw-material selection" }, body: { ar: "اختيار المواد الخام بعناية بما يضمن تقديم حلول عملية تجمع بين الأداء المتميز والموثوقية.", en: "Careful selection of raw materials to deliver practical solutions that combine outstanding performance and reliability." } },
  { title: { ar: "تطوير المنتجات", en: "Product development" }, body: { ar: "مواكبة التقنيات الحديثة وتطوير المنتجات باستمرار.", en: "Keeping pace with modern technologies and continuously developing products." } },
  { title: { ar: "الابتكار", en: "Innovation" }, body: { ar: "مواكبة أحدث التوجهات في صناعة الدهانات ومواد التشطيب وتقديم حلول تلبي احتياجات السوق المتغيرة.", en: "Following the latest trends in paints and finishing materials, offering solutions for changing market needs." } },
  { title: { ar: "الموثوقية", en: "Reliability" }, body: { ar: "تقديم منتجات صناعية موثوقة تجمع بين الجودة والكفاءة والتطوير المستمر.", en: "Reliable industrial products that combine quality, efficiency and continuous development." } },
];

export async function generateMetadata({ params }: PageProps<"/[lang]/quality">): Promise<Metadata> {
  const { lang } = await params;
  return { title: ui.nav.quality[asLocale(lang)] };
}

export default async function QualityPage({ params }: PageProps<"/[lang]/quality">) {
  const { lang } = await params;
  const l = asLocale(lang);
  const ar = l === "ar";
  return (
    <>
      <header className="page-hero wrap">
        <h1>{ar ? "الجودة تبدأ من التفاصيل." : "Quality begins in the details."}</h1>
        <p className="lede">{about.paragraphs[1][l]}</p>
      </header>
      <section className="wrap section--tight" style={{ paddingTop: 0 }} aria-label={ui.nav.quality[l]}>
        <ul className="commitments">
          {commitments.map((c) => <li key={c.title.en}><h3>{c.title[l]}</h3><p>{c.body[l]}</p></li>)}
        </ul>
        <p className="note" style={{ marginTop: "3rem" }}>
          {ar
            ? "ستُضاف صور المنشأة ومراحل التصنيع والشهادات عند توفيرها واعتمادها من المؤسسة."
            : "Facility photography, manufacturing stages and certificates will be added once supplied and approved by the establishment."}
        </p>
      </section>
    </>
  );
}
