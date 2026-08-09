# CrazyColorPicker

Componente sencillo para seleccionar un color desde una rejilla configurable.

## Uso

```html
<link rel="stylesheet" href="../src/components/crazyColorPicker/crazyColorPicker.css">
<script src="../src/components/crazyColorPicker/crazyColorPicker.js"></script>
```

```js
var picker = CrazyColorPicker({
    containerId: "color-picker-window-content",
    columns: 10,
    rows: 4,
    colorGap: 0,
    color: {
        defaultWidth: 7,
        defaultHeight: 7
    },
    activeColor: "#000000",
    onColorSelected: function(color) {
        console.log(color);
    }
});

var color = picker.getActiveColor();
var nextRight = picker.getNextColorRight();
var nextDown = picker.getNextColorDown();
var width = picker.getWidth();
var height = picker.getHeight();
```

Tambien queda disponible como `crazyColorPicker(...)`.

## Opciones

- `id`: id del componente.
- `containerId`: id del div donde se renderiza. Si no se pasa, crea un contenedor en `body`.
- `columns`: numero de colores en horizontal. Por defecto `10`.
- `rows`: numero de colores en vertical. Por defecto `4`.
- `colorGap`: espacio en pixeles entre colores. Por defecto `0`.
- `color.defaultWidth`: ancho de cada color en pixeles. Por defecto `26`.
- `color.defaultHeight`: alto de cada color en pixeles. Por defecto `26`.
- `colors`: array opcional de colores CSS. Si no se pasa, se genera una paleta automaticamente.
- `activeColor`: color activo inicial.
- `onChange`: callback al seleccionar color.
- `onColorSelected`: alias de `onChange`.

## API

- `picker.getActiveColor()`
- `picker.getNextColorRight(options)`
- `picker.getNextColorDown(options)`
- `picker.getRandomAroundColor(options)`
- `picker.getAroundColors(options)`
- `picker.previewRange(size, axis)`
- `picker.clearPreviewRange()`
- `picker.getWidth()`
- `picker.getHeight()`
- `picker.setActiveColor(color)`
- `picker.destroy()`

## Recorrido de colores (crazy)

`getNextColorRight` y `getNextColorDown` aceptan:

- `jump`: al acabar la fila/columna salta a la siguiente en vez de volver al principio.
- `loop`: recorre ida y vuelta en vez de reiniciar.
- `around`: limita el recorrido a una ventana de colores alrededor del color de anclaje.
- `aroundSize`: numero de colores de esa ventana (`3`, `5`, `7`...). Por defecto `3`.

Con `around` activo el recorrido queda dentro de la ventana: en horizontal son los
vecinos de la misma fila, en vertical los de la misma columna, y `jump` no se aplica
porque la ventana no sale de su fila/columna. Si la ventana no cabe en un extremo se
desplaza para mantener el numero de colores pedido.

El anclaje es el ultimo color elegido desde fuera del recorrido (click en la rejilla,
cuentagotas, `setActiveColor`, preset). Los colores que devuelve el propio recorrido no
mueven el anclaje, asi que la ventana no se va desplazando mientras se pinta.

`getAroundColors` devuelve los colores de la ventana y `getRandomAroundColor` uno al
azar de entre ellos; ambos aceptan `aroundSize` y `axis` (`"horizontal"` por defecto o
`"vertical"`).

## Previsualizacion del rango

```js
picker.previewRange(3, "horizontal");
picker.previewRange(5, "vertical");
picker.previewRange(7, "horizontal");
picker.clearPreviewRange();
```

`previewRange(size, axis)` dibuja un unico rectangulo transparente con borde blanco de
1px alrededor de las casillas del rango, calculado con la misma logica que Crazy Around
(mismo `getAroundRange`, mismo ajuste en los extremos). `size` solo acepta `3`, `5` o
`7`; con cualquier otro valor no dibuja nada y devuelve `null`. Si dibuja, devuelve los
colores del rango.

Es solo una previsualizacion: no cambia colores, no selecciona casillas y usa
`pointer-events: none`, asi que no intercepta clicks. Cada llamada sustituye al
rectangulo anterior, `clearPreviewRange()` lo retira, y el rectangulo se recoloca solo
cuando el picker cambia de tamaño.
