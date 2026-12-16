import { brand } from "@/config/brand";
import { otherLocale, type Locale } from "@/i18n/config";
import { ui } from "@/content/ui";
import { messages, whatsappUrl } from "@/lib/whatsapp";
import { anchors } from "@/lib/paths";
import { asset } from "@/lib/asset";

/** Compact closing band: the typographic mark with its gold EST rule, then a three-column directory. */
export function SiteFooter({ locale }: { locale: Locale }) {
  const c = brand.contact;
  const other = otherLocale(locale);
  return (
    <footer className="site-footer" data-wa-hide>
      <div className="wrap">
        <div className="site-footer__top">
          <div className="site-footer__mark">
            <p className="site-footer__latin" lang="en">{brand.shortName.en}</p>
            <p className="site-footer__rule" lang="en">EST. {brand.established}</p>
            <p className="site-footer__name" lang="ar">{brand.name.ar}</p>
          </div>

          <div className="site-footer__cols">
            <nav aria-label={ui.footer.sections[locale]}>
              <h2>{ui.footer.sections[locale]}</h2>
              <ul>
                {anchors.map(([k, id]) => (
                  <li key={k}><a href={asset(`/${locale}#${id}`)}>{ui.nav.anchors[k][locale]}</a></li>
                ))}
              </ul>
            </nav>
            <div>
              <h2>{ui.footer.reach[locale]}</h2>
              <ul>
                <li><a href={c.phoneHref} dir="ltr">{c.phoneDisplay}</a></li>
                <li><a href={whatsappUrl(messages.general[locale])} target="_blank" rel="noopener noreferrer">{ui.nav.whatsapp[locale]}</a></li>
                <li><a href={c.facebook} target="_blank" rel="noopener noreferrer">{ui.reach.facebook[locale]}</a></li>
              </ul>
            </div>
            <div>
              <h2>{ui.reach.location[locale]}</h2>
              <ul>
                <li><span>{c.location.city[locale]}</span></li>
                <li><a href={c.location.directions} target="_blank" rel="noopener noreferrer">{ui.reach.directions[locale]}</a></li>
                <li><a href={asset(`/${other}`)} hrefLang={other} lang={other}>{ui.nav.switchTo[locale]}</a></li>
              </ul>
            </div>
          </div>
        </div>

        <p className="site-footer__giant" lang="en" aria-hidden="true">{brand.shortName.en.split(" ").slice(0, 2).join(" ")}</p>

        <div className="site-footer__bottom">
          <p>© {brand.name[locale]}. {ui.footer.rights[locale]}.</p>
          <p>{c.location.city[locale]}</p>
        </div>
      </div>
    </footer>
  );
}
