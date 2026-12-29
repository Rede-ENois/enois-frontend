// @vitest-environment jsdom
import { act } from "react";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

import type { CommunityProjectView } from "@/types/application/projects/community-project-view";
import type { ProjectFormDialogProps, ProjectFormValues } from "@rede-enois/design-system/domain";
import { type Root, createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ProjectFormDialog } from "./project-form-dialog";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const mocks = vi.hoisted(() => ({
  upload: vi.fn(),
  toast: vi.fn(),
  edit: vi.fn(),
  submit: vi.fn(),
  captured: { props: null as ProjectFormDialogProps | null },
}));

vi.mock("@/lib/api", () => ({
  communityProjectsApi: { edit: mocks.edit, submit: mocks.submit },
  projectsApi: { mine: vi.fn() },
}));
vi.mock("@/lib/use-media-upload", () => ({
  useMediaUpload: () => ({ upload: mocks.upload }),
}));
vi.mock("@rede-enois/design-system/ui", () => ({
  useToast: () => ({ toast: mocks.toast }),
}));
vi.mock("@rede-enois/design-system/domain", () => ({
  ProjectFormDialog: (props: ProjectFormDialogProps) => {
    mocks.captured.props = props;
    return null;
  },
}));

const projeto = (extra: Partial<CommunityProjectView> = {}): CommunityProjectView => ({
  id: "p1",
  userId: "u1",
  username: "ana",
  slug: "meu-app",
  title: "Meu app",
  description: "Descrição do projeto",
  shortDescription: "Resumo do app",
  cover: "https://cdn.test/capa-antiga.png",
  url: "https://app.test",
  repoUrl: null,
  tags: "web",
  category: "WEB",
  status: "PUBLISHED",
  reviewNote: null,
  submittedAt: "2026-12-01T12:00:00Z",
  publishedAt: "2026-12-01T12:05:00Z",
  owned: true,
  ...extra,
});

const form = (extra: Partial<ProjectFormValues> = {}): ProjectFormValues => ({
  title: "Meu app",
  shortDescription: "Resumo do app",
  description: "Descrição do projeto",
  url: "https://app.test",
  repoUrl: "",
  tags: "web",
  category: "WEB",
  slug: "meu-app",
  cover: "https://cdn.test/capa-nova.png",
  ...extra,
});

let host: HTMLDivElement;
let root: Root;
let client: QueryClient;

const settle = () => act(async () => new Promise<void>((done) => setTimeout(done, 0)));

async function render(project?: CommunityProjectView) {
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <ProjectFormDialog open onOpenChange={() => undefined} project={project} />
      </QueryClientProvider>,
    );
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.captured.props = null;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  client.clear();
});

describe("ProjectFormDialog (container)", () => {
  it("envia a capa pelo pipeline de mídia com propósito COVER", async () => {
    mocks.upload.mockResolvedValue({ mediaId: "m1", cdnUrl: "https://cdn.test/capa.png" });
    await render();

    const uploadImage = mocks.captured.props?.onUploadImage;
    expect(uploadImage).toBeTypeOf("function");
    const file = new File(["img"], "capa.png", { type: "image/png" });
    const result = await uploadImage!(file);

    expect(result).toBe("https://cdn.test/capa.png");
    expect(mocks.upload).toHaveBeenCalledWith(file, "COVER", expect.any(String));
    expect(mocks.toast).not.toHaveBeenCalled();
  });

  it("falha no upload avisa e devolve null sem fechar o formulário", async () => {
    mocks.upload.mockRejectedValue(new Error("arquivo recusado"));
    await render();

    const result = await mocks.captured.props!.onUploadImage!(
      new File(["img"], "capa.png", { type: "image/png" }),
    );

    expect(result).toBeNull();
    expect(mocks.toast).toHaveBeenCalledWith("arquivo recusado", "error");
    expect(mocks.captured.props?.open).toBe(true);
  });

  it("salvar projeto existente chama PATCH e invalida os projetos", async () => {
    const salvo = projeto({ title: "Meu app atualizado" });
    mocks.edit.mockResolvedValue(salvo);
    const onOpenChange = vi.fn();
    const onSaved = vi.fn();
    const invalidate = vi.spyOn(client, "invalidateQueries");
    await act(async () => {
      root.render(
        <QueryClientProvider client={client}>
          <ProjectFormDialog
            open
            onOpenChange={onOpenChange}
            project={projeto()}
            onSaved={onSaved}
          />
        </QueryClientProvider>,
      );
    });

    mocks.captured.props!.onSave(form({ title: "Meu app atualizado" }));
    await settle();

    expect(mocks.edit).toHaveBeenCalledWith("p1", {
      title: "Meu app atualizado",
      shortDescription: "Resumo do app",
      description: "Descrição do projeto",
      url: "https://app.test",
      repoUrl: "",
      tags: "web",
      category: "WEB",
      slug: "meu-app",
      cover: "https://cdn.test/capa-nova.png",
    });
    expect(mocks.submit).not.toHaveBeenCalled();
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["projects"] });
    expect(mocks.toast).toHaveBeenCalledWith("Projeto atualizado.", "success");
    expect(onSaved).toHaveBeenCalledWith(salvo);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("salvar projeto novo chama POST", async () => {
    mocks.submit.mockResolvedValue(projeto());
    await render();
    const props = mocks.captured.props!;

    props.onSave(form());
    await settle();

    expect(mocks.submit).toHaveBeenCalledTimes(1);
    expect(mocks.edit).not.toHaveBeenCalled();
  });
});
