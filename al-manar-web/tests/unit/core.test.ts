import { describe, expect, it, vi } from "vitest";
import { inquiryMessage, messages, productMessage, whatsappUrl } from "@/lib/whatsapp";
import { FRAME_COUNT, frameAt, sceneIndexAt, scenes } from "@/content/storyboard";
import { swapLocale } from "@/lib/paths";
import { matches, normalize } from "@/lib/search";

describe("whatsapp links", () => {
  it("encodes Arabic text and keeps the number digits only", () => {
    const url = whatsappUrl(messages.general.ar, "+962 79-992-0995");
    expect(url.startsWith("https://wa.me/962799920995?text=")).toBe(true);
    expect(decodeURIComponent(url.split("text=")[1])).toBe(messages.general.ar);
    expect(url).not.toMatch(/[؀-ۿ ]/);
  });
  it("builds product messages with size", () => {
    expect(productMessage("ar", "منتج", "18 لتر")).toContain("بحجم 18 لتر");
    expect(productMessage("en", "Product")).not.toContain("size");
  });
  it("omits empty inquiry fields and never encodes & unsafely", () => {
    const msg = inquiryMessage("en", { name: "A & B", phone: "0799", company: " " });
    expect(msg).toContain("Name: A & B");
    expect(msg).not.toContain("Company");
    expect(decodeURIComponent(whatsappUrl(msg).split("text=")[1])).toBe(msg);
  });
});

describe("storyboard", () => {
  it("has 18 contiguous scenes covering 0..1", () => {
    expect(scenes).toHaveLength(18);
    expect(scenes[0].range[0]).toBe(0);
    for (let i = 1; i < scenes.length; i++) expect(scenes[i].range[0]).toBeCloseTo(scenes[i - 1].range[1], 6);
    expect(scenes.at(-1)!.range[1]).toBeGreaterThanOrEqual(1);
  });
  it("maps progress to frames monotonically and within bounds", () => {
    let prev = 0;
    for (let p = 0; p <= 1.0001; p += 0.001) {
      const f = frameAt(p);
      expect(f).toBeGreaterThanOrEqual(1);
      expect(f).toBeLessThanOrEqual(FRAME_COUNT);
      expect(f).toBeGreaterThanOrEqual(prev);
      prev = f;
    }
    expect(frameAt(0)).toBe(1);
    expect(frameAt(1)).toBe(FRAME_COUNT);
  });
  it("is deterministic for reverse scrubbing", () => {
    const fwd = [0.1, 0.45, 0.8].map(frameAt);
    const back = [0.8, 0.45, 0.1].map(frameAt).reverse();
    expect(back).toEqual(fwd);
    expect(sceneIndexAt(0.5)).toBe(sceneIndexAt(0.5));
  });
});

describe("catalog search", () => {
  it("folds Arabic spelling variants and diacritics", () => {
    expect(normalize("عَيِّنَة")).toBe(normalize("عينه"));
    expect(normalize("إضاءة")).toBe(normalize("اضاءه"));
    expect(matches("عينه تطوير", "عينة تطوير 03 Dev sample 03")).toBe(true);
  });
  it("is case-insensitive and needs every word", () => {
    expect(matches("DEV sample", "Dev sample 01")).toBe(true);
    expect(matches("dev missing", "Dev sample 01")).toBe(false);
    expect(matches("   ", "anything")).toBe(true);
  });
});

describe("paths", () => {
  it("swaps locale prefix", () => {
    expect(swapLocale("/ar/products/x", "en")).toBe("/en/products/x");
    expect(swapLocale("/ar", "en")).toBe("/en");
  });
});

describe("repository fixture exclusion", () => {
  it("never exposes fixtures in production", async () => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("AM_SHOW_FIXTURES", "1");
    const repo = await import("@/data/repository");
    expect(repo.showFixtures).toBe(false);
    expect(repo.getProducts().some((p) => p.status === "fixture")).toBe(false);
    expect(repo.getIndexableProducts().every((p) => p.status === "published")).toBe(true);
    vi.unstubAllEnvs();
  });
  it("shows fixtures in development", async () => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("AM_SHOW_FIXTURES", "");
    const repo = await import("@/data/repository");
    expect(repo.getProducts().length).toBeGreaterThan(0);
    vi.unstubAllEnvs();
  });
});
