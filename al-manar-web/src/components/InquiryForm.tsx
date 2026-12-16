"use client";

import { useId, useState } from "react";
import { z } from "zod";
import type { Locale } from "@/i18n/config";
import { ui } from "@/content/ui";
import { inquiryMessage, whatsappUrl } from "@/lib/whatsapp";

/**
 * Structured B2B inquiry with an honest WhatsApp hand-off: no backend is
 * configured, nothing is stored, and opening WhatsApp is not reported as sent.
 */
const schema = z.object({
  name: z.string().trim().min(2).max(120),
  company: z.string().trim().max(160).optional(),
  businessType: z.string().max(80).optional(),
  phone: z.string().trim().regex(/^[+\d][\d\s-]{6,19}$/),
  email: z.union([z.literal(""), z.email().max(160)]).optional(),
  location: z.string().trim().max(120).optional(),
  interests: z.string().trim().max(300).optional(),
  requirements: z.string().trim().max(300).optional(),
  message: z.string().trim().max(1500).optional(),
  consent: z.literal("on"),
});

type Errors = Partial<Record<keyof z.infer<typeof schema>, string>>;

export function InquiryForm({ locale: l }: { locale: Locale }) {
  const id = useId();
  const [errors, setErrors] = useState<Errors>({});
  const [opened, setOpened] = useState(false);
  const f = ui.form;

  const onSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    const res = schema.safeParse(data);
    if (!res.success) {
      const errs: Errors = {};
      for (const issue of res.error.issues) {
        const k = issue.path[0] as keyof Errors;
        errs[k] = k === "phone" ? f.invalidPhone[l] : k === "email" ? f.invalidEmail[l] : k === "consent" ? f.consentRequired[l] : f.required[l];
      }
      setErrors(errs);
      const first = e.currentTarget.querySelector<HTMLElement>(`[name="${res.error.issues[0].path[0] as string}"]`);
      first?.focus();
      return;
    }
    setErrors({});
    window.open(whatsappUrl(inquiryMessage(l, res.data)), "_blank", "noopener,noreferrer");
    setOpened(true);
  };

  const field = (name: keyof Errors, label: string, opts: { type?: string; required?: boolean; full?: boolean; textarea?: boolean; autoComplete?: string; dir?: string } = {}) => {
    const fid = `${id}-${name}`;
    const err = errors[name];
    const common = { id: fid, name, "aria-invalid": err ? true : undefined, "aria-describedby": err ? `${fid}-e` : undefined, required: opts.required, autoComplete: opts.autoComplete, dir: opts.dir };
    return (
      <div className={`field${opts.full ? " full" : ""}`}>
        <label htmlFor={fid}>{label}{opts.required ? " *" : ""}</label>
        {opts.textarea ? <textarea {...common} /> : <input type={opts.type ?? "text"} {...common} />}
        {err && <p id={`${fid}-e`} className="field__error">{err}</p>}
      </div>
    );
  };

  return (
    <form className="form" noValidate onSubmit={onSubmit}>
      {field("name", f.name[l], { required: true, autoComplete: "name" })}
      {field("company", f.company[l], { autoComplete: "organization" })}
      <div className="field">
        <label htmlFor={`${id}-bt`}>{f.businessType[l]}</label>
        <select id={`${id}-bt`} name="businessType" defaultValue="">
          <option value="">—</option>
          {f.types.map((t) => <option key={t.en} value={t[l]}>{t[l]}</option>)}
        </select>
      </div>
      {field("phone", f.phone[l], { type: "tel", required: true, autoComplete: "tel", dir: "ltr" })}
      {field("email", f.email[l], { type: "email", autoComplete: "email", dir: "ltr" })}
      {field("location", f.location[l], { autoComplete: "address-level2" })}
      {field("interests", f.interests[l], { full: true })}
      {field("requirements", f.requirements[l], { full: true })}
      {field("message", f.message[l], { full: true, textarea: true })}
      <div className="full">
        <label className="check">
          <input type="checkbox" name="consent" aria-invalid={errors.consent ? true : undefined} aria-describedby={errors.consent ? `${id}-consent-e` : undefined} />
          <span>{f.consent[l]}</span>
        </label>
        {errors.consent && <p id={`${id}-consent-e`} className="field__error">{errors.consent}</p>}
      </div>
      <div className="full">
        <button type="submit" className="btn btn--ink">{f.submit[l]}</button>
      </div>
      {opened && <p className="form-status full" role="status">{f.opened[l]}</p>}
    </form>
  );
}
