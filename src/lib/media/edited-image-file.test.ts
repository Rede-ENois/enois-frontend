import { describe, expect, it } from "vitest";

import { editedImageFile } from "./edited-image-file";

describe("editedImageFile", () => {
  it("uses png extension for transparent outputs and keeps the base name", () => {
    const file = editedImageFile(
      new File(["x"], "minha.foto.jpeg", { type: "image/jpeg" }),
      new Blob(["y"], { type: "image/png" }),
    );
    expect(file.name).toBe("minha.foto-editada.png");
    expect(file.type).toBe("image/png");
  });

  it("uses jpg for opaque outputs and falls back to a safe name", () => {
    const file = editedImageFile(
      new File(["x"], ".jpg", { type: "image/jpeg" }),
      new Blob(["y"], { type: "image/jpeg" }),
    );
    expect(file.name).toMatch(/\.jpg$/);
    expect(file.type).toBe("image/jpeg");
  });
});
