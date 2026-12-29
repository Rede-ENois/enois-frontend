import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { setTimeout as sleep } from "node:timers/promises";

const MOCK_PORT = 8130;
const VITE_PORT = 5189;
const CDP_PORT = 9449;
const APP = `http://127.0.0.1:${VITE_PORT}`;
const OUT = "docs/proof/1522";
const CHROME = process.env.CHROME ?? "/opt/google/chrome/chrome";
const UPLOAD_FILE = "/tmp/enois-1522-capa.png";

mkdirSync(OUT, { recursive: true });
// 1x1 PNG transparente, para exercitar o pipeline real de upload de capa no Chromium.
writeFileSync(
  UPLOAD_FILE,
  Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
    "base64",
  ),
);

const fakeUser = {
  id: "22222222-2222-2222-2222-222222222222",
  username: "enois_tester",
  name: "Tester É Nóis",
  email: "tester@enois.ia.br",
  headline: "Dev Comunitário",
  company: "É Nóis",
  onboardingCompleted: true,
  skills: [],
  goals: [],
  externalLinks: [],
  connectionsCount: 5,
  followersCount: 12,
  reputation: 42,
  bio: "Perfil de teste automatizado",
};

const baseProject = {
  id: "p1",
  userId: fakeUser.id,
  username: "ana",
  slug: "meu-app",
  title: "Meu app",
  description: "Descrição do projeto para a prova visual da edição.",
  shortDescription: "Resumo do app",
  cover: "/api/mock/cover.svg",
  url: "https://app.test",
  repoUrl: "https://github.com/ana/meu-app",
  tags: "web, js",
  category: "WEB",
  status: "PUBLISHED",
  reviewNote: null,
  submittedAt: "2026-12-01T12:00:00Z",
  publishedAt: "2026-12-01T12:05:00Z",
  owned: true,
};

const secondProject = {
  ...baseProject,
  id: "p2",
  slug: "outro-app",
  title: "Outro app",
  shortDescription: "Outro projeto publicado.",
  cover: null,
  owned: false,
};

const basePreferences = {
  likedTopics: [],
  blockedTopics: [],
  disabledModules: [],
  nightRestReminder: false,
  nightRestDismissedOn: null,
  liteMode: false,
  batataMode: false,
};

const defaultSuggestions = [
  {
    id: "u2",
    username: "bia",
    name: "Bia Exemplo",
    headline: "Produto",
    avatar: null,
    avatarFrame: null,
    nameStyle: null,
    connections: 3,
    followers: 8,
    connected: false,
    mutualConnections: 2,
  },
];

const fakePost = (id, type, authorName, text) => ({
  id,
  authorId: "u_fake",
  authorUsername: "autor_enois",
  authorName,
  authorAvatar: null,
  type,
  content: text,
  tags: [],
  mediaIds: [],
  createdAt: new Date().toISOString(),
  visibility: "PUBLIC",
  counters: { reactions: 5, comments: 2, saves: 1, shares: 0, reposts: 0 },
  status: "ACTIVE",
});

const state = {
  preferences: { ...basePreferences },
  featured: { mode: "ok", project: baseProject },
  featuredRequests: [],
  featuredRetryRequests: [],
  heldFeatured: [],
  detail: { ...baseProject },
  catalogItems: [baseProject, secondProject],
  preferencesRequests: 0,
  uploadRequests: [],
  uploadedBytes: 0,
  patchRequests: [],
  deleteRequests: [],
  requestLog: [],
};

const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-credentials": "true",
  "access-control-allow-headers": "*",
  "access-control-allow-methods": "*",
};

function jsonResponse(res, status, body) {
  res.writeHead(status, { "content-type": "application/json", ...CORS });
  res.end(JSON.stringify(body));
}

function noContent(res) {
  res.writeHead(204, CORS);
  res.end();
}

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks)));
  });
}

const mockServer = createServer(async (req, res) => {
  const p = new URL(req.url, "http://x").pathname.replace(/^\/api/, "");
  state.requestLog.push(`${req.method} ${p}`);

  if (req.method === "OPTIONS") {
    res.writeHead(204, CORS);
    return res.end();
  }

  if (p === "/mock/cover.svg" || p === "/mock/cover-uploaded.svg") {
    const label = p.includes("uploaded") ? "Capa enviada" : "Capa do projeto";
    res.writeHead(200, { "content-type": "image/svg+xml", "cache-control": "no-store", ...CORS });
    return res.end(
      `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="320" viewBox="0 0 640 320"><defs><linearGradient id="g" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#7c3aed"/><stop offset="1" stop-color="#06b6d4"/></linearGradient></defs><rect width="640" height="320" fill="url(#g)"/><text x="40" y="180" font-family="sans-serif" font-size="42" fill="white">${label}</text></svg>`,
    );
  }

  if (req.method === "POST" && p === "/media/uploads") {
    const raw = await readBody(req);
    let body = {};
    try {
      body = JSON.parse(raw.toString());
    } catch {}
    state.uploadRequests.push(body);
    return jsonResponse(res, 200, {
      id: "m-cover-1",
      provider: "S3",
      uploadUrl: "/api/storage/media/m-cover-1/capa.png",
      uploadHeaders: { "Content-Type": "image/png" },
      cdnUrl: "/api/mock/cover-uploaded.svg",
      status: "PENDING",
    });
  }

  if (req.method === "PUT" && p.startsWith("/storage/")) {
    const raw = await readBody(req);
    state.uploadedBytes = raw.length;
    res.writeHead(200, CORS);
    return res.end();
  }

  if (p === "/auth/me" || p === "/me") return jsonResponse(res, 200, fakeUser);
  if (p === "/me/preferences") {
    if (req.method === "GET") state.preferencesRequests += 1;
    if (req.method === "PUT") {
      const raw = await readBody(req);
      try {
        Object.assign(state.preferences, JSON.parse(raw.toString()));
      } catch {}
    }
    return jsonResponse(res, 200, state.preferences);
  }
  if (p === "/me/theme") return jsonResponse(res, 200, { theme: null, updatedAt: null });
  if (p === "/me/age-state") return jsonResponse(res, 200, { state: "ADULT" });
  if (p === "/me/business-profile")
    return jsonResponse(res, 200, {
      exists: true,
      profile: { headline: "Dev Comunitário", company: "É Nóis" },
    });
  if (p.startsWith("/conversations/stream")) {
    res.writeHead(200, {
      "content-type": "text/event-stream",
      "cache-control": "no-cache",
      connection: "keep-alive",
      ...CORS,
    });
    return;
  }
  if (p === "/community-projects/featured") {
    state.featuredRequests.push({
      method: req.method,
      liteMode: state.preferences.liteMode,
      disabledModules: [...state.preferences.disabledModules],
      preferencesRequests: state.preferencesRequests,
      requestCount: state.requestLog.length,
      previous: state.requestLog.slice(-8, -1),
    });
    const mode = state.featured.mode;
    if (mode === "hold") {
      state.heldFeatured.push(res);
      return;
    }
    if (mode === "empty") return noContent(res);
    if (mode === "error") return jsonResponse(res, 500, { message: "falha simulada" });
    if (mode === "errorThenOk") {
      state.featuredRetryRequests.push(req.method);
      if (state.featuredRetryRequests.length === 1) {
        return jsonResponse(res, 500, { message: "falha simulada" });
      }
      return jsonResponse(res, 200, baseProject);
    }
    return jsonResponse(res, 200, state.featured.project);
  }
  if (p === "/community-projects") {
    if (req.method === "GET") {
      return jsonResponse(res, 200, { items: state.catalogItems, nextCursor: null });
    }
    return jsonResponse(res, 200, baseProject);
  }
  if (p === "/community-projects/ana/meu-app" && req.method === "GET") {
    return jsonResponse(res, 200, state.detail);
  }
  if (p === "/community-projects/p1" && req.method === "PATCH") {
    const raw = await readBody(req);
    let body = {};
    try {
      body = JSON.parse(raw.toString());
    } catch {}
    state.patchRequests.push(body);
    state.detail = { ...state.detail, ...body, owned: true };
    return jsonResponse(res, 200, state.detail);
  }
  if (p === "/community-projects/p1" && req.method === "DELETE") {
    state.deleteRequests.push("p1");
    return jsonResponse(res, 200, { id: "p1" });
  }
  if (p === "/me/community-projects") return jsonResponse(res, 200, state.catalogItems);
  if (p.startsWith("/feed/posts/seals")) return jsonResponse(res, 200, {});
  if (p.startsWith("/feed/scheduled")) return jsonResponse(res, 200, []);
  if (p.startsWith("/feed/draft")) return jsonResponse(res, 200, { draft: null });
  if (p.startsWith("/feed/corporate"))
    return jsonResponse(res, 200, { items: [], nextCursor: null });
  if (p.startsWith("/feed"))
    return jsonResponse(res, 200, {
      items: [
        fakePost(
          "post1",
          "INSIGHT",
          "Ana Exemplo",
          "Primeiro post comunitário no feed para a prova visual.",
        ),
        fakePost("post2", "QUESTION", "Carlos Silva", "Como vocês organizam o design system?"),
      ],
      nextCursor: null,
      lastSeenAt: null,
    });
  if (p.startsWith("/network/requests"))
    return jsonResponse(res, 200, { items: [], nextCursor: null });
  if (p.startsWith("/network/suggestions")) return jsonResponse(res, 200, defaultSuggestions);
  if (p.startsWith("/network/summary"))
    return jsonResponse(res, 200, { connectionsCount: 5, followersCount: 12 });
  if (p === "/conversations/unread-count") return jsonResponse(res, 200, { count: 0 });
  if (p.includes("unread-summary"))
    return jsonResponse(res, 200, { total: 0, byModule: {}, byCommunity: {}, eventsToday: 0 });
  if (p === "/notifications" || p.includes("conversations"))
    return jsonResponse(res, 200, { items: [], nextCursor: null });
  if (p.startsWith("/communities")) return jsonResponse(res, 200, { items: [], nextCursor: null });
  if (p.startsWith("/events")) return jsonResponse(res, 200, { items: [], nextCursor: null });
  if (p === "/games/hoje" || p.startsWith("/games/hoje")) {
    return jsonResponse(res, 200, [
      {
        id: "g1",
        username: "dev",
        slug: "jogo-teste",
        title: "Jogo de Teste",
        cover: null,
        icon: null,
        url: null,
        plays: 12,
        players: 8,
      },
    ]);
  }
  if (p === "/wallet") return jsonResponse(res, 200, { balance: 1000 });
  if (p === "/stats/community")
    return jsonResponse(res, 200, {
      activeUsers: 42,
      totalUsers: 120,
      windowDays: 7,
      computedAt: new Date().toISOString(),
    });
  if (p.startsWith("/stats")) return jsonResponse(res, 200, { activeUsers: 42 });
  if (p === "/calls/open" || p.startsWith("/calls/open")) return jsonResponse(res, 200, []);
  if (p === "/empresas/mine" || p.startsWith("/empresas/mine")) return jsonResponse(res, 200, []);
  if (p === "/novidades/atual" || p.endsWith("/ativo")) return jsonResponse(res, 200, null);
  return jsonResponse(res, 200, {});
});

const consoleLogs = [];
const hydrationLogs = [];
const navigationAbortLogs = [];

class Cdp {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    ws.addEventListener("message", (event) => {
      const msg = JSON.parse(event.data);
      if (msg.method === "Runtime.consoleAPICalled" && msg.params.type === "error") {
        const text = msg.params.args.map((a) => a.value ?? a.description).join(" ");
        if (text.includes("Hydration failed")) hydrationLogs.push(text);
        else consoleLogs.push(`[CONSOLE error] ${text}`);
      }
      if (msg.method === "Runtime.exceptionThrown") {
        const description =
          msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text;
        if (description.includes("Hydration failed")) hydrationLogs.push(description);
        else if (description.includes("AbortError"))
          navigationAbortLogs.push(description.slice(0, 120));
        else consoleLogs.push(`[EXCEPTION] ${JSON.stringify(msg.params.exceptionDetails)}`);
      }
      if (!msg.id || !this.pending.has(msg.id)) return;
      const { resolve, reject } = this.pending.get(msg.id);
      this.pending.delete(msg.id);
      msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
    });
  }

  send(method, params = {}, sessionId) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params, sessionId }));
    });
  }

  async evaluate(sessionId, expression) {
    const { result, exceptionDetails } = await this.send(
      "Runtime.evaluate",
      { expression, awaitPromise: true, returnByValue: true },
      sessionId,
    );
    if (exceptionDetails) throw new Error(JSON.stringify(exceptionDetails));
    return result.value;
  }

  async waitFor(sessionId, expression, timeoutMs = 20000) {
    const deadline = Date.now() + timeoutMs;
    let lastError = null;
    while (Date.now() < deadline) {
      try {
        if (await this.evaluate(sessionId, expression)) return true;
      } catch (error) {
        lastError = error;
      }
      await sleep(200);
    }
    throw new Error(
      `Tempo esgotado esperando: ${expression.slice(0, 120)}${lastError ? ` (${lastError.message})` : ""}`,
    );
  }
}

async function wsUrl() {
  for (let attempt = 0; attempt < 50; attempt++) {
    try {
      const res = await fetch(`http://127.0.0.1:${CDP_PORT}/json/version`);
      const body = await res.json();
      if (body.webSocketDebuggerUrl) return body.webSocketDebuggerUrl;
    } catch {}
    await sleep(400);
  }
  throw new Error("Chrome não subiu no CDP");
}

async function waitForHttp(url, timeoutMs = 40000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url);
      if (res.status < 500) return true;
    } catch {}
    await sleep(300);
  }
  throw new Error(`Servidor não respondeu em ${url}`);
}

function sha256File(path) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

let viteProc = null;
let chromeProc = null;
let exitCode = 0;

try {
  console.log("1. Subindo API sintética na porta", MOCK_PORT);
  await new Promise((resolve) => mockServer.listen(MOCK_PORT, "127.0.0.1", resolve));

  console.log("2. Subindo Vite dev na porta", VITE_PORT);
  viteProc = spawn("npx", ["vite", "--port", String(VITE_PORT), "--strictPort"], {
    env: { ...process.env, BACKEND_TARGET: `http://127.0.0.1:${MOCK_PORT}` },
    stdio: "pipe",
    detached: true,
  });
  viteProc.stdout.on("data", (d) => {
    const s = d.toString();
    if (s.includes("error") || s.includes("Error")) console.log("[VITE]", s.trim());
  });
  viteProc.stderr.on("data", (d) => {
    const s = d.toString();
    if (s.trim()) console.error("[VITE STDERR]", s.trim());
  });
  await waitForHttp(`${APP}/`);

  console.log("3. Subindo Chrome headless no CDP", CDP_PORT);
  chromeProc = spawn(
    CHROME,
    [
      "--headless=new",
      "--no-sandbox",
      "--disable-gpu",
      "--hide-scrollbars",
      `--remote-debugging-port=${CDP_PORT}`,
      `--user-data-dir=/tmp/cdp-1522-${Date.now()}`,
      "about:blank",
    ],
    { stdio: "ignore", detached: true },
  );

  const ws = new WebSocket(await wsUrl());
  await new Promise((resolve) => ws.addEventListener("open", resolve));
  const cdp = new Cdp(ws);
  const { targetId } = await cdp.send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await cdp.send("Target.attachToTarget", { targetId, flatten: true });
  await cdp.send("Page.enable", {}, sessionId);
  await cdp.send("Runtime.enable", {}, sessionId);
  await cdp.send("Network.enable", {}, sessionId);
  await cdp.send("DOM.enable", {}, sessionId);

  const results = [];

  async function setViewport(width) {
    await cdp.send(
      "Emulation.setDeviceMetricsOverride",
      {
        width,
        height: width < 500 ? 844 : 1100,
        deviceScaleFactor: 1,
        mobile: width < 500,
      },
      sessionId,
    );
    await sleep(350);
  }

  async function seed({ authenticated, theme, lite }) {
    await cdp.send("Network.clearBrowserCookies", {}, sessionId);
    const origin = await cdp.evaluate(sessionId, "location.origin").catch(() => "null");
    if (origin !== APP) {
      await cdp.send("Page.navigate", { url: `${APP}/sobre` }, sessionId);
      await cdp.waitFor(sessionId, 'document.readyState === "complete"', 25000);
      await sleep(500);
    }
    await cdp.send("Storage.clearDataForOrigin", { origin: APP, storageTypes: "all" }, sessionId);
    await cdp.evaluate(
      sessionId,
      `(() => {
        localStorage.setItem("connect-grow-preferences", JSON.stringify({ state: { theme: ${JSON.stringify(theme)} }, version: 0 }));
        localStorage.setItem("connect-grow-lite-mode", ${JSON.stringify(lite ? "1" : "0")});
        localStorage.removeItem("connect-grow-batata-mode");
        ${
          authenticated
            ? `localStorage.setItem("session_active", "1");
        localStorage.setItem("session_id", "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa");
        localStorage.setItem("current_user", JSON.stringify(${JSON.stringify(fakeUser)}));
        document.cookie = "enois_auth=1; Path=/; Max-Age=86400; SameSite=Lax";`
            : `localStorage.removeItem("session_active");
        localStorage.removeItem("session_id");
        localStorage.removeItem("current_user");
        document.cookie = "enois_auth=; Path=/; Max-Age=0; SameSite=Lax";`
        }
        return true;
      })()`,
    );
  }

  async function prepare({
    authenticated = true,
    theme = "light",
    lite = false,
    disabledModules = [],
    featuredMode = "ok",
    featuredProject = baseProject,
    detailOwned = true,
    width = 1280,
  } = {}) {
    await setViewport(width);
    await navigate("/sobre");
    state.preferences = {
      ...basePreferences,
      disabledModules,
      liteMode: lite,
    };
    state.featured = { mode: featuredMode, project: featuredProject };
    state.featuredRequests = [];
    state.featuredRetryRequests = [];
    state.heldFeatured = [];
    state.detail = { ...baseProject, owned: detailOwned };
    state.catalogItems = [baseProject, secondProject];
    state.preferencesRequests = 0;
    state.uploadRequests = [];
    state.uploadedBytes = 0;
    state.patchRequests = [];
    state.deleteRequests = [];
    await seed({ authenticated, theme, lite });
  }

  async function navigate(path) {
    await cdp.send("Page.navigate", { url: `${APP}${path}` }, sessionId);
    await cdp.waitFor(sessionId, 'document.readyState === "complete"', 25000);
    await sleep(500);
  }

  async function waitForText(text, timeoutMs = 15000, scope = "document") {
    const expr =
      scope === "document"
        ? `Boolean(document.body) && document.body.innerText.includes(${JSON.stringify(text)})`
        : `Boolean(${scope}) && ${scope}.innerText.includes(${JSON.stringify(text)})`;
    await cdp.waitFor(sessionId, expr, timeoutMs);
  }

  async function capture(name, { fullPage = false } = {}) {
    const params = { format: "png" };
    if (fullPage) {
      const metrics = await cdp.send("Page.getLayoutMetrics", {}, sessionId);
      const size = metrics.cssContentSize ?? metrics.contentSize;
      params.captureBeyondViewport = true;
      params.clip = {
        x: 0,
        y: 0,
        width: Math.ceil(size.width),
        height: Math.ceil(size.height),
        scale: 1,
      };
    }
    const png = await cdp.send("Page.captureScreenshot", params, sessionId);
    const filePath = `${OUT}/${name}.png`;
    writeFileSync(filePath, Buffer.from(png.data, "base64"));
    const sha = sha256File(filePath);
    console.log(`✓ ${name}.png (${sha.slice(0, 10)})`);
    return sha;
  }

  async function clickByText(text, scope = "document") {
    const clicked = await cdp.evaluate(
      sessionId,
      `(() => {
        const norm = (s) => (s || "").replace(/\\s+/g, " ").trim();
        const root = ${scope};
        const el = [...root.querySelectorAll("button, a")].find((node) => norm(node.textContent) === ${JSON.stringify(text)});
        if (!el) return false;
        el.click();
        return true;
      })()`,
    );
    if (!clicked) throw new Error(`Elemento não encontrado: ${text}`);
    await sleep(300);
  }

  const MEASURE_FEED = `(() => {
    const norm = (s) => (s || "").replace(/\\s+/g, " ").trim();
    const asides = [...document.querySelectorAll("aside")];
    const aside =
      asides.find((node) => {
        const texts = [...node.querySelectorAll("h2")].map((h) => norm(h.textContent));
        return texts.includes("Projeto em destaque") || texts.includes("Sugestões para você") || texts.includes("Jogados hoje");
      }) ?? null;
    const headings = aside ? [...aside.querySelectorAll("h2")] : [];
    const headingTexts = headings.map((h) => norm(h.textContent));
    const featuredSection = aside
      ? [...aside.querySelectorAll("section")].find((section) =>
          [...section.querySelectorAll("h2")].some((h) => norm(h.textContent) === "Projeto em destaque"),
        )
      : null;
    const links = featuredSection
      ? [...featuredSection.querySelectorAll("a")].map((a) => a.getAttribute("href"))
      : [];
    const skeleton = document.querySelector('[role="status"][aria-label="Carregando projeto em destaque…"]');
    const retry = [...document.querySelectorAll("button")].find((b) => norm(b.textContent) === "Tentar de novo");
    return JSON.stringify({
      url: location.pathname + location.search,
      dark: document.documentElement.classList.contains("dark"),
      liteAttr: document.documentElement.hasAttribute("data-lite"),
      overflowX: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth),
      headings: headingTexts,
      featuredPresent: Boolean(featuredSection),
      featuredLoaded: links.some((href) => href?.startsWith("/projetos/") && href.split("/").filter(Boolean).length === 3),
      featuredLinks: links,
      featuredTitle: featuredSection ? norm(featuredSection.textContent).includes("Meu app") : false,
      featuredAuthor: featuredSection ? norm(featuredSection.textContent).includes("por ana") : false,
      featuredCover: Boolean(featuredSection && featuredSection.querySelector("img")),
      loadingSkeleton: Boolean(skeleton),
      errorText: Boolean(aside && norm(aside.textContent).includes("Não foi possível carregar o destaque agora.")),
      retryButton: Boolean(retry),
      suggestionsPresent: headingTexts.includes("Sugestões para você"),
      todayGamesPresent: headingTexts.includes("Jogados hoje"),
    });
  })()`;

  async function measureFeed() {
    return JSON.parse(await cdp.evaluate(sessionId, MEASURE_FEED));
  }

  async function captureFeedScenario(
    name,
    {
      width,
      theme,
      authenticated = true,
      lite = false,
      disabledModules = [],
      featuredMode = "ok",
      featuredProject = baseProject,
      captureImage = true,
    },
  ) {
    await prepare({
      width,
      theme,
      authenticated,
      lite,
      disabledModules,
      featuredMode,
      featuredProject,
    });
    await navigate("/feed");
    if (authenticated) {
      await waitForText("Primeiro post comunitário no feed", 20000);
      if (
        featuredMode === "ok" &&
        width >= 1024 &&
        !lite &&
        !disabledModules.includes("COMMUNITY_PROJECTS")
      ) {
        await waitForText("Projeto em destaque", 15000);
        await waitForText("por ana", 15000);
        await waitForText("Sugestões para você", 15000);
        await waitForText("Jogados hoje", 15000);
      } else {
        await sleep(900);
      }
    } else {
      // Sem sessão, o feed é protegido e redireciona para /entrar; nada de destaque é consultado.
      await cdp.waitFor(sessionId, 'location.pathname.startsWith("/entrar")', 15000);
      await sleep(600);
    }
    const data = await measureFeed();
    const sha = captureImage ? await capture(name) : null;
    const record = {
      name,
      width,
      theme,
      authenticated,
      lite,
      disabledModules,
      featuredMode,
      featuredRequests: state.featuredRequests.length,
      preferencesRequests: state.preferencesRequests,
      sha,
      ...data,
    };
    results.push(record);
    return record;
  }

  console.log("4. Feed: destaque no desktop/celular, claro/escuro");
  const feed1280Light = await captureFeedScenario("feed-featured-1280-light", {
    width: 1280,
    theme: "light",
  });
  const feed1280Dark = await captureFeedScenario("feed-featured-1280-dark", {
    width: 1280,
    theme: "dark",
  });
  const feed390Light = await captureFeedScenario("feed-featured-390-light", {
    width: 390,
    theme: "light",
  });
  const feed390Dark = await captureFeedScenario("feed-featured-390-dark", {
    width: 390,
    theme: "dark",
  });

  if (!feed1280Light.featuredPresent || !feed1280Dark.featuredPresent) {
    throw new Error("Destaque não apareceu no feed desktop autenticado");
  }
  const todayIndex = feed1280Light.headings.indexOf("Jogados hoje");
  const featuredIndex = feed1280Light.headings.indexOf("Projeto em destaque");
  const suggestionsIndex = feed1280Light.headings.indexOf("Sugestões para você");
  if (!(todayIndex >= 0 && featuredIndex > todayIndex && suggestionsIndex > featuredIndex)) {
    throw new Error(`Ordem inesperada no rail: ${feed1280Light.headings.join(" > ")}`);
  }
  if (feed390Light.featuredPresent || feed390Dark.featuredPresent) {
    throw new Error("Destaque apareceu no feed mobile");
  }
  if (feed390Light.featuredRequests !== 0 || feed390Dark.featuredRequests !== 0) {
    throw new Error("Front buscou destaque no mobile");
  }

  console.log("5. Feed: estados de carregamento, erro/retry, sem capa e vazio");
  await prepare({ width: 1280, theme: "light", featuredMode: "hold" });
  await navigate("/feed");
  await waitForText("Primeiro post comunitário no feed", 20000);
  await cdp.waitFor(
    sessionId,
    `Boolean(document.querySelector('[role="status"][aria-label="Carregando projeto em destaque…"]'))`,
    15000,
  );
  const loadingData = await measureFeed();
  const loadingSha = await capture("feed-loading-1280-light");
  while (state.heldFeatured.length === 0) await sleep(100);
  for (const held of state.heldFeatured) {
    jsonResponse(held, 200, baseProject);
  }
  await cdp.waitFor(sessionId, `document.body.innerText.includes("por ana")`, 15000);
  const afterResolve = await measureFeed();
  results.push({
    name: "feed-loading-1280-light",
    width: 1280,
    theme: "light",
    sha: loadingSha,
    featuredRequests: state.featuredRequests.length,
    afterResolveLoaded: afterResolve.featuredLoaded,
    ...loadingData,
  });
  if (!afterResolve.featuredLoaded) {
    throw new Error("Destaque não carregou depois que a resposta pendente chegou");
  }

  await prepare({ width: 1280, theme: "light", featuredMode: "error" });
  await navigate("/feed");
  await waitForText("Primeiro post comunitário no feed", 20000);
  await waitForText("Não foi possível carregar o destaque agora.", 25000);
  const errorData = await measureFeed();
  const errorSha = await capture("feed-error-1280-light");
  const requestsBeforeRetry = state.featuredRequests.length;
  state.featured.mode = "ok";
  await clickByText("Tentar de novo");
  await waitForText("Projeto em destaque", 15000);
  await cdp.waitFor(sessionId, `document.body.innerText.includes("por ana")`, 10000);
  const retryData = await measureFeed();
  results.push({
    name: "feed-error-1280-light",
    width: 1280,
    theme: "light",
    sha: errorSha,
    featuredRequests: state.featuredRequests.length,
    requestsBeforeRetry,
    afterRetryLoaded: retryData.featuredLoaded,
    afterRetryTitle: retryData.featuredTitle,
    ...errorData,
  });
  if (!retryData.featuredLoaded) throw new Error("Tentar de novo não carregou o destaque");

  await captureFeedScenario("feed-no-cover-1280-light", {
    width: 1280,
    theme: "light",
    featuredProject: { ...baseProject, cover: null },
  });

  await prepare({ width: 1280, theme: "light", featuredMode: "empty" });
  await navigate("/feed");
  await waitForText("Primeiro post comunitário no feed", 20000);
  const emptyDeadline = Date.now() + 10000;
  while (state.featuredRequests.length === 0 && Date.now() < emptyDeadline) await sleep(100);
  await sleep(500);
  const emptyData = await measureFeed();
  results.push({
    name: "feed-empty-204",
    width: 1280,
    theme: "light",
    featuredRequests: state.featuredRequests.length,
    ...emptyData,
  });
  if (emptyData.featuredPresent) throw new Error("Cartão apareceu com 204");

  console.log("6. Feed: gating (lite, módulo desligado, visitante)");
  const liteFeed = await captureFeedScenario("feed-gating-lite", {
    width: 1280,
    theme: "light",
    lite: true,
    captureImage: false,
  });
  if (liteFeed.featuredPresent || liteFeed.featuredRequests !== 0) {
    throw new Error(
      `Destaque habilitou em modo lite: ${JSON.stringify(liteFeed)} reqs=${JSON.stringify(state.featuredRequests)} log=${state.requestLog.slice(-30).join(",")}`,
    );
  }
  const disabledFeed = await captureFeedScenario("feed-gating-module-off", {
    width: 1280,
    theme: "light",
    disabledModules: ["COMMUNITY_PROJECTS"],
    captureImage: false,
  });
  if (disabledFeed.featuredPresent || disabledFeed.featuredRequests !== 0) {
    throw new Error("Destaque habilitou com módulo desligado");
  }
  const visitorFeed = await captureFeedScenario("feed-gating-visitor", {
    width: 1280,
    theme: "light",
    authenticated: false,
    captureImage: false,
  });
  if (visitorFeed.featuredPresent || visitorFeed.featuredRequests !== 0) {
    throw new Error("Destaque habilitou para visitante");
  }
  if (!visitorFeed.url.startsWith("/entrar")) {
    throw new Error(`Feed de visitante não redirecionou para /entrar: ${visitorFeed.url}`);
  }

  const MEASURE_DETAIL = `(() => {
    const norm = (s) => (s || "").replace(/\\s+/g, " ").trim();
    const panelLinks = [...document.querySelectorAll('a[href="/projetos/painel"]')].map((a) => norm(a.textContent));
    const buttons = [...document.querySelectorAll("button")].map((b) => norm(b.textContent));
    const article = document.querySelector("article");
    return JSON.stringify({
      url: location.pathname + location.search,
      dark: document.documentElement.classList.contains("dark"),
      overflowX: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth),
      ownerHeading: document.body.innerText.includes("Você é o dono deste projeto"),
      editButton: buttons.includes("Editar projeto"),
      deleteButton: buttons.includes("Excluir projeto"),
      panelLinks,
      h1: norm(document.querySelector("h1")?.textContent),
      articleCoverSrc: article?.querySelector("img")?.getAttribute("src") ?? null,
      dialogOpen: Boolean(document.querySelector('[role="dialog"]')),
    });
  })()`;

  async function measureDetail() {
    return JSON.parse(await cdp.evaluate(sessionId, MEASURE_DETAIL));
  }

  async function captureOwnerDetail(name, { width, theme }) {
    await prepare({ width, theme, detailOwned: true });
    await navigate("/projetos/ana/meu-app");
    await waitForText("Você é o dono deste projeto", 15000);
    const data = await measureDetail();
    const sha = await capture(name, { fullPage: true });
    const record = {
      name,
      width,
      theme,
      feature: "detail-owner",
      sha,
      ...data,
    };
    results.push(record);
    return record;
  }

  console.log("7. Detalhe do projeto: dono em 1280/390, claro/escuro");
  for (const [name, width, theme] of [
    ["detail-owner-1280-light", 1280, "light"],
    ["detail-owner-1280-dark", 1280, "dark"],
    ["detail-owner-390-light", 390, "light"],
    ["detail-owner-390-dark", 390, "dark"],
  ]) {
    const record = await captureOwnerDetail(name, { width, theme });
    if (!record.ownerHeading || !record.editButton || !record.deleteButton) {
      throw new Error(`Ações do dono ausentes em ${name}`);
    }
    if (!record.panelLinks.some((text) => text.includes("Meus projetos"))) {
      throw new Error(`Link do painel ausente em ${name}`);
    }
  }

  console.log("8. Detalhe do projeto: visitante");
  for (const [name, width] of [
    ["detail-visitor-1280-light", 1280],
    ["detail-visitor-390-light", 390],
  ]) {
    await prepare({ width, theme: "light", authenticated: false, detailOwned: false });
    await navigate("/projetos/ana/meu-app");
    await waitForText("Meu app", 15000);
    await sleep(400);
    const data = await measureDetail();
    const sha = await capture(name, { fullPage: true });
    results.push({ name, width, theme: "light", feature: "detail-visitor", sha, ...data });
    if (data.ownerHeading || data.editButton || data.deleteButton || data.panelLinks.length > 0) {
      throw new Error(`Visitante viu ações do dono em ${name}`);
    }
  }

  console.log("9. Edição: capa, remoção, upload real via pipeline e salvar");
  await prepare({ width: 1280, theme: "light", detailOwned: true });
  await navigate("/projetos/ana/meu-app");
  await waitForText("Você é o dono deste projeto", 15000);
  await clickByText("Editar projeto");
  await cdp.waitFor(sessionId, `Boolean(document.querySelector('[role="dialog"]'))`, 10000);
  await cdp.waitFor(sessionId, `Boolean(document.querySelector('[role="dialog"] img'))`, 10000);

  async function measureDialog() {
    return JSON.parse(
      await cdp.evaluate(
        sessionId,
        `(() => {
          const norm = (s) => (s || "").replace(/\\s+/g, " ").trim();
          const dialog = document.querySelector('[role="dialog"]');
          if (!dialog) return JSON.stringify({ open: false });
          const buttons = [...dialog.querySelectorAll("button")].map((b) => norm(b.textContent));
          const img = dialog.querySelector("img");
          const coverInput = dialog.querySelector('input[aria-label="URL da capa (opcional)"]');
          return JSON.stringify({
            open: true,
            titleText: norm(dialog.querySelector("h2")?.textContent),
            coverPreviewSrc: img ? img.getAttribute("src") : null,
            coverInputValue: coverInput ? coverInput.value : null,
            removeCoverButton: Boolean(dialog.querySelector('button[aria-label="Remover capa"]')),
            uploadButton: buttons.includes("Enviar capa"),
            saveButton: buttons.includes("Salvar"),
            cancelButton: buttons.includes("Cancelar"),
            overflowX: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth),
          });
        })()`,
      ),
    );
  }

  async function scrollCoverIntoView() {
    await cdp.evaluate(
      sessionId,
      `(() => {
        const dialog = document.querySelector('[role="dialog"]');
        if (!dialog) return;
        const target = dialog.querySelector('img') ?? dialog.querySelector('input[aria-label="URL da capa (opcional)"]');
        target?.scrollIntoView({ block: "center" });
      })()`,
    );
    await sleep(250);
  }

  async function captureDialog(name, { width, theme }) {
    if (width !== 1280 || theme !== "light") {
      await prepare({ width, theme, detailOwned: true });
      await navigate("/projetos/ana/meu-app");
      await waitForText("Você é o dono deste projeto", 15000);
      await clickByText("Editar projeto");
      await cdp.waitFor(sessionId, `Boolean(document.querySelector('[role="dialog"]'))`, 10000);
      await cdp.waitFor(sessionId, `Boolean(document.querySelector('[role="dialog"] img'))`, 10000);
    }
    await scrollCoverIntoView();
    const data = await measureDialog();
    const sha = await capture(name);
    results.push({ name, width, theme, feature: "project-edit-dialog", sha, ...data });
    if (!data.open || !data.coverPreviewSrc || !data.removeCoverButton || !data.uploadButton) {
      throw new Error(`Diálogo de edição incompleto em ${name}`);
    }
  }

  await captureDialog("project-edit-1280-light", { width: 1280, theme: "light" });

  // Remover capa
  await cdp.evaluate(
    sessionId,
    `document.querySelector('[role="dialog"] button[aria-label="Remover capa"]')?.click()`,
  );
  await cdp.waitFor(
    sessionId,
    `(() => { const d = document.querySelector('[role="dialog"]'); const input = d?.querySelector('input[aria-label="URL da capa (opcional)"]'); return Boolean(d) && !d.querySelector("img") && input?.value === ""; })()`,
    8000,
  );

  // Upload real: input file -> useMediaUpload -> POST /media/uploads (purpose COVER) -> PUT storage -> preview.
  const doc = await cdp.send("DOM.getDocument", { depth: 1 }, sessionId);
  const fileInput = await cdp.send(
    "DOM.querySelector",
    { nodeId: doc.root.nodeId, selector: '[role="dialog"] input[type="file"]' },
    sessionId,
  );
  if (!fileInput.nodeId) throw new Error("Input de arquivo da capa não encontrado");
  await cdp.send(
    "DOM.setFileInputFiles",
    { files: [UPLOAD_FILE], nodeId: fileInput.nodeId },
    sessionId,
  );
  await cdp.waitFor(
    sessionId,
    `(() => { const d = document.querySelector('[role="dialog"]'); const img = d?.querySelector("img"); const input = d?.querySelector('input[aria-label="URL da capa (opcional)"]'); return img?.getAttribute("src") === "/api/mock/cover-uploaded.svg" && input?.value === "/api/mock/cover-uploaded.svg"; })()`,
    20000,
  );
  await sleep(300);
  const uploadDialog = await measureDialog();
  const uploadSha = await capture("project-edit-upload-1280-light");
  results.push({
    name: "project-edit-upload-1280-light",
    width: 1280,
    theme: "light",
    feature: "project-edit-upload",
    sha: uploadSha,
    uploadPurpose: state.uploadRequests[0]?.purpose ?? null,
    uploadedBytes: state.uploadedBytes,
    ...uploadDialog,
  });
  if (state.uploadRequests[0]?.purpose !== "COVER" || state.uploadedBytes <= 0) {
    throw new Error("Upload de capa não passou pelo pipeline COVER");
  }

  // Editar título e salvar -> PATCH + toast + refetch do detalhe.
  await cdp.evaluate(
    sessionId,
    `(() => {
      const input = [...document.querySelectorAll('[role="dialog"] input')].find((i) => i.placeholder === "Título do projeto");
      if (!input) return false;
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
      setter.call(input, "Meu app atualizado");
      input.dispatchEvent(new Event("input", { bubbles: true }));
      return true;
    })()`,
  );
  await clickByText("Salvar", "document.querySelector('[role=\"dialog\"]')");
  await cdp.waitFor(
    sessionId,
    `!document.querySelector('[role="dialog"]') && document.body.innerText.includes("Projeto atualizado.")`,
    15000,
  );
  const savedDetail = await measureDetail();
  const editedSha = await capture("detail-edited-1280-light");
  results.push({
    name: "detail-edited-1280-light",
    width: 1280,
    theme: "light",
    feature: "detail-after-edit",
    sha: editedSha,
    patchTitle: state.patchRequests[0]?.title ?? null,
    patchCover: state.patchRequests[0]?.cover ?? null,
    ...savedDetail,
  });
  if (state.patchRequests[0]?.title !== "Meu app atualizado") {
    throw new Error("PATCH não recebeu o título editado");
  }
  if (state.patchRequests[0]?.cover !== "/api/mock/cover-uploaded.svg") {
    throw new Error("PATCH não recebeu a capa enviada");
  }
  if (savedDetail.h1 !== "Meu app atualizado") {
    throw new Error(`Detalhe não atualizou o título: ${savedDetail.h1}`);
  }

  for (const [name, width, theme] of [
    ["project-edit-1280-dark", 1280, "dark"],
    ["project-edit-390-light", 390, "light"],
    ["project-edit-390-dark", 390, "dark"],
  ]) {
    await captureDialog(name, { width, theme });
  }

  console.log("10. Exclusão: confirmação, cancelar e confirmar");
  await prepare({ width: 1280, theme: "light", detailOwned: true });
  await navigate("/projetos/ana/meu-app");
  await waitForText("Você é o dono deste projeto", 15000);
  await clickByText("Excluir projeto");
  await cdp.waitFor(sessionId, `Boolean(document.querySelector('[role="dialog"]'))`, 10000);
  await waitForText("Meu app", 5000, "document.querySelector('[role=\"dialog\"]')");
  const deleteDialogData = JSON.parse(
    await cdp.evaluate(
      sessionId,
      `(() => {
        const norm = (s) => (s || "").replace(/\\s+/g, " ").trim();
        const dialog = document.querySelector('[role="dialog"]');
        return JSON.stringify({
          dialogOpen: Boolean(dialog),
          dialogButtons: dialog ? [...dialog.querySelectorAll("button")].map((b) => norm(b.textContent)) : [],
          dialogText: norm(dialog?.textContent),
        });
      })()`,
    ),
  );
  const deleteDialogSha = await capture("detail-delete-1280-light");
  results.push({
    name: "detail-delete-1280-light",
    width: 1280,
    theme: "light",
    feature: "delete-confirm-dialog",
    sha: deleteDialogSha,
    ...deleteDialogData,
  });
  await clickByText("Cancelar", "document.querySelector('[role=\"dialog\"]')");
  await cdp.waitFor(sessionId, `!document.querySelector('[role="dialog"]')`, 8000);
  if (state.deleteRequests.length !== 0)
    throw new Error("Excluir chamou DELETE antes de confirmar");

  await clickByText("Excluir projeto");
  await cdp.waitFor(sessionId, `Boolean(document.querySelector('[role="dialog"]'))`, 10000);
  await clickByText("Excluir", "document.querySelector('[role=\"dialog\"]')");
  await cdp.waitFor(
    sessionId,
    `location.pathname === "/projetos" && document.body.innerText.includes("Projeto excluído.")`,
    15000,
  );
  const afterDelete = await cdp.evaluate(
    sessionId,
    `(() => ({
      url: location.pathname,
      toastVisible: document.body.innerText.includes("Projeto excluído."),
      panelLink: Boolean(document.querySelector('a[href="/projetos/painel"]')),
    }))()`,
  );
  results.push({
    name: "delete-confirmed",
    width: 1280,
    theme: "light",
    deleteRequests: state.deleteRequests.length,
    ...afterDelete,
  });
  if (state.deleteRequests.length !== 1 || afterDelete.url !== "/projetos") {
    throw new Error("Fluxo de exclusão não concluiu");
  }

  console.log("11. Catálogo: atalho para /projetos/painel");
  for (const [name, width, theme, fullPage] of [
    ["catalog-1280-light", 1280, "light", true],
    ["catalog-1280-dark", 1280, "dark", true],
    ["catalog-390-light", 390, "light", true],
    ["catalog-390-dark", 390, "dark", true],
  ]) {
    await prepare({ width, theme });
    await navigate("/projetos");
    await waitForText("Projetos da comunidade", 15000);
    await waitForText("Meu app", 15000);
    await waitForText("Outro app", 15000);
    const data = JSON.parse(
      await cdp.evaluate(
        sessionId,
        `(() => {
          const norm = (s) => (s || "").replace(/\\s+/g, " ").trim();
          const panel = [...document.querySelectorAll('a[href="/projetos/painel"]')];
          const submit = [...document.querySelectorAll("button")].some((b) => norm(b.textContent) === "Enviar projeto");
          const projectLinks = [...document.querySelectorAll('a[href^="/projetos/"]')]
            .map((a) => a.getAttribute("href"))
            .filter((href) => href !== "/projetos/painel");
          return JSON.stringify({
            url: location.pathname,
            dark: document.documentElement.classList.contains("dark"),
            overflowX: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth),
            panelLinks: panel.map((a) => ({ text: norm(a.textContent), href: a.getAttribute("href") })),
            submitButton: submit,
            projectLinks,
          });
        })()`,
      ),
    );
    const sha = await capture(name, { fullPage });
    results.push({ name, width, theme, feature: "catalog", sha, ...data });
    if (!data.panelLinks.some((link) => link.href === "/projetos/painel")) {
      throw new Error(`Atalho do painel ausente em ${name}`);
    }
    if (!data.submitButton) throw new Error(`Botão de enviar ausente em ${name}`);
    if (
      !data.projectLinks.includes("/projetos/ana/meu-app") ||
      !data.projectLinks.includes("/projetos/ana/outro-app")
    ) {
      throw new Error(
        `Cards do catálogo não carregaram em ${name}: ${JSON.stringify(data.projectLinks)}`,
      );
    }
  }

  // Visitante no catálogo não vê atalho do painel nem envio.
  await prepare({ width: 1280, theme: "light", authenticated: false });
  await navigate("/projetos");
  await waitForText("Projetos da comunidade", 15000);
  const catalogVisitor = JSON.parse(
    await cdp.evaluate(
      sessionId,
      `(() => {
        const norm = (s) => (s || "").replace(/\\s+/g, " ").trim();
        return JSON.stringify({
          url: location.pathname,
          panelLinks: document.querySelectorAll('a[href="/projetos/painel"]').length,
          submitButton: [...document.querySelectorAll("button")].some((b) => norm(b.textContent) === "Enviar projeto"),
        });
      })()`,
    ),
  );
  results.push({ name: "catalog-visitor", width: 1280, theme: "light", ...catalogVisitor });
  if (catalogVisitor.panelLinks !== 0 || catalogVisitor.submitButton) {
    throw new Error("Visitante viu atalhos de dono no catálogo");
  }

  const consoleErrors = consoleLogs.filter(
    (line) => !line.includes("Failed to load resource") && !line.includes("favicon"),
  );
  const summary = {
    generatedAt: new Date().toISOString(),
    results,
    consoleErrors,
    hydrationMismatches: hydrationLogs.length,
    navigationAborts: navigationAbortLogs.length,
  };
  writeFileSync(`${OUT}/result.json`, JSON.stringify(summary, null, 2));
  console.log("result.json gravado com", results.length, "medições");
  console.log(
    `Logs: consoleErrors=${consoleErrors.length} hydrationMismatches=${hydrationLogs.length} navigationAborts=${navigationAbortLogs.length}`,
  );
  if (consoleErrors.length > 0) console.log("Console errors:", consoleErrors.slice(0, 8));

  await cdp.send("Browser.close").catch(() => {});
} catch (error) {
  exitCode = 1;
  throw error;
} finally {
  if (chromeProc) {
    try {
      process.kill(-chromeProc.pid, "SIGTERM");
    } catch {}
  }
  if (viteProc) {
    try {
      process.kill(-viteProc.pid, "SIGTERM");
    } catch {}
  }
  if (mockServer.closeAllConnections) mockServer.closeAllConnections();
  mockServer.close();
  setTimeout(() => process.exit(exitCode), 500);
}
