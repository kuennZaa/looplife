import { describe, it, expect } from "vitest";
import { parseMinorAmount, formatTHB } from "../src/lib/money.js";

describe("money utils", () => {
  it("parses integer minor units", () => {
    expect(parseMinorAmount(1234)).toBe(1234);
    expect(parseMinorAmount(0)).toBe(0);
  });

  it("rejects negative/float minor units", () => {
    expect(parseMinorAmount(-1)).toBeNull();
    expect(parseMinorAmount(1.2)).toBeNull();
  });

  it("parses decimal THB strings to satang", () => {
    expect(parseMinorAmount("0")).toBe(0);
    expect(parseMinorAmount("1")).toBe(100);
    expect(parseMinorAmount("1.2")).toBe(120);
    expect(parseMinorAmount("1.23")).toBe(123);
    expect(parseMinorAmount("123456.78")).toBe(12345678);
    expect(parseMinorAmount("001.50")).toBe(150);
  });

  it("rejects invalid amounts", () => {
    expect(parseMinorAmount("")).toBeNull();
    expect(parseMinorAmount("-1")).toBeNull();
    expect(parseMinorAmount("1.234")).toBeNull();
    expect(parseMinorAmount("abc")).toBeNull();
    expect(parseMinorAmount("1,000")).toBeNull();
  });

  it("formats satang as THB", () => {
    expect(formatTHB(0)).toBe("0.00");
    expect(formatTHB(1)).toBe("0.01");
    expect(formatTHB(1234)).toBe("12.34");
    expect(formatTHB(12345678)).toBe("123456.78");
  });
});
