# canvas-vector-outline

Extrae la silueta exterior de una imagen ya renderizada en un Canvas como un
polígono cerrado de segmentos rectos. Ver [algorithm.md](algorithm.md) para el
plan completo; esto es solo la guía de uso.

El módulo no carga imágenes: PNG, JPG, WebP y SVG deben dibujarse antes sobre un
Canvas (o pasarse ya decodificados como `HTMLImageElement`/`ImageBitmap`), de
modo que el algoritmo es el mismo para todos los formatos.

## Uso mínimo

```js
import {
    getCanvasOutline,
    drawOutlineOnCanvas
} from "./canvas-vector-outline.js";

const outline = getCanvasOutline(imageCanvas);

console.log(outline.points);

drawOutlineOnCanvas(overlayCtx, outline, {
    strokeStyle: "red",
    lineWidth: 2
});
```

La entrada debe ser un `HTMLCanvasElement` u `OffscreenCanvas`: pasar un `<img>`
lanza `TypeError`. Rasterizar es responsabilidad de quien llama.

## Resultado

```js
{
    points: [ { x: 34.2, y: 12.1 }, { x: 180.4, y: 20.7 }, ... ],
    closed: true,
    width: 300,            // tamaño del canvas original
    height: 220,
    analysisWidth: 96,     // tamaño del bitmap interno analizado
    analysisHeight: 70,
    mode: "alpha"          // criterio usado para la máscara
}
```

Las coordenadas están siempre en el espacio del Canvas **original**, aunque
internamente se analice una copia reducida. Un canvas vacío —o una imagen cuya
silueta no llega a tres puntos— devuelve `{ points: [], closed: false }`, nunca
una excepción.

## Opciones

Los valores por defecto ya son los recomendados para imágenes con transparencia
(PNG y SVG rasterizado), así que normalmente no hace falta pasar nada:

```js
{
    maxSize: 96,             // resolución interna de análisis (48 rápido, 192 detalle)
    alphaThreshold: 32,      // alpha mínimo para considerar que hay imagen
    luminanceThreshold: 128, // solo se usa en modo luminancia
    mode: "auto",            // "auto" | "alpha" | "luminance"
    invertLuminance: false,  // true: los colores claros son el objeto
    simplifyTolerance: 2,    // simplificación RDP, en píxeles de análisis
    minContourArea: 1        // descarta contornos diminutos
}
```

Para una silueta todavía más basta y barata, sube `simplifyTolerance` a 3 o 4.
Para más detalle, sube `maxSize` a 192 y baja la tolerancia a 1.

Con `mode: "auto"` se usa alpha si la imagen tiene cualquier píxel translúcido y
luminancia si es 100% opaca. En luminancia se considera imagen lo que está **por
debajo** de `luminanceThreshold` —un objeto oscuro sobre fondo claro—, o al revés
con `invertLuminance: true`. Es una aproximación deliberada, no segmentación.

## Otros helpers

```js
import { outlineToSvg, outlineToSvgPath } from "./canvas-vector-outline.js";

const svg = outlineToSvg(outline);            // documento <svg> con un <polygon>
const d = outlineToSvgPath(outline);          // "M… L… Z" para un <path> propio
```

Ambos aceptan `{ precision }` (2 por defecto) para recortar decimales.
Solo se generan líneas rectas: nunca comandos de curva (`C`, `Q`, `S`).

## Uso en el Images Picker

`pickerImages.js` lee el campo `outline` de cada imagen del JSON de la galería y,
cuando falta, lo genera con esta librería y lo guarda en el `meta` (y en el JSON
si se exporta la galería). Ahí la rasterización a canvas se hace en
`buildImageOutline()`, que además reescala los puntos al tamaño real de la imagen
cuando ha tenido que limitar el bitmap intermedio.
