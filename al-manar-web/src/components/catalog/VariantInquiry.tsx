"use client";

import { useState } from "react";
import { brand } from "@/config/brand";
import type { Locale } from "@/i18n/config";
import { ui } from "@/content/ui";
import { formatSize, type Variant } from "@/data/schema";
import { productMessage, whatsappUrl } from "@/lib/whatsapp";

export function VariantInquiry({ locale: l, productName, variants }: { locale: Locale; productName: string; variants: Variant[] }) {
  const [sel, setSel] = useState(variants[0]?.id ?? "");
  const v = variants.find((x) => x.id === sel);
  const size = v ? formatSize(v.size, l) : undefined;
  return (
    <div className="pdp__section">
      {variants.length > 0 && (
        <fieldset className="sizes">
          <legend>{ui.catalog.chooseSize[l]}</legend>
          {variants.map((x) => (
            <label key={x.id}>
              <input type="radio" name="variant" value={x.id} checked={sel === x.id} onChange={() => setSel(x.id)} />
              <span>{formatSize(x.size, l)}</span>
            </label>
          ))}
        </fieldset>
      )}
      <div className="btn-row" style={{ marginTop: "1.5rem" }}>
        <a className="btn btn--ink" href={whatsappUrl(productMessage(l, productName, size))} target="_blank" rel="noopener noreferrer">
          {ui.catalog.inquire[l]}
        </a>
        <a className="btn" href={brand.contact.phoneHref}>{ui.catalog.call[l]}</a>
      </div>
    </div>
  );
}
