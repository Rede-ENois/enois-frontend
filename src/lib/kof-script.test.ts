import { describe, expect, it } from "vitest";

import { temKofScript } from "./kof-script";

describe("temKofScript", () => {
  it("acha o script do Kof com aspas duplas, simples ou sem aspas", () => {
    const saida = 'main() { println("Olá, Énóis!") }';
    expect(temKofScript(`<script type="text/kof">${saida}</script>`)).toBe(true);
    expect(temKofScript(`<script type='text/kof'>${saida}</script>`)).toBe(true);
    expect(temKofScript(`<script type=text/kof>${saida}</script>`)).toBe(true);
    expect(temKofScript(`<script data-x="1" TYPE=" text/KOF ">${saida}</script>`)).toBe(true);
  });

  it("não confunde outros scripts, nem o texto que apenas cita a tag", () => {
    expect(temKofScript("<p>sem script</p>")).toBe(false);
    expect(temKofScript(null)).toBe(false);
    expect(temKofScript(undefined)).toBe(false);
    expect(temKofScript("<script>alert(1)</script>")).toBe(false);
    expect(temKofScript('<script type="text/kofx">a</script>')).toBe(false);
    expect(temKofScript('<script type="application/json">{ "type": "text/kof" }</script>')).toBe(
      false,
    );
    expect(temKofScript('<p>&lt;script type="text/kof"&gt;</p>')).toBe(false);
  });
});
