# PaintBoard

Componente canvas reusable. Por defecto crea un board de `640x480` con fondo blanco.

## Uso

```html
<link rel="stylesheet" href="../src/components/paintBoard/paintBoard.css">
<script src="../src/components/paintBoard/paintBoard.js"></script>
```

```js
var board = PaintBoard({
    containerId: "paint-board-window-content",
    width: 640,
    height: 480,
    backgroundColor: "#000000"
});
```

Tambien queda disponible como `paintBoard(...)`.

## Herramientas

El modo de pintado se puede cambiar desde la consola:

```js
PaintTools.use("SQUARED-POINTS");
PaintTools.use("ROUND-POINTS");
PaintTools.use("SQUARED-LINES");
PaintTools.use("ROUND-LINES");
PaintTools.use("FILLED-SQUARES");
PaintTools.use("FILLED-RECTANGLES");
PaintTools.use("FILLED-CIRCLES");
PaintTools.use("FILLED-OVALS");
PaintTools.use("STROKED-SQUARES");
PaintTools.use("STROKED-RECTANGLES");
PaintTools.use("STROKED-CIRCLES");
PaintTools.use("STROKED-OVALS");
PaintTools.use("PAINT-BUCKET");
PaintTools.use("DESIGNED-BRUSH");
```

`SQUARED-POINTS` es el modo por defecto. `ROUND-POINTS` pinta puntos circulares. `SQUARED-LINES` pinta una linea cuadrada desde la ultima posicion del raton hasta la posicion actual mientras se arrastra. `ROUND-LINES` pinta esa linea con extremos y uniones redondeadas. Las herramientas `FILLED-*` y `STROKED-*` capturan el punto inicial en `mousedown` y dibujan la figura final en `mouseup`. `PAINT-BUCKET` rellena el area conectada del color sobre el que se hace click. `DESIGNED-BRUSH` pinta con el brush seleccionado en `brush-editor-outputs`.

## Opciones

- `id`: id del componente paint board.
- `containerId`: id del div donde se renderiza. Si no se pasa, crea un contenedor en `body`.
- `width`: ancho del canvas. Por defecto `640`.
- `height`: alto del canvas. Por defecto `480`.
- `backgroundColor`: color de fondo. Por defecto `#ffffff`.
- `paintOnPointer`: pinta al hacer click o arrastrar. Por defecto `true`.
- `brushSize`: tamano del pincel en pixeles. Por defecto `1`.
- `className`: clase adicional para el wrapper.
- `onSave`: callback al llamar a `board.save()`.

## API

- `board.clear()`
- `board.paintAt(x, y)`
- `board.samplePixelAt(x, y)`
- `board.drawSampleRegion(context, {x, y, size})`
- `board.setSize(width, height)`
- `board.setBackgroundColor(backgroundColor)`
- `board.save()`
- `board.destroy()`
- `PaintBoard.getByElement(element)`

`samplePixelAt(x, y)` devuelve `{r, g, b, a, hex}` del pixel que el cuentagotas cogeria en
esa posicion del board (respeta la opcion `sampleAllLayers`, la opacidad de capa, mascaras y
blend modes), o `null` si las coordenadas caen fuera. Es solo lectura: no pinta ni cambia el
color activo.

`drawSampleRegion(context, {x, y, size})` dibuja en ese contexto 2D una region cuadrada de
`size` pixeles de board centrada en `x,y`, escalada hasta llenar su canvas y sin suavizado, y
devuelve `{x, y, size, center}` con `center` en el mismo formato que `samplePixelAt`. `size` se
normaliza a impar para que el centro sea el pixel pedido, y si la region se sale del board el
recorte mantiene ese centro centrado. Un solo composite sirve para la imagen y el color, que es
lo que usa la lupa del cuentagotas. Devuelve `null` si `x,y` cae fuera del board.

`PaintBoard.getByElement(element)` devuelve el board vivo cuyo `board.element` es ese nodo, o
`null`. Sirve para resolver el board que hay debajo del puntero.
