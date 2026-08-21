# InkDropper (lupa del cuentagotas)

Decoración de cursor para la herramienta `INK-DROPPER` del paint board: un sprite de lupa
(`color-picker-magnifier.png`) que persigue al puntero mientras la herramienta está activa
y el puntero está sobre un board.

No toca `paintBoard.js`: el muestreo de color sigue viviendo allí. La lupa es un `div`
`position: fixed` con `pointer-events: none`, así que nunca intercepta clicks ni altera el
comportamiento de la herramienta.

## Uso

```html
<link rel="stylesheet" href="../src/components/inkDropper/inkDropper.css">
<script src="../src/components/inkDropper/inkDropper.js"></script>
```

En la app se carga desde `src/main.js` (CSS + módulo). Se engancha solo al cargarse: no hay
que instanciar nada. Expone `window.InkDropperMagnifier` y el alias corto `window.inkDropper`
para usarlo desde la consola.

## Estructura

```html
<div class="ink-dropper-magnifier">                 <!-- sprite de fondo, 196x196 -->
    <div class="ink-dropper-selected-color"></div>   <!-- circulo pequeño -->
    <div class="ink-dropper-big-preview">            <!-- lente -->
        <canvas class="ink-dropper-preview-canvas"></canvas>
    </div>
</div>
```

Los dos circulos van dentro de los huecos transparentes del sprite (el pequeño de 26px
centrado en 20.5,174.5 y la lente de 178px en 97.5,97.5), asi que no pisan las lineas
dibujadas. Sus tamaños y posiciones se ajustan solo en el CSS.

El canvas rellena la lente y su bitmap se redimensiona en JS al tamaño renderizado del div
(`syncPreviewCanvasSize()` en cuanto la lupa se hace visible), de modo que el CSS manda y el
canvas queda 1:1 en pixeles.

## La lupa

En el canvas se dibuja, ampliada, una region cuadrada del board centrada en el pixel que hay
debajo del puntero. Por defecto es de 5x5 pixeles de board; con una lente de 180px eso son 36px
de pantalla por pixel de board. La region siempre es impar para que su centro sea exactamente
el pixel muestreado, y en los bordes del board el recorte mantiene ese centro en su sitio.

`ink-dropper-selected-color` toma como `background-color` ese pixel central.

Todo lo hace el board en una sola llamada, `board.drawSampleRegion(context, {x, y, size})`, que
dibuja la region y devuelve su pixel central. Va por el mismo camino que usa la herramienta al
hacer click, asi que respeta `sampleAllLayers`, la opacidad de capa, mascaras y blend modes: lo
que ves en la lupa es lo que se va a coger.

- Se dibuja dentro del `requestAnimationFrame` del posicionamiento y solo cuando cambia el pixel
  de board o el tamaño de region, asi que moverse dentro del mismo pixel no cuesta nada.
- Si el pixel central es translucido se aplica como `rgba(...)`, para que se vea la transparencia.
- Si no se puede muestrear (no hay board vivo para ese nodo) se limpia el canvas y el circulo
  vuelve al color de placeholder del CSS.
- El board bajo el puntero se resuelve con `PaintBoard.getByElement(boardElement)`, asi que
  funciona aunque no sea el board activo.

### Tamaño de la region

Los tamaños disponibles son `3, 5, 7, 9, 11` (impares) y el inicial es `5`:

```js
inkDropper.setRegionSize(3)   // 3x3, devuelve 3
inkDropper.getRegionSize()    // 5
inkDropper.getRegionSizes()   // [3, 5, 7, 9, 11]
```

Con la herramienta activa hay dos atajos, y los dos pasan por `setRegionSize()`:

- `+` amplia mas (region mas pequeña) y `-` amplia menos (region mas grande). Se quedan quietos
  en los extremos, no dan la vuelta.
- los digitos van directos a su tamaño: `3`, `5`, `7`, `9`, y `1` para `11`, que no tiene un
  digito propio. Cualquier otro digito se ignora.

Cada pulsacion atendida escribe una linea en la consola:

```
[inkDropper] key "9" -> region 9x9
```

Se ignoran con `Ctrl`/`Cmd`/`Alt` pulsado o mientras se escribe en un campo de texto. `zoom.js`
cede `+`/`-` cuando la herramienta activa es `INK-DROPPER` (`isInkDropperMagnifierShortcut`),
igual que ya hacia con `IMAGES`, asi que no cambian el zoom del board.

Un tamaño que no este en la lista lanza error:

```js
inkDropper.setRegionSize(4)   // inkDropper.setRegionSize(4): use one of 3, 5, 7, 9, 11.
```

## Anclaje

El puntero queda pegado a la **esquina inferior izquierda** del sprite (donde está su círculo
pequeño), desplazado `+10px` en x y `-10px` en y (`ANCHOR_OFFSET_X` / `ANCHOR_OFFSET_Y`). El posicionamiento
es un único `transform: translate3d(...) translateY(-100%)`, coalescido con
`requestAnimationFrame`; el `-100%` hace el anclaje sin que el componente necesite saber el alto
del sprite.

## API de control

Pensada para consola, cuando el puntero no está sobre el board. Las coordenadas son **píxeles
del board** (los mismos que muestrea la herramienta), no de pantalla.

```js
inkDropper.show()                 // última posición manual, o el centro del board activo
inkDropper.show(10, 10)           // píxel 10,10 del board
inkDropper.moveTo(100, 100)       // reposiciona (y muestra si estaba oculta)
inkDropper.hide()                 // oculta y conserva la posición para el próximo show()
inkDropper.unlinkFromPointer()    // deja de seguir al puntero, congelándola donde estaba
inkDropper.linkToPointer()        // vuelve a seguir al puntero
inkDropper.setRegionSize(3)       // la lupa muestra una region de 3x3 pixeles de board
```

- `show(x, y)` y `moveTo(x, y)` devuelven `{x, y}`.
- `linkToPointer()` / `unlinkFromPointer()` devuelven el nuevo estado (`true` / `false`).
- `setRegionSize(n)` devuelve el tamaño aplicado.
- `hide()` no devuelve nada.

Consulta de estado:

- `inkDropper.isVisible()`
- `inkDropper.isLinkedToPointer()`
- `inkDropper.getRegionSize()` / `inkDropper.getRegionSizes()`
- `inkDropper.getPosition()`: píxel del board donde está la lupa, o `null` si está oculta.
- `inkDropper.getElement()`: el `div`, o `null` si aún no se ha mostrado nunca.
- `inkDropper.getSelectedColorElement()` / `inkDropper.getBigPreviewElement()`: los dos círculos
  interiores (también `null` hasta la primera vez que se muestra).
- `inkDropper.getPreviewCanvas()`: el `canvas` de la lente.
- `inkDropper.refresh()`: reevalúa posición y visibilidad.
- `inkDropper.attach()` / `inkDropper.detach()`: alta/baja de los listeners (idempotentes).

### Errores

Se lanzan como `Error`, igual que `PaintTools.use()` con un modo desconocido:

```js
inkDropper.show(-10, -10)   // inkDropper.show(-10, -10) is outside the board (640x480).
inkDropper.moveTo()         // inkDropper.moveTo() needs board coordinates: moveTo(x, y).
inkDropper.moveTo(10)       // idem: hacen falta las dos coordenadas
inkDropper.show()           // inkDropper.show(): there is no active paint board.
```

## Prioridades

- **El puntero manda** siempre que se mueva sobre un board con `INK-DROPPER` activa: la lupa se
  reengancha sola aunque venga de una posición puesta a mano.
- Cualquier llamada manual olvida la posición del puntero, así que gana hasta el siguiente
  movimiento real de este.
- Si el puntero sale del board, la lupa vuelve a la posición manual (si estaba mostrada) en vez
  de ocultarse.
- `hide()` oculta también con el ratón parado encima del board; reaparece al moverlo.
- La API manual **no** exige que `INK-DROPPER` esté seleccionada (es control de depuración); el
  seguimiento del puntero sí.
- Se oculta al cambiar de herramienta (`paint-tools-change`), al salir del board, al salir de la
  página y con `blur` de la ventana.

## Coordenadas y zoom

La posición manual se guarda en píxeles del board, no de pantalla, así que sobrevive a cambios
de zoom y a mover la ventana (recalcula al recibir `paint-board-zoom-change`). Apunta al centro
del píxel, de modo que a zoom alto el anclaje cae dentro de ese píxel exacto.

## Tests

`tests/inkDropperMagnifier.test.js` cubre el anclaje, el seguimiento, la conversión de
coordenadas con zoom, los errores, el congelado/reengancho y las prioridades.
