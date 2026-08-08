/**
 * canvas-vector-outline.js
 *
 * Extrae una aproximación vectorial rápida de la silueta exterior de un canvas.
 *
 * - Sin dependencias.
 * - Pensado para velocidad.
 * - SVG/PNG/JPG/WebP funcionan igual una vez pintados en un canvas.
 * - Devuelve puntos en coordenadas del canvas original.
 * - Solo utiliza segmentos rectos.
 *
 * API:
 *
 *   getCanvasOutline(canvas, options?)
 *   outlineToSvg(outline, options?)
 *   outlineToSvgPath(outline, options?)
 *   drawOutlineOnCanvas(ctx, outline, options?)
 */

const DEFAULT_OPTIONS = {
  /**
   * Resolución máxima interna.
   *
   * 48  = muy rápido / muy aproximado
   * 96  = recomendado
   * 192 = más detalle
   */
  maxSize: 96,

  /**
   * Para imágenes con transparencia.
   */
  alphaThreshold: 32,

  /**
   * Para imágenes totalmente opacas.
   */
  luminanceThreshold: 128,

  /**
   * "auto" | "alpha" | "luminance"
   */
  mode: "auto",

  /**
   * false:
   *   colores oscuros = objeto
   *
   * true:
   *   colores claros = objeto
   */
  invertLuminance: false,

  /**
   * Simplificación Ramer-Douglas-Peucker.
   *
   * Se mide sobre el pequeño canvas interno.
   *
   * 0 = sin simplificar
   * 1 = bastante detalle
   * 2 = recomendado
   * 3-5 = formas muy simplificadas
   */
  simplifyTolerance: 2,

  /**
   * Ignorar contornos extremadamente pequeños.
   */
  minContourArea: 1,
};

/* ==========================================================================
   PUBLIC API
   ========================================================================== */

/**
 * Obtiene la silueta exterior principal de un canvas.
 *
 * @param {HTMLCanvasElement|OffscreenCanvas} canvas
 * @param {Object} options
 *
 * @returns {{
 *   points: Array<{x:number,y:number}>,
 *   closed: boolean,
 *   width: number,
 *   height: number,
 *   analysisWidth: number,
 *   analysisHeight: number,
 *   mode: string
 * }}
 */
export function getCanvasOutline(canvas, options = {}) {
  assertCanvasLike(canvas);

  const opts = {
    ...DEFAULT_OPTIONS,
    ...options,
  };

  const sourceWidth = Number(canvas.width) || 0;
  const sourceHeight = Number(canvas.height) || 0;

  const emptyResult = {
    points: [],
    closed: false,

    width: sourceWidth,
    height: sourceHeight,

    analysisWidth: 0,
    analysisHeight: 0,

    mode: opts.mode,
  };

  if (sourceWidth <= 0 || sourceHeight <= 0) {
    return emptyResult;
  }

  /*
   * Calculamos el pequeño canvas interno.
   */

  const analysisSize = calculateAnalysisSize(
    sourceWidth,
    sourceHeight,
    opts.maxSize,
  );

  const analysisWidth = analysisSize.width;
  const analysisHeight = analysisSize.height;

  const analysisCanvas = createCanvas(analysisWidth, analysisHeight);

  const ctx = analysisCanvas.getContext("2d", {
    willReadFrequently: true,
  });

  if (!ctx) {
    throw new Error("No se pudo obtener un contexto 2D.");
  }

  ctx.clearRect(0, 0, analysisWidth, analysisHeight);

  /*
   * El navegador hace el resize.
   */

  ctx.drawImage(
    canvas,

    0,
    0,
    sourceWidth,
    sourceHeight,

    0,
    0,
    analysisWidth,
    analysisHeight,
  );

  /*
   * Leer los píxeles del pequeño canvas.
   */

  const imageData = ctx.getImageData(0, 0, analysisWidth, analysisHeight);

  /*
   * Decidir automáticamente si utilizar
   * alpha o luminancia.
   */

  const selectedMode = resolveMaskMode(imageData.data, opts.mode);

  /*
   * Crear máscara binaria.
   *
   * 0 = fondo
   * 1 = imagen
   */

  const mask = createBinaryMask(
    imageData.data,
    analysisWidth,
    analysisHeight,
    selectedMode,
    opts,
  );

  if (!hasAnyFilledPixel(mask)) {
    return {
      ...emptyResult,

      analysisWidth,
      analysisHeight,

      mode: selectedMode,
    };
  }

  /*
   * Extraer todos los bordes de los píxeles
   * que estén en contacto con el fondo.
   *
   * Esto es conceptualmente parecido a Marching Squares,
   * pero más sencillo.
   *
   * Para nuestro objetivo tiene algunas ventajas:
   *
   * - muy rápido
   * - muy poco código
   * - contornos cerrados
   * - únicamente líneas rectas
   */

  const contours = traceMaskContours(mask, analysisWidth, analysisHeight);

  if (!contours.length) {
    return {
      ...emptyResult,

      analysisWidth,
      analysisHeight,

      mode: selectedMode,
    };
  }

  /*
   * Escoger el contorno con mayor superficie.
   *
   * Así normalmente ignoramos:
   *
   * - ruido
   * - agujeros
   * - pequeños elementos separados
   */

  let contour = getLargestContour(contours, opts.minContourArea);

  if (!contour || contour.length < 3) {
    return {
      ...emptyResult,

      analysisWidth,
      analysisHeight,

      mode: selectedMode,
    };
  }

  /*
   * Primero eliminamos puntos que están exactamente
   * en la misma línea.
   */

  contour = removeCollinearPoints(contour);

  /*
   * Simplificación RDP.
   */

  if (opts.simplifyTolerance > 0 && contour.length > 3) {
    contour = simplifyClosedPolygonRDP(contour, opts.simplifyTolerance);
  }

  /*
   * Volver a eliminar puntos colineales
   * después de simplificar.
   */

  contour = removeCollinearPoints(contour);

  /*
   * Escalar las coordenadas de vuelta
   * al tamaño real del canvas original.
   */

  const scaleX = sourceWidth / analysisWidth;

  const scaleY = sourceHeight / analysisHeight;

  const points = contour.map((point) => ({
    x: point.x * scaleX,
    y: point.y * scaleY,
  }));

  return {
    points,

    closed: points.length >= 3,

    width: sourceWidth,
    height: sourceHeight,

    analysisWidth,
    analysisHeight,

    mode: selectedMode,
  };
}

/**
 * Convierte el resultado a SVG.
 */
export function outlineToSvg(outline, options = {}) {
  const {
    stroke = "black",
    strokeWidth = 1,
    fill = "none",
    precision = 2,
  } = options;

  const width = Number(outline?.width) || 0;

  const height = Number(outline?.height) || 0;

  const points = Array.isArray(outline?.points) ? outline.points : [];

  const svgPoints = points
    .map(
      (p) => `${formatNumber(p.x, precision)},${formatNumber(p.y, precision)}`,
    )
    .join(" ");

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${formatNumber(width, precision)} ${formatNumber(height, precision)}">`,

    `  <polygon points="${svgPoints}" fill="${escapeXml(fill)}" stroke="${escapeXml(stroke)}" stroke-width="${formatNumber(strokeWidth, precision)}" />`,

    `</svg>`,
  ].join("\n");
}

/**
 * Devuelve solamente un path SVG.
 *
 * Únicamente utiliza:
 *
 * M
 * L
 * Z
 *
 * No genera curvas.
 */
export function outlineToSvgPath(outline, options = {}) {
  const { precision = 2 } = options;

  const points = Array.isArray(outline?.points) ? outline.points : [];

  if (!points.length) {
    return "";
  }

  let path = `M ${formatNumber(points[0].x, precision)} ${formatNumber(
    points[0].y,
    precision,
  )}`;

  for (let i = 1; i < points.length; i++) {
    path += ` L ${formatNumber(points[i].x, precision)} ${formatNumber(
      points[i].y,
      precision,
    )}`;
  }

  if (outline.closed !== false && points.length >= 3) {
    path += " Z";
  }

  return path;
}

/**
 * Dibuja el borde sobre otro canvas.
 */
export function drawOutlineOnCanvas(ctx, outline, options = {}) {
  if (!ctx) {
    throw new TypeError("ctx es obligatorio.");
  }

  const points = Array.isArray(outline?.points) ? outline.points : [];

  if (points.length < 2) {
    return;
  }

  const { strokeStyle = "#000", fillStyle = null, lineWidth = 1 } = options;

  ctx.save();

  ctx.beginPath();

  ctx.moveTo(points[0].x, points[0].y);

  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y);
  }

  if (outline.closed !== false && points.length >= 3) {
    ctx.closePath();
  }

  if (fillStyle != null) {
    ctx.fillStyle = fillStyle;

    ctx.fill();
  }

  ctx.strokeStyle = strokeStyle;

  ctx.lineWidth = lineWidth;

  ctx.stroke();

  ctx.restore();
}

/* ==========================================================================
   INTERNAL
   ========================================================================== */

function assertCanvasLike(canvas) {
  if (
    !canvas ||
    typeof canvas.width !== "number" ||
    typeof canvas.height !== "number" ||
    typeof canvas.getContext !== "function"
  ) {
    throw new TypeError(
      "getCanvasOutline() espera un HTMLCanvasElement u OffscreenCanvas.",
    );
  }
}

/**
 * Mantiene aspect ratio.
 */
function calculateAnalysisSize(width, height, maxSize) {
  const safeMax = Math.max(
    2,
    Math.floor(Number(maxSize) || DEFAULT_OPTIONS.maxSize),
  );

  /*
   * Si ya es pequeño, no aumentarlo.
   */

  if (width <= safeMax && height <= safeMax) {
    return {
      width: Math.max(1, Math.round(width)),

      height: Math.max(1, Math.round(height)),
    };
  }

  const scale = safeMax / Math.max(width, height);

  return {
    width: Math.max(1, Math.round(width * scale)),

    height: Math.max(1, Math.round(height * scale)),
  };
}

/**
 * Crear Canvas u OffscreenCanvas.
 */
function createCanvas(width, height) {
  if (typeof OffscreenCanvas !== "undefined") {
    return new OffscreenCanvas(width, height);
  }

  if (typeof document !== "undefined" && document.createElement) {
    const canvas = document.createElement("canvas");

    canvas.width = width;

    canvas.height = height;

    return canvas;
  }

  throw new Error("No existe soporte Canvas.");
}

/**
 * Determina si utilizamos alpha
 * o luminancia.
 */
function resolveMaskMode(data, requestedMode) {
  if (requestedMode === "alpha" || requestedMode === "luminance") {
    return requestedMode;
  }

  if (requestedMode !== "auto") {
    throw new Error(
      `mode inválido: "${requestedMode}". ` +
        'Usa "auto", "alpha" o "luminance".',
    );
  }

  /*
   * Si encontramos transparencia,
   * utilizamos alpha.
   */

  for (let i = 3; i < data.length; i += 4) {
    if (data[i] < 250) {
      return "alpha";
    }
  }

  /*
   * Imagen totalmente opaca.
   */

  return "luminance";
}

/**
 * Crear máscara binaria.
 */
function createBinaryMask(data, width, height, mode, options) {
  const mask = new Uint8Array(width * height);

  const alphaThreshold = clamp(options.alphaThreshold, 0, 255);

  const luminanceThreshold = clamp(options.luminanceThreshold, 0, 255);

  const invert = Boolean(options.invertLuminance);

  let pixelIndex = 0;

  for (let i = 0; i < data.length; i += 4, pixelIndex++) {
    const r = data[i];

    const g = data[i + 1];

    const b = data[i + 2];

    const a = data[i + 3];

    let inside = false;

    if (mode === "alpha") {
      inside = a > alphaThreshold;
    } else {
      /*
       * Luminancia relativa.
       */

      const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;

      inside = invert
        ? luminance > luminanceThreshold
        : luminance < luminanceThreshold;
    }

    mask[pixelIndex] = inside ? 1 : 0;
  }

  return mask;
}

function hasAnyFilledPixel(mask) {
  for (let i = 0; i < mask.length; i++) {
    if (mask[i]) {
      return true;
    }
  }

  return false;
}

/**
 * Trazado de contornos.
 *
 * Para cada píxel negro/ocupado miramos
 * sus cuatro vecinos.
 *
 * Si el vecino está vacío,
 * ese lado pertenece al borde.
 *
 * Después conectamos los lados.
 */
function traceMaskContours(mask, width, height) {
  const adjacency = new Map();

  let edgeCount = 0;

  const isFilled = (x, y) => {
    if (x < 0 || y < 0 || x >= width || y >= height) {
      return false;
    }

    return mask[y * width + x] === 1;
  };

  /*
   * Añade un segmento dirigido.
   */
  const addEdge = (x1, y1, x2, y2) => {
    const fromKey = pointKey(x1, y1);

    const edge = {
      x1,
      y1,
      x2,
      y2,
      used: false,
    };

    let list = adjacency.get(fromKey);

    if (!list) {
      list = [];

      adjacency.set(fromKey, list);
    }

    list.push(edge);

    edgeCount++;
  };

  /*
   * Recorrer máscara.
   */

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!isFilled(x, y)) {
        continue;
      }

      /*
       * TOP
       */

      if (!isFilled(x, y - 1)) {
        addEdge(
          x + 1,
          y,

          x,
          y,
        );
      }

      /*
       * RIGHT
       */

      if (!isFilled(x + 1, y)) {
        addEdge(
          x + 1,
          y + 1,

          x + 1,
          y,
        );
      }

      /*
       * BOTTOM
       */

      if (!isFilled(x, y + 1)) {
        addEdge(
          x,
          y + 1,

          x + 1,
          y + 1,
        );
      }

      /*
       * LEFT
       */

      if (!isFilled(x - 1, y)) {
        addEdge(
          x,
          y,

          x,
          y + 1,
        );
      }
    }
  }

  if (edgeCount === 0) {
    return [];
  }

  /*
   * Convertir segmentos en contornos.
   */

  const contours = [];

  for (const edges of adjacency.values()) {
    for (const startEdge of edges) {
      if (startEdge.used) {
        continue;
      }

      const contour = followContour(startEdge, adjacency);

      if (contour.length >= 3) {
        contours.push(contour);
      }
    }
  }

  return contours;
}

/**
 * Sigue los segmentos hasta cerrar
 * un contorno.
 */
function followContour(startEdge, adjacency) {
  const points = [];

  let edge = startEdge;

  const startX = edge.x1;

  const startY = edge.y1;

  let guard = 0;

  const MAX_GUARD = 1000000;

  while (edge && guard++ < MAX_GUARD) {
    edge.used = true;

    if (points.length === 0) {
      points.push({
        x: edge.x1,
        y: edge.y1,
      });
    }

    const endPoint = {
      x: edge.x2,
      y: edge.y2,
    };

    /*
     * Hemos vuelto al inicio.
     */

    if (endPoint.x === startX && endPoint.y === startY) {
      break;
    }

    points.push(endPoint);

    const candidates = adjacency.get(pointKey(edge.x2, edge.y2)) || [];

    const unused = candidates.filter((candidate) => !candidate.used);

    if (!unused.length) {
      /*
       * Teóricamente no debería
       * ocurrir en una máscara válida.
       */

      break;
    }

    edge = chooseNextEdge(edge, unused);
  }

  return points;
}

/**
 * Cuando varios segmentos salen
 * del mismo vértice elegimos
 * el giro más lógico.
 */
function chooseNextEdge(previousEdge, candidates) {
  if (candidates.length === 1) {
    return candidates[0];
  }

  const prevDx = previousEdge.x2 - previousEdge.x1;

  const prevDy = previousEdge.y2 - previousEdge.y1;

  let best = candidates[0];

  let bestScore = Infinity;

  for (const candidate of candidates) {
    const dx = candidate.x2 - candidate.x1;

    const dy = candidate.y2 - candidate.y1;

    const score = turnScore(prevDx, prevDy, dx, dy);

    if (score < bestScore) {
      bestScore = score;

      best = candidate;
    }
  }

  return best;
}

/**
 * Preferencias:
 *
 * 0 = derecha
 * 1 = recto
 * 2 = izquierda
 * 3 = vuelta
 */
function turnScore(ax, ay, bx, by) {
  const cross = ax * by - ay * bx;

  const dot = ax * bx + ay * by;

  /*
   * En canvas Y crece hacia abajo.
   */

  if (cross > 0) {
    return 0;
  }

  if (cross === 0 && dot > 0) {
    return 1;
  }

  if (cross < 0) {
    return 2;
  }

  return 3;
}

/**
 * Elegir contorno de mayor superficie.
 */
function getLargestContour(contours, minArea) {
  let best = null;

  let bestArea = -Infinity;

  const safeMinArea = Math.max(0, Number(minArea) || 0);

  for (const contour of contours) {
    const area = Math.abs(polygonSignedArea(contour));

    if (area >= safeMinArea && area > bestArea) {
      bestArea = area;

      best = contour;
    }
  }

  return best;
}

/**
 * Shoelace formula.
 */
function polygonSignedArea(points) {
  let area = 0;

  for (let i = 0; i < points.length; i++) {
    const a = points[i];

    const b = points[(i + 1) % points.length];

    area += a.x * b.y - b.x * a.y;
  }

  return area / 2;
}

/**
 * Elimina puntos que están
 * exactamente sobre la misma línea.
 */
function removeCollinearPoints(points) {
  if (!Array.isArray(points) || points.length <= 3) {
    return points ? points.slice() : [];
  }

  const result = [];

  const n = points.length;

  for (let i = 0; i < n; i++) {
    const prev = points[(i - 1 + n) % n];

    const curr = points[i];

    const next = points[(i + 1) % n];

    const ax = curr.x - prev.x;

    const ay = curr.y - prev.y;

    const bx = next.x - curr.x;

    const by = next.y - curr.y;

    const cross = ax * by - ay * bx;

    if (Math.abs(cross) > 1e-12) {
      result.push(curr);
    }
  }

  return result.length >= 3 ? result : points.slice();
}

/* ==========================================================================
   RDP
   ========================================================================== */

/**
 * Ramer-Douglas-Peucker para
 * un polígono cerrado.
 */
function simplifyClosedPolygonRDP(points, epsilon) {
  const n = points.length;

  if (n <= 3 || epsilon <= 0) {
    return points.slice();
  }

  /*
   * Elegimos un punto y buscamos
   * aproximadamente su opuesto.
   */

  const indexA = 0;

  const indexB = findFarthestPointIndex(points, indexA);

  if (indexB === indexA) {
    return points.slice();
  }

  /*
   * Dividir el anillo en dos
   * polilíneas abiertas.
   */

  const chain1 = circularSlice(points, indexA, indexB);

  const chain2 = circularSlice(points, indexB, indexA);

  const simplified1 = simplifyOpenRDP(chain1, epsilon);

  const simplified2 = simplifyOpenRDP(chain2, epsilon);

  /*
   * Unir sin duplicar extremos.
   */

  const merged = [...simplified1.slice(0, -1), ...simplified2.slice(0, -1)];

  return merged.length >= 3 ? merged : points.slice();
}

/**
 * Buscar punto más lejano.
 */
function findFarthestPointIndex(points, fromIndex) {
  const origin = points[fromIndex];

  let bestIndex = fromIndex;

  let bestDistanceSq = -1;

  for (let i = 0; i < points.length; i++) {
    if (i === fromIndex) {
      continue;
    }

    const dx = points[i].x - origin.x;

    const dy = points[i].y - origin.y;

    const d2 = dx * dx + dy * dy;

    if (d2 > bestDistanceSq) {
      bestDistanceSq = d2;

      bestIndex = i;
    }
  }

  return bestIndex;
}

/**
 * Slice circular incluyendo
 * ambos extremos.
 */
function circularSlice(points, startIndex, endIndex) {
  const result = [];

  const n = points.length;

  let i = startIndex;

  result.push(points[i]);

  while (i !== endIndex) {
    i = (i + 1) % n;

    result.push(points[i]);

    /*
     * Protección.
     */

    if (result.length > n + 1) {
      break;
    }
  }

  return result;
}

/**
 * RDP estándar sobre
 * una polilínea abierta.
 */
function simplifyOpenRDP(points, epsilon) {
  if (points.length <= 2) {
    return points.slice();
  }

  const first = points[0];

  const last = points[points.length - 1];

  let maxDistance = -1;

  let index = -1;

  for (let i = 1; i < points.length - 1; i++) {
    const distance = perpendicularDistance(points[i], first, last);

    if (distance > maxDistance) {
      maxDistance = distance;

      index = i;
    }
  }

  if (maxDistance > epsilon && index !== -1) {
    const left = simplifyOpenRDP(points.slice(0, index + 1), epsilon);

    const right = simplifyOpenRDP(points.slice(index), epsilon);

    return [...left.slice(0, -1), ...right];
  }

  return [first, last];
}

/**
 * Distancia perpendicular
 * punto-segmento infinito.
 */
function perpendicularDistance(point, lineStart, lineEnd) {
  const dx = lineEnd.x - lineStart.x;

  const dy = lineEnd.y - lineStart.y;

  if (dx === 0 && dy === 0) {
    const px = point.x - lineStart.x;

    const py = point.y - lineStart.y;

    return Math.hypot(px, py);
  }

  const numerator = Math.abs(
    dy * point.x -
      dx * point.y +
      lineEnd.x * lineStart.y -
      lineEnd.y * lineStart.x,
  );

  return numerator / Math.hypot(dx, dy);
}

/* ==========================================================================
   SMALL HELPERS
   ========================================================================== */

function pointKey(x, y) {
  return `${x},${y}`;
}

function clamp(value, min, max) {
  const numeric = Number(value);

  if (!Number.isFinite(numeric)) {
    return min;
  }

  return Math.min(max, Math.max(min, numeric));
}

function formatNumber(value, precision) {
  const numeric = Number(value) || 0;

  return Number(numeric.toFixed(Math.max(0, precision))).toString();
}

function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")

    .replaceAll('"', "&quot;")

    .replaceAll("<", "&lt;")

    .replaceAll(">", "&gt;");
}
