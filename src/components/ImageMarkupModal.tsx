import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Pencil, RotateCcw, Trash2, Type, Undo2, X } from 'lucide-react';

interface ImageMarkupModalProps {
  imageSrc: string | null;
  isEn?: boolean;
  onCancel: () => void;
  onConfirm: (mergedDataUrl: string) => void;
  onDeleteImage?: () => void;
}

type MarkupTool = 'pen' | 'text';

interface NormalizedPoint {
  x: number; // 0..1 relative to image width
  y: number; // 0..1 relative to image height
}

interface StrokeLayerItem {
  id: string;
  type: 'stroke';
  color: string;
  sizeRatio: number; // stroke width relative to min(width, height)
  points: NormalizedPoint[];
}

interface TextLayerItem {
  id: string;
  type: 'text';
  text: string;
  color: string;
  x: number; // 0..1 relative to image width
  y: number; // 0..1 relative to image height
}

type HistoryAction =
  | { kind: 'add-stroke'; id: string }
  | { kind: 'add-text'; id: string }
  | { kind: 'update-text'; prev: TextLayerItem }
  | { kind: 'delete-text'; prev: TextLayerItem; prevIndex: number };

const MARKUP_COLORS = [
  { id: 'red', hex: '#EF4444', labelTh: 'แดง', labelEn: 'Red' },
  { id: 'yellow', hex: '#FACC15', labelTh: 'เหลือง', labelEn: 'Yellow' },
  { id: 'green', hex: '#22C55E', labelTh: 'เขียว', labelEn: 'Green' },
  { id: 'white', hex: '#FFFFFF', labelTh: 'ขาว', labelEn: 'White' },
] as const;

const PEN_SIZES = [
  { id: 'sm', ratio: 0.006, dotClass: 'w-2 h-2', labelTh: 'เส้นเล็ก', labelEn: 'Thin' },
  { id: 'md', ratio: 0.011, dotClass: 'w-3 h-3', labelTh: 'เส้นกลาง', labelEn: 'Medium' },
  { id: 'lg', ratio: 0.018, dotClass: 'w-4 h-4', labelTh: 'เส้นหนา', labelEn: 'Thick' },
] as const;

const MAX_EXPORT_EDGE = 1080;

function makeLayerId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function clampUnit(value: number, min = 0.06, max = 0.94): number {
  return Math.min(max, Math.max(min, value));
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawStrokeOnContext(
  ctx: CanvasRenderingContext2D,
  stroke: StrokeLayerItem,
  width: number,
  height: number
) {
  if (stroke.points.length === 0) return;
  const minDim = Math.max(1, Math.min(width, height));
  ctx.save();
  ctx.strokeStyle = stroke.color;
  ctx.fillStyle = stroke.color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const lineWidth = Math.max(2.5, minDim * stroke.sizeRatio);
  ctx.lineWidth = lineWidth;

  if (stroke.points.length === 1) {
    const p = stroke.points[0];
    ctx.beginPath();
    ctx.arc(p.x * width, p.y * height, lineWidth / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  ctx.beginPath();
  ctx.moveTo(stroke.points[0].x * width, stroke.points[0].y * height);
  for (let i = 1; i < stroke.points.length - 1; i++) {
    const curr = stroke.points[i];
    const next = stroke.points[i + 1];
    const midX = ((curr.x + next.x) / 2) * width;
    const midY = ((curr.y + next.y) / 2) * height;
    ctx.quadraticCurveTo(curr.x * width, curr.y * height, midX, midY);
  }
  const last = stroke.points[stroke.points.length - 1];
  ctx.lineTo(last.x * width, last.y * height);
  ctx.stroke();
  ctx.restore();
}

function drawTextLayerOnContext(
  ctx: CanvasRenderingContext2D,
  item: TextLayerItem,
  width: number,
  height: number
) {
  const trimmed = item.text.trim();
  if (!trimmed) return;

  const minDim = Math.max(1, Math.min(width, height));
  ctx.save();
  const fontSize = Math.max(16, Math.round(minDim * 0.052));
  ctx.font = `700 ${fontSize}px "IBM Plex Sans Thai", "Noto Sans Thai", "Inter", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const maxTextWidth = width * 0.84;
  const rawLines = trimmed.split(/\r?\n/);
  const lines: string[] = [];

  for (const rawLine of rawLines) {
    if (ctx.measureText(rawLine).width <= maxTextWidth) {
      lines.push(rawLine);
      continue;
    }
    let current = '';
    for (const ch of Array.from(rawLine)) {
      const candidate = current + ch;
      if (current && ctx.measureText(candidate).width > maxTextWidth) {
        lines.push(current);
        current = ch;
      } else {
        current = candidate;
      }
    }
    if (current) lines.push(current);
  }

  const lineHeight = fontSize * 1.28;
  const widest = Math.max(...lines.map((l) => ctx.measureText(l).width), fontSize * 1.2);
  const padX = fontSize * 0.55;
  const padY = fontSize * 0.3;
  const boxW = widest + padX * 2;
  const boxH = lines.length * lineHeight + padY * 2;

  const cx = Math.min(
    Math.max(item.x * width, boxW / 2 + 6),
    Math.max(boxW / 2 + 6, width - boxW / 2 - 6)
  );
  const cy = Math.min(
    Math.max(item.y * height, boxH / 2 + 6),
    Math.max(boxH / 2 + 6, height - boxH / 2 - 6)
  );
  const bx = cx - boxW / 2;
  const by = cy - boxH / 2;

  drawRoundedRectPath(ctx, bx, by, boxW, boxH, fontSize * 0.38);
  ctx.fillStyle = 'rgba(15, 23, 19, 0.76)';
  ctx.fill();

  ctx.fillStyle = item.color;
  const firstLineY = by + padY + lineHeight / 2;
  lines.forEach((line, idx) => {
    ctx.fillText(line, cx, firstLineY + idx * lineHeight);
  });
  ctx.restore();
}

function renderBaseAndStrokes(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  width: number,
  height: number,
  strokes: StrokeLayerItem[],
  activeStroke: StrokeLayerItem | null
) {
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  for (const stroke of strokes) {
    drawStrokeOnContext(ctx, stroke, width, height);
  }
  if (activeStroke) {
    drawStrokeOnContext(ctx, activeStroke, width, height);
  }
}

export const ImageMarkupModal: React.FC<ImageMarkupModalProps> = ({
  imageSrc,
  isEn = false,
  onCancel,
  onConfirm,
  onDeleteImage,
}) => {
  const [tool, setTool] = useState<MarkupTool>('pen');
  const [color, setColor] = useState<string>(MARKUP_COLORS[0].hex);
  const [penSizeRatio, setPenSizeRatio] = useState<number>(PEN_SIZES[1].ratio);

  // Separate layer states + unified history stack for true Undo/Clear
  const [strokes, setStrokes] = useState<StrokeLayerItem[]>([]);
  const [texts, setTexts] = useState<TextLayerItem[]>([]);
  const [history, setHistory] = useState<HistoryAction[]>([]);

  // Active selection / inline text edit state
  const [selectedTextId, setSelectedTextId] = useState<string | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const editSnapshotRef = useRef<TextLayerItem | null>(null);
  const isNewTextEditRef = useRef<boolean>(false);

  const [imageReady, setImageReady] = useState(false);
  const [canvasDims, setCanvasDims] = useState<{ w: number; h: number }>({ w: 1, h: 1 });
  const [displayDims, setDisplayDims] = useState<{ w: number; h: number }>({ w: 0, h: 0 });

  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedImageRef = useRef<HTMLImageElement | null>(null);
  const activeStrokeRef = useRef<StrokeLayerItem | null>(null);
  const isDrawingRef = useRef(false);
  const textInputRef = useRef<HTMLInputElement | null>(null);

  const dragStateRef = useRef<{
    id: string;
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startX: number;
    startY: number;
    moved: boolean;
    snapshot: TextLayerItem;
  } | null>(null);

  // Reset all layers whenever a new image opens
  useEffect(() => {
    if (!imageSrc) {
      loadedImageRef.current = null;
      setImageReady(false);
      return;
    }

    setTool('pen');
    setColor(MARKUP_COLORS[0].hex);
    setPenSizeRatio(PEN_SIZES[1].ratio);
    setStrokes([]);
    setTexts([]);
    setHistory([]);
    setSelectedTextId(null);
    setEditingTextId(null);
    editSnapshotRef.current = null;
    isNewTextEditRef.current = false;
    activeStrokeRef.current = null;
    isDrawingRef.current = false;
    dragStateRef.current = null;
    setImageReady(false);

    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (cancelled) return;
      let w = img.naturalWidth || 800;
      let h = img.naturalHeight || 600;
      const longest = Math.max(w, h);
      if (longest > MAX_EXPORT_EDGE) {
        const scale = MAX_EXPORT_EDGE / longest;
        w = Math.max(1, Math.round(w * scale));
        h = Math.max(1, Math.round(h * scale));
      }
      loadedImageRef.current = img;
      setCanvasDims({ w, h });
      setImageReady(true);
    };
    img.src = imageSrc;

    return () => {
      cancelled = true;
    };
  }, [imageSrc]);

  // Fit canvas cleanly inside viewport stage while preserving aspect ratio
  useEffect(() => {
    if (!imageReady || !stageRef.current) return;
    const updateFit = () => {
      const stage = stageRef.current;
      if (!stage) return;
      const availW = Math.max(120, stage.clientWidth - 16);
      const availH = Math.max(120, stage.clientHeight - 16);
      const scale = Math.min(availW / canvasDims.w, availH / canvasDims.h, 1.5);
      setDisplayDims({
        w: Math.max(1, Math.floor(canvasDims.w * scale)),
        h: Math.max(1, Math.floor(canvasDims.h * scale)),
      });
    };

    updateFit();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateFit) : null;
    ro?.observe(stageRef.current);
    window.addEventListener('resize', updateFit);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', updateFit);
    };
  }, [imageReady, canvasDims.w, canvasDims.h]);

  // Render background image + pen strokes onto canvas whenever strokes change
  const redrawCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const img = loadedImageRef.current;
    if (!canvas || !img || !imageReady) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    renderBaseAndStrokes(
      ctx,
      img,
      canvasDims.w,
      canvasDims.h,
      strokes,
      activeStrokeRef.current
    );
  }, [canvasDims.h, canvasDims.w, imageReady, strokes]);

  useEffect(() => {
    redrawCanvas();
  }, [redrawCanvas]);

  // Focus inline text input whenever editingTextId opens
  useEffect(() => {
    if (editingTextId) {
      requestAnimationFrame(() => textInputRef.current?.focus());
    }
  }, [editingTextId]);

  if (!imageSrc) return null;

  const editingTextItem = editingTextId
    ? texts.find((t) => t.id === editingTextId) || null
    : null;

  const finishEditingText = (keepSelection = false) => {
    if (!editingTextId) return;
    const targetId = editingTextId;
    const current = texts.find((t) => t.id === targetId);
    const snapshot = editSnapshotRef.current;
    const wasNew = isNewTextEditRef.current;

    if (current && !current.text.trim()) {
      // Remove empty placeholder text box cleanly
      setTexts((prev) => prev.filter((t) => t.id !== targetId));
      setHistory((prev) => {
        if (wasNew) {
          return prev.filter((a) => !(a.kind === 'add-text' && a.id === targetId));
        }
        return prev;
      });
      setSelectedTextId((prev) => (prev === targetId ? null : prev));
    } else if (current && !wasNew && snapshot) {
      // Record text/color update in undo history if anything changed
      if (snapshot.text !== current.text || snapshot.color !== current.color) {
        setHistory((prev) => [...prev, { kind: 'update-text', prev: snapshot }]);
      }
      if (!keepSelection) {
        setSelectedTextId(null);
      }
    } else if (!keepSelection) {
      setSelectedTextId(null);
    }

    editSnapshotRef.current = null;
    isNewTextEditRef.current = false;
    setEditingTextId(null);
  };

  const getNormalizedCoords = (e: React.PointerEvent<HTMLCanvasElement>): NormalizedPoint => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0.5, y: 0.5 };
    const rect = canvas.getBoundingClientRect();
    const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / Math.max(1, rect.height)));
    return { x, y };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!imageReady) return;
    e.preventDefault();
    const pt = getNormalizedCoords(e);

    if (tool === 'text') {
      // If a brand-new empty text box is currently open, relocate it to the newly tapped point
      if (editingTextId && isNewTextEditRef.current) {
        const active = texts.find((t) => t.id === editingTextId);
        if (active && !active.text.trim()) {
          setTexts((prev) =>
            prev.map((t) =>
              t.id === editingTextId
                ? { ...t, x: clampUnit(pt.x), y: clampUnit(pt.y) }
                : t
            )
          );
          return;
        }
      }

      if (editingTextId) {
        finishEditingText(false);
        return;
      }

      if (selectedTextId) {
        setSelectedTextId(null);
      }

      const newId = makeLayerId('txt');
      const newItem: TextLayerItem = {
        id: newId,
        type: 'text',
        text: '',
        color,
        x: clampUnit(pt.x),
        y: clampUnit(pt.y),
      };
      setTexts((prev) => [...prev, newItem]);
      setHistory((prev) => [...prev, { kind: 'add-text', id: newId }]);
      setSelectedTextId(newId);
      editSnapshotRef.current = null;
      isNewTextEditRef.current = true;
      setEditingTextId(newId);
      return;
    }

    // Pen mode: finish any active text edit & clear text selection before drawing
    if (editingTextId) {
      finishEditingText(false);
    } else if (selectedTextId) {
      setSelectedTextId(null);
    }

    isDrawingRef.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Optional pointer capture
    }
    activeStrokeRef.current = {
      id: makeLayerId('stk'),
      type: 'stroke',
      color,
      sizeRatio: penSizeRatio,
      points: [pt],
    };
    redrawCanvas();
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    e.preventDefault();
    const pt = getNormalizedCoords(e);
    const pts = activeStrokeRef.current.points;
    const prev = pts[pts.length - 1];
    const dx = pt.x - prev.x;
    const dy = pt.y - prev.y;
    if (dx * dx + dy * dy < 0.000004) return;
    pts.push(pt);
    redrawCanvas();
  };

  const finishCanvasStroke = () => {
    if (!isDrawingRef.current || !activeStrokeRef.current) return;
    const finished = activeStrokeRef.current;
    activeStrokeRef.current = null;
    isDrawingRef.current = false;
    setStrokes((prev) => [...prev, finished]);
    setHistory((prev) => [...prev, { kind: 'add-stroke', id: finished.id }]);
  };

  // Draggable & Tappable Text Layer Pointer Handlers
  const handleTextPointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    item: TextLayerItem
  ) => {
    e.stopPropagation();
    if (editingTextId && editingTextId !== item.id) {
      finishEditingText(false);
    }
    setSelectedTextId(item.id);
    setColor(item.color);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Optional pointer capture
    }
    dragStateRef.current = {
      id: item.id,
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: item.x,
      startY: item.y,
      moved: false,
      snapshot: { ...item },
    };
  };

  const handleTextPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    const dxPx = e.clientX - drag.startClientX;
    const dyPx = e.clientY - drag.startClientY;
    if (!drag.moved && Math.hypot(dxPx, dyPx) > 5) {
      drag.moved = true;
    }
    if (!drag.moved) return;

    const w = Math.max(1, displayDims.w);
    const h = Math.max(1, displayDims.h);
    const nextX = clampUnit(drag.startX + dxPx / w);
    const nextY = clampUnit(drag.startY + dyPx / h);

    setTexts((prev) =>
      prev.map((t) => (t.id === drag.id ? { ...t, x: nextX, y: nextY } : t))
    );
  };

  const handleTextPointerUp = (
    e: React.PointerEvent<HTMLDivElement>,
    item: TextLayerItem
  ) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;
    e.stopPropagation();
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Optional pointer capture release
    }
    dragStateRef.current = null;

    if (drag.moved) {
      setHistory((prev) => [...prev, { kind: 'update-text', prev: drag.snapshot }]);
    } else {
      // Tap on existing text box → open inline editor to edit words or change color
      setSelectedTextId(item.id);
      setColor(item.color);
      if (editingTextId !== item.id) {
        editSnapshotRef.current = { ...item };
        isNewTextEditRef.current = false;
        setEditingTextId(item.id);
      }
    }
  };

  const handleDeleteTextItem = (targetId: string) => {
    const idx = texts.findIndex((t) => t.id === targetId);
    if (idx === -1) return;
    const target = texts[idx];
    const wasNewEmpty = editingTextId === targetId && isNewTextEditRef.current && !target.text.trim();

    setTexts((prev) => prev.filter((t) => t.id !== targetId));
    setHistory((prev) => {
      if (wasNewEmpty) {
        return prev.filter((a) => !(a.kind === 'add-text' && a.id === targetId));
      }
      return [...prev, { kind: 'delete-text', prev: target, prevIndex: idx }];
    });
    if (selectedTextId === targetId) setSelectedTextId(null);
    if (editingTextId === targetId) {
      editSnapshotRef.current = null;
      isNewTextEditRef.current = false;
      setEditingTextId(null);
    }
  };

  const handleSelectColor = (hex: string) => {
    setColor(hex);
    // Live-update color of currently selected/editing text box
    const activeId = editingTextId || selectedTextId;
    if (!activeId) return;
    const current = texts.find((t) => t.id === activeId);
    if (!current || current.color === hex) return;

    // If not currently inside an inline text edit session (which snapshots on finish), push undo step now
    if (editingTextId !== activeId) {
      setHistory((prev) => [...prev, { kind: 'update-text', prev: { ...current } }]);
    }
    setTexts((prev) =>
      prev.map((t) => (t.id === activeId ? { ...t, color: hex } : t))
    );
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const lastAction = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));

    if (lastAction.kind === 'add-stroke') {
      setStrokes((prev) => prev.filter((s) => s.id !== lastAction.id));
    } else if (lastAction.kind === 'add-text') {
      setTexts((prev) => prev.filter((t) => t.id !== lastAction.id));
      if (selectedTextId === lastAction.id) setSelectedTextId(null);
      if (editingTextId === lastAction.id) {
        editSnapshotRef.current = null;
        isNewTextEditRef.current = false;
        setEditingTextId(null);
      }
    } else if (lastAction.kind === 'update-text') {
      setTexts((prev) =>
        prev.map((t) => (t.id === lastAction.prev.id ? lastAction.prev : t))
      );
    } else if (lastAction.kind === 'delete-text') {
      setTexts((prev) => {
        const next = [...prev];
        const insertAt = Math.min(lastAction.prevIndex, next.length);
        next.splice(insertAt, 0, lastAction.prev);
        return next;
      });
    }
  };

  const handleClearAll = () => {
    activeStrokeRef.current = null;
    isDrawingRef.current = false;
    dragStateRef.current = null;
    editSnapshotRef.current = null;
    isNewTextEditRef.current = false;
    setSelectedTextId(null);
    setEditingTextId(null);
    setStrokes([]);
    setTexts([]);
    setHistory([]);
  };

  const handleDone = () => {
    const img = loadedImageRef.current;
    if (!img || !imageReady) {
      onCancel();
      return;
    }

    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = canvasDims.w;
    exportCanvas.height = canvasDims.h;
    const ctx = exportCanvas.getContext('2d');
    if (!ctx) {
      onCancel();
      return;
    }

    // Flatten background photo + all strokes + all non-empty text layers on Save
    renderBaseAndStrokes(ctx, img, canvasDims.w, canvasDims.h, strokes, null);
    for (const item of texts) {
      if (item.text.trim()) {
        drawTextLayerOnContext(ctx, item, canvasDims.w, canvasDims.h);
      }
    }

    const mergedDataUrl = exportCanvas.toDataURL('image/jpeg', 0.85);
    onConfirm(mergedDataUrl);
  };

  const canUndo = history.length > 0;
  const canClear = strokes.length > 0 || texts.length > 0;
  const overlayMinDim = Math.max(1, Math.min(displayDims.w, displayDims.h));
  const overlayFontPx = Math.max(13, Math.round(overlayMinDim * 0.052));

  const modalContent = (
    <div
      className="fixed inset-0 z-[80] bg-[#0B0F0D] text-white flex flex-col select-none"
      role="dialog"
      aria-modal="true"
      aria-label={isEn ? 'Markup image' : 'วาดและเขียนทับบนรูปภาพ'}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Top Action Bar */}
      <header className="shrink-0 w-full border-b border-white/10 bg-[#111714]/95 pt-safe-header">
        <div className="max-w-3xl mx-auto px-3 sm:px-5 h-14 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[36px] px-2 rounded-xl text-xs font-medium text-white/80 hover:text-white hover:bg-white/10 inline-flex items-center gap-1 shrink-0 transition-colors"
          >
            <X className="w-4 h-4 shrink-0" />
            <span>{isEn ? 'Cancel' : 'ยกเลิก'}</span>
          </button>

          <span className="text-xs font-semibold text-white/90 text-center whitespace-nowrap">
            {isEn ? 'Draw or Tap Text' : 'วาดหรือแตะข้อความ'}
          </span>

          <div className="flex items-center gap-1 shrink-0">
            {onDeleteImage && (
              <button
                type="button"
                onClick={onDeleteImage}
                title={isEn ? 'Remove image' : 'ลบรูปนี้'}
                aria-label={isEn ? 'Remove image' : 'ลบรูปนี้'}
                className="min-w-[34px] min-h-[34px] rounded-xl text-rose-400 hover:bg-rose-500/15 flex items-center justify-center transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={handleDone}
              disabled={!imageReady}
              className="min-h-[36px] px-3 rounded-xl bg-[#2F6B4F] hover:bg-[#38805E] text-white text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-40 whitespace-nowrap transition-colors"
            >
              <Check className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? 'Done' : 'เสร็จสิ้น'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Canvas Stage + Draggable Text Overlay */}
      <div
        ref={stageRef}
        className="flex-1 min-h-0 w-full flex items-center justify-center p-2 sm:p-4 overflow-hidden relative"
      >
        {imageReady ? (
          <div
            style={{
              width: displayDims.w > 0 ? `${displayDims.w}px` : undefined,
              height: displayDims.h > 0 ? `${displayDims.h}px` : undefined,
            }}
            className="relative rounded-xl shadow-2xl border border-white/12 shrink-0"
          >
            {/* Base Photo + Pen Strokes Layer */}
            <canvas
              ref={canvasRef}
              width={canvasDims.w}
              height={canvasDims.h}
              onPointerDown={handleCanvasPointerDown}
              onPointerMove={handleCanvasPointerMove}
              onPointerUp={finishCanvasStroke}
              onPointerCancel={finishCanvasStroke}
              style={{ touchAction: 'none' }}
              className={`w-full h-full block rounded-xl touch-none ${
                tool === 'pen' ? 'cursor-crosshair' : 'cursor-text'
              }`}
            />

            {/* Interactive Draggable / Editable / Deletable Text Layer */}
            <div className="absolute inset-0 pointer-events-none">
              {texts.map((item) => {
                const isSelected = selectedTextId === item.id || editingTextId === item.id;
                const displayStr = item.text.trim() ? item.text : 'Aa';
                return (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    aria-label={
                      item.text.trim()
                        ? `${isEn ? 'Edit or drag text' : 'แตะแก้ไขหรือลากย้าย'}: ${item.text}`
                        : isEn
                        ? 'New text label'
                        : 'กล่องข้อความใหม่'
                    }
                    onPointerDown={(e) => handleTextPointerDown(e, item)}
                    onPointerMove={handleTextPointerMove}
                    onPointerUp={(e) => handleTextPointerUp(e, item)}
                    onPointerCancel={(e) => handleTextPointerUp(e, item)}
                    style={{
                      left: `${item.x * 100}%`,
                      top: `${item.y * 100}%`,
                      transform: 'translate(-50%, -50%)',
                      fontSize: `${overlayFontPx}px`,
                      lineHeight: 1.28,
                      color: item.text.trim() ? item.color : 'rgba(255,255,255,0.55)',
                      touchAction: 'none',
                    }}
                    className={`pointer-events-auto absolute max-w-[86%] px-2.5 py-1 rounded-lg font-bold text-center break-words whitespace-pre-wrap bg-[#0F1713]/78 cursor-grab active:cursor-grabbing touch-none transition-shadow ${
                      isSelected
                        ? 'ring-2 ring-dashed ring-white/90 shadow-lg'
                        : 'hover:ring-1 hover:ring-white/45'
                    }`}
                  >
                    <span>{displayStr}</span>

                    {isSelected && (
                      <button
                        type="button"
                        aria-label={isEn ? 'Delete text' : 'ลบข้อความนี้'}
                        title={isEn ? 'Delete text' : 'ลบข้อความนี้'}
                        onPointerDown={(e) => e.stopPropagation()}
                        onPointerUp={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteTextItem(item.id);
                        }}
                        className="absolute -top-2.5 -right-2.5 w-6 h-6 rounded-full bg-rose-500 hover:bg-rose-600 text-white border border-white/80 shadow-md flex items-center justify-center"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="text-xs text-white/60">
            {isEn ? 'Loading image...' : 'กำลังโหลดรูปภาพ...'}
          </div>
        )}
      </div>

      {/* Inline Text Composer Bar (keeps text box above mobile keyboard while showing live layer on photo) */}
      {editingTextItem && (
        <div className="shrink-0 w-full bg-[#17201B] border-t border-white/12 px-2.5 py-2">
          <div className="max-w-xl mx-auto flex items-center gap-1.5">
            <input
              ref={textInputRef}
              type="text"
              value={editingTextItem.text}
              onChange={(e) => {
                const nextVal = e.target.value;
                setTexts((prev) =>
                  prev.map((t) =>
                    t.id === editingTextItem.id ? { ...t, text: nextVal } : t
                  )
                );
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  finishEditingText(true);
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  finishEditingText(false);
                }
              }}
              maxLength={80}
              placeholder={
                isEn
                  ? 'Type text (drag box on photo to move)...'
                  : 'พิมพ์ข้อความ (ลากกล่องบนรูปเพื่อย้าย)...'
              }
              className="flex-1 min-w-0 h-9 rounded-xl bg-black/40 border border-white/18 px-3 text-sm text-white placeholder:text-white/45 outline-none focus:border-[#7AC49D]"
            />
            <button
              type="button"
              onClick={() => handleDeleteTextItem(editingTextItem.id)}
              title={isEn ? 'Delete text' : 'ลบข้อความ'}
              aria-label={isEn ? 'Delete text' : 'ลบข้อความ'}
              className="h-9 w-9 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 text-rose-300 flex items-center justify-center shrink-0"
            >
              <Trash2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => finishEditingText(true)}
              className="h-9 px-3 rounded-xl bg-[#2F6B4F] hover:bg-[#38805E] text-white text-xs font-semibold whitespace-nowrap shrink-0"
            >
              {isEn ? 'Apply' : 'ตกลง'}
            </button>
          </div>
        </div>
      )}

      {/* Bottom Compact Tools Bar */}
      <footer className="shrink-0 w-full bg-[#121815]/95 border-t border-white/10 pb-safe">
        <div className="max-w-xl mx-auto px-2.5 py-2 space-y-2">
          {/* Row 1: 4 Colors (Red, Yellow, Green, White) + Stroke Thickness (when Pen active) */}
          <div className="flex items-center justify-between gap-2 px-0.5">
            <div className="flex items-center gap-2.5">
              {MARKUP_COLORS.map((c) => {
                const selected = color === c.hex;
                return (
                  <button
                    key={c.id}
                    type="button"
                    title={isEn ? c.labelEn : c.labelTh}
                    aria-label={isEn ? c.labelEn : c.labelTh}
                    aria-pressed={selected}
                    onClick={() => handleSelectColor(c.hex)}
                    className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform active:scale-95 ${
                      selected
                        ? 'ring-2 ring-white ring-offset-2 ring-offset-[#121815] scale-105'
                        : 'opacity-85 hover:opacity-100'
                    }`}
                  >
                    <span
                      className="w-5 h-5 rounded-full border border-white/25 block"
                      style={{ backgroundColor: c.hex }}
                    />
                  </button>
                );
              })}
            </div>

            {tool === 'pen' && (
              <div className="flex items-center gap-1 bg-white/6 rounded-xl p-1">
                {PEN_SIZES.map((s) => {
                  const active = penSizeRatio === s.ratio;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      title={isEn ? s.labelEn : s.labelTh}
                      aria-label={isEn ? s.labelEn : s.labelTh}
                      aria-pressed={active}
                      onClick={() => setPenSizeRatio(s.ratio)}
                      className={`w-7 h-7 rounded-lg flex items-center justify-center transition-colors ${
                        active ? 'bg-white/20' : 'hover:bg-white/10'
                      }`}
                    >
                      <span
                        className={`${s.dotClass} rounded-full block`}
                        style={{ backgroundColor: color }}
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Row 2: Compact 4-Button Bar (Pen | Text | Undo | Clear All) */}
          <div className="flex items-center justify-between gap-1.5">
            <button
              type="button"
              onClick={() => {
                if (editingTextId) finishEditingText(false);
                setTool('pen');
              }}
              aria-pressed={tool === 'pen'}
              className={`flex-auto min-h-[38px] px-2 sm:px-2.5 rounded-xl text-[11px] sm:text-xs font-medium flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                tool === 'pen'
                  ? 'bg-[#2F6B4F] text-white shadow-xs'
                  : 'bg-white/8 text-white/80 hover:bg-white/14'
              }`}
            >
              <Pencil className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? 'Pen' : 'ปากกา'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setTool('text');
              }}
              aria-pressed={tool === 'text'}
              className={`flex-auto min-h-[38px] px-2 sm:px-2.5 rounded-xl text-[11px] sm:text-xs font-medium flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                tool === 'text'
                  ? 'bg-[#2F6B4F] text-white shadow-xs'
                  : 'bg-white/8 text-white/80 hover:bg-white/14'
              }`}
            >
              <Type className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? 'Text' : 'ข้อความ'}</span>
            </button>

            <button
              type="button"
              onClick={handleUndo}
              disabled={!canUndo}
              className="flex-auto min-h-[38px] px-2 sm:px-2.5 rounded-xl text-[11px] sm:text-xs font-medium bg-white/8 text-white/85 hover:bg-white/14 disabled:opacity-35 flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
            >
              <Undo2 className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? 'Undo' : 'ย้อนกลับ'}</span>
            </button>

            <button
              type="button"
              onClick={handleClearAll}
              disabled={!canClear}
              className="flex-auto min-h-[38px] px-2 sm:px-2.5 rounded-xl text-[11px] sm:text-xs font-medium bg-white/8 text-white/85 hover:bg-rose-500/20 hover:text-rose-200 disabled:opacity-35 flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5 shrink-0" />
              <span>{isEn ? 'Clear' : 'ล้างทั้งหมด'}</span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalContent, document.body);
  }
  return modalContent;
};
