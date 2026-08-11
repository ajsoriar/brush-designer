(function(global) {

    "use strict";

    // Cursor decoration for the INK-DROPPER paint tool: a magnifier sprite that
    // follows the pointer while the tool is active and the pointer is over a
    // paint board. It never receives pointer events, so the sampling behavior in
    // paintBoard.js keeps working untouched.
    //
    // It can also be driven by hand from the console (window.inkDropper), which
    // is useful when there is no pointer over the board:
    //
    //     inkDropper.show()                 show it at its last spot, or centered
    //     inkDropper.show(10, 10)           show it at board pixel 10,10
    //     inkDropper.moveTo(100, 100)       move it to board pixel 100,100
    //     inkDropper.hide()
    //     inkDropper.unlinkFromPointer()    freeze it, ignoring the pointer
    //     inkDropper.linkToPointer()        follow the pointer again
    //     inkDropper.setRegionSize(3)       lens shows a 3x3 board region
    //
    // Positions are board pixels (the same coordinates the tool samples), not
    // screen pixels, so they survive zoom changes and window moves. A position
    // set from the API stays in effect until the pointer moves over a board
    // again, which re-attaches the magnifier to the pointer.
    var INK_DROPPER_MODE = "INK-DROPPER";
    var BOARD_SELECTOR = ".paint-board";
    var BOARD_CANVAS_SELECTOR = "[data-paint-target=\"board\"]";
    var MAGNIFIER_CLASS = "ink-dropper-magnifier";
    var VISIBLE_CLASS = "ink-dropper-magnifier-visible";
    var SELECTED_COLOR_CLASS = "ink-dropper-selected-color";
    var BIG_PREVIEW_CLASS = "ink-dropper-big-preview";
    var PREVIEW_CANVAS_CLASS = "ink-dropper-preview-canvas";

    // Only used while the sprite has no layout yet (the preview canvas is sized
    // from the rendered div, so the CSS size is the single source of truth).
    var FALLBACK_PREVIEW_SIZE = 180;

    // Board pixels shown across the lens. Always odd, so the center pixel is the
    // one under the pointer. While the tool is active + magnifies more (a smaller
    // region) and - less (see isInkDropperMagnifierShortcut in zoom.js, which
    // yields the keys).
    var REGION_SIZES = [3, 5, 7, 9, 11];
    var DEFAULT_REGION_SIZE = 5;

    // Direct shortcuts: the digit picks its size, and 1 stands for 11 because it
    // has no single digit of its own.
    var REGION_SIZE_DIGITS = {
        "3": 3,
        "5": 5,
        "7": 7,
        "9": 9,
        "1": 11
    };

    // The sprite hangs from its bottom left corner (where its small sampling
    // circle sits), displaced from the anchor point by this offset.
    var ANCHOR_OFFSET_X = 10;
    var ANCHOR_OFFSET_Y = -10;

    var supportsPointerEvents = typeof global.PointerEvent === "function";
    var moveEventName = supportsPointerEvents ? "pointermove" : "mousemove";
    var leaveEventName = supportsPointerEvents ? "pointerleave" : "mouseleave";

    var element = null;
    var selectedColorElement = null;
    var bigPreviewElement = null;
    var previewCanvas = null;
    var previewContext = null;
    var attached = false;
    var visible = false;
    var pendingFrame = null;

    // Where the sprite is currently drawn, in client (screen) coordinates.
    var anchorX = 0;
    var anchorY = 0;

    // Pointer tracking. hoveredBoard is a { element, canvas } pair built from the
    // DOM, which is all this component needs to convert coordinates.
    var pointerLinked = true;
    var hasPointer = false;
    var hoveredBoard = null;
    var pointerX = 0;
    var pointerY = 0;

    // Manual placement from the control API: { board: board, x: x, y: y } with
    // x/y in board pixels.
    var apiVisible = false;
    var apiPosition = null;

    // Board pixel the magnifier currently sits on, plus what was last drawn in
    // the lens, so the same spot and size are not sampled twice.
    var regionSize = DEFAULT_REGION_SIZE;
    var sampleBoardElement = null;
    var sampleX = 0;
    var sampleY = 0;
    var sampledElement = null;
    var sampledX = -1;
    var sampledY = -1;
    var sampledSize = 0;

    function createCircle(parent, className) {
        var circle = document.createElement("div");

        circle.className = className;
        parent.appendChild(circle);

        return circle;
    }

    function getElement() {
        if (element) {
            return element;
        }

        element = document.createElement("div");
        element.className = MAGNIFIER_CLASS;
        // Circles sitting in the two holes of the sprite: the sampled color and
        // the lens, which holds the canvas for the magnified preview.
        selectedColorElement = createCircle(element, SELECTED_COLOR_CLASS);
        bigPreviewElement = createCircle(element, BIG_PREVIEW_CLASS);
        previewCanvas = document.createElement("canvas");
        previewCanvas.className = PREVIEW_CANVAS_CLASS;
        previewCanvas.width = FALLBACK_PREVIEW_SIZE;
        previewCanvas.height = FALLBACK_PREVIEW_SIZE;
        previewContext = previewCanvas.getContext ? previewCanvas.getContext("2d") : null;
        bigPreviewElement.appendChild(previewCanvas);
        document.body.appendChild(element);

        return element;
    }

    // Keeps the canvas bitmap 1:1 with the size the lens div gets from the CSS.
    // Only readable once the sprite is visible, so it runs right after that.
    function syncPreviewCanvasSize() {
        var width = bigPreviewElement ? bigPreviewElement.offsetWidth : 0;
        var height = bigPreviewElement ? bigPreviewElement.offsetHeight : 0;

        if (!previewCanvas || !width || !height ||
            (previewCanvas.width === width && previewCanvas.height === height)) {
            return;
        }

        previewCanvas.width = width;
        previewCanvas.height = height;
        // Resizing a canvas wipes it, so the region has to be drawn again.
        invalidateSample();
    }

    function isInkDropperMode() {
        return !!(global.PaintTools &&
            global.PaintTools.getMode &&
            global.PaintTools.getMode() === INK_DROPPER_MODE);
    }

    function isFiniteNumber(value) {
        return typeof value === "number" && isFinite(value);
    }

    function isUsableBoard(board) {
        var rect;

        if (!board ||
            !board.element ||
            !board.element.getBoundingClientRect ||
            !board.canvas ||
            !board.canvas.width ||
            !board.canvas.height) {
            return false;
        }

        rect = board.element.getBoundingClientRect();
        return !!(rect.width && rect.height);
    }

    // The board under the pointer, as the minimal { element, canvas } shape used
    // for coordinate math. Every board canvas carries data-paint-target="board",
    // both on layered and single-canvas boards.
    function getBoardAt(target) {
        var boardElement = target && target.closest ? target.closest(BOARD_SELECTOR) : null;
        var canvas = boardElement && boardElement.querySelector ?
            boardElement.querySelector(BOARD_CANVAS_SELECTOR) :
            null;

        return canvas ? { element: boardElement, canvas: canvas } : null;
    }

    function getActiveBoard() {
        var board = global.AppOpenWindows && global.AppOpenWindows.getActivePaintBoard ?
            global.AppOpenWindows.getActivePaintBoard() :
            null;

        return isUsableBoard(board) ? board : null;
    }

    function requireActiveBoard(methodName) {
        var board = getActiveBoard();

        if (!board) {
            throw new Error("inkDropper." + methodName + "(): there is no active paint board.");
        }

        return board;
    }

    function clamp(value, min, max) {
        return Math.max(min, Math.min(max, value));
    }

    // Board pixels -> client coordinates. Aims at the center of the pixel, so
    // the anchor stays on that very pixel at any zoom level.
    function boardPointToClient(board, x, y) {
        var rect = board.element.getBoundingClientRect();

        if (!rect.width || !rect.height) {
            return null;
        }

        return {
            x: rect.left + (x + 0.5) * (rect.width / board.canvas.width),
            y: rect.top + (y + 0.5) * (rect.height / board.canvas.height)
        };
    }

    // Client coordinates -> board pixels, matching how paintBoard.js maps
    // pointer events onto the canvas.
    function clientPointToBoard(board, clientX, clientY) {
        var rect = board.element.getBoundingClientRect();

        if (!rect.width || !rect.height) {
            return null;
        }

        return {
            x: clamp(
                Math.floor((clientX - rect.left) * (board.canvas.width / rect.width)),
                0,
                board.canvas.width - 1
            ),
            y: clamp(
                Math.floor((clientY - rect.top) * (board.canvas.height / rect.height)),
                0,
                board.canvas.height - 1
            )
        };
    }

    function checkBoardPosition(board, x, y, methodName) {
        if (!isFiniteNumber(x) || !isFiniteNumber(y)) {
            throw new Error("inkDropper." + methodName + "() needs board coordinates: " +
                methodName + "(x, y).");
        }

        if (x < 0 || y < 0 || x >= board.canvas.width || y >= board.canvas.height) {
            throw new Error("inkDropper." + methodName + "(" + x + ", " + y +
                ") is outside the board (" + board.canvas.width + "x" + board.canvas.height + ").");
        }
    }

    function isPointerDriven() {
        return !!(pointerLinked && hasPointer && hoveredBoard && isInkDropperMode());
    }

    // The pointer wins whenever it is over a board with the tool active;
    // otherwise the position set from the control API takes over. Resolves both
    // where to draw the sprite (client coordinates) and which board pixel it
    // stands on (for the sampled color).
    function resolveTarget() {
        var point;
        var client;

        if (isPointerDriven()) {
            point = clientPointToBoard(hoveredBoard, pointerX, pointerY);

            return point ? {
                clientX: pointerX,
                clientY: pointerY,
                boardElement: hoveredBoard.element,
                x: point.x,
                y: point.y
            } : null;
        }

        if (apiVisible && apiPosition && isUsableBoard(apiPosition.board)) {
            client = boardPointToClient(apiPosition.board, apiPosition.x, apiPosition.y);

            return client ? {
                clientX: client.x,
                clientY: client.y,
                boardElement: apiPosition.board.element,
                x: apiPosition.x,
                y: apiPosition.y
            } : null;
        }

        return null;
    }

    function toCssColor(pixel) {
        if (!pixel) {
            return "";
        }

        return pixel.a >= 255 ?
            pixel.hex :
            "rgba(" + pixel.r + ", " + pixel.g + ", " + pixel.b + ", " +
                (Math.round(pixel.a / 255 * 1000) / 1000) + ")";
    }

    function getSampleBoard() {
        return sampleBoardElement && global.PaintBoard && global.PaintBoard.getByElement ?
            global.PaintBoard.getByElement(sampleBoardElement) :
            null;
    }

    function clearPreview() {
        if (previewContext && previewCanvas) {
            previewContext.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
        }
    }

    // The board draws the magnified region into the lens and reports its center
    // pixel, so one composite feeds both the zoom and the color swatch. Going
    // through the board keeps the sampleAllLayers option, layer opacity, masks
    // and blend modes honored: the lens shows what would be picked.
    function renderSample() {
        var board;
        var region = null;

        if (sampleBoardElement === sampledElement &&
            sampleX === sampledX &&
            sampleY === sampledY &&
            regionSize === sampledSize) {
            return;
        }

        sampledElement = sampleBoardElement;
        sampledX = sampleX;
        sampledY = sampleY;
        sampledSize = regionSize;

        board = getSampleBoard();
        if (board && board.drawSampleRegion && previewContext) {
            region = board.drawSampleRegion(previewContext, {
                x: sampleX,
                y: sampleY,
                size: regionSize
            });
        }

        if (!region) {
            clearPreview();
        }

        if (selectedColorElement) {
            // An empty value falls back to the placeholder color from the CSS.
            selectedColorElement.style.backgroundColor = toCssColor(region && region.center);
        }
    }

    function invalidateSample() {
        sampledElement = null;
        sampledX = -1;
        sampledY = -1;
        sampledSize = 0;
    }

    // translateY(-100%) is what pins the anchor to the sprite's bottom left
    // corner without this component needing to know the sprite height.
    function renderPosition() {
        getElement().style.transform = "translate3d(" +
            (anchorX + ANCHOR_OFFSET_X) + "px, " +
            (anchorY + ANCHOR_OFFSET_Y) + "px, 0) translateY(-100%)";
    }

    function render() {
        pendingFrame = null;

        if (!visible) {
            return;
        }

        renderPosition();
        // Sampling rides along with the frame, so a move that stays inside the
        // same board pixel costs nothing.
        renderSample();
    }

    function scheduleRender() {
        if (pendingFrame !== null) {
            return;
        }

        if (typeof global.requestAnimationFrame !== "function") {
            render();
            return;
        }

        pendingFrame = global.requestAnimationFrame(render);
    }

    function showElement() {
        var appearing = !visible;

        visible = true;

        if (appearing) {
            // Place it before it becomes visible, so it never flashes at the
            // position it had the previous time it was shown. The lens canvas
            // can only be measured once it has layout, hence this order.
            renderPosition();
            getElement().classList.add(VISIBLE_CLASS);
            syncPreviewCanvasSize();
            renderSample();
            return;
        }

        scheduleRender();
    }

    function hideElement() {
        if (!visible) {
            return;
        }

        visible = false;
        // The board may be painted on while the magnifier is away, so the region
        // is drawn again next time it shows up.
        invalidateSample();

        if (element) {
            element.classList.remove(VISIBLE_CLASS);
        }
    }

    function sync() {
        var target = resolveTarget();

        if (!target) {
            sampleBoardElement = null;
            hideElement();
            return;
        }

        anchorX = target.clientX;
        anchorY = target.clientY;
        sampleBoardElement = target.boardElement;
        sampleX = target.x;
        sampleY = target.y;
        showElement();
    }

    function forgetPointer() {
        hasPointer = false;
        hoveredBoard = null;
    }

    function trackPointer(event) {
        if (!pointerLinked ||
            !event ||
            typeof event.clientX !== "number" ||
            typeof event.clientY !== "number") {
            return;
        }

        hasPointer = true;
        pointerX = event.clientX;
        pointerY = event.clientY;
        hoveredBoard = getBoardAt(event.target);
        sync();
    }

    function releasePointer() {
        forgetPointer();
        sync();
    }

    // Placing the magnifier by hand drops the last known pointer position, so
    // the manual spot wins until the pointer actually moves again.
    function placeAt(board, x, y) {
        forgetPointer();
        apiVisible = true;
        apiPosition = {
            board: board,
            x: x,
            y: y
        };
        sync();

        return {
            x: x,
            y: y
        };
    }

    function show(x, y) {
        var board;

        if (x === undefined && y === undefined) {
            if (apiPosition && isUsableBoard(apiPosition.board)) {
                return placeAt(apiPosition.board, apiPosition.x, apiPosition.y);
            }

            board = requireActiveBoard("show");
            return placeAt(
                board,
                Math.floor(board.canvas.width / 2),
                Math.floor(board.canvas.height / 2)
            );
        }

        board = requireActiveBoard("show");
        checkBoardPosition(board, x, y, "show");

        return placeAt(board, x, y);
    }

    function moveTo(x, y) {
        var board = requireActiveBoard("moveTo");

        checkBoardPosition(board, x, y, "moveTo");

        return placeAt(board, x, y);
    }

    // Keeps the last manual position for the next show(), but stops showing it.
    // The next pointer move over a board re-attaches the magnifier.
    function hide() {
        apiVisible = false;
        forgetPointer();
        sync();
    }

    function unlinkFromPointer() {
        var frozenBoard = hoveredBoard;
        var frozen = isPointerDriven() ?
            clientPointToBoard(frozenBoard, pointerX, pointerY) :
            null;

        pointerLinked = false;

        if (frozen) {
            // Leave it standing where the pointer had it instead of hiding it.
            placeAt(frozenBoard, frozen.x, frozen.y);
        } else {
            forgetPointer();
            sync();
        }

        return pointerLinked;
    }

    function linkToPointer() {
        pointerLinked = true;
        sync();

        return pointerLinked;
    }

    // Board pixels shown across the lens: 3 means a 3x3 region centered on the
    // sampled pixel.
    function setRegionSize(size) {
        if (REGION_SIZES.indexOf(size) < 0) {
            throw new Error("inkDropper.setRegionSize(" + size + "): use one of " +
                REGION_SIZES.join(", ") + ".");
        }

        if (size === regionSize) {
            return regionSize;
        }

        regionSize = size;
        invalidateSample();

        if (visible) {
            scheduleRender();
        }

        return regionSize;
    }

    // + and - walk the list, stopping at both ends.
    function stepRegionSize(step) {
        var index = REGION_SIZES.indexOf(regionSize) + step;

        return setRegionSize(REGION_SIZES[clamp(index, 0, REGION_SIZES.length - 1)]);
    }

    function isEditableTarget(target) {
        var tagName = target && target.tagName;

        return !!(target && (
            target.isContentEditable ||
            tagName === "INPUT" ||
            tagName === "TEXTAREA" ||
            tagName === "SELECT"
        ));
    }

    // + means more magnification, which is a smaller region, so it steps down
    // the list. - shows more board around the pixel and steps up.
    function getRegionSizeStep(event) {
        if (event.key === "+" || event.key === "=" || event.code === "NumpadAdd") {
            return -1;
        }

        if (event.key === "-" || event.code === "NumpadSubtract") {
            return 1;
        }

        return 0;
    }

    function getRegionSizeDigit(event) {
        return REGION_SIZE_DIGITS[event.key] || 0;
    }

    function logRegionSize(key, size) {
        console.log("[inkDropper] key \"" + key + "\" -> region " + size + "x" + size);
    }

    function handleRegionSizeKey(event) {
        var digit;
        var step;

        if (!event ||
            !isInkDropperMode() ||
            event.ctrlKey ||
            event.metaKey ||
            event.altKey ||
            isEditableTarget(event.target)) {
            return;
        }

        digit = getRegionSizeDigit(event);

        if (digit) {
            event.preventDefault();
            logRegionSize(event.key, setRegionSize(digit));
            return;
        }

        step = getRegionSizeStep(event);

        if (!step) {
            return;
        }

        event.preventDefault();
        logRegionSize(event.key, stepRegionSize(step));
    }

    function getPosition() {
        if (isPointerDriven()) {
            return clientPointToBoard(hoveredBoard, pointerX, pointerY);
        }

        return apiVisible && apiPosition ?
            { x: apiPosition.x, y: apiPosition.y } :
            null;
    }

    function attach() {
        if (attached || !document.addEventListener) {
            return;
        }

        attached = true;
        document.addEventListener(moveEventName, trackPointer, true);
        // Bound on the root element without capture, so it only fires when the
        // pointer leaves the page instead of on every inner element change.
        if (document.documentElement) {
            document.documentElement.addEventListener(leaveEventName, releasePointer);
        }
        document.addEventListener("keydown", handleRegionSizeKey);
        global.addEventListener("blur", releasePointer);
        global.addEventListener("paint-tools-change", sync);
        // A manual position is stored in board pixels, so it must be recomputed
        // when the board is rendered at a different scale.
        global.addEventListener("paint-board-zoom-change", sync);
    }

    function detach() {
        if (!attached) {
            return;
        }

        attached = false;
        document.removeEventListener(moveEventName, trackPointer, true);
        if (document.documentElement) {
            document.documentElement.removeEventListener(leaveEventName, releasePointer);
        }
        document.removeEventListener("keydown", handleRegionSizeKey);
        global.removeEventListener("blur", releasePointer);
        global.removeEventListener("paint-tools-change", sync);
        global.removeEventListener("paint-board-zoom-change", sync);
        releasePointer();
    }

    global.InkDropperMagnifier = {
        show: show,
        hide: hide,
        moveTo: moveTo,
        linkToPointer: linkToPointer,
        unlinkFromPointer: unlinkFromPointer,
        isLinkedToPointer: function() {
            return pointerLinked;
        },
        setRegionSize: setRegionSize,
        getRegionSize: function() {
            return regionSize;
        },
        getRegionSizes: function() {
            return REGION_SIZES.slice();
        },
        isVisible: function() {
            return visible;
        },
        getPosition: getPosition,
        getElement: function() {
            return element;
        },
        getSelectedColorElement: function() {
            return selectedColorElement;
        },
        getBigPreviewElement: function() {
            return bigPreviewElement;
        },
        getPreviewCanvas: function() {
            return previewCanvas;
        },
        refresh: sync,
        attach: attach,
        detach: detach
    };

    // Short alias for console use.
    global.inkDropper = global.InkDropperMagnifier;

    if (typeof document !== "undefined" && document.body) {
        attach();
    }

}(window));
