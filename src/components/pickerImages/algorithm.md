# Plan de implementación: extracción rápida de borde vectorial desde Canvas

## Objetivo

Crear un nuevo fichero JavaScript independiente, por ejemplo:

```text
src/utils/canvas-vector-outline.js
```

Su función será recibir un `HTMLCanvasElement` que contenga una imagen ya renderizada y obtener una aproximación rápida de su silueta exterior como un polígono formado únicamente por líneas rectas.

No se busca precisión de vectorización profesional.

Prioridades:

1. Velocidad.
2. Código sencillo.
3. Pocos puntos.
4. Compatible tanto con imágenes bitmap como con SVG.
5. Sin curvas Bézier.
6. Resultado fácil de pintar posteriormente en Canvas o utilizar como SVG.

---

# Principio general

El módulo NO debe encargarse de cargar PNG, JPG, SVG, WebP, etc.

Todo debe convertirse primero a un Canvas.

Por ejemplo:

```text
PNG ─┐
JPG ─┤
WEBP ┤
SVG ─┤
     ▼
   Canvas
     │
     ▼
canvas-vector-outline.js
     │
     ▼
vector outline
```

De esta manera solo existe un algoritmo.

---

# API principal propuesta

Crear:

```js
getCanvasOutline(canvas, options?)
```

Ejemplo:

```js
const outline = getCanvasOutline(canvas);
```

Resultado recomendado:

```js
{
    points: [
        { x: 120, y: 40 },
        { x: 210, y: 55 },
        { x: 250, y: 130 },
        { x: 190, y: 220 },
        { x: 90, y: 200 }
    ],

    closed: true,

    width: 300,
    height: 250
}
```

Las coordenadas devueltas deben estar expresadas en coordenadas del Canvas ORIGINAL.

Esto es importante.

Aunque internamente se analice una copia de solamente 64, 96 o 128 píxeles, el resultado final debe escalarse nuevamente al tamaño original.

---

# API recomendada

```js
export function getCanvasOutline(canvas, options = {})
```

Opciones:

```js
const options = {

    // Resolución máxima utilizada internamente.
    // Mantener aspect ratio.
    maxSize: 96,

    // Alpha mínimo para considerar que existe imagen.
    alphaThreshold: 32,

    // En imágenes sin transparencia puede utilizarse luminancia.
    luminanceThreshold: 128,

    // Simplificación final del polígono.
    simplifyTolerance: 2,

    // Por defecto solo interesa la silueta exterior.
    largestContourOnly: true,

    // Preferir alpha cuando exista transparencia.
    useAlpha: true
};
```

Valores por defecto recomendados:

```js
const DEFAULT_OPTIONS = {
    maxSize: 96,
    alphaThreshold: 32,
    luminanceThreshold: 128,
    simplifyTolerance: 2,
    largestContourOnly: true,
    useAlpha: true
};
```

---

# Flujo del algoritmo

```text
Canvas original
      │
      ▼
Canvas temporal pequeño
max 96px manteniendo aspect ratio
      │
      ▼
getImageData()
      │
      ▼
máscara binaria
0 = fondo
1 = imagen
      │
      ▼
detección de contorno
Marching Squares
      │
      ▼
uno o varios contornos
      │
      ▼
seleccionar contorno exterior principal
      │
      ▼
simplificación RDP
Ramer-Douglas-Peucker
      │
      ▼
reescalar coordenadas
al Canvas original
      │
      ▼
array de puntos
```

---

# Paso 1 — Reducir resolución

NO analizar directamente un Canvas de 1920×1080.

Crear internamente un canvas temporal pequeño.

Por ejemplo:

```js
maxSize = 96;
```

Si la imagen original es:

```text
1920 × 1080
```

el canvas de análisis será aproximadamente:

```text
96 × 54
```

Código conceptual:

```js
function calculateAnalysisSize(width, height, maxSize) {

    if (width >= height) {
        return {
            width: maxSize,
            height: Math.max(
                1,
                Math.round(height * maxSize / width)
            )
        };
    }

    return {
        width: Math.max(
            1,
            Math.round(width * maxSize / height)
        ),
        height: maxSize
    };
}
```

Después:

```js
analysisCtx.drawImage(
    sourceCanvas,
    0,
    0,
    analysisWidth,
    analysisHeight
);
```

Esto realiza gran parte del muestreo automáticamente.

---

# Paso 2 — Crear máscara binaria

Leer:

```js
const imageData = ctx.getImageData(
    0,
    0,
    width,
    height
);
```

Crear una matriz binaria:

```text
0 0 0 0 0
0 0 1 1 0
0 1 1 1 0
0 1 1 0 0
0 0 0 0 0
```

Donde:

```text
0 = fondo
1 = pertenece a la imagen
```

---

# Transparencia

Para PNG y SVG transparentes utilizar preferentemente el canal alpha.

Ejemplo:

```js
inside = alpha > alphaThreshold;
```

Valor inicial recomendado:

```js
alphaThreshold = 32;
```

Esto debería ser el comportamiento prioritario porque es mucho más fiable para determinar la silueta.

---

# Imágenes sin transparencia

Para JPG u otras imágenes completamente opacas hay un problema:

el algoritmo no puede saber automáticamente qué es "objeto" y qué es "fondo".

Como fallback utilizar luminancia.

Por ejemplo:

```js
const luminance =
    0.2126 * r +
    0.7152 * g +
    0.0722 * b;
```

Y:

```js
inside = luminance < luminanceThreshold;
```

Valor inicial:

```js
luminanceThreshold = 128;
```

No intentar implementar segmentación avanzada.

La funcionalidad pretende ser rápida y aproximada.

---

# Detección automática de alpha

Antes de utilizar luminancia se puede comprobar si existen píxeles transparentes.

Por ejemplo:

```js
hasTransparency = algún pixel con alpha < 250
```

Entonces:

```text
SI existe transparencia:
    utilizar alpha

SI todo es opaco:
    utilizar luminancia
```

Esto permite que PNG y SVG funcionen automáticamente.

---

# Paso 3 — Obtener el contorno

Utilizar una implementación sencilla de:

```text
Marching Squares
```

No utilizar OpenCV ni librerías grandes.

Debe implementarse directamente en JavaScript.

Marching Squares recorre cada celda de 2×2 píxeles:

```text
A ---- B
|      |
|      |
D ---- C
```

Cada punto vale:

```text
0 o 1
```

Por tanto existen únicamente:

```text
16 combinaciones
```

Cada combinación determina si el borde atraviesa la celda y por dónde.

No se requiere interpolación subpixel sofisticada.

Los cruces pueden situarse simplemente en el punto medio de cada lado.

Por ejemplo:

```text
top:
(x + 0.5, y)

right:
(x + 1, y + 0.5)

bottom:
(x + 0.5, y + 1)

left:
(x, y + 0.5)
```

El resultado deben ser segmentos.

Posteriormente los segmentos deben conectarse formando contornos cerrados.

---

# Alternativa aceptable

Si implementar Marching Squares complica demasiado el código, se puede utilizar un algoritmo de seguimiento de borde sobre la máscara binaria.

Por ejemplo:

```text
Moore Neighbor Tracing
```

También sería válido.

La prioridad es:

```text
simplicidad > precisión
```

Marching Squares es la opción recomendada.

---

# Paso 4 — Conectar segmentos

Marching Squares producirá segmentos independientes.

Por ejemplo:

```js
[
    [[10, 4], [11, 4]],
    [[11, 4], [12, 5]],
    [[12, 5], [12, 6]]
]
```

Hay que conectarlos hasta formar:

```js
[
    [10, 4],
    [11, 4],
    [12, 5],
    [12, 6],
    ...
]
```

y finalmente cerrar el contorno.

Puede haber múltiples contornos.

Por ejemplo:

```js
[
    contour1,
    contour2,
    contour3
]
```

---

# Paso 5 — Elegir solo la silueta principal

Normalmente solo necesitamos el borde exterior de la imagen.

Calcular el área aproximada de cada polígono mediante Shoelace:

```js
function polygonArea(points) {
    let area = 0;

    for (let i = 0; i < points.length; i++) {

        const a = points[i];
        const b = points[(i + 1) % points.length];

        area += a.x * b.y - b.x * a.y;
    }

    return Math.abs(area / 2);
}
```

Seleccionar:

```js
contour con mayor área
```

Esto elimina normalmente:

* agujeros,
* pequeños objetos,
* ruido,
* detalles interiores.

Debe ser el comportamiento por defecto.

---

# Paso 6 — Simplificar el polígono

El contorno inicial puede tener demasiados puntos.

Utilizar:

```text
Ramer-Douglas-Peucker
```

RDP elimina puntos que no aportan cambios importantes de dirección.

Ejemplo inicial:

```text
●─●─●─●─●
          \
           ●
```

Resultado:

```text
●────────●
          \
           ●
```

Implementar RDP directamente en JavaScript.

No añadir dependencia externa.

Parámetro:

```js
simplifyTolerance
```

Valor inicial:

```js
2
```

Debe aplicarse sobre las coordenadas del canvas de análisis.

Una tolerancia mayor produce:

```text
menos vértices
más aproximación
```

Una tolerancia menor produce:

```text
más vértices
más precisión
```

---

# Paso 7 — Reescalar al Canvas original

Supongamos:

```text
Canvas original:
800 × 600

Canvas análisis:
96 × 72
```

Los factores son:

```js
scaleX = 800 / 96;
scaleY = 600 / 72;
```

Cada punto:

```js
originalX = analysisX * scaleX;
originalY = analysisY * scaleY;
```

El usuario de la API nunca debe tener que preocuparse del canvas temporal.

---

# Resultado principal

La API debería devolver puntos, NO solamente SVG.

Esto hace la funcionalidad mucho más reutilizable.

Ejemplo:

```js
{
    points: [
        { x: 34.2, y: 12.1 },
        { x: 180.4, y: 20.7 },
        { x: 220.1, y: 140.8 },
        { x: 80.5, y: 190.2 }
    ],
    closed: true,
    width: 300,
    height: 220
}
```

---

# Generar SVG

Además crear un helper:

```js
outlineToSvg(outline, options?)
```

Ejemplo:

```js
const svg = outlineToSvg(outline);
```

Resultado:

```xml
<svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 300 220"
>
    <polygon
        points="34.2,12.1 180.4,20.7 220.1,140.8 80.5,190.2"
        fill="none"
        stroke="black"
    />
</svg>
```

IMPORTANTE:

No utilizar:

```text
C
Q
S
```

ni ningún comando de curvas.

Solo líneas rectas.

Puede utilizarse:

```text
M
L
Z
```

si se genera un `<path>`.

Pero `<polygon>` es incluso más sencillo.

---

# Helpers públicos recomendados

El fichero podría exportar:

```js
export function getCanvasOutline(canvas, options)

export function outlineToSvg(outline, options)

export function drawOutlineOnCanvas(
    ctx,
    outline,
    options
)
```

Opcional:

```js
export function outlineToSvgPath(outline)
```

---

# drawOutlineOnCanvas()

Debe permitir visualizar fácilmente el resultado.

Ejemplo:

```js
drawOutlineOnCanvas(ctx, outline, {
    strokeStyle: '#ff0000',
    lineWidth: 2
});
```

Internamente:

```js
ctx.beginPath();

ctx.moveTo(
    points[0].x,
    points[0].y
);

for (let i = 1; i < points.length; i++) {
    ctx.lineTo(
        points[i].x,
        points[i].y
    );
}

ctx.closePath();
ctx.stroke();
```

---

# Uso esperado

```js
import {
    getCanvasOutline,
    drawOutlineOnCanvas,
    outlineToSvg
} from './canvas-vector-outline.js';


const outline = getCanvasOutline(sourceCanvas, {
    maxSize: 96,
    simplifyTolerance: 2
});


console.log(outline.points);


drawOutlineOnCanvas(
    overlayContext,
    outline
);


const svg = outlineToSvg(outline);
```

---

# SVG original

No hacer parsing del XML SVG.

No recorrer:

```text
<path>
<circle>
<rect>
<polygon>
```

ni intentar interpretar Bézier.

Un SVG debe cargarse/renderizarse normalmente sobre Canvas:

```text
SVG
 ↓
Image / ImageBitmap
 ↓
drawImage()
 ↓
Canvas
 ↓
getCanvasOutline()
```

Esto permite que el algoritmo funcione igual aunque el SVG contenga:

* paths,
* curvas,
* polígonos,
* círculos,
* grupos,
* transforms,
* máscaras,
* strokes,
* imágenes.

---

# Bitmap

Exactamente el mismo flujo:

```text
PNG/JPG/WebP
 ↓
Image / ImageBitmap
 ↓
drawImage()
 ↓
Canvas
 ↓
getCanvasOutline()
```

El módulo NO debe saber de dónde vino la imagen.

---

# Rendimiento

El tamaño interno debe mantenerse deliberadamente pequeño.

Valores sugeridos:

```text
FAST
maxSize = 48

NORMAL
maxSize = 96

DETAIL
maxSize = 192
```

Por defecto:

```js
maxSize = 96;
```

Una imagen 1920×1080 se analizará como:

```text
96×54 = 5184 píxeles
```

por lo que el procesamiento será muy barato.

---

# Casos especiales

## Canvas vacío

Devolver:

```js
{
    points: [],
    closed: false,
    width: canvas.width,
    height: canvas.height
}
```

No lanzar excepción.

---

## Imagen que toca el borde del Canvas

El algoritmo debe poder detectar correctamente el contorno.

Una solución sencilla es añadir internamente un margen transparente de 1 píxel alrededor de la máscara.

Por ejemplo:

```text
0 0 0 0 0 0
0 X X X X 0
0 X X X X 0
0 0 0 0 0 0
```

Esto simplifica mucho Marching Squares.

---

## Múltiples objetos

Por defecto:

```js
largestContourOnly = true
```

Se devuelve únicamente el objeto exterior de mayor superficie.

En el futuro podría soportarse:

```js
largestContourOnly = false
```

y devolver:

```js
contours: [...]
```

Pero no es necesario para la primera implementación.

---

# Primera versión: mantenerla pequeña

NO implementar inicialmente:

* Bézier.
* detección avanzada de objetos.
* OpenCV.
* Sobel.
* Canny.
* reconocimiento de fondo.
* IA.
* segmentación avanzada.
* SVG DOM parsing.
* detección de agujeros complejos.
* smoothing.
* triangulación.

Solo:

```text
resize
↓
binary mask
↓
contour
↓
largest contour
↓
RDP
↓
scale
```

---

# Estructura interna sugerida

```js
const DEFAULT_OPTIONS = {...};

export function getCanvasOutline(...) {...}

export function outlineToSvg(...) {...}

export function drawOutlineOnCanvas(...) {...}


// ------------------------------
// Internal
// ------------------------------

function createAnalysisCanvas(...) {...}

function calculateAnalysisSize(...) {...}

function createBinaryMask(...) {...}

function detectTransparency(...) {...}

function traceContours(...) {...}

function marchingSquares(...) {...}

function connectSegments(...) {...}

function getLargestContour(...) {...}

function polygonArea(...) {...}

function simplifyRDP(...) {...}

function perpendicularDistance(...) {...}

function scaleContour(...) {...}
```

---

# Contrato importante de la API

Aunque internamente cambie completamente el algoritmo en el futuro, intentar mantener estable:

```js
const result = getCanvasOutline(canvas);
```

y:

```js
result.points
```

De esta manera el resto de la aplicación no dependerá de Marching Squares, RDP ni del método concreto utilizado.

---

# Resultado que se pretende obtener

De algo similar a:

```text
        █████
     ██████████
   █████████████
  ███████████████
   █████████████
      ███████
```

obtener aproximadamente:

```text
          ●────●
       ／        ＼
     ●             ●
     │             │
      ＼           ／
         ●──────●
```

No necesitamos seguir cada píxel.

Queremos una aproximación geométrica barata de la silueta.

---

# Criterio de éxito

La implementación se considerará correcta si:

1. Acepta cualquier Canvas válido.
2. Funciona con Canvas procedentes de SVG, PNG, WebP y otros formatos.
3. Extrae aproximadamente la silueta exterior.
4. Devuelve una polilínea/polígono cerrado.
5. El resultado contiene solamente segmentos rectos.
6. Normalmente devuelve pocas decenas de vértices.
7. Una imagen Full HD no se analiza a resolución Full HD.
8. El procesamiento es suficientemente rápido para ejecutarse interactivamente en navegador.
9. Se puede convertir fácilmente el resultado a SVG.
10. Todo está contenido en un único módulo JS sin dependencias externas.
