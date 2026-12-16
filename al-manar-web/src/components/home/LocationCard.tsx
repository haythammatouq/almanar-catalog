"use client";

import { useState } from "react";
import { brand } from "@/config/brand";
import type { Locale } from "@/i18n/config";
import { ui } from "@/content/ui";

/**
 * Location from the client-supplied Google Maps link only. The embedded map is
 * click-to-load: nothing is requested from Google until the visitor asks for it.
 */
export function LocationCard({ locale }: { locale: Locale }) {
  const [map, setMap] = useState(false);
  const loc = brand.contact.location;
  const embed = `https://www.google.com/maps?q=${loc.lat},${loc.lng}&z=15&hl=${locale}&output=embed`;

  return (
    <div className="place" id="location">
      <div className="place__map">
        {map ? (
          <iframe title={ui.reach.mapTitle[locale]} src={embed} loading="lazy" referrerPolicy="no-referrer-when-downgrade" allowFullScreen />
        ) : (
          <div className="place__placeholder">
            <svg className="place__lines" viewBox="0 0 400 240" aria-hidden="true" preserveAspectRatio="xMidYMid slice">
              <path d="M-10 170 C 80 150, 140 190, 230 150 S 360 90, 420 110" />
              <path d="M60 -10 C 90 60, 70 140, 120 250" />
              <path d="M260 -10 C 240 70, 300 130, 280 250" />
              <path d="M-10 70 C 120 80, 220 40, 420 60" />
              <path d="M-10 210 C 150 200, 250 230, 420 190" />
            </svg>
            <span className="place__pin" aria-hidden="true" />
            <button type="button" className="btn btn--ghost place__load" onClick={() => setMap(true)}>{ui.reach.loadMap[locale]}</button>
            <p className="place__privacy">{ui.reach.mapPrivacy[locale]}</p>
          </div>
        )}
      </div>
      <div className="place__info">
        <h3>{ui.reach.location[locale]}</h3>
        <p>{brand.name[locale]}</p>
        <p>{loc.city[locale]}</p>
        <p className="place__code"><span>{ui.reach.plusCode[locale]}</span> <bdi dir="ltr">{loc.plusCode}</bdi></p>
        <a className="btn btn--light" href={loc.directions} target="_blank" rel="noopener noreferrer">{ui.reach.directions[locale]}</a>
      </div>
    </div>
  );
}
