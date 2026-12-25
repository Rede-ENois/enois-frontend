// @vitest-environment jsdom
import { act } from "react";

import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { readCardTilt, writeCardTilt } from "@/lib/lite-mode";

import { useDeviceSwitch } from "./use-device-switch";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let host: HTMLDivElement;

function Probe() {
  const [on, setOn] = useDeviceSwitch(readCardTilt);
  return (
    <button type="button" data-on={String(on)} onClick={() => setOn(true)}>
      {String(on)}
    </button>
  );
}

const button = () => host.querySelector("button")!;

describe("useDeviceSwitch", () => {
  beforeEach(() => {
    localStorage.clear();
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
    act(() => root.render(<Probe />));
  });

  afterEach(() => {
    act(() => root.unmount());
    host.remove();
  });

  it("lê o valor atual do aparelho e acompanha quem grava no mesmo evento", () => {
    expect(button().textContent).toBe("false");

    act(() => writeCardTilt(true));
    expect(button().textContent).toBe("true");
  });

  it("escrever na chave avisa, mas o estado só muda quando o chamador muda", () => {
    act(() => writeCardTilt(true));
    expect(readCardTilt()).toBe(true);

    act(() => writeCardTilt(false));
    expect(button().textContent).toBe("false");
  });
});
