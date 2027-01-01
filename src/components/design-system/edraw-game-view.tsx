import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

import { useEdrawPaletteStore } from "@/stores/edraw-palette.store";
import type { EdrawBooster } from "@/types/application/edraw/edraw-booster";
import type { EdrawChunk } from "@/types/application/edraw/edraw-chunk";
import type { EdrawPaintQueueState } from "@/types/application/edraw/edraw-paint-queue-state";
import type { EdrawPixel } from "@/types/application/edraw/edraw-pixel";
import { useToast } from "@rede-enois/design-system/ui";
import { Paperclip, X } from "lucide-react";
import QRCode from "qrcode";

import { edrawApi } from "@/lib/api";
import { ApiError, randomUUID } from "@/lib/api-client";
import { dataHora } from "@/lib/date/format";
import { brushBlock } from "@/lib/edraw/brush";
import {
  EDRAW_CANVAS_BACKGROUND,
  EDRAW_PALETTE,
  EDRAW_QR_COLORS,
  EDRAW_SELECTION_INNER,
  EDRAW_SELECTION_STROKE,
} from "@/lib/edraw/colors";
import {
  EDRAW_MIN_ZOOM,
  clampEdrawCamera,
  clampEdrawZoom,
  fitEdrawZoom,
  isEdrawTap,
  pinchEdrawZoom,
} from "@/lib/edraw/gesture";
import {
  EdrawPaintQueue,
  applyEdrawPixelsToChunks,
  pendingEdrawPixels,
} from "@/lib/edraw/paint-queue";
import { useIsAuthenticated } from "@/lib/use-auth";
import { useMediaUpload } from "@/lib/use-media-upload";
import { cn } from "@/lib/utils";

const VIEW_W = 1280;
const VIEW_H = 720;
const SQUARE_SHORTCUTS = [
  { label: "5×5 (25 px)", pixels: 25 },
  { label: "10×10 (100 px)", pixels: 100 },
  { label: "20×20 (400 px)", pixels: 400 },
  { label: "50×50 (2.500 px)", pixels: 2500 },
  { label: "100×100 (10.000 px)", pixels: 10000 },
];

function chunkKey(cx: number, cy: number) {
  return `${cx},${cy}`;
}

function formatMf(costMf: number) {
  return (costMf / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 3 });
}

function formatBrl(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function originLabel(origin: string) {
  if (origin === "USER") return "Pessoa";
  if (origin === "MODERATION") return "Moderação";
  if (origin === "CANVAS") return "Canvas";
  if (origin === "UNDO") return "Desfazer";
  return origin;
}

/** Édraw: canvas colaborativo 3840×2160 com chunks sob demanda, energia e Boosters. */
export function EdrawGame() {
  const authenticated = useIsAuthenticated();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const stateQuery = useQuery({
    queryKey: ["edraw", "state"],
    queryFn: edrawApi.state,
    staleTime: 5 * 60_000,
  });
  const state = stateQuery.data;
  const stateRef = useRef(state);
  const toastRef = useRef(toast);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  useEffect(() => {
    toastRef.current = toast;
  }, [toast]);
  const [viewSize, setViewSize] = useState({ w: VIEW_W, h: VIEW_H });
  const viewW = viewSize.w;
  const viewH = viewSize.h;
  const fitZoom = state ? fitEdrawZoom(state.width, state.height, viewW, viewH) : EDRAW_MIN_ZOOM;

  const energyQuery = useQuery({
    queryKey: ["edraw", "energy"],
    queryFn: edrawApi.energy,
    enabled: authenticated,
    refetchInterval: 60_000,
  });

  const galleryQuery = useQuery({ queryKey: ["edraw", "gallery"], queryFn: edrawApi.gallery });
  const eventsQuery = useQuery({ queryKey: ["edraw", "events"], queryFn: edrawApi.events });
  const rankingQuery = useQuery({
    queryKey: ["edraw", "ranking"],
    queryFn: () => edrawApi.ranking(50),
  });
  const timelineQuery = useQuery({
    queryKey: ["edraw", "timeline"],
    queryFn: () => edrawApi.timeline(30),
  });
  const historyQuery = useQuery({
    queryKey: ["edraw", "history"],
    queryFn: () => edrawApi.history(30),
  });
  const statsQuery = useQuery({
    queryKey: ["edraw", "stats", "me"],
    queryFn: edrawApi.myStats,
    enabled: authenticated,
  });
  const boostersQuery = useQuery({
    queryKey: ["edraw", "boosters", "mine"],
    queryFn: edrawApi.boostersMine,
    enabled: authenticated,
  });

  const [color, setColor] = useState(EDRAW_PALETTE[2]);
  const [brushSize, setBrushSize] = useState(1);
  const customColors = useEdrawPaletteStore((state) => state.customColors);
  const addCustomColor = useEdrawPaletteStore((state) => state.addColor);
  const removeCustomColor = useEdrawPaletteStore((state) => state.removeColor);
  const [selected, setSelected] = useState<{ x: number; y: number } | null>(null);
  const [camera, setCamera] = useState({ x: 0, y: 0, zoom: 0.333333 });
  const [chunks, setChunks] = useState<Record<string, EdrawChunk>>({});
  const [queueState, setQueueState] = useState<EdrawPaintQueueState>({
    pending: [],
    status: "idle",
  });
  const queueRef = useRef<EdrawPaintQueue | null>(null);
  const pendingBatches = queueState.pending;
  const pendingPixels = useMemo(() => pendingEdrawPixels(pendingBatches), [pendingBatches]);
  const [fullscreen, setFullscreen] = useState(false);
  const loadingChunksRef = useRef(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasShellRef = useRef<HTMLDivElement | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startX: number;
    startY: number;
    cameraX: number;
    cameraY: number;
    moved: boolean;
  } | null>(null);
  const pointersRef = useRef<Map<number, { clientX: number; clientY: number }>>(new Map());
  const pinchRef = useRef<{
    pointerIds: [number, number];
    startDistance: number;
    startZoom: number;
    worldX: number;
    worldY: number;
  } | null>(null);
  // Duplo toque/clique no mesmo pixel (dentro de ~350ms) pinta direto com a cor escolhida.
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);

  const selectedInfo = useQuery({
    queryKey: ["edraw", "pixel", selected?.x, selected?.y],
    queryFn: () => edrawApi.pixel(selected!.x, selected!.y),
    enabled: Boolean(selected),
  });

  // Ajusta a câmera para o canvas inteiro quando o estado chega.
  useEffect(() => {
    if (!state) return;
    const zoom = fitEdrawZoom(state.width, state.height, viewW, viewH);
    setCamera(clampEdrawCamera({ x: 0, y: 0, zoom }, state.width, state.height, viewW, viewH));
  }, [state, viewW, viewH]);

  useEffect(() => {
    if (!fullscreen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const close = () => {
      setFullscreen(false);
      if (
        document.fullscreenElement === canvasShellRef.current &&
        typeof document.exitFullscreen === "function"
      ) {
        try {
          void document.exitFullscreen();
        } catch {
          // Sem Fullscreen API nativa: o overlay fixo ja cobre a tela.
        }
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    const onFullscreenChange = () => {
      if (!document.fullscreenElement) setFullscreen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("fullscreenchange", onFullscreenChange);
    };
  }, [fullscreen]);

  useEffect(() => {
    if (!fullscreen) {
      setViewSize({ w: viewW, h: viewH });
      return;
    }
    const update = () => {
      const rect = canvasWrapRef.current?.getBoundingClientRect();
      if (rect && rect.width > 0 && rect.height > 0) {
        setViewSize({ w: Math.round(rect.width), h: Math.round(rect.height) });
      }
    };
    const frame = window.requestAnimationFrame(update);
    window.addEventListener("resize", update);
    window.addEventListener("orientationchange", update);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener("resize", update);
      window.removeEventListener("orientationchange", update);
    };
  }, [fullscreen]);

  const visibleChunks = useMemo(() => {
    if (!state) return [] as [number, number][];
    const x0 = Math.max(0, Math.floor(camera.x / state.chunkSize));
    const y0 = Math.max(0, Math.floor(camera.y / state.chunkSize));
    const x1 = Math.min(
      state.chunkCols - 1,
      Math.floor((camera.x + viewW / camera.zoom) / state.chunkSize),
    );
    const y1 = Math.min(
      state.chunkRows - 1,
      Math.floor((camera.y + viewH / camera.zoom) / state.chunkSize),
    );
    const out: [number, number][] = [];
    for (let cy = y0; cy <= y1; cy += 1) {
      for (let cx = x0; cx <= x1; cx += 1) out.push([cx, cy]);
    }
    return out;
  }, [camera, state]);

  // Carrega apenas os chunks visíveis, em lotes. Chunk já carregado fica no cache local.
  useEffect(() => {
    if (!state || loadingChunksRef.current) return;
    const missing = visibleChunks.filter(([cx, cy]) => !chunks[chunkKey(cx, cy)]);
    if (missing.length === 0) return;
    loadingChunksRef.current = true;
    void edrawApi
      .chunks(missing.slice(0, 64))
      .then((loaded) => {
        if (loaded.length === 0) return;
        setChunks((current) => {
          const next = { ...current };
          for (const chunk of loaded) next[chunkKey(chunk.cx, chunk.cy)] = chunk;
          return next;
        });
      })
      .catch(() => undefined)
      .finally(() => {
        loadingChunksRef.current = false;
      });
  }, [chunks, state, visibleChunks]);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !state) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.fillStyle = EDRAW_CANVAS_BACKGROUND;
    ctx.fillRect(0, 0, viewW, viewH);
    const zoom = camera.zoom;
    const minX = camera.x;
    const minY = camera.y;
    const maxX = minX + viewW / zoom;
    const maxY = minY + viewH / zoom;
    for (const chunk of Object.values(chunks)) {
      for (const pixel of chunk.pixels) {
        if (pixel.x < minX || pixel.x > maxX || pixel.y < minY || pixel.y > maxY) continue;
        ctx.fillStyle = pixel.colorHex;
        const px = Math.floor((pixel.x - minX) * zoom);
        const py = Math.floor((pixel.y - minY) * zoom);
        const size = Math.max(1, Math.ceil(zoom));
        ctx.fillRect(px, py, size, size);
      }
    }
    for (const pixel of pendingPixels) {
      if (pixel.x < minX || pixel.x > maxX || pixel.y < minY || pixel.y > maxY) continue;
      ctx.fillStyle = pixel.colorHex;
      const px = Math.floor((pixel.x - minX) * zoom);
      const py = Math.floor((pixel.y - minY) * zoom);
      const size = Math.max(1, Math.ceil(zoom));
      ctx.fillRect(px, py, size, size);
    }
    if (selected) {
      const bloco = brushBlock(selected, brushSize, state.width, state.height);
      const tamanho = Math.max(1, Math.ceil(zoom));
      ctx.save();
      for (const celula of bloco.cells) {
        const cx = Math.floor((celula.x - minX) * zoom);
        const cy = Math.floor((celula.y - minY) * zoom);
        if (cx + tamanho < 0 || cy + tamanho < 0 || cx > viewW || cy > viewH) continue;
        ctx.globalAlpha = 0.28;
        ctx.fillStyle = color;
        ctx.fillRect(cx, cy, tamanho, tamanho);
        ctx.globalAlpha = 0.85;
        ctx.strokeStyle = EDRAW_SELECTION_INNER;
        ctx.lineWidth = 1;
        ctx.strokeRect(cx - 0.5, cy - 0.5, tamanho + 1, tamanho + 1);
      }
      ctx.restore();
      if (bloco.cells.length > 0) {
        const xs = bloco.cells.map((celula) => celula.x);
        const ys = bloco.cells.map((celula) => celula.y);
        const left = Math.floor((Math.min(...xs) - minX) * zoom);
        const top = Math.floor((Math.min(...ys) - minY) * zoom);
        const right = Math.floor((Math.max(...xs) + 1 - minX) * zoom);
        const bottom = Math.floor((Math.max(...ys) + 1 - minY) * zoom);
        ctx.strokeStyle = EDRAW_SELECTION_STROKE;
        ctx.lineWidth = 2;
        ctx.strokeRect(left - 1, top - 1, right - left + 2, bottom - top + 2);
        ctx.strokeStyle = EDRAW_SELECTION_INNER;
        ctx.lineWidth = 1;
        ctx.strokeRect(left, top, right - left, bottom - top);
      }
    }
  }, [brushSize, camera, chunks, color, pendingPixels, selected, state, viewH, viewW]);

  useEffect(() => {
    draw();
  }, [draw]);

  function screenToWorld(clientX: number, clientY: number) {
    const canvas = canvasRef.current;
    if (!canvas) return { mx: 0, my: 0, wx: 0, wy: 0 };
    const rect = canvas.getBoundingClientRect();
    const mx = ((clientX - rect.left) * viewW) / rect.width;
    const my = ((clientY - rect.top) * viewH) / rect.height;
    return {
      mx,
      my,
      wx: Math.floor(camera.x + mx / camera.zoom),
      wy: Math.floor(camera.y + my / camera.zoom),
    };
  }

  function clampCameraForState(next: { x: number; y: number; zoom: number }) {
    if (!state) return { ...next, zoom: clampEdrawZoom(next.zoom) };
    return clampEdrawCamera(next, state.width, state.height, viewW, viewH);
  }

  function zoomBy(factor: number) {
    setCamera((current) => {
      const nextZoom = clampEdrawZoom(current.zoom * factor, fitZoom);
      const centerX = current.x + viewW / 2 / current.zoom;
      const centerY = current.y + viewH / 2 / current.zoom;
      return clampCameraForState({
        zoom: nextZoom,
        x: centerX - viewW / 2 / nextZoom,
        y: centerY - viewH / 2 / nextZoom,
      });
    });
  }

  function resetCamera() {
    if (!state) return;
    setCamera({
      x: 0,
      y: 0,
      zoom: fitZoom,
    });
  }

  function openCanvasFullscreen() {
    setFullscreen(true);
    const element = canvasShellRef.current as
      (HTMLDivElement & { webkitRequestFullscreen?: () => Promise<void> | void }) | null;
    const request = element?.requestFullscreen ?? element?.webkitRequestFullscreen;
    if (!element || typeof request !== "function") return;
    try {
      const result = request.call(element);
      if (result && typeof result.catch === "function") result.catch(() => undefined);
    } catch {
      // Sem Fullscreen API: o overlay fixo ocupa a tela toda mesmo assim.
    }
  }

  function closeCanvasFullscreen() {
    setFullscreen(false);
    if (
      document.fullscreenElement === canvasShellRef.current &&
      typeof document.exitFullscreen === "function"
    ) {
      try {
        const result = document.exitFullscreen();
        if (result && typeof result.catch === "function") result.catch(() => undefined);
      } catch {
        // O navegador ja saiu do fullscreen nativo.
      }
    }
  }

  function capturePointer(element: HTMLCanvasElement, pointerId: number) {
    try {
      element.setPointerCapture(pointerId);
    } catch {
      // Alguns navegadores moveis recusam a captura; os eventos continuam chegando ao canvas.
    }
  }

  function releasePointer(element: HTMLCanvasElement, pointerId: number) {
    try {
      element.releasePointerCapture(pointerId);
    } catch {
      // A captura ja pode ter sido liberada pelo navegador.
    }
  }

  function beginPinch() {
    const entries = [...pointersRef.current.entries()].slice(-2);
    if (entries.length < 2) return;
    const [[idA, a], [idB, b]] = entries;
    const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    const mid = screenToWorld((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
    pinchRef.current = {
      pointerIds: [idA, idB],
      startDistance: distance,
      startZoom: camera.zoom,
      worldX: camera.x + mid.mx / camera.zoom,
      worldY: camera.y + mid.my / camera.zoom,
    };
    dragRef.current = null;
    lastTapRef.current = null;
  }

  function onPointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    pointersRef.current.set(event.pointerId, { clientX: event.clientX, clientY: event.clientY });
    capturePointer(event.currentTarget, event.pointerId);
    if (pointersRef.current.size === 2) {
      beginPinch();
      return;
    }
    if (pointersRef.current.size > 2) return;
    const point = screenToWorld(event.clientX, event.clientY);
    dragRef.current = {
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      startX: point.mx,
      startY: point.my,
      cameraX: camera.x,
      cameraY: camera.y,
      moved: false,
    };
  }

  function onPointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    const tracked = pointersRef.current.get(event.pointerId);
    if (tracked) {
      tracked.clientX = event.clientX;
      tracked.clientY = event.clientY;
    }
    const pinch = pinchRef.current;
    if (pinch) {
      const a = pointersRef.current.get(pinch.pointerIds[0]);
      const b = pointersRef.current.get(pinch.pointerIds[1]);
      if (!a || !b) return;
      const distance = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      const zoom = pinchEdrawZoom(pinch.startZoom, pinch.startDistance, distance, fitZoom);
      const mid = screenToWorld((a.clientX + b.clientX) / 2, (a.clientY + b.clientY) / 2);
      setCamera(
        clampCameraForState({
          zoom,
          x: pinch.worldX - mid.mx / zoom,
          y: pinch.worldY - mid.my / zoom,
        }),
      );
      return;
    }
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (!drag.moved) {
      if (isEdrawTap(drag.startClientX, drag.startClientY, event.clientX, event.clientY)) {
        return;
      }
      drag.moved = true;
      lastTapRef.current = null;
    }
    const point = screenToWorld(event.clientX, event.clientY);
    const dx = point.mx - drag.startX;
    const dy = point.my - drag.startY;
    setCamera((current) =>
      clampCameraForState({
        ...current,
        x: drag.cameraX - dx / current.zoom,
        y: drag.cameraY - dy / current.zoom,
      }),
    );
  }

  function finishPointer(event: React.PointerEvent<HTMLCanvasElement>) {
    pointersRef.current.delete(event.pointerId);
    releasePointer(event.currentTarget, event.pointerId);
  }

  function finishPinchIfNeeded() {
    const pinch = pinchRef.current;
    if (!pinch) return false;
    const [idA, idB] = pinch.pointerIds;
    if (!pointersRef.current.has(idA) || !pointersRef.current.has(idB)) {
      pinchRef.current = null;
    }
    return true;
  }

  function onPointerUp(event: React.PointerEvent<HTMLCanvasElement>) {
    finishPointer(event);
    if (finishPinchIfNeeded()) {
      dragRef.current = null;
      return;
    }
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag || drag.pointerId !== event.pointerId) return;
    if (!drag.moved && state) {
      const rect = event.currentTarget.getBoundingClientRect();
      const insideCanvas =
        event.clientX >= rect.left &&
        event.clientX <= rect.right &&
        event.clientY >= rect.top &&
        event.clientY <= rect.bottom;
      if (!insideCanvas) return;
      const point = screenToWorld(event.clientX, event.clientY);
      if (point.wx >= 0 && point.wy >= 0 && point.wx < state.width && point.wy < state.height) {
        const target = { x: point.wx, y: point.wy };
        const now = event.timeStamp;
        const last = lastTapRef.current;
        setSelected(target);
        if (last && last.x === target.x && last.y === target.y && now - last.time <= 350) {
          lastTapRef.current = null;
          if (authenticated) requestPaint(target);
        } else {
          lastTapRef.current = { time: now, x: target.x, y: target.y };
        }
      }
    }
  }

  function onPointerCancel(event: React.PointerEvent<HTMLCanvasElement>) {
    lastTapRef.current = null;
    finishPointer(event);
    if (finishPinchIfNeeded()) {
      dragRef.current = null;
      return;
    }
    if (dragRef.current?.pointerId === event.pointerId) {
      dragRef.current = null;
    }
  }

  const brushPixels = useCallback(
    (target: { x: number; y: number }, size = brushSize) => {
      if (!state) return [];
      return brushBlock(target, size, state.width, state.height).cells.map((cell) => ({
        x: cell.x,
        y: cell.y,
        colorHex: color,
      }));
    },
    [brushSize, color, state],
  );

  useEffect(() => {
    const queue = new EdrawPaintQueue({
      send: (requestId, pixels) => edrawApi.paint(requestId, pixels),
      onChange: (snapshot) => setQueueState(snapshot),
      onSuccess: (_batch, result) => {
        const current = stateRef.current;
        if (current) {
          setChunks((existing) =>
            applyEdrawPixelsToChunks(existing, current.chunkSize, result.pixels),
          );
        }
        for (const painted of result.pixels) {
          void queryClient.invalidateQueries({
            queryKey: ["edraw", "pixel", painted.x, painted.y],
          });
        }
        queryClient.setQueryData(["edraw", "energy"], result.energy);
        void queryClient.invalidateQueries({ queryKey: ["edraw", "stats"] });
        void queryClient.invalidateQueries({ queryKey: ["edraw", "ranking"] });
        void queryClient.invalidateQueries({ queryKey: ["edraw", "history"] });
        if ((queueRef.current?.snapshot().pending.length ?? 0) === 0) {
          toastRef.current(
            result.alreadyApplied
              ? "Esses pixels já tinham sido registrados."
              : result.pixels.length === 1
                ? "Pixel pintado no canvas!"
                : `${result.pixels.length} pixels pintados no canvas!`,
            "success",
          );
        }
      },
      onError: (_batch, error) => {
        toastRef.current(
          error instanceof ApiError ? error.message : "Não foi possível pintar o pixel.",
          "error",
        );
      },
    });
    queueRef.current = queue;
    return () => {
      queue.dispose();
      queueRef.current = null;
    };
  }, [queryClient]);

  const undo = useMutation({
    mutationFn: () => edrawApi.undo(),
    onSuccess: (result) => {
      if (state) {
        setChunks((current) => {
          const next = { ...current };
          for (const pixel of result.pixels) {
            const cx = Math.floor(pixel.x / state.chunkSize);
            const cy = Math.floor(pixel.y / state.chunkSize);
            const key = chunkKey(cx, cy);
            const existing = next[key];
            if (!existing) continue;
            const others = existing.pixels.filter((p) => !(p.x === pixel.x && p.y === pixel.y));
            next[key] = { ...existing, pixels: [...others, pixel] };
          }
          return next;
        });
      }
      queryClient.setQueryData(["edraw", "energy"], result.energy);
      void queryClient.invalidateQueries({ queryKey: ["edraw", "stats"] });
      void queryClient.invalidateQueries({ queryKey: ["edraw", "pixel"] });
      void queryClient.invalidateQueries({ queryKey: ["edraw", "ranking"] });
      void queryClient.invalidateQueries({ queryKey: ["edraw", "history"] });
      toast(
        result.pixels.length === 1
          ? "Pintura desfeita: 1 pixel restaurado."
          : `Pintura desfeita: ${result.pixels.length} pixels restaurados.`,
        "success",
      );
    },
    onError: (error) =>
      toast(
        error instanceof ApiError ? error.message : "Não foi possível desfazer a pintura.",
        "error",
      ),
  });

  const energy = energyQuery.data;
  const serverAvailable = energy?.available ?? 0;
  const serverBooster = energy?.boosterPixels ?? 0;
  const serverTotalPixels = serverAvailable + serverBooster;
  const pendingCost = pendingBatches.reduce((total, batch) => total + batch.pixels.length, 0);
  const totalPixels = Math.max(0, serverTotalPixels - pendingCost);
  const commonPixels = Math.max(0, serverAvailable - Math.min(pendingCost, serverAvailable));
  const boosterPixels = Math.max(0, serverBooster - Math.max(0, pendingCost - serverAvailable));
  const pixelsDoPincel =
    selected && state
      ? brushBlock(selected, brushSize, state.width, state.height).cells.length
      : brushSize * brushSize;
  const paintDisabled = !selected || totalPixels < pixelsDoPincel;
  const undoDisabled = undo.isPending || pendingBatches.length > 0;

  const requestPaint = useCallback(
    (target: { x: number; y: number } | null) => {
      if (!authenticated || !state || !target) return;
      if (target.x < 0 || target.y < 0 || target.x >= state.width || target.y >= state.height) {
        toast("Pixel fora do canvas.", "error");
        return;
      }
      const queue = queueRef.current;
      if (!queue) return;
      const pixels = brushBlock(target, brushSize, state.width, state.height).cells.map((cell) => ({
        x: cell.x,
        y: cell.y,
        colorHex: color,
      }));
      if (pixels.length === 0) {
        toast("Pixel fora do canvas.", "error");
        return;
      }
      const available = Math.max(
        0,
        (energyQuery.data?.available ?? 0) +
          (energyQuery.data?.boosterPixels ?? 0) -
          queue.pendingPixelCount(),
      );
      if (available < pixels.length) {
        toast(
          `O pincel ${brushSize}×${brushSize} gasta ${pixels.length} pixels e você tem ${available}.`,
          "error",
        );
        return;
      }
      if (!queue.enqueue(pixels, randomUUID())) {
        toast("Muitas pinturas na fila. Aguarde o envio terminar.", "error");
      }
    },
    [authenticated, brushSize, color, energyQuery.data, state, toast],
  );

  useEffect(() => {
    if (!state) return;
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(target.tagName)) return;
      if (target?.isContentEditable) return;
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (!undoDisabled) undo.mutate();
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) {
        event.preventDefault();
        setSelected((current) => {
          const base = current ?? {
            x: Math.floor(camera.x + viewW / camera.zoom / 2),
            y: Math.floor(camera.y + viewH / camera.zoom / 2),
          };
          const step = event.shiftKey ? 10 : 1;
          const dx = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
          const dy = event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
          return {
            x: Math.max(0, Math.min(state.width - 1, base.x + dx)),
            y: Math.max(0, Math.min(state.height - 1, base.y + dy)),
          };
        });
        return;
      }
      if (event.key === "Enter") {
        if (!selected || paintDisabled || event.repeat) return;
        event.preventDefault();
        requestPaint(selected);
        return;
      }
      if (["1", "2", "3", "4"].includes(event.key)) {
        setBrushSize(Number(event.key));
        return;
      }
      if (event.key.toLowerCase() === "z" && !undoDisabled) {
        undo.mutate();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [
    brushSize,
    camera,
    paintDisabled,
    requestPaint,
    selected,
    state,
    undo,
    undoDisabled,
    viewH,
    viewW,
  ]);

  const colorPicker = (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-medium text-text-strong">Cor</span>

      <input
        type="color"
        value={color}
        onChange={(event) => setColor(event.target.value.toUpperCase())}
        aria-label="Escolher cor"
        className="h-10 w-12 cursor-pointer rounded border border-border-soft bg-transparent sm:h-9 sm:w-11"
      />
      {EDRAW_PALETTE.map((swatch) => (
        <button
          key={swatch}
          type="button"
          aria-label={`Cor ${swatch}`}
          onClick={() => setColor(swatch)}
          className={`h-10 w-10 rounded-full border sm:h-8 sm:w-8 ${
            color === swatch ? "border-text-strong ring-2 ring-primary" : "border-border-soft"
          }`}
          style={{ backgroundColor: swatch }}
        />
      ))}

      <button
        type="button"
        onClick={() => addCustomColor(color)}
        disabled={customColors.includes(color)}
        className="inline-flex h-10 items-center rounded-full border border-border-soft px-3 text-xs font-medium hover:bg-surface-2 disabled:opacity-50 sm:h-8"
      >
        Salvar cor
      </button>

      {customColors.map((swatch) => (
        <span key={swatch} className="relative inline-flex">
          <button
            type="button"
            aria-label={`Cor personalizada ${swatch}`}
            onClick={() => setColor(swatch)}
            className={`h-10 w-10 rounded-full border sm:h-8 sm:w-8 ${
              color === swatch ? "border-text-strong ring-2 ring-primary" : "border-border-soft"
            }`}
            style={{ backgroundColor: swatch }}
          />

          <button
            type="button"
            aria-label={`Remover cor ${swatch}`}
            onClick={() => removeCustomColor(swatch)}
            className="absolute -right-1.5 -top-1.5 grid h-4 w-4 place-items-center rounded-full bg-background text-[10px] font-bold text-text-strong shadow"
          >
            ×
          </button>
        </span>
      ))}
    </div>
  );

  const paintTools = (
    <div className="space-y-2">
      {colorPicker}
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-medium text-text-strong">Pincel</span>
        {[1, 2, 3, 4].map((size) => (
          <button
            key={size}
            type="button"
            aria-pressed={brushSize === size}
            onClick={() => setBrushSize(size)}
            className={`inline-flex h-10 items-center rounded-full border px-3 text-xs font-medium transition sm:h-8 ${
              brushSize === size
                ? "border-primary bg-primary-soft text-primary-text"
                : "border-border-soft hover:bg-surface-2"
            }`}
          >
            {size}×{size}
          </button>
        ))}
        <button
          type="button"
          disabled={!selectedInfo.data}
          onClick={() => selectedInfo.data && setColor(selectedInfo.data.colorHex)}
          className="inline-flex h-10 items-center rounded-full border border-border-soft px-3 text-xs font-medium hover:bg-surface-2 disabled:opacity-50 sm:h-8"
        >
          Conta-gotas
        </button>

        <span className="text-xs text-text-subtle">
          Pincel {brushSize}×{brushSize} = {brushSize * brushSize} pixels por pintura
        </span>
      </div>
    </div>
  );

  const queuePendingCount = pendingBatches.length;
  const undoLabel = undo.isPending
    ? "Desfazendo…"
    : queuePendingCount > 0
      ? "Aguardando envio…"
      : "Desfazer";
  const undoDesktopLabel = undo.isPending
    ? "Desfazendo…"
    : queuePendingCount > 0
      ? "Aguardando envio…"
      : "Desfazer pintura (Ctrl+Z)";
  const syncLabel =
    queueState.status === "retrying"
      ? `Sem conexão: tentando de novo (${queuePendingCount} na fila)…`
      : queuePendingCount > 0
        ? `Enviando ${queuePendingCount} ${queuePendingCount === 1 ? "pintura" : "pinturas"} (${pendingCost} px)…`
        : "Tudo salvo no canvas";
  const syncStatus = (
    <p
      className="flex items-center gap-1.5 text-xs text-text-subtle"
      role="status"
      aria-live="polite"
      data-testid="edraw-sync-status"
      data-status={queueState.status}
      data-pending={queuePendingCount}
    >
      <span
        aria-hidden="true"
        className={cn(
          "inline-block h-2 w-2 rounded-full",
          queuePendingCount === 0
            ? "bg-emerald-500"
            : queueState.status === "retrying"
              ? "bg-amber-500"
              : "bg-primary",
        )}
      />
      {syncLabel}
    </p>
  );

  return (
    <section className="space-y-5" aria-label="Édraw">
      <div className="surface-card space-y-3 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold text-text-strong">Édraw</h2>

            <p className="mt-1 max-w-2xl text-sm text-text-subtle">
              Canvas colaborativo de 3840×2160 pixels. Cada pessoa recebe 1 pixel por hora, mesmo
              offline, até o teto de 50, e pode comprar pixels adicionais com Booster via Pix ou
              faíscas.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-sm">
            <button
              type="button"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-border-soft text-base font-medium hover:bg-surface-2 sm:h-10 sm:w-10"
              onClick={() => zoomBy(1.25)}
              aria-label="Aumentar zoom"
            >
              +
            </button>

            <button
              type="button"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-border-soft text-base font-medium hover:bg-surface-2 sm:h-10 sm:w-10"
              onClick={() => zoomBy(0.8)}
              aria-label="Diminuir zoom"
            >
              −
            </button>

            <button
              type="button"
              className="inline-flex h-11 items-center rounded-full border border-border-soft px-4 text-sm font-medium hover:bg-surface-2 sm:h-10"
              onClick={resetCamera}
            >
              Ver tudo
            </button>

            <button
              type="button"
              className="inline-flex h-11 items-center rounded-full border border-border-soft px-4 text-sm font-medium hover:bg-surface-2 sm:h-10"
              onClick={openCanvasFullscreen}
              aria-label="Abrir canvas em tela cheia"
            >
              Tela cheia
            </button>
          </div>
        </div>

        {stateQuery.isLoading && <p className="text-sm text-text-subtle">Carregando canvas…</p>}
        {stateQuery.isError && (
          <p className="text-sm text-destructive" role="alert">
            Não foi possível carregar o Édraw agora.
          </p>
        )}

        {state && (
          <>
            <div
              ref={canvasShellRef}
              className={cn(
                "overflow-hidden rounded-2xl border border-border-soft bg-white",
                fullscreen &&
                  "fixed inset-0 z-[60] flex h-[100dvh] w-screen flex-col gap-2 rounded-none border-0 bg-background p-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]",
              )}
              role={fullscreen ? "dialog" : undefined}
              aria-modal={fullscreen || undefined}
              aria-label={fullscreen ? "Édraw em tela cheia" : undefined}
            >
              <div
                className={
                  fullscreen
                    ? "flex shrink-0 flex-wrap items-center justify-between gap-2"
                    : "hidden"
                }
              >
                <span className="text-sm font-medium text-text-strong">
                  Édraw · {(camera.zoom * 100).toFixed(0)}%
                  {selected ? ` · pixel (${selected.x}, ${selected.y})` : ""}
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-border-soft text-base font-medium hover:bg-surface-2 sm:h-10 sm:w-10"
                    onClick={() => zoomBy(0.8)}
                    aria-label="Diminuir zoom"
                  >
                    −
                  </button>

                  <button
                    type="button"
                    className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-border-soft text-base font-medium hover:bg-surface-2 sm:h-10 sm:w-10"
                    onClick={() => zoomBy(1.25)}
                    aria-label="Aumentar zoom"
                  >
                    +
                  </button>

                  <button
                    type="button"
                    className="inline-flex h-11 items-center rounded-full border border-border-soft px-4 text-sm font-medium hover:bg-surface-2 sm:h-10"
                    onClick={resetCamera}
                  >
                    Ver tudo
                  </button>

                  <button
                    type="button"
                    className="inline-flex h-10 items-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground"
                    onClick={closeCanvasFullscreen}
                  >
                    Sair
                  </button>
                </div>
              </div>

              <div
                ref={canvasWrapRef}
                className={
                  fullscreen
                    ? "flex min-h-0 flex-1 items-stretch justify-stretch overflow-hidden"
                    : undefined
                }
              >
                <canvas
                  ref={canvasRef}
                  width={viewW}
                  height={viewH}
                  className={cn(
                    "block touch-none select-none",
                    fullscreen ? "h-full w-full" : "w-full",
                  )}
                  style={{
                    aspectRatio: fullscreen ? undefined : "16 / 9",
                    touchAction: "none",
                    cursor: dragRef.current?.moved ? "grabbing" : "crosshair",
                  }}
                  onPointerDown={onPointerDown}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  onPointerCancel={onPointerCancel}
                  onContextMenu={(event) => event.preventDefault()}
                  onWheel={(event) => {
                    event.preventDefault();
                    zoomBy(event.deltaY < 0 ? 1.15 : 0.87);
                  }}
                  aria-label="Canvas colaborativo do Édraw"
                />
              </div>

              <div
                className={
                  fullscreen
                    ? "shrink-0 space-y-2 rounded-2xl border border-border-soft bg-surface-card p-3"
                    : "hidden"
                }
              >
                {paintTools}

                {authenticated ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs text-text-subtle">
                      Pixels disponíveis:{" "}
                      <strong className="text-text-strong">{totalPixels}</strong> ({commonPixels}{" "}
                      comuns + {boosterPixels} de Booster)
                      {selected
                        ? ` · pincel ${brushSize}×${brushSize} em (${selected.x}, ${selected.y}) = ${pixelsDoPincel} px`
                        : " · toque em um pixel"}
                    </span>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={undoDisabled}
                        onClick={() => undo.mutate()}
                        className="inline-flex h-11 items-center rounded-full border border-border-soft px-4 text-sm font-medium hover:bg-surface-2 disabled:opacity-50"
                      >
                        {undoLabel}
                      </button>

                      <button
                        type="button"
                        disabled={paintDisabled}
                        onClick={() => requestPaint(selected)}
                        className="inline-flex h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50"
                      >
                        {`Pintar ${brushSize}×${brushSize} (${pixelsDoPincel} px)`}
                      </button>
                    </div>
                    {syncStatus}
                  </div>
                ) : (
                  <p className="text-sm text-text-subtle">
                    <Link
                      to="/entrar"
                      search={{ tab: "login" }}
                      className="font-medium text-primary underline"
                    >
                      Entre
                    </Link>{" "}
                    para pintar no canvas.
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-text-subtle">
              <span>
                Zoom: {(camera.zoom * 100).toFixed(0)}% · chunks carregados:{" "}
                {Object.keys(chunks).length}
              </span>
              {selected && (
                <span>
                  Pincel {brushSize}×{brushSize} em x={selected.x}, y={selected.y} ·{" "}
                  {pixelsDoPincel} pixel(s) por pintura
                </span>
              )}
            </div>

            <p className="text-xs text-text-subtle">
              Toque em um pixel para selecionar · toque duas vezes (ou clique duplo) para pintar ·
              arraste com um dedo para mover · use dois dedos para ampliar e reduzir · teclado:
              setas selecionam (Shift = 10 px), Enter pinta, 1–4 muda o pincel, Ctrl+Z/Z desfaz.
            </p>

            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
              <div className="space-y-3 rounded-2xl border border-border-soft p-4">
                {paintTools}

                {authenticated ? (
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-center gap-3 text-sm">
                      <span className="font-medium text-text-strong">
                        Total de pixels: {totalPixels}
                      </span>

                      <span className="text-text-subtle">
                        {commonPixels} comuns + {boosterPixels} de Booster
                      </span>
                      {energy?.nextRegenAt && (
                        <span className="text-xs text-text-subtle">
                          Próximo pixel: {dataHora(energy.nextRegenAt)}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={undoDisabled}
                        onClick={() => undo.mutate()}
                        className="inline-flex h-11 items-center rounded-full border border-border-soft px-4 text-sm font-medium hover:bg-surface-2 disabled:opacity-50 sm:h-10"
                      >
                        {undoDesktopLabel}
                      </button>

                      <button
                        type="button"
                        disabled={paintDisabled}
                        onClick={() => requestPaint(selected)}
                        className="inline-flex h-11 items-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50 sm:h-10"
                      >
                        {`Pintar ${brushSize}×${brushSize} (${pixelsDoPincel} px)`}
                      </button>
                    </div>
                    {syncStatus}
                    {!selected && (
                      <p className="text-xs text-text-subtle">
                        Toque em um pixel do canvas para selecionar (arraste para mover). Toque duas
                        vezes para pintar direto; desfazer devolve pixels pintados nos últimos 5
                        minutos.
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-text-subtle">
                    <Link
                      to="/entrar"
                      search={{ tab: "login" }}
                      className="font-medium text-primary underline"
                    >
                      Entre
                    </Link>{" "}
                    para pintar e comprar pixels adicionais.
                  </p>
                )}

                {selected && (
                  <div className="rounded-xl bg-surface-2 p-3 text-xs text-text-subtle">
                    <p className="font-medium text-text-strong">
                      Pixel ({selected.x}, {selected.y})
                    </p>
                    {selectedInfo.isLoading && <p>Consultando autor…</p>}
                    {selectedInfo.data && (
                      <div className="mt-1 space-y-1">
                        <p>
                          Cor: <span className="font-mono">{selectedInfo.data.colorHex}</span> ·{" "}
                          {originLabel(selectedInfo.data.origin)}
                        </p>

                        <p>
                          Autor:{" "}
                          {selectedInfo.data.username ? (
                            <Link
                              to="/perfil/$username"
                              params={{ username: selectedInfo.data.username }}
                              className="text-primary underline"
                            >
                              @{selectedInfo.data.username}
                            </Link>
                          ) : (
                            "ninguém pintou ainda"
                          )}
                        </p>
                        {selectedInfo.data.changedAt && (
                          <p>Última alteração: {dataHora(selectedInfo.data.changedAt)}</p>
                        )}
                        {selectedInfo.data.history.length > 0 && (
                          <ul className="space-y-0.5 pt-1">
                            {selectedInfo.data.history.slice(0, 5).map((entry) => (
                              <li key={entry.id}>
                                {entry.username ? `@${entry.username}` : originLabel(entry.origin)}{" "}
                                pintou <span className="font-mono">{entry.colorHex}</span> em{" "}
                                {dataHora(entry.changedAt)}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <BoosterPanel
                authenticated={authenticated}
                boosters={boostersQuery.data ?? []}
                onRefresh={() => {
                  void queryClient.invalidateQueries({ queryKey: ["edraw", "boosters", "mine"] });
                  void queryClient.invalidateQueries({ queryKey: ["edraw", "energy"] });
                  void queryClient.invalidateQueries({ queryKey: ["edraw", "stats"] });
                }}
              />
            </div>
          </>
        )}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="surface-card space-y-3 p-4">
          <h3 className="text-sm font-semibold uppercase tracking-widest text-text-subtle">
            Eventos e desafios
          </h3>
          {(eventsQuery.data ?? []).map((event) => {
            const progress = Math.min(
              100,
              Math.round((event.paintedPixels / event.targetPixels) * 100),
            );
            return (
              <div key={event.id} className="rounded-xl border border-border-soft p-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-text-strong">{event.title}</span>

                  <span className="text-xs text-text-subtle">{event.state}</span>
                </div>

                <p className="mt-1 text-xs text-text-subtle">{event.description}</p>

                <div className="mt-2 h-2 overflow-hidden rounded-full bg-surface-2">
                  <div className="h-full bg-primary" style={{ width: `${progress}%` }} />
                </div>

                <p className="mt-1 text-xs text-text-subtle">
                  {event.paintedPixels}/{event.targetPixels} pixels · {event.contributors} pessoas
                </p>
              </div>
            );
          })}
        </section>

        <section className="surface-card space-y-3 p-4">
          <h3 className="text-sm font-semibold uppercase tracking-widest text-text-subtle">
            Ranking de participação
          </h3>

          <ol className="space-y-1.5 text-sm">
            {(rankingQuery.data ?? []).slice(0, 10).map((entry) => (
              <li key={entry.userId} className="flex items-center justify-between gap-2">
                <span>
                  {entry.rank}º{" "}
                  <Link
                    to="/perfil/$username"
                    params={{ username: entry.username }}
                    className="font-medium text-primary underline"
                  >
                    @{entry.username}
                  </Link>
                </span>

                <span className="text-xs text-text-subtle">
                  {entry.pixelsPainted} pintados · {entry.pixelsKept} no canvas · {entry.colors}{" "}
                  cores
                </span>
              </li>
            ))}
          </ol>
        </section>

        <section className="surface-card space-y-3 p-4">
          <h3 className="text-sm font-semibold uppercase tracking-widest text-text-subtle">
            Galeria e regiões colaborativas
          </h3>
          {(galleryQuery.data?.highlights ?? []).map((item) => (
            <div key={item.id} className="rounded-xl border border-border-soft p-3 text-sm">
              <p className="font-semibold">{item.title}</p>

              <p className="text-xs text-text-subtle">{item.description}</p>
            </div>
          ))}
          <ul className="space-y-1 text-xs text-text-subtle">
            {(galleryQuery.data?.topRegions ?? []).slice(0, 6).map((region) => (
              <li key={`${region.chunkX},${region.chunkY}`}>
                Região ({region.x}, {region.y}) · {region.pixels} pixels · {region.authors} pessoas
              </li>
            ))}
          </ul>
        </section>

        <section className="surface-card space-y-3 p-4">
          <h3 className="text-sm font-semibold uppercase tracking-widest text-text-subtle">
            Linha do tempo
          </h3>

          <ul className="space-y-1 text-xs text-text-subtle">
            {(timelineQuery.data ?? []).slice(0, 12).map((point) => (
              <li key={point.day}>
                {point.day}: {point.pixels} alterações · {point.contributors} pessoas
              </li>
            ))}
          </ul>
        </section>

        <section className="surface-card space-y-3 p-4">
          <h3 className="text-sm font-semibold uppercase tracking-widest text-text-subtle">
            Últimas alterações
          </h3>

          <ul className="space-y-1 text-xs text-text-subtle">
            {(historyQuery.data ?? []).slice(0, 12).map((entry) => (
              <li key={entry.id}>
                ({entry.x}, {entry.y}) <span className="font-mono">{entry.colorHex}</span> ·{" "}
                {entry.username ? `@${entry.username}` : originLabel(entry.origin)} ·{" "}
                {dataHora(entry.changedAt)}
              </li>
            ))}
          </ul>
        </section>

        {authenticated && statsQuery.data && (
          <section className="surface-card space-y-2 p-4">
            <h3 className="text-sm font-semibold uppercase tracking-widest text-text-subtle">
              Sua participação
            </h3>

            <p className="text-sm text-text-subtle">
              {statsQuery.data.pixelsPainted} pintados · {statsQuery.data.pixelsKept} no canvas ·{" "}
              {statsQuery.data.colors} cores · {statsQuery.data.chunks} regiões · posição{" "}
              {statsQuery.data.rank}º
            </p>

            <div className="flex flex-wrap gap-1.5">
              {statsQuery.data.achievements.map((achievement) => (
                <span
                  key={achievement.code}
                  className="rounded-full bg-surface-2 px-2.5 py-1 text-xs font-medium text-text-strong"
                >
                  {achievement.label}
                </span>
              ))}
            </div>
          </section>
        )}
      </div>
    </section>
  );
}

function BoosterPanel({
  authenticated,
  boosters,
  onRefresh,
}: {
  authenticated: boolean;
  boosters: EdrawBooster[];
  onRefresh: () => void;
}) {
  const { toast } = useToast();
  const upload = useMediaUpload();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [pixBooster, setPixBooster] = useState<EdrawBooster | null>(null);
  const [pixQr, setPixQr] = useState<string | null>(null);
  const [proof, setProof] = useState("");
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [pixels, setPixels] = useState(25);

  const quote = useQuery({
    queryKey: ["edraw", "boosters", "quote", pixels],
    queryFn: () => edrawApi.sparkQuote(pixels),
    enabled: authenticated && Number.isInteger(pixels) && pixels >= 1 && pixels <= 25_000,
  });

  useEffect(() => {
    if (!pixBooster) {
      setPixQr(null);
      return;
    }
    let alive = true;
    void QRCode.toDataURL(pixBooster.pixCopyAndPaste, {
      width: 320,
      margin: 1,
      color: EDRAW_QR_COLORS,
    })
      .then((data) => {
        if (alive) setPixQr(data);
      })
      .catch(() => {
        if (alive) setPixQr(null);
      });
    return () => {
      alive = false;
    };
  }, [pixBooster]);

  const createPix = useMutation({
    mutationFn: edrawApi.createBooster,
    onSuccess: (booster) => {
      setPixBooster(booster);
      setProof("");
      setImageUrl(null);
      setUploadError(null);
      openSupport.reset();
      onRefresh();
    },
    onError: (error) =>
      toast(error instanceof ApiError ? error.message : "Não foi possível gerar o Pix.", "error"),
  });

  async function anexarPrint(file: File) {
    setUploadError(null);
    openSupport.reset();
    try {
      const uploaded = await upload.upload(file, "POST_IMAGE", randomUUID());
      setImageUrl(uploaded.cdnUrl);
    } catch (error) {
      const message =
        error instanceof ApiError && error.message
          ? error.message
          : "Não foi possível enviar o print do comprovante. Tente de novo.";
      setUploadError(message);
      toast(message, "error");
    }
  }

  const openSupport = useMutation({
    mutationFn: () => {
      if (!pixBooster) throw new Error("Gere um Booster primeiro.");
      if (!imageUrl) throw new Error("Anexe o print do comprovante Pix.");
      return edrawApi.openBoosterSupport(pixBooster.id, { proof: proof.trim(), imageUrl });
    },
    onSuccess: (ticket) => {
      toast(
        `Chamado ${ticket.ticketId} aberto no suporte. O time vai conferir o comprovante Pix e liberar os pixels.`,
        "success",
      );
      setPixBooster((current) =>
        current ? { ...current, supportTicketId: ticket.ticketId } : current,
      );
      onRefresh();
    },
    onError: (error) =>
      toast(
        error instanceof ApiError ? error.message : "Não foi possível abrir o chamado.",
        "error",
      ),
  });

  const buySparks = useMutation({
    mutationFn: () => edrawApi.buyWithSparks({ pixels, requestId: randomUUID() }),
    onSuccess: (booster) => {
      toast(`${booster.pixelAmount} pixels adicionados à sua conta do Édraw!`, "success");
      onRefresh();
    },
    onError: (error) =>
      toast(
        error instanceof ApiError ? error.message : "Não foi possível comprar pixels.",
        "error",
      ),
  });

  function updatePixels(next: number) {
    if (!Number.isFinite(next)) return;
    setPixels(Math.max(1, Math.min(25_000, Math.floor(next))));
  }

  if (!authenticated) {
    return (
      <aside className="rounded-2xl border border-border-soft p-4 text-sm text-text-subtle">
        <h3 className="font-semibold text-text-strong">Booster</h3>

        <p className="mt-1">
          Entre para comprar pixels adicionais com Pix (R$ 100 por 50×50) ou com faíscas na mesma
          cotação.
        </p>
      </aside>
    );
  }

  return (
    <aside className="space-y-3 rounded-2xl border border-border-soft p-4">
      <div>
        <h3 className="text-sm font-semibold uppercase tracking-widest text-text-subtle">
          Booster
        </h3>

        <p className="mt-1 text-xs text-text-subtle">
          Um quadrado 50×50 custa R$ 100 e libera 2.500 pixels adicionais na sua conta. O pagamento
          pode ser por Pix ou proporcional em faíscas (sem imagem).
        </p>

        <p className="mt-2 rounded-lg bg-surface-2 p-2 text-xs text-text-subtle">
          A conta é lado × lado: um quadrado <strong className="text-text-strong">5×5</strong> tem{" "}
          <strong className="text-text-strong">25 pixels</strong>;{" "}
          <strong className="text-text-strong">10×10</strong> tem{" "}
          <strong className="text-text-strong">100 pixels</strong>;{" "}
          <strong className="text-text-strong">50×50</strong> tem{" "}
          <strong className="text-text-strong">2.500 pixels</strong>; e{" "}
          <strong className="text-text-strong">100×100</strong> tem{" "}
          <strong className="text-text-strong">10.000 pixels</strong>.
        </p>
      </div>

      <div className="space-y-2 rounded-xl bg-surface-2 p-3">
        <h4 className="text-sm font-medium text-text-strong">Comprar com Pix</h4>

        <button
          type="button"
          disabled={createPix.isPending}
          onClick={() => createPix.mutate()}
          className="inline-flex h-8 items-center rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-50"
        >
          {createPix.isPending ? "Gerando…" : "Gerar Pix de R$ 100"}
        </button>
        {pixBooster && (
          <div className="space-y-2 text-xs text-text-subtle">
            {pixQr && (
              <img
                src={pixQr}
                alt="QR Code Pix do Booster"
                className="h-36 w-36 rounded bg-white p-1"
              />
            )}
            <p className="break-all font-mono text-[10px] text-text-strong">
              {pixBooster.pixCopyAndPaste}
            </p>

            <p>
              Status: <span className="font-medium text-text-strong">{pixBooster.status}</span> ·
              expira em {dataHora(pixBooster.paymentExpiresAt)}
            </p>
            {pixBooster.supportTicketId ? (
              <p>
                Chamado no suporte aberto:{" "}
                <span className="font-mono">{pixBooster.supportTicketId}</span>
              </p>
            ) : (
              <div className="space-y-2 rounded-lg border border-border-soft p-2">
                <p className="font-medium text-text-strong">
                  Envie o print do comprovante Pix ao suporte
                </p>

                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void anexarPrint(file);
                    event.target.value = "";
                  }}
                />

                {imageUrl ? (
                  <div className="relative w-fit">
                    <img
                      src={imageUrl}
                      alt="Print do comprovante Pix do Booster"
                      className="max-h-40 rounded-lg border border-border-soft object-contain"
                    />

                    <button
                      type="button"
                      aria-label="Remover print do comprovante"
                      title="Remover print do comprovante"
                      onClick={() => {
                        setImageUrl(null);
                        openSupport.reset();
                      }}
                      className="absolute -right-1.5 -top-1.5 grid h-6 w-6 place-items-center rounded-full bg-surface-card text-muted-foreground shadow-md transition hover:text-destructive"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={upload.status === "uploading"}
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border-soft px-3 text-xs font-medium disabled:opacity-50"
                  >
                    <Paperclip className="h-3.5 w-3.5" />

                    {upload.status === "uploading"
                      ? "Enviando print…"
                      : "Anexar print do comprovante"}
                  </button>
                )}

                <textarea
                  value={proof}
                  onChange={(event) => {
                    setProof(event.target.value);
                    openSupport.reset();
                  }}
                  maxLength={2000}
                  rows={2}
                  placeholder="Observação (opcional): banco, horário ou detalhe do Pix"
                  aria-label="Observação sobre o comprovante Pix do Booster"
                  className="w-full rounded-lg border border-border-soft bg-surface-card p-2 text-xs text-text-strong"
                />

                {uploadError ? (
                  <p role="alert" className="text-xs text-destructive">
                    {uploadError}
                  </p>
                ) : null}

                <button
                  type="button"
                  disabled={openSupport.isPending || upload.status === "uploading" || !imageUrl}
                  onClick={() => openSupport.mutate()}
                  className="inline-flex h-8 items-center rounded-full border border-border-soft px-3 text-xs font-medium disabled:opacity-50"
                >
                  {openSupport.isPending ? "Abrindo…" : "Enviar comprovante ao suporte"}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="space-y-2 rounded-xl bg-surface-2 p-3">
        <h4 className="text-sm font-medium text-text-strong">Comprar com faíscas</h4>

        <p className="text-xs text-text-subtle">
          Proporcional ao mesmo preço: R$ 100 = 2.500 pixels.
        </p>

        <div className="flex flex-wrap gap-1.5">
          {SQUARE_SHORTCUTS.map((item) => (
            <button
              key={item.pixels}
              type="button"
              onClick={() => setPixels(item.pixels)}
              className={`rounded-full border px-2 py-1 text-[11px] ${
                pixels === item.pixels
                  ? "border-primary bg-primary-soft text-primary-text"
                  : "border-border-soft text-text-subtle"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <label className="block text-xs text-text-subtle">
          Quantidade de pixels
          <input
            type="number"
            min={1}
            max={25000}
            value={pixels}
            onChange={(event) => updatePixels(Number(event.target.value))}
            className="mt-1 h-8 w-full rounded-lg border border-border-soft bg-surface-card px-2 text-sm text-text-strong"
          />
        </label>
        {quote.data && (
          <p className="text-xs text-text-strong">
            Custo: {formatMf(quote.data.costMf)} faíscas ({formatBrl(quote.data.costBrlCents)})
          </p>
        )}
        <button
          type="button"
          disabled={buySparks.isPending || !quote.data}
          onClick={() => buySparks.mutate()}
          className="inline-flex h-8 items-center rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-50"
        >
          {buySparks.isPending ? "Comprando…" : "Comprar pixels com faíscas"}
        </button>
      </div>

      {boosters.length > 0 && (
        <div className="space-y-1 text-xs text-text-subtle">
          <h4 className="font-medium text-text-strong">Meus Boosters</h4>
          {boosters.slice(0, 5).map((booster) => (
            <p key={booster.id}>
              {booster.pixelAmount} px · {booster.method === "SPARKS" ? "faíscas" : "Pix"} ·{" "}
              {booster.status}
              {booster.supportTicketId ? ` · chamado ${booster.supportTicketId}` : ""}
            </p>
          ))}
        </div>
      )}
    </aside>
  );
}
