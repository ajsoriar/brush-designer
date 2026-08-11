(function(global) {

    "use strict";

    var DEFAULTS = {
        id: null,
        containerId: null,
        width: 640,
        height: 480,
        backgroundColor: "#ffffff",
        paintOnPointer: true,
        brushSize: 1,
        className: "",
        useLayers: false,
        layers: null,
        onSave: null
    };

    // Layer management (including the initial layers stack) lives in the
    // PaintBoardLayersManager module (layersManager.js). The board only delegates
    // to it. The layer object shape is shared with the LayersPanel component
    // (src/components/layersPanel) and must stay in sync with it.
    function createInitialLayers(boardId) {
        if (global.PaintBoardLayersManager && global.PaintBoardLayersManager.createInitialLayers) {
            return global.PaintBoardLayersManager.createInitialLayers(boardId);
        }

        return [];
    }

    function normalizeInitialLayers(layers) {
        var manager = global.PaintBoardLayersManager;
        var result;

        if (!manager || !manager.normalizeLayerHierarchy) {
            return layers || [];
        }

        result = manager.normalizeLayerHierarchy(layers || []);
        (result.warnings || []).forEach(function(warning) {
            console.warn("[paintBoard] normalized layer hierarchy: " + warning);
        });
        return result.layers;
    }

    var PAINT_TOOL_MODES = {
        SQUARED_POINTS: "SQUARED-POINTS",
        PENCIL_TOOL: "PENCIL-TOOL",
        ROUND_POINTS: "ROUND-POINTS",
        SQUARED_LINES: "SQUARED-LINES",
        ROUND_LINES: "ROUND-LINES",
        STRAIGHT_LINE: "STRAIGHT-LINE",
        FILLED_SQUARES: "FILLED-SQUARES",
        FILLED_RECTANGLES: "FILLED-RECTANGLES",
        FILLED_CIRCLES: "FILLED-CIRCLES",
        FILLED_OVALS: "FILLED-OVALS",
        STROKED_SQUARES: "STROKED-SQUARES",
        STROKED_RECTANGLES: "STROKED-RECTANGLES",
        STROKED_CIRCLES: "STROKED-CIRCLES",
        STROKED_OVALS: "STROKED-OVALS",
        LASSO_SELECTION: "LASSO-SELECTION",
        MAGIC_WAND: "MAGIC-WAND",
        PAINT_BUCKET: "PAINT-BUCKET",
        PATTERN_BUCKET: "PATTERN-BUCKET",
        POINTER_TOOL: "POINTER-TOOL",
        GRADIENT: "GRADIENT",
        INK_DROPPER: "INK-DROPPER",
        OLD_BRUSH: "OLD-BRUSH",
        DESIGNED_BRUSH: "DESIGNED-BRUSH",
        DESIGNED_BRUSH_2: "DESIGNED-BRUSH-2",
        RANDOM_LINES: "RANDOM-LINES",
        STAR_GENERATOR: "STAR-GENERATOR",
        HARMONOGRAPH: "HARMONOGRAPH",
        EMOJI: "EMOJI",
        IMAGES: "IMAGES",
        CROP_BOARD: "CROP-BOARD",
        TEXT: "TEXT",
        REMOVE: "REMOVE"
    };

    var SELECTION_TOOL_TYPES = {
        FREEHAND: "freehand",
        POLYGONAL: "polygonal",
        RECTANGLE: "rectangle",
        OVAL: "oval"
    };

    var SELECTION_BEHAVIORS = {
        NORMAL: "normal",
        ADD: "add",
        REMOVE: "remove"
    };

    // Live boards, so any component can resolve a board from its DOM element
    // (the ink dropper magnifier needs it to sample the board under the pointer).
    var liveBoards = [];

    var currentPaintToolMode = PAINT_TOOL_MODES.SQUARED_POINTS;
    var currentSelectionToolType = SELECTION_TOOL_TYPES.FREEHAND;
    var currentSelectionBehavior = SELECTION_BEHAVIORS.NORMAL;
    var currentSelectionFeatherOptions = {
        feather: 0,
        antiAlias: true
    };
    var MAGIC_WAND_MODES = {
        FAST: "fast",
        PHOTOSHOP: "photoshop",
        PERCEPTUAL: "perceptual"
    };
    var DEFAULT_MAGIC_WAND_MODE = MAGIC_WAND_MODES.PHOTOSHOP;
    var currentMagicWandOptions = {
        tolerance: 32,
        antiAlias: false,
        contiguous: true,
        sampleAllLayers: true,
        mode: DEFAULT_MAGIC_WAND_MODE
    };
    var currentBucketOptions = {
        tolerance: 32,
        antiAlias: false,
        contiguous: true,
        sampleAllLayers: true,
        mode: DEFAULT_MAGIC_WAND_MODE
    };
    var currentInkDropperOptions = {
        sampleAllLayers: true
    };
    var MAGIC_WAND_MAX_DISTANCE = Math.sqrt(4 * 255 * 255);
    var MAGIC_WAND_MAX_LAB_DISTANCE = 100;
    var SELECTION_SVG_ITERATION_LIMIT = 1000;
    var SELECTION_SVG_ITERATION_TIME = 2000;
    var SELECTION_SVG_ITERATION_MODE = "TIME"; // "TIME" or "COUNT"
    var SELECTION_SVG_TIME_CHECK_INTERVAL = 256;

    var PaintTools = {
        modes: PAINT_TOOL_MODES,
        selectionTools: SELECTION_TOOL_TYPES,
        selectionBehaviors: SELECTION_BEHAVIORS,
        use: function(mode) {
            var normalizedMode = String(mode || "").toUpperCase();

            if (!isValidPaintToolMode(normalizedMode)) {
                throw new Error("Unknown paint tool mode: " + mode);
            }

            currentPaintToolMode = normalizedMode;
            notifyPaintToolModeChange(currentPaintToolMode);
            return currentPaintToolMode;
        },
        getMode: function() {
            return currentPaintToolMode;
        },
        setSelectionTool: function(selectionTool) {
            var normalizedSelectionTool = String(selectionTool || "").toLowerCase();

            if (!isValidSelectionToolType(normalizedSelectionTool)) {
                throw new Error("Unknown selection tool: " + selectionTool);
            }

            currentSelectionToolType = normalizedSelectionTool;
            notifySelectionToolChange(currentSelectionToolType);
            return currentSelectionToolType;
        },
        getSelectionTool: function() {
            return currentSelectionToolType;
        },
        setSelectionBehavior: function(selectionBehavior) {
            var normalizedSelectionBehavior = String(selectionBehavior || "").toLowerCase();

            if (!isValidSelectionBehavior(normalizedSelectionBehavior)) {
                throw new Error("Unknown selection behavior: " + selectionBehavior);
            }

            currentSelectionBehavior = normalizedSelectionBehavior;
            notifySelectionBehaviorChange(currentSelectionBehavior);
            return currentSelectionBehavior;
        },
        getSelectionBehavior: function() {
            return currentSelectionBehavior;
        },
        setSelectionFeather: function(feather) {
            currentSelectionFeatherOptions.feather = normalizeSelectionFeather(feather);
            syncSelectionFeatherWithLayersManager(currentSelectionFeatherOptions);
            notifySelectionFeatherOptionsChange(currentSelectionFeatherOptions);
            return currentSelectionFeatherOptions.feather;
        },
        getSelectionFeather: function() {
            return currentSelectionFeatherOptions.feather;
        },
        setSelectionAntiAlias: function(antiAlias) {
            currentSelectionFeatherOptions.antiAlias = !!antiAlias;
            syncSelectionFeatherWithLayersManager(currentSelectionFeatherOptions);
            notifySelectionFeatherOptionsChange(currentSelectionFeatherOptions);
            return currentSelectionFeatherOptions.antiAlias;
        },
        getSelectionAntiAlias: function() {
            return currentSelectionFeatherOptions.antiAlias;
        },
        setSelectionFeatherOptions: function(options) {
            currentSelectionFeatherOptions = normalizeSelectionFeatherOptions(options);
            syncSelectionFeatherWithLayersManager(currentSelectionFeatherOptions);
            notifySelectionFeatherOptionsChange(currentSelectionFeatherOptions);
            return copySelectionFeatherOptions(currentSelectionFeatherOptions);
        },
        getSelectionFeatherOptions: function() {
            return copySelectionFeatherOptions(currentSelectionFeatherOptions);
        },
        setMagicWandTolerance: function(tolerance) {
            var normalizedTolerance = normalizeMagicWandTolerance(tolerance);

            currentMagicWandOptions.tolerance = normalizedTolerance;
            notifyMagicWandOptionsChange(currentMagicWandOptions);
            return normalizedTolerance;
        },
        getMagicWandTolerance: function() {
            return currentMagicWandOptions.tolerance;
        },
        setMagicWandAntiAlias: function(antiAlias) {
            currentMagicWandOptions.antiAlias = !!antiAlias;
            notifyMagicWandOptionsChange(currentMagicWandOptions);
            return currentMagicWandOptions.antiAlias;
        },
        getMagicWandAntiAlias: function() {
            return currentMagicWandOptions.antiAlias;
        },
        setMagicWandContiguous: function(contiguous) {
            currentMagicWandOptions.contiguous = !!contiguous;
            notifyMagicWandOptionsChange(currentMagicWandOptions);
            return currentMagicWandOptions.contiguous;
        },
        getMagicWandContiguous: function() {
            return currentMagicWandOptions.contiguous;
        },
        setMagicWandSampleAllLayers: function(sampleAllLayers) {
            currentMagicWandOptions.sampleAllLayers = !!sampleAllLayers;
            notifyMagicWandOptionsChange(currentMagicWandOptions);
            return currentMagicWandOptions.sampleAllLayers;
        },
        getMagicWandSampleAllLayers: function() {
            return currentMagicWandOptions.sampleAllLayers;
        },
        setMagicWandMode: function(mode) {
            currentMagicWandOptions.mode = normalizeMagicWandMode(mode);
            notifyMagicWandOptionsChange(currentMagicWandOptions);
            return currentMagicWandOptions.mode;
        },
        getMagicWandMode: function() {
            return currentMagicWandOptions.mode;
        },
        setMagicWandOptions: function(options) {
            currentMagicWandOptions = normalizeMagicWandOptions(options);
            notifyMagicWandOptionsChange(currentMagicWandOptions);
            return copyMagicWandOptions(currentMagicWandOptions);
        },
        getMagicWandOptions: function() {
            return copyMagicWandOptions(currentMagicWandOptions);
        },
        setBucketTolerance: function(tolerance) {
            var normalizedTolerance = normalizeMagicWandTolerance(tolerance);

            currentBucketOptions.tolerance = normalizedTolerance;
            notifyBucketOptionsChange(currentBucketOptions);
            return normalizedTolerance;
        },
        getBucketTolerance: function() {
            return currentBucketOptions.tolerance;
        },
        setBucketAntiAlias: function(antiAlias) {
            currentBucketOptions.antiAlias = !!antiAlias;
            notifyBucketOptionsChange(currentBucketOptions);
            return currentBucketOptions.antiAlias;
        },
        getBucketAntiAlias: function() {
            return currentBucketOptions.antiAlias;
        },
        setBucketContiguous: function(contiguous) {
            currentBucketOptions.contiguous = !!contiguous;
            notifyBucketOptionsChange(currentBucketOptions);
            return currentBucketOptions.contiguous;
        },
        getBucketContiguous: function() {
            return currentBucketOptions.contiguous;
        },
        setBucketSampleAllLayers: function(sampleAllLayers) {
            currentBucketOptions.sampleAllLayers = !!sampleAllLayers;
            notifyBucketOptionsChange(currentBucketOptions);
            return currentBucketOptions.sampleAllLayers;
        },
        getBucketSampleAllLayers: function() {
            return currentBucketOptions.sampleAllLayers;
        },
        setBucketMode: function(mode) {
            currentBucketOptions.mode = normalizeMagicWandMode(mode);
            notifyBucketOptionsChange(currentBucketOptions);
            return currentBucketOptions.mode;
        },
        getBucketMode: function() {
            return currentBucketOptions.mode;
        },
        setBucketOptions: function(options) {
            currentBucketOptions = normalizeMagicWandOptions(options);
            notifyBucketOptionsChange(currentBucketOptions);
            return copyMagicWandOptions(currentBucketOptions);
        },
        getBucketOptions: function() {
            return copyMagicWandOptions(currentBucketOptions);
        },
        setInkDropperSampleAllLayers: function(sampleAllLayers) {
            currentInkDropperOptions.sampleAllLayers = !!sampleAllLayers;
            return currentInkDropperOptions.sampleAllLayers;
        },
        getInkDropperSampleAllLayers: function() {
            return currentInkDropperOptions.sampleAllLayers;
        }
    };

    function registerBoard(board) {
        if (liveBoards.indexOf(board) < 0) {
            liveBoards.push(board);
        }
    }

    function unregisterBoard(board) {
        var index = liveBoards.indexOf(board);

        if (index >= 0) {
            liveBoards.splice(index, 1);
        }
    }

    function getBoardByElement(element) {
        var i;

        for (i = 0; i < liveBoards.length; i++) {
            if (liveBoards[i].element === element) {
                return liveBoards[i];
            }
        }

        return null;
    }

    function isValidPaintToolMode(mode) {
        var key;

        for (key in PAINT_TOOL_MODES) {
            if (Object.prototype.hasOwnProperty.call(PAINT_TOOL_MODES, key) && PAINT_TOOL_MODES[key] === mode) {
                return true;
            }
        }

        return false;
    }

    function isValidSelectionToolType(selectionTool) {
        var key;

        for (key in SELECTION_TOOL_TYPES) {
            if (Object.prototype.hasOwnProperty.call(SELECTION_TOOL_TYPES, key) && SELECTION_TOOL_TYPES[key] === selectionTool) {
                return true;
            }
        }

        return false;
    }

    function isValidSelectionBehavior(selectionBehavior) {
        var key;

        for (key in SELECTION_BEHAVIORS) {
            if (Object.prototype.hasOwnProperty.call(SELECTION_BEHAVIORS, key) && SELECTION_BEHAVIORS[key] === selectionBehavior) {
                return true;
            }
        }

        return false;
    }

    function normalizeMagicWandTolerance(tolerance) {
        var numericTolerance = parseInt(tolerance, 10);

        if (isNaN(numericTolerance)) {
            return 0;
        }

        return Math.max(0, Math.min(100, numericTolerance));
    }

    function normalizeSelectionFeather(feather) {
        var numericFeather = parseInt(feather, 10);

        if (isNaN(numericFeather)) {
            return 0;
        }

        return Math.max(0, Math.min(200, numericFeather));
    }

    function normalizeSelectionFeatherOptions(options) {
        var source = options || {};

        return {
            feather: normalizeSelectionFeather(source.feather),
            antiAlias: !!source.antiAlias
        };
    }

    function copySelectionFeatherOptions(options) {
        return {
            feather: options.feather,
            antiAlias: !!options.antiAlias
        };
    }

    function syncSelectionFeatherWithLayersManager(options) {
        if (!global.PaintBoardLayersManager) {
            return;
        }

        if (global.PaintBoardLayersManager.setMaskAntialiasing) {
            global.PaintBoardLayersManager.setMaskAntialiasing(!!options.antiAlias);
        }
        if (global.PaintBoardLayersManager.setMaskFeather) {
            global.PaintBoardLayersManager.setMaskFeather(options.feather);
        }
    }

    function normalizeMagicWandMode(mode) {
        var key;

        for (key in MAGIC_WAND_MODES) {
            if (Object.prototype.hasOwnProperty.call(MAGIC_WAND_MODES, key) && MAGIC_WAND_MODES[key] === mode) {
                return mode;
            }
        }

        return DEFAULT_MAGIC_WAND_MODE;
    }

    function normalizeMagicWandOptions(options) {
        var source = options || {};

        return {
            tolerance: normalizeMagicWandTolerance(source.tolerance),
            antiAlias: !!source.antiAlias,
            contiguous: !!source.contiguous,
            sampleAllLayers: !!source.sampleAllLayers,
            mode: normalizeMagicWandMode(source.mode)
        };
    }

    function copyMagicWandOptions(options) {
        return {
            tolerance: options.tolerance,
            antiAlias: options.antiAlias,
            contiguous: options.contiguous,
            sampleAllLayers: !!options.sampleAllLayers,
            mode: options.mode
        };
    }

    function notifyPaintToolModeChange(mode) {
        var event;

        if (typeof global.CustomEvent === "function") {
            event = new global.CustomEvent("paint-tools-change", {
                detail: {
                    mode: mode
                }
            });
        } else {
            event = document.createEvent("CustomEvent");
            event.initCustomEvent("paint-tools-change", false, false, {
                mode: mode
            });
        }

        global.dispatchEvent(event);
    }

    function notifySelectionToolChange(selectionTool) {
        var event;

        if (typeof global.CustomEvent === "function") {
            event = new global.CustomEvent("paint-selection-tool-change", {
                detail: {
                    selectionTool: selectionTool
                }
            });
        } else {
            event = document.createEvent("CustomEvent");
            event.initCustomEvent("paint-selection-tool-change", false, false, {
                selectionTool: selectionTool
            });
        }

        global.dispatchEvent(event);
    }

    function notifySelectionBehaviorChange(selectionBehavior) {
        var event;

        if (typeof global.CustomEvent === "function") {
            event = new global.CustomEvent("paint-selection-behavior-change", {
                detail: {
                    selectionBehavior: selectionBehavior
                }
            });
        } else {
            event = document.createEvent("CustomEvent");
            event.initCustomEvent("paint-selection-behavior-change", false, false, {
                selectionBehavior: selectionBehavior
            });
        }

        global.dispatchEvent(event);
    }

    function notifySelectionFeatherOptionsChange(options) {
        var event;
        var detail = copySelectionFeatherOptions(options);

        if (typeof global.CustomEvent === "function") {
            event = new global.CustomEvent("paint-selection-feather-options-change", {
                detail: detail
            });
        } else {
            event = document.createEvent("CustomEvent");
            event.initCustomEvent("paint-selection-feather-options-change", false, false, detail);
        }

        global.dispatchEvent(event);
    }

    function notifyMagicWandOptionsChange(options) {
        var event;
        var detail = copyMagicWandOptions(options);

        if (typeof global.CustomEvent === "function") {
            event = new global.CustomEvent("paint-magic-wand-options-change", {
                detail: detail
            });
        } else {
            event = document.createEvent("CustomEvent");
            event.initCustomEvent("paint-magic-wand-options-change", false, false, detail);
        }

        global.dispatchEvent(event);
    }

    function notifyBucketOptionsChange(options) {
        var event;
        var detail = copyMagicWandOptions(options);

        if (typeof global.CustomEvent === "function") {
            event = new global.CustomEvent("paint-bucket-options-change", {
                detail: detail
            });
        } else {
            event = document.createEvent("CustomEvent");
            event.initCustomEvent("paint-bucket-options-change", false, false, detail);
        }

        global.dispatchEvent(event);
    }

    function notifyUndoStateChange(board) {
        var event;
        var detail;

        if (!board) {
            return;
        }

        detail = {
            board: board.element,
            paintBoard: board,
            canUndo: !!board.undoSnapshot
        };

        if (typeof global.CustomEvent === "function") {
            event = new global.CustomEvent("paint-board-undo-change", {
                detail: detail
            });
        } else {
            event = document.createEvent("CustomEvent");
            event.initCustomEvent("paint-board-undo-change", false, false, detail);
        }

        global.dispatchEvent(event);
    }

    function notifySelectionStateChange(board) {
        var event;
        var detail;

        if (!board) {
            return;
        }

        detail = {
            board: board.element,
            paintBoard: board,
            hasSelection: hasActiveSelection(board)
        };

        if (typeof global.CustomEvent === "function") {
            event = new global.CustomEvent("paint-board-selection-change", {
                detail: detail
            });
        } else {
            event = document.createEvent("CustomEvent");
            event.initCustomEvent("paint-board-selection-change", false, false, detail);
        }

        global.dispatchEvent(event);
    }

    function notifyContentChange(board, options) {
        var event;
        var detail;
        var eventOptions = options || {};

        if (!board) {
            return;
        }

        detail = {
            board: board.element,
            paintBoard: board,
            layerId: board.activeLayerId,
            paintTarget: board.activePaintTarget || "board",
            canvas: board.canvas
        };

        if (eventOptions.refreshLayersPanel) {
            detail.refreshLayersPanel = true;
        }

        if (typeof global.CustomEvent === "function") {
            event = new global.CustomEvent("paint-board-content-change", {
                detail: detail
            });
        } else {
            event = document.createEvent("CustomEvent");
            event.initCustomEvent("paint-board-content-change", false, false, detail);
        }

        global.dispatchEvent(event);
    }

    function extend(target, source) {
        var key;

        for (key in source) {
            if (Object.prototype.hasOwnProperty.call(source, key)) {
                target[key] = source[key];
            }
        }

        return target;
    }

    function getReadableCanvasContext(canvas) {
        return canvas.getContext("2d", {
            willReadFrequently: true
        });
    }

    function PaintBoard(options) {
        var config = extend(extend({}, DEFAULTS), options || {});
        var boardId = config.id || ("paint-board-" + Date.now());
        var baseLayerId = boardId + "-layer-1";
        var container = getContainer(config.containerId);
        var element = document.createElement("div");
        var layers = document.createElement("ol");
        var overlays = document.createElement("div");
        var baseLayer = document.createElement("li");
        var canvas = document.createElement("canvas");
        var tempLayer = createTempLayer(config.width, config.height);
        var selectionLayer = createSelectionLayer(config.width, config.height);
        var context;
        var isPainting = false;
        var activePointerId = null;
        var supportsPointerEvents = typeof global.PointerEvent === "function";
        var clearPreviewOnPaintToolChange = function(event) {
            var mode = event.detail && event.detail.mode;

            if (!isBrushHoverPreviewToolMode(mode)) {
                clearBrushHoverPreview(board);
            }
        };
        var clearSelectionDraftOnToolChange = function(event) {
            var mode = event.detail && event.detail.mode;

            if (mode !== PAINT_TOOL_MODES.LASSO_SELECTION) {
                clearSelectionDraft(board);
            }

            if (mode !== PAINT_TOOL_MODES.CROP_BOARD) {
                cancelCropSession(board);
            }
        };
        var clearSelectionDraftOnSelectionToolChange = function() {
            clearSelectionDraft(board);
        };
        var finishPolygonalSelectionFromEvent = function(event) {
            if (isLassoSelectionToolMode() && isPolygonalSelectionTool()) {
                event.preventDefault();
                finishPolygonalSelection(board, event);
            }
        };
        var clearHoverGuideOnBlur = function() {
            board.hoverGuideControlActive = false;
            board.axisLockMode = null;
            clearHoverGuide(board);
        };
        var refreshSelectionOnZoomChange = function(event) {
            if (event.detail && event.detail.board === board.element) {
                renderLassoSelection(board);
            }
        };
        var stopPainting = function(event) {
            if (board.selectionMove) {
                finishSelectionMove(board, event);
                isPainting = false;
                board.lastPointerPosition = null;
                board.designedBrush2Stroke = null;
                board.pointerStartPosition = null;
                board.previewPointerPosition = null;
                board.previewModifierState = null;
                return;
            }

            if (isPainting && isLassoSelectionToolMode() && isFreehandSelectionTool() && board.lassoSelectionStroke) {
                finishFreehandSelection(board, event);
                commitUndoableAction(board);
                isPainting = false;
                board.lastPointerPosition = null;
                board.designedBrush2Stroke = null;
                board.pointerStartPosition = null;
                board.previewPointerPosition = null;
                board.previewModifierState = null;
                return;
            }

            if (isPainting && isLassoSelectionToolMode() && isBoxSelectionTool() && board.pointerStartPosition) {
                finishBoxSelection(board, event);
                commitUndoableAction(board);
                isPainting = false;
                board.lastPointerPosition = null;
                board.designedBrush2Stroke = null;
                board.pointerStartPosition = null;
                board.previewPointerPosition = null;
                board.previewModifierState = null;
                return;
            }

            if (isPainting && isLassoSelectionToolMode() && isPolygonalSelectionTool()) {
                isPainting = false;
                board.lastPointerPosition = null;
                board.designedBrush2Stroke = null;
                board.pointerStartPosition = null;
                board.previewModifierState = null;
                return;
            }

            if (isPainting && isStraightLineToolMode() && board.pointerStartPosition) {
                paintStraightLinePointerEvent(board, event);
            }

            if (isPainting && isRandomLinesLineStrokeMode() && board.pointerStartPosition) {
                paintRandomLinesLinePointerEvent(board, event);
            }

            if (isPainting && isShapeToolMode() && board.pointerStartPosition) {
                paintShapePointerEvent(board, event);
            }

            if (isPainting && currentPaintToolMode === PAINT_TOOL_MODES.GRADIENT && board.pointerStartPosition) {
                paintGradientPointerEvent(board, event);
            }

            if (isBrushHoverPreviewToolMode() && isPointerInsideCanvas(board, event)) {
                updateBrushHoverPreview(board, event);
            } else {
                clearTempSquare(board);
            }
            commitUndoableAction(board);
            isPainting = false;
            board.lastPointerPosition = null;
            board.designedBrush2Stroke = null;
            board.pointerStartPosition = null;
            board.previewPointerPosition = null;
            board.previewModifierState = null;
        };
        var board;
        var startPainting = function(event) {
            if (!isPrimaryPaintInput(event)) {
                return;
            }

            if (!canUseToolOnEffectivelyBlockedLayer() &&
                isLayerEffectivelyBlocked(board, getActiveLayer(board))) {
                return;
            }

            updateHoverGuideFromPointer(board, event, true);

            if (supportsPointerEvents) {
                activePointerId = typeof event.pointerId === "number" ? event.pointerId : null;
                if (activePointerId !== null) {
                    capturePointer(getPointerCaptureTarget(board), activePointerId);
                }
            }

            isPainting = true;
            rememberPreviewInput(board, event);
            startTempPreview(board, event);
            updateBrushHoverPreview(board, event);
            startPointerAction(board, event);
        };
        var startPaintingFromOutside = function(event) {
            if (!isPrimaryPaintInput(event)) {
                return;
            }

            if (event.target === getBoardInputCanvas(board)) {
                return;
            }

            if (board.floatingPaste &&
                board.floatingPaste.layer &&
                board.floatingPaste.layer.contains(event.target)) {
                return;
            }

            if (isPointerInsideCanvas(board, event)) {
                startPainting(event);
                return;
            }

            if (!canStartActionOutsideCanvas()) {
                return;
            }

            startPainting(event);
        };
        var adjustImageBrushSizeWithWheel = function(event) {
            var delta;
            var currentSize;
            var step;

            if (!event || !event.shiftKey || currentPaintToolMode !== PAINT_TOOL_MODES.IMAGES) {
                return;
            }

            delta = Number(event.deltaY);
            if (!isFinite(delta) || delta === 0) {
                return;
            }

            if (global.AppOpenWindows && typeof global.AppOpenWindows.adjustCurrentImageBrushSize === "function") {
                currentSize = Math.max(16, getCurrentImageBrushSize());
                step = Math.max(4, Math.min(40, Math.round(currentSize * 0.08)));
                event.preventDefault();
                global.AppOpenWindows.adjustCurrentImageBrushSize(delta < 0 ? step : -step);
                updateBrushHoverPreview(board, event);
            }
        };
        var continuePainting = function(event) {
            var isDocumentMove = event && event.currentTarget === document;

            if (isDocumentMove && !isPainting && !(isLassoSelectionToolMode() && isPolygonalSelectionTool() && board.polygonalSelectionPath)) {
                return;
            }

            if (isDocumentMove &&
                isPointerInsideCanvas(board, event) &&
                event.target === getBoardInputCanvas(board)) {
                return;
            }

            updateHoverGuideFromPointer(board, event, true);

            if (!isActivePaintInput(event, activePointerId)) {
                return;
            }

            updateBrushHoverPreview(board, event);

            if (!isPainting && isLassoSelectionToolMode() && isPolygonalSelectionTool() && board.polygonalSelectionPath) {
                updatePolygonalSelectionPreview(board, event);
                return;
            }

            if (!isPainting) {
                return;
            }

            rememberPreviewInput(board, event);
            updateTempPreview(board, event);
            continuePointerAction(board, event);
        };
        var rememberHoverGuidePointer = function(event) {
            updateHoverGuideFromPointer(board, event, false);
        };
        var updatePreviewModifier = function(event) {
            var isPreviewModifier;
            var arrowDelta;
            var keyboardResizeStep;

            if (isEscapeKey(event) && event.type === "keydown") {
                event.preventDefault();
                clearSelection(board);
                return;
            }

            if (event && event.type === "keydown" && isArrowKey(event) &&
                !isEditableEventTarget(event.target) && hasActiveSelection(board)) {
                arrowDelta = getArrowKeyDelta(event);

                if (nudgeSelection(board, arrowDelta.dx, arrowDelta.dy)) {
                    event.preventDefault();
                }

                return;
            }

            if (event && event.type === "keydown" &&
                isImageBrushResizeKey(event) &&
                currentPaintToolMode === PAINT_TOOL_MODES.IMAGES &&
                !isEditableEventTarget(event.target) &&
                !event.ctrlKey && !event.metaKey && !event.altKey) {
                keyboardResizeStep = getProgressiveImageBrushResizeStep();
                event.preventDefault();

                if (global.AppOpenWindows && typeof global.AppOpenWindows.adjustCurrentImageBrushSize === "function") {
                    global.AppOpenWindows.adjustCurrentImageBrushSize(isImageBrushGrowKey(event) ? keyboardResizeStep : -keyboardResizeStep);
                    updateBrushHoverPreview(board, event);
                }
                return;
            }

            if (isSpacePanKey(event) && event.type !== "keyup") {
                clearBrushHoverPreview(board);
            }

            updateHoverGuideFromKey(board, event);

            isPreviewModifier = event &&
                (event.key === "Shift" || event.key === "Alt" || isAxisLockKey(event));

            if (!isPreviewModifier) {
                return;
            }

            updateAxisLockState(board, event);

            if (!isPainting) {
                return;
            }

            event.preventDefault();
            updatePreviewModifierState(board, event);
            updateTempPreviewFromLastPoint(board, event);
        };
        var endPainting = function(event) {
            if (!isPainting) {
                return;
            }

            if (!isActivePaintInput(event, activePointerId)) {
                return;
            }

            rememberPreviewInput(board, event, true);
            stopPainting(event);
            activePointerId = null;
        };
        var leaveCanvas = function() {
            if (!board.selectionMove) {
                clearSelectionMoveCursor(board);
            }

            board.hoverGuidePointerPosition = null;
            board.hoverGuideControlActive = false;
            clearHoverGuide(board);

            if (isPainting) {
                clearBrushHoverPreview(board);
                return;
            }

            if (isShapeToolMode() || isLassoSelectionToolMode()) {
                return;
            }

            isPainting = false;
            board.lastPointerPosition = null;
            board.designedBrush2Stroke = null;
            activePointerId = null;
            board.previewPointerPosition = null;
            board.previewModifierState = null;
            clearBrushHoverPreview(board);
        };

        element.id = boardId;
        element.className = "paint-board";

        if (config.className) {
            element.className += " " + config.className;
        }

        element.style.width = config.width + "px";
        element.style.height = config.height + "px";
        element.style.backgroundColor = config.backgroundColor;

        layers.id = boardId + "-layers";
        layers.className = "paint-board-layers";
        layers.style.width = config.width + "px";
        layers.style.height = config.height + "px";

        overlays.className = "paint-board-overlays";
        overlays.style.width = config.width + "px";
        overlays.style.height = config.height + "px";

        baseLayer.id = baseLayerId;
        baseLayer.className = "paint-board-layer ACTIVE-LAYER";
        baseLayer.setAttribute("data-layer", baseLayerId);
        baseLayer.setAttribute("data-type", "CANVAS");
        baseLayer.style.width = config.width + "px";
        baseLayer.style.height = config.height + "px";

        canvas.id = boardId + "-canvas";
        canvas.className = "paint-board-canvas";
        canvas.setAttribute("data-paint-target", "board");
        canvas.width = config.width;
        canvas.height = config.height;
        canvas.style.width = config.width + "px";
        canvas.style.height = config.height + "px";

        baseLayer.appendChild(canvas);
        layers.appendChild(baseLayer);
        overlays.appendChild(tempLayer);
        overlays.appendChild(selectionLayer);
        element.appendChild(layers);
        element.appendChild(overlays);
        container.appendChild(element);

        context = getReadableCanvasContext(canvas);
        context.fillStyle = config.backgroundColor;
        context.fillRect(0, 0, canvas.width, canvas.height);

        board = {
            id: boardId,
            element: element,
            layersElement: layers,
            overlaysElement: overlays,
            selectionLayerElement: selectionLayer,
            tempLayerElement: tempLayer,
            activeLayerElement: baseLayer,
            activeLayerId: baseLayerId,
            activeNodeId: baseLayerId,
            activePaintTarget: "board",
            inputCanvas: canvas,
            floatingPaste: null,
            cropSession: null,
            straightLinePreview: null,
            canvas: canvas,
            context: context,
            width: config.width,
            height: config.height,
            backgroundColor: config.backgroundColor,
            paintColor: getOppositeColor(config.backgroundColor),
            brushSize: config.brushSize,
            useLayers: config.useLayers,
            layers: normalizeInitialLayers(
                config.layers || (config.useLayers ? createInitialLayers(boardId) : [])
            ),
            selectedLayerIds: [baseLayerId],
            layerSequence: 1,
            getLayers: function() {
                return board.layers;
            },
            getTopLayerAtPoint: function(point) {
                return getTopLayerAtPoint(board, point);
            },
            addLayer: function(options) {
                var previousCanvas = board.inputCanvas || board.canvas;
                var layer;

                if (global.PaintBoardLayersManager && global.PaintBoardLayersManager.addLayer) {
                    layer = global.PaintBoardLayersManager.addLayer(board, options);

                    if (config.paintOnPointer && layer) {
                        rebindCanvasPaintHandlers(previousCanvas, board.inputCanvas || board.canvas, {
                            startPainting: startPainting,
                            continuePainting: continuePainting,
                            leaveCanvas: leaveCanvas,
                            rememberHoverGuidePointer: rememberHoverGuidePointer,
                            finishPolygonalSelectionFromEvent: finishPolygonalSelectionFromEvent
                        }, supportsPointerEvents);
                    }

                    return layer;
                }

                return null;
            },
            duplicateActiveLayer: function() {
                var previousCanvas = board.inputCanvas || board.canvas;
                var duplicatedLayer;

                if (global.PaintBoardLayersManager &&
                    global.PaintBoardLayersManager.duplicateActiveLayer) {
                    duplicatedLayer =
                        global.PaintBoardLayersManager.duplicateActiveLayer(board);

                    if (config.paintOnPointer && duplicatedLayer) {
                        rebindCanvasPaintHandlers(previousCanvas, board.inputCanvas || board.canvas, {
                            startPainting: startPainting,
                            continuePainting: continuePainting,
                            leaveCanvas: leaveCanvas,
                            rememberHoverGuidePointer: rememberHoverGuidePointer,
                            finishPolygonalSelectionFromEvent: finishPolygonalSelectionFromEvent
                        }, supportsPointerEvents);
                    }
                    if (duplicatedLayer) {
                        notifyContentChange(board);
                    }

                    return duplicatedLayer;
                }

                return null;
            },
            addFolder: function(options) {
                var folder;

                if (global.PaintBoardLayersManager && global.PaintBoardLayersManager.addFolder) {
                    folder = global.PaintBoardLayersManager.addFolder(board, options);

                    if (folder) {
                        notifyContentChange(board);
                    }

                    return folder;
                }

                return null;
            },
            moveLayerNode: function(nodeId, targetParentId, targetBeforeId, insertAfter) {
                var moved;

                if (global.PaintBoardLayersManager && global.PaintBoardLayersManager.moveLayerNode) {
                    moved = global.PaintBoardLayersManager.moveLayerNode(
                        board,
                        nodeId,
                        targetParentId,
                        targetBeforeId,
                        insertAfter
                    );

                    if (moved) {
                        notifyContentChange(board);
                    }

                    return moved;
                }

                return false;
            },
            moveLayerNodes: function(nodeIds, targetParentId, targetBeforeId, insertAfter) {
                var moved;

                if (global.PaintBoardLayersManager && global.PaintBoardLayersManager.moveLayerNodes) {
                    moved = global.PaintBoardLayersManager.moveLayerNodes(
                        board,
                        nodeIds,
                        targetParentId,
                        targetBeforeId,
                        insertAfter
                    );

                    if (moved) {
                        notifyContentChange(board);
                    }

                    return moved;
                }

                return false;
            },
            ungroupFolder: function(folderId) {
                var ungrouped;

                if (global.PaintBoardLayersManager && global.PaintBoardLayersManager.ungroupFolder) {
                    ungrouped = global.PaintBoardLayersManager.ungroupFolder(board, folderId);

                    if (ungrouped) {
                        notifyContentChange(board);
                    }

                    return ungrouped;
                }

                return false;
            },
            removeLayer: function(layerId) {
                var previousCanvas = board.inputCanvas || board.canvas;
                var removed;

                if (global.PaintBoardLayersManager && global.PaintBoardLayersManager.removeLayer) {
                    removed = global.PaintBoardLayersManager.removeLayer(board, layerId);

                    if (config.paintOnPointer && removed) {
                        rebindCanvasPaintHandlers(previousCanvas, board.inputCanvas || board.canvas, {
                            startPainting: startPainting,
                            continuePainting: continuePainting,
                            leaveCanvas: leaveCanvas,
                            rememberHoverGuidePointer: rememberHoverGuidePointer,
                            finishPolygonalSelectionFromEvent: finishPolygonalSelectionFromEvent
                        }, supportsPointerEvents);
                    }

                    return removed;
                }

                return false;
            },
            removeLayers: function(layerIds) {
                var previousCanvas = board.inputCanvas || board.canvas;
                var removed;

                if (global.PaintBoardLayersManager && global.PaintBoardLayersManager.removeLayers) {
                    removed = global.PaintBoardLayersManager.removeLayers(board, layerIds);

                    if (config.paintOnPointer && removed) {
                        rebindCanvasPaintHandlers(previousCanvas, board.inputCanvas || board.canvas, {
                            startPainting: startPainting,
                            continuePainting: continuePainting,
                            leaveCanvas: leaveCanvas,
                            rememberHoverGuidePointer: rememberHoverGuidePointer,
                            finishPolygonalSelectionFromEvent: finishPolygonalSelectionFromEvent
                        }, supportsPointerEvents);
                    }

                    return removed;
                }

                return false;
            },
            setActiveLayer: function(layerId, paintTarget) {
                var previousCanvas = board.inputCanvas || board.canvas;
                var activated;

                if (global.PaintBoardLayersManager && global.PaintBoardLayersManager.setActiveLayer) {
                    activated = global.PaintBoardLayersManager.setActiveLayer(
                        board,
                        layerId,
                        paintTarget
                    );

                    if (config.paintOnPointer && activated) {
                        rebindCanvasPaintHandlers(previousCanvas, board.inputCanvas || board.canvas, {
                            startPainting: startPainting,
                            continuePainting: continuePainting,
                            leaveCanvas: leaveCanvas,
                            rememberHoverGuidePointer: rememberHoverGuidePointer,
                            finishPolygonalSelectionFromEvent: finishPolygonalSelectionFromEvent
                        }, supportsPointerEvents);
                    }

                    return activated;
                }

                return false;
            },
            setActiveNode: function(nodeId) {
                var previousCanvas = board.inputCanvas || board.canvas;
                var activated;

                if (global.PaintBoardLayersManager && global.PaintBoardLayersManager.setActiveNode) {
                    activated = global.PaintBoardLayersManager.setActiveNode(board, nodeId);

                    if (config.paintOnPointer && activated &&
                        previousCanvas !== (board.inputCanvas || board.canvas)) {
                        rebindCanvasPaintHandlers(previousCanvas, board.inputCanvas || board.canvas, {
                            startPainting: startPainting,
                            continuePainting: continuePainting,
                            leaveCanvas: leaveCanvas,
                            rememberHoverGuidePointer: rememberHoverGuidePointer,
                            adjustImageBrushSizeWithWheel: adjustImageBrushSizeWithWheel,
                            finishPolygonalSelectionFromEvent: finishPolygonalSelectionFromEvent
                        }, supportsPointerEvents);
                    }

                    return activated;
                }

                return false;
            },
            setLayerSelection: function(layerIds, activeLayerId, paintTarget) {
                var previousCanvas = board.inputCanvas || board.canvas;
                var selected;

                if (global.PaintBoardLayersManager && global.PaintBoardLayersManager.setLayerSelection) {
                    selected = global.PaintBoardLayersManager.setLayerSelection(
                        board,
                        layerIds,
                        activeLayerId,
                        paintTarget
                    );

                    if (config.paintOnPointer && selected) {
                        rebindCanvasPaintHandlers(previousCanvas, board.inputCanvas || board.canvas, {
                            startPainting: startPainting,
                            continuePainting: continuePainting,
                            leaveCanvas: leaveCanvas,
                            rememberHoverGuidePointer: rememberHoverGuidePointer,
                            finishPolygonalSelectionFromEvent: finishPolygonalSelectionFromEvent
                        }, supportsPointerEvents);
                    }

                    return selected;
                }

                return false;
            },
            setLayerVisibility: function(layerId, visible) {
                if (global.PaintBoardLayersManager && global.PaintBoardLayersManager.setLayerVisibility) {
                    return global.PaintBoardLayersManager.setLayerVisibility(board, layerId, visible);
                }

                return false;
            },
            setFolderExpanded: function(folderId, expanded) {
                if (global.PaintBoardLayersManager && global.PaintBoardLayersManager.setFolderExpanded) {
                    return global.PaintBoardLayersManager.setFolderExpanded(board, folderId, expanded);
                }

                return false;
            },
            setLayerBlocked: function(layerId, blocked) {
                if (global.PaintBoardLayersManager && global.PaintBoardLayersManager.setLayerBlocked) {
                    return global.PaintBoardLayersManager.setLayerBlocked(board, layerId, blocked);
                }

                return false;
            },
            setLayerLabel: function(layerId, label) {
                if (global.PaintBoardLayersManager && global.PaintBoardLayersManager.setLayerLabel) {
                    return global.PaintBoardLayersManager.setLayerLabel(board, layerId, label);
                }

                return false;
            },
            setLayerOpacity: function(layerId, opacity) {
                if (global.PaintBoardLayersManager && global.PaintBoardLayersManager.setLayerOpacity) {
                    return global.PaintBoardLayersManager.setLayerOpacity(board, layerId, opacity);
                }

                return false;
            },
            setLayerMask: function(layerId, mask) {
                if (global.PaintBoardLayersManager && global.PaintBoardLayersManager.setLayerMask) {
                    return global.PaintBoardLayersManager.setLayerMask(board, layerId, mask);
                }

                return false;
            },
            getLayerMaskCanvas: function(layerId) {
                if (global.PaintBoardLayersManager &&
                    global.PaintBoardLayersManager.getLayerMaskCanvas) {
                    return global.PaintBoardLayersManager.getLayerMaskCanvas(board, layerId);
                }

                return null;
            },
            setLayersOrder: function(layers) {
                if (global.PaintBoardLayersManager && global.PaintBoardLayersManager.setLayersOrder) {
                    return global.PaintBoardLayersManager.setLayersOrder(board, layers);
                }

                return false;
            },
            mergeSelectedLayers: function() {
                var previousCanvas = board.inputCanvas || board.canvas;
                var mergedLayer;

                if (global.PaintBoardLayersManager &&
                    global.PaintBoardLayersManager.mergeSelectedLayers) {
                    mergedLayer = global.PaintBoardLayersManager.mergeSelectedLayers(board);

                    if (config.paintOnPointer && mergedLayer) {
                        rebindCanvasPaintHandlers(previousCanvas, board.inputCanvas || board.canvas, {
                            startPainting: startPainting,
                            continuePainting: continuePainting,
                            leaveCanvas: leaveCanvas,
                            rememberHoverGuidePointer: rememberHoverGuidePointer,
                            finishPolygonalSelectionFromEvent: finishPolygonalSelectionFromEvent
                        }, supportsPointerEvents);
                    }
                    if (mergedLayer) {
                        notifyContentChange(board);
                    }

                    return mergedLayer;
                }

                return false;
            },
            createFlattenedCanvas: function() {
                if (global.PaintBoardLayersManager &&
                    global.PaintBoardLayersManager.createFlattenedCanvas) {
                    return global.PaintBoardLayersManager.createFlattenedCanvas(board);
                }

                return null;
            },
            createActiveLayerCanvas: function() {
                return createActiveLayerExportCanvas(board);
            },
            flattenImage: function() {
                var previousCanvas = board.inputCanvas || board.canvas;
                var flattened;

                if (global.PaintBoardLayersManager && global.PaintBoardLayersManager.flattenImage) {
                    flattened = global.PaintBoardLayersManager.flattenImage(board);

                    if (config.paintOnPointer && flattened) {
                        rebindCanvasPaintHandlers(previousCanvas, board.inputCanvas || board.canvas, {
                            startPainting: startPainting,
                            continuePainting: continuePainting,
                            leaveCanvas: leaveCanvas,
                            rememberHoverGuidePointer: rememberHoverGuidePointer,
                            finishPolygonalSelectionFromEvent: finishPolygonalSelectionFromEvent
                        }, supportsPointerEvents);
                    }
                    if (flattened) {
                        notifyContentChange(board);
                    }

                    return flattened;
                }

                return false;
            },
            lastPointerPosition: null,
            previewPointerPosition: null,
            previewModifierState: null,
            axisLockMode: null,
            hoverGuidePointerPosition: null,
            hoverGuideControlActive: false,
            designedBrush2Stroke: null,
            lassoSelectionStroke: null,
            polygonalSelectionPath: null,
            selection: null,
            pointerStartPosition: null,
            undoSnapshot: null,
            pendingUndoSnapshot: null,
            actionHasChanges: false,
            clear: function() {
                clear(board);
            },
            clearSelection: function() {
                clearSelection(board);
            },
            hasSelection: function() {
                return hasActiveSelection(board);
            },
            selectAll: function() {
                return selectAll(board);
            },
            reverseSelection: function() {
                return reverseSelection(board);
            },
            getClipboardCanvas: function() {
                return getClipboardCanvas(board);
            },
            samplePixelAt: function(x, y) {
                return samplePixelAt(board, x, y);
            },
            drawSampleRegion: function(targetContext, options) {
                return drawSampleRegion(board, targetContext, options);
            },
            fillSelectionWithFrontColor: function() {
                return fillSelectionWithFrontColor(board);
            },
            fillSelectionOrActiveLayerWithColor: function(color) {
                return fillSelectionOrActiveLayerWithColor(board, color);
            },
            deleteSelection: function() {
                return deleteSelection(board);
            },
            paintAt: function(x, y) {
                paintAt(board, x, y);
            },
            drawImage: function(image, x, y) {
                drawImage(board, image, x, y);
            },
            startFloatingPaste: function(image, metadata) {
                startFloatingPaste(board, image, metadata);
            },
            transformActiveLayer: function() {
                return transformActiveLayer(board);
            },
            commitFloatingPaste: function() {
                return commitFloatingPaste(board);
            },
            cancelFloatingPaste: function() {
                return cancelFloatingPaste(board);
            },
            cancelFloatingPasteDistortion: function() {
                return cancelFloatingPasteDistortion(board);
            },
            setFloatingPasteTransformAlgorithm: function(algorithm) {
                return setFloatingPasteTransformAlgorithm(board, algorithm);
            },
            setFloatingPasteWarpRoundBehavior: function(active) {
                return setFloatingPasteWarpRoundBehavior(board, active);
            },
            setFloatingPasteTransformOperation: function(operation) {
                return setFloatingPasteTransformOperation(board, operation);
            },
            setFloatingPasteDistortMode: function(active) {
                return setFloatingPasteDistortMode(board, active);
            },
            setSize: function(width, height) {
                setSize(board, width, height);
            },
            resizeTo: function(width, height, options) {
                return resizeTo(board, width, height, options);
            },
            cropToSelection: function() {
                return cropToSelection(board);
            },
            startCrop: function() {
                return startCropSession(board);
            },
            commitCrop: function() {
                return commitCropSession(board);
            },
            cancelCrop: function() {
                return cancelCropSession(board);
            },
            setCropSquareAspectRatio: function(active) {
                return applyCropSquareAspectRatio(board, active);
            },
            refreshCrop: function() {
                return renderCropSession(board);
            },
            isCropping: function() {
                return !!board.cropSession;
            },
            setBackgroundColor: function(backgroundColor) {
                setBackgroundColor(board, backgroundColor);
            },
            save: function() {
                return save(board, config);
            },
            undo: function() {
                return undo(board);
            },
            canUndo: function() {
                return !!board.undoSnapshot;
            },
            destroy: function() {
                destroy(board, {
                    supportsPointerEvents: supportsPointerEvents,
                    startPainting: startPainting,
                    startPaintingFromOutside: startPaintingFromOutside,
                    adjustImageBrushSizeWithWheel: adjustImageBrushSizeWithWheel,
                    container: container,
                    continuePainting: continuePainting,
                    rememberHoverGuidePointer: rememberHoverGuidePointer,
                    endPainting: endPainting,
                    leaveCanvas: leaveCanvas,
                    finishPolygonalSelectionFromEvent: finishPolygonalSelectionFromEvent,
                    updatePreviewModifier: updatePreviewModifier,
                    clearHoverGuideOnBlur: clearHoverGuideOnBlur,
                    refreshSelectionOnZoomChange: refreshSelectionOnZoomChange
                }, {
                    clearPreviewOnPaintToolChange: clearPreviewOnPaintToolChange,
                    clearSelectionDraftOnToolChange: clearSelectionDraftOnToolChange,
                    clearSelectionDraftOnSelectionToolChange: clearSelectionDraftOnSelectionToolChange
                });
            }
        };

        if (config.paintOnPointer) {
            if (supportsPointerEvents) {
                bindCanvasPaintHandlers(canvas, {
                    startPainting: startPainting,
                    adjustImageBrushSizeWithWheel: adjustImageBrushSizeWithWheel,
                    continuePainting: continuePainting,
                    leaveCanvas: leaveCanvas,
                    rememberHoverGuidePointer: rememberHoverGuidePointer,
                    finishPolygonalSelectionFromEvent: finishPolygonalSelectionFromEvent
                }, true, true);
                container.addEventListener("pointerdown", startPaintingFromOutside);
                container.addEventListener("wheel", adjustImageBrushSizeWithWheel);
                document.addEventListener("pointermove", continuePainting, true);
                document.addEventListener("pointerup", endPainting, true);
                document.addEventListener("pointercancel", endPainting, true);
            } else {
                bindCanvasPaintHandlers(canvas, {
                    startPainting: startPainting,
                    adjustImageBrushSizeWithWheel: adjustImageBrushSizeWithWheel,
                    continuePainting: continuePainting,
                    leaveCanvas: leaveCanvas,
                    rememberHoverGuidePointer: rememberHoverGuidePointer,
                    finishPolygonalSelectionFromEvent: finishPolygonalSelectionFromEvent
                }, false, true);
                container.addEventListener("mousedown", startPaintingFromOutside);
                container.addEventListener("wheel", adjustImageBrushSizeWithWheel);
                document.addEventListener("mousemove", continuePainting, true);
                document.addEventListener("mouseup", endPainting, true);
            }

            document.addEventListener("keydown", updatePreviewModifier);
            document.addEventListener("keyup", updatePreviewModifier);
            global.addEventListener("blur", clearHoverGuideOnBlur);
            global.addEventListener("paint-tools-change", clearPreviewOnPaintToolChange);
            global.addEventListener("paint-tools-change", clearSelectionDraftOnToolChange);
            global.addEventListener("paint-selection-tool-change", clearSelectionDraftOnSelectionToolChange);
        }
        global.addEventListener("paint-board-zoom-change", refreshSelectionOnZoomChange);
        registerBoard(board);

        return board;
    }

    function getContainer(containerId) {
        var container;

        if (!containerId) {
            container = document.createElement("div");
            container.id = "paint-board-container-" + Date.now();
            document.body.appendChild(container);
            return container;
        }

        container = document.getElementById(containerId);

        if (!container) {
            throw new Error("PaintBoard container not found: " + containerId);
        }

        return container;
    }

    function clear(board) {
        cancelFloatingPaste(board);
        beginUndoableAction(board);
        markUndoableChange(board);
        board.context.clearRect(0, 0, board.canvas.width, board.canvas.height);
        board.context.fillStyle = board.backgroundColor;
        board.context.fillRect(0, 0, board.canvas.width, board.canvas.height);
        commitUndoableAction(board);
    }

    function createTempLayer(width, height) {
        if (global.PaintBoardTempLayer && global.PaintBoardTempLayer.create) {
            return global.PaintBoardTempLayer.create({
                width: width,
                height: height
            });
        }

        return document.createElement("div");
    }

    function createSelectionLayer(width, height) {
        var selectionLayer = document.createElement("div");

        selectionLayer.className = "paint-board-selection-layer";
        selectionLayer.style.width = width + "px";
        selectionLayer.style.height = height + "px";

        return selectionLayer;
    }

    function setSize(board, width, height) {
        cancelFloatingPaste(board);
        cancelCropSession(board);
        board.width = width;
        board.height = height;
        board.element.style.width = width + "px";
        board.element.style.height = height + "px";
        board.layersElement.style.width = width + "px";
        board.layersElement.style.height = height + "px";
        board.overlaysElement.style.width = width + "px";
        board.overlaysElement.style.height = height + "px";
        setSelectionLayerSize(board.selectionLayerElement, width, height);
        setTempLayerSize(board.tempLayerElement, width, height);
        board.activeLayerElement.style.width = width + "px";
        board.activeLayerElement.style.height = height + "px";
        board.canvas.width = width;
        board.canvas.height = height;
        board.canvas.style.width = width + "px";
        board.canvas.style.height = height + "px";
        updateBoardRulesSize(board, width, height);
        refreshLayerMasks(board);
        clearSelection(board);
        clear(board);
    }

    function setTempLayerSize(tempLayer, width, height) {
        if (global.PaintBoardTempLayer && global.PaintBoardTempLayer.setSize) {
            global.PaintBoardTempLayer.setSize(tempLayer, width, height);
            return;
        }

        if (!tempLayer) {
            return;
        }

        tempLayer.style.width = width + "px";
        tempLayer.style.height = height + "px";
    }

    function refreshLayerMasks(board) {
        if (global.PaintBoardLayersManager &&
            global.PaintBoardLayersManager.applyLayerMasksToElements) {
            global.PaintBoardLayersManager.applyLayerMasksToElements(board);
        }
    }

    function refreshActiveLayerMask(board, force) {
        if (board &&
            (force || board.activePaintTarget === "mask") &&
            global.PaintBoardLayersManager &&
            global.PaintBoardLayersManager.applyLayerMaskToElement) {
            global.PaintBoardLayersManager.applyLayerMaskToElement(
                board,
                board.activeLayerId
            );
        }
    }

    function scheduleActiveLayerMaskRefresh(board, force) {
        var schedule;

        if (!board ||
            (!force && board.activePaintTarget !== "mask") ||
            board.pendingActiveLayerMaskRefresh) {
            return;
        }

        schedule = global.requestAnimationFrame || function(callback) {
            return global.setTimeout(callback, 16);
        };
        board.pendingActiveLayerMaskRefresh = true;
        schedule(function() {
            board.pendingActiveLayerMaskRefresh = false;
            refreshActiveLayerMask(board, force);
        });
    }

    function setSelectionLayerSize(selectionLayer, width, height) {
        if (!selectionLayer) {
            return;
        }

        selectionLayer.style.width = width + "px";
        selectionLayer.style.height = height + "px";
    }

    var MAX_CANVAS_PIXELS = 9000000;

    function isCanvasSizeAllowed(width, height) {
        return width > 0 &&
            height > 0 &&
            (width * height) <= MAX_CANVAS_PIXELS;
    }

    // Resizes the board to the given pixel size while keeping the painted image
    // of every layer (anchored at the top-left corner). Throwaway, non-document
    // state (the active selection, any floating paste and the temp preview layer)
    // is discarded on purpose, since it must not survive a resize. Returns true
    // when the resize was applied, or false when the requested size is rejected
    // (non-positive or above MAX_CANVAS_PIXELS).
    function resizeTo(board, width, height, options) {
        width = Math.floor(width);
        height = Math.floor(height);

        if (!board || !isCanvasSizeAllowed(width, height)) {
            return false;
        }

        // Drop temporary, non-document state before changing dimensions.
        cancelFloatingPaste(board);
        cancelCropSession(board);
        clearSelection(board);
        clearTempSquare(board);

        applyBoardScaleResize(board, width, height, options || {});
        return true;
    }

    function applyBoardScaleResize(board, width, height, options) {
        var layerCanvases;
        var i;

        layerCanvases = board.layersElement ?
            board.layersElement.querySelectorAll(".paint-board-canvas") : [];

        for (i = 0; i < layerCanvases.length; i++) {
            resizeCanvasScalingContent(
                layerCanvases[i],
                width,
                height,
                normalizeResizeResampling(options.resample || options.interpolation)
            );
        }

        board.width = width;
        board.height = height;
        board.element.style.width = width + "px";
        board.element.style.height = height + "px";
        board.layersElement.style.width = width + "px";
        board.layersElement.style.height = height + "px";
        board.overlaysElement.style.width = width + "px";
        board.overlaysElement.style.height = height + "px";
        setSelectionLayerSize(board.selectionLayerElement, width, height);
        setTempLayerSize(board.tempLayerElement, width, height);
        resizeLayerElements(board, width, height);
        board.context = getReadableCanvasContext(board.canvas);
        updateBoardRulesSize(board, width, height);
        resizeBoardWindowToContent(board, width, height);
        refreshLayerMasks(board);

        if (global.Zoom && global.Zoom.updateBoardLayout) {
            global.Zoom.updateBoardLayout(board.element);
        }
    }

    function normalizeResizeResampling(resampling) {
        var value = String(resampling || "").toLowerCase();

        // Honor any algorithm that has a real implementation in the scale
        // engine (nearest-neighbor, bilinear, bicubic, area-average,
        // pixel-art, ...). Everything else falls back to Bicubic.
        if (global.ScaleTransformAlgorithms &&
            global.ScaleTransformAlgorithms.hasAlgorithm &&
            global.ScaleTransformAlgorithms.hasAlgorithm(value)) {
            return value;
        }

        return "bicubic";
    }

    function resizeCanvasScalingContent(canvas, width, height, resampling) {
        var snapshot;
        var snapshotContext;
        var context;

        if (!canvas) {
            return;
        }

        snapshot = document.createElement("canvas");
        snapshot.width = canvas.width;
        snapshot.height = canvas.height;
        snapshotContext = snapshot.getContext("2d");
        snapshotContext.drawImage(canvas, 0, 0);

        canvas.width = width;
        canvas.height = height;
        canvas.style.width = width + "px";
        canvas.style.height = height + "px";

        context = getReadableCanvasContext(canvas);
        if (global.ScaleTransformAlgorithms &&
            global.ScaleTransformAlgorithms.hasAlgorithm &&
            global.ScaleTransformAlgorithms.hasAlgorithm(resampling)) {
            global.ScaleTransformAlgorithms.render(context, snapshot, [
                { x: 0, y: 0 },
                { x: width, y: 0 },
                { x: width, y: height },
                { x: 0, y: height }
            ], resampling);
            return;
        }

        context.save();
        context.imageSmoothingEnabled = true;
        context.imageSmoothingQuality = "high";
        context.drawImage(snapshot, 0, 0, width, height);
        context.restore();
    }

    // Crops (or extends) the board so its new top-left origin is (cropX, cropY)
    // and its new size is width x height, all measured in current board pixels.
    // The painted image of every layer is kept and shifted by (-cropX, -cropY):
    // pixels outside the crop rectangle are discarded and any area beyond the old
    // board edges is expanded according to the selected crop fill mode
    // (transparent/white/black/front/background). cropX/cropY may be negative (the board
    // grows on the top/left) and the rectangle may reach past the old board edges
    // (the board grows on the right/bottom). Returns true when applied, or false
    // when the requested size is rejected (non-positive or above MAX_CANVAS_PIXELS).
    function cropBoardTo(board, cropX, cropY, width, height) {
        var fillColor;

        cropX = Math.round(cropX);
        cropY = Math.round(cropY);
        width = Math.floor(width);
        height = Math.floor(height);

        if (!board || !isCanvasSizeAllowed(width, height)) {
            return false;
        }

        // Drop temporary, non-document state before changing dimensions.
        cancelFloatingPaste(board);
        clearSelection(board);
        clearTempSquare(board);

        fillColor = getCropExpansionBackgroundColor(board);

        applyBoardResize(board, width, height, -cropX, -cropY, {
            fillExpansionWithBackground: fillColor !== null,
            fillColor: fillColor
        });
        return true;
    }

    function cropToSelection(board) {
        var bounds;

        if (!hasActiveSelection(board)) {
            return false;
        }

        bounds = getSelectionMaskBounds(board.selection.maskCanvas);
        if (!bounds || !bounds.width || !bounds.height) {
            return false;
        }

        if (!cropBoardTo(board, bounds.left, bounds.top, bounds.width, bounds.height)) {
            return false;
        }

        notifyContentChange(board);
        return true;
    }

    function getCropExpansionBackgroundColor(board) {
        var fillMode = getCropExpansionFillMode();

        if (fillMode === "transparent") {
            return null;
        }

        if (fillMode === "white") {
            return "#ffffff";
        }

        if (fillMode === "black") {
            return "#000000";
        }

        if (fillMode === "front-color") {
            if (global.AppOpenWindows &&
                typeof global.AppOpenWindows.getFrontColor === "function") {
                return global.AppOpenWindows.getFrontColor();
            }

            if (global.App && global.App.memory && global.App.memory.currentColor) {
                return global.App.memory.currentColor;
            }
        }

        if (global.AppOpenWindows &&
            typeof global.AppOpenWindows.getBackgroundColor === "function") {
            return global.AppOpenWindows.getBackgroundColor();
        }

        return board && board.backgroundColor ? board.backgroundColor : "#ffffff";
    }

    function getCropExpansionFillMode() {
        var mode = global.App && global.App.memory ?
            String(global.App.memory.cropExpansionFillMode || "") : "";

        if (mode === "transparent" ||
            mode === "white" ||
            mode === "black" ||
            mode === "front-color" ||
            mode === "background-color") {
            return mode;
        }

        return "background-color";
    }

    // Shared core that resizes the board element, every layer canvas and the
    // overlay layers to the new size, keeping each layer's pixels anchored at the
    // given offset, then updates the rulers and zoom layout. The containing window
    // deliberately keeps its current size when a crop is applied.
    function applyBoardResize(board, width, height, offsetX, offsetY, options) {
        var layerCanvases;
        var backgroundCanvas;
        var fillColor;
        var i;

        // Preserve each layer's pixels while its backing canvas is resized.
        layerCanvases = board.layersElement ?
            board.layersElement.querySelectorAll(".paint-board-canvas") : [];
        backgroundCanvas = getBoardBackgroundCanvas(board, layerCanvases);
        fillColor = options && options.fillExpansionWithBackground ?
            (options.fillColor || board.backgroundColor) : null;
        for (i = 0; i < layerCanvases.length; i++) {
            resizeCanvasPreservingContent(
                layerCanvases[i],
                width,
                height,
                offsetX,
                offsetY,
                layerCanvases[i] === backgroundCanvas ? fillColor : null
            );
        }

        board.width = width;
        board.height = height;
        board.element.style.width = width + "px";
        board.element.style.height = height + "px";
        board.layersElement.style.width = width + "px";
        board.layersElement.style.height = height + "px";
        board.overlaysElement.style.width = width + "px";
        board.overlaysElement.style.height = height + "px";
        setSelectionLayerSize(board.selectionLayerElement, width, height);
        setTempLayerSize(board.tempLayerElement, width, height);
        resizeLayerElements(board, width, height);
        updateBoardRulesSize(board, width, height);
        refreshLayerMasks(board);

        if (global.Zoom && global.Zoom.updateBoardLayout) {
            global.Zoom.updateBoardLayout(board.element);
        }
    }

    // Grows/shrinks the containing window so the new board (plus its rulers) fits
    // its content area, mirroring how the window is sized when first created.
    // No-op for boards that are not hosted inside a window.
    function resizeBoardWindowToContent(board, width, height) {
        var ruleSize;

        if (!board.window || typeof board.window.scaleToContent !== "function") {
            return;
        }

        ruleSize = (board.rules && typeof board.rules.ruleSize === "number") ?
            board.rules.ruleSize : 0;
        board.window.scaleToContent(width + ruleSize, height + ruleSize);
    }

    function getBoardBackgroundCanvas(board, layerCanvases) {
        var layers = board && board.layers ? board.layers : [];
        var layerElement;
        var backgroundLayerId = null;
        var i;

        for (i = 0; i < layers.length; i++) {
            if (layers[i] && layers[i].background) {
                backgroundLayerId = layers[i].id;
                break;
            }
        }

        if (backgroundLayerId && board && board.layersElement) {
            layerElement = board.layersElement.querySelector('[data-layer="' + backgroundLayerId + '"]');
            if (layerElement) {
                return layerElement.querySelector('[data-paint-target="board"]') || null;
            }
        }

        return layerCanvases && layerCanvases.length ? layerCanvases[0] : null;
    }

    // Resizes a single canvas, keeping its current content anchored at the given
    // offset (defaults to the top-left corner). Shrinking clips the overflow.
    // When fillColor is provided, only the newly exposed area is filled with that
    // color before the previous image is drawn back (used by crop expansion on
    // the background layer).
    function resizeCanvasPreservingContent(canvas, width, height, offsetX, offsetY, fillColor) {
        var snapshot = null;
        var snapshotContext;
        var context;
        var previousWidth;
        var previousHeight;

        if (!canvas) {
            return;
        }

        offsetX = offsetX || 0;
        offsetY = offsetY || 0;
        previousWidth = canvas.width;
        previousHeight = canvas.height;

        if (previousWidth > 0 && previousHeight > 0) {
            snapshot = document.createElement("canvas");
            snapshot.width = previousWidth;
            snapshot.height = previousHeight;
            snapshotContext = snapshot.getContext("2d");
            snapshotContext.drawImage(canvas, 0, 0);
        }

        canvas.width = width;
        canvas.height = height;
        canvas.style.width = width + "px";
        canvas.style.height = height + "px";

        context = canvas.getContext("2d");

        if (fillColor) {
            fillExpandedArea(context, width, height, previousWidth, previousHeight, offsetX, offsetY, fillColor);
        }

        if (snapshot) {
            context.drawImage(snapshot, offsetX, offsetY);
        }
    }

    function fillExpandedArea(context, width, height, previousWidth, previousHeight, offsetX, offsetY, fillColor) {
        var overlapLeft;
        var overlapTop;
        var overlapRight;
        var overlapBottom;

        if (!context || !fillColor || width <= 0 || height <= 0) {
            return;
        }

        overlapLeft = clamp(offsetX, 0, width);
        overlapTop = clamp(offsetY, 0, height);
        overlapRight = clamp(offsetX + previousWidth, 0, width);
        overlapBottom = clamp(offsetY + previousHeight, 0, height);

        context.save();
        context.fillStyle = fillColor;

        // No overlap means the previous image sits fully outside the new canvas.
        if (overlapRight <= overlapLeft || overlapBottom <= overlapTop) {
            context.fillRect(0, 0, width, height);
            context.restore();
            return;
        }

        if (overlapTop > 0) {
            context.fillRect(0, 0, width, overlapTop);
        }
        if (overlapBottom < height) {
            context.fillRect(0, overlapBottom, width, height - overlapBottom);
        }
        if (overlapLeft > 0) {
            context.fillRect(0, overlapTop, overlapLeft, overlapBottom - overlapTop);
        }
        if (overlapRight < width) {
            context.fillRect(overlapRight, overlapTop, width - overlapRight, overlapBottom - overlapTop);
        }

        context.restore();
    }

    function resizeLayerElements(board, width, height) {
        var layerItems;
        var i;

        if (!board || !board.layersElement) {
            return;
        }

        layerItems = board.layersElement.querySelectorAll(".paint-board-layer");
        for (i = 0; i < layerItems.length; i++) {
            layerItems[i].style.width = width + "px";
            layerItems[i].style.height = height + "px";
        }
    }

    function setBackgroundColor(board, backgroundColor) {
        beginUndoableAction(board);
        markUndoableChange(board);
        board.backgroundColor = backgroundColor;
        board.paintColor = getOppositeColor(backgroundColor);
        board.element.style.backgroundColor = backgroundColor;
        clear(board);
        commitUndoableAction(board);
    }

    function captureBoardSnapshot(board) {
        return {
            width: board.canvas.width,
            height: board.canvas.height,
            backgroundColor: board.backgroundColor,
            imageData: board.context.getImageData(0, 0, board.canvas.width, board.canvas.height)
        };
    }

    function restoreBoardSnapshot(board, snapshot) {
        var companionContext;

        if (!snapshot || !snapshot.imageData) {
            return false;
        }

        cancelFloatingPaste(board);
        cancelCropSession(board);
        board.width = snapshot.width;
        board.height = snapshot.height;
        board.backgroundColor = snapshot.backgroundColor;
        board.paintColor = getOppositeColor(snapshot.backgroundColor);
        board.element.style.width = snapshot.width + "px";
        board.element.style.height = snapshot.height + "px";
        board.element.style.backgroundColor = snapshot.backgroundColor;
        board.layersElement.style.width = snapshot.width + "px";
        board.layersElement.style.height = snapshot.height + "px";
        board.overlaysElement.style.width = snapshot.width + "px";
        board.overlaysElement.style.height = snapshot.height + "px";
        setSelectionLayerSize(board.selectionLayerElement, snapshot.width, snapshot.height);
        setTempLayerSize(board.tempLayerElement, snapshot.width, snapshot.height);
        board.activeLayerElement.style.width = snapshot.width + "px";
        board.activeLayerElement.style.height = snapshot.height + "px";
        board.canvas.width = snapshot.width;
        board.canvas.height = snapshot.height;
        board.canvas.style.width = snapshot.width + "px";
        board.canvas.style.height = snapshot.height + "px";
        updateBoardRulesSize(board, snapshot.width, snapshot.height);
        clearSelection(board);
        board.context.putImageData(snapshot.imageData, 0, 0);

        if (snapshot.companionCanvas && snapshot.companionSnapshot) {
            companionContext = snapshot.companionCanvas.getContext("2d");
            companionContext.clearRect(0, 0, snapshot.companionCanvas.width, snapshot.companionCanvas.height);
            companionContext.drawImage(snapshot.companionSnapshot, 0, 0);
        }

        // Actions that touch layers other than the active one (a folder moved
        // with the pointer tool) record them here, since the snapshot above
        // only covers board.canvas and its linked companion.
        (snapshot.extraCanvases || []).forEach(function(entry) {
            var context;

            if (!entry || !entry.canvas || !entry.snapshot) {
                return;
            }

            context = entry.canvas.getContext("2d");
            context.clearRect(0, 0, entry.canvas.width, entry.canvas.height);
            context.drawImage(entry.snapshot, 0, 0);
        });

        refreshLayerMasks(board);
        return true;
    }

    function beginUndoableAction(board) {
        if (!board || board.pendingUndoSnapshot) {
            return;
        }

        board.pendingUndoSnapshot = captureBoardSnapshot(board);
        board.actionHasChanges = false;
    }

    function markUndoableChange(board) {
        if (!board || !board.pendingUndoSnapshot) {
            return;
        }

        board.actionHasChanges = true;
    }

    function commitUndoableAction(board) {
        var contentChanged;

        if (!board) {
            return;
        }

        contentChanged = !!(board.pendingUndoSnapshot && board.actionHasChanges);

        if (contentChanged) {
            board.undoSnapshot = board.pendingUndoSnapshot;
        }

        board.pendingUndoSnapshot = null;
        board.actionHasChanges = false;
        notifyUndoStateChange(board);
        if (contentChanged) {
            refreshActiveLayerMask(board);
            notifyContentChange(board);
        }
    }

    function undo(board) {
        var snapshot;

        if (!board || !board.undoSnapshot) {
            return false;
        }

        snapshot = board.undoSnapshot;
        board.undoSnapshot = null;
        board.pendingUndoSnapshot = null;
        board.actionHasChanges = false;
        board.lastPointerPosition = null;
        board.designedBrush2Stroke = null;
        board.pointerStartPosition = null;
        clearTempSquare(board);
        notifyUndoStateChange(board);
        if (!restoreBoardSnapshot(board, snapshot)) {
            return false;
        }
        notifyContentChange(board, {
            refreshLayersPanel: true
        });
        return true;
    }

    function getPointerPosition(board, event) {
        return applyAxisLock(board, getClampedPointerPosition(board, event));
    }

    function getPreviewPointerPosition(board, event) {
        if (isLassoSelectionToolMode() ||
            isShapeToolMode() ||
            isStraightLineToolMode() ||
            currentPaintToolMode === PAINT_TOOL_MODES.GRADIENT) {
            return getSelectionPointerPosition(board, event);
        }

        return getPointerPosition(board, event);
    }

    function getSelectionPointerPosition(board, event) {
        return applyAxisLock(board, getUnclampedPointerPosition(board, event));
    }

    function getUnclampedPointerPosition(board, event) {
        var rect = getBoardInputRect(board);
        var scaleX = board.canvas.width / rect.width;
        var scaleY = board.canvas.height / rect.height;

        return {
            x: Math.floor((event.clientX - rect.left) * scaleX),
            y: Math.floor((event.clientY - rect.top) * scaleY)
        };
    }

    function getClampedPointerPosition(board, event) {
        var rect = getBoardInputRect(board);
        var scaleX = board.canvas.width / rect.width;
        var scaleY = board.canvas.height / rect.height;

        return {
            x: clamp(Math.floor((event.clientX - rect.left) * scaleX), 0, board.canvas.width),
            y: clamp(Math.floor((event.clientY - rect.top) * scaleY), 0, board.canvas.height)
        };
    }

    function getCanvasPointerPosition(board, event) {
        var rect = getBoardInputRect(board);
        var scaleX;
        var scaleY;
        var x;
        var y;

        if (!event || typeof event.clientX !== "number" || typeof event.clientY !== "number") {
            return null;
        }

        if (!isPointerInsideCanvas(board, event)) {
            return null;
        }

        scaleX = board.canvas.width / rect.width;
        scaleY = board.canvas.height / rect.height;
        x = Math.floor((event.clientX - rect.left) * scaleX);
        y = Math.floor((event.clientY - rect.top) * scaleY);

        return {
            x: clamp(x, 0, board.canvas.width),
            y: clamp(y, 0, board.canvas.height)
        };
    }

    function getBoardInputRect(board) {
        var rect;

        if (!board || !board.element || !board.element.getBoundingClientRect) {
            return {
                left: 0,
                top: 0,
                right: 0,
                bottom: 0,
                width: 1,
                height: 1
            };
        }

        rect = board.element.getBoundingClientRect();
        if (!rect.width || !rect.height) {
            return {
                left: rect.left || 0,
                top: rect.top || 0,
                right: rect.right || rect.left || 0,
                bottom: rect.bottom || rect.top || 0,
                width: 1,
                height: 1
            };
        }
        return rect;
    }

    function getBoardInputCanvas(board) {
        return (board && (board.inputCanvas || board.canvas)) || null;
    }

    function getPointerCaptureTarget(board) {
        var inputCanvas = getBoardInputCanvas(board);
        var canvasRect;

        if (!board || !inputCanvas) {
            return board && board.element;
        }

        canvasRect = inputCanvas.getBoundingClientRect();
        if (canvasRect.width && canvasRect.height) {
            return inputCanvas;
        }
        return board.element;
    }

    function getStrokePointerPosition(board, event) {
        if (!event || typeof event.clientX !== "number" || typeof event.clientY !== "number") {
            return null;
        }

        return applyAxisLock(board, getUnclampedPointerPosition(board, event));
    }

    function getEventPointerPosition(board, event) {
        if (!event || typeof event.clientX !== "number" || typeof event.clientY !== "number") {
            return board.previewPointerPosition || board.pointerStartPosition;
        }

        return getPointerPosition(board, event);
    }

    function getPaintPointerPosition(board, event) {
        return applyAxisLock(board, getCanvasPointerPosition(board, event));
    }

    function getStrokePaintPointerPosition(board, event) {
        if (isDragPaintToolMode()) {
            return getStrokePointerPosition(board, event);
        }

        return getPaintPointerPosition(board, event);
    }

    function isPointInsideCanvas(board, point) {
        return !!(board && point &&
            point.x >= 0 &&
            point.y >= 0 &&
            point.x <= board.canvas.width &&
            point.y <= board.canvas.height);
    }

    function rememberPreviewInput(board, event, preserveModifiers) {
        var point;

        if (!board || !event) {
            return;
        }

        if (typeof event.clientX === "number" && typeof event.clientY === "number") {
            point = getPaintPointerPosition(board, event);

            if (point) {
                board.previewPointerPosition = point;
            }
        }

        if (preserveModifiers) {
            return;
        }

        if (typeof event.shiftKey === "boolean" || typeof event.altKey === "boolean") {
            board.previewModifierState = {
                shiftKey: !!event.shiftKey,
                altKey: !!event.altKey
            };
        }
    }

    function updatePreviewModifierState(board, event) {
        var state;

        if (!board || !event) {
            return;
        }

        state = board.previewModifierState || {
            shiftKey: false,
            altKey: false
        };

        if (event.key === "Shift") {
            state.shiftKey = event.type !== "keyup";
        }

        if (event.key === "Alt") {
            state.altKey = event.type !== "keyup";
        }

        board.previewModifierState = state;
    }

    function getPreviewModifierEvent(board, event) {
        var state = (board && board.previewModifierState) || {};
        var source = event || {};

        return {
            shiftKey: typeof source.shiftKey === "boolean" ? source.shiftKey : !!state.shiftKey,
            altKey: typeof source.altKey === "boolean" ? source.altKey : !!state.altKey
        };
    }

    function applyAxisLock(board, point) {
        var anchor;

        if (!board || !point || !board.axisLockMode) {
            return point;
        }

        anchor = getAxisLockAnchor(board);

        if (!anchor) {
            return point;
        }

        if (board.axisLockMode === "x") {
            return {
                x: point.x,
                y: clamp(anchor.y, 0, board.canvas.height)
            };
        }

        if (board.axisLockMode === "y") {
            return {
                x: clamp(anchor.x, 0, board.canvas.width),
                y: point.y
            };
        }

        return point;
    }

    function getAxisLockAnchor(board) {
        return board.pointerStartPosition || board.lastPointerPosition || null;
    }

    function updateAxisLockState(board, event) {
        var key;

        if (!board || !event || !isAxisLockKey(event)) {
            return;
        }

        key = String(event.key || "").toLowerCase();

        if (event.type === "keyup") {
            if (board.axisLockMode === key) {
                board.axisLockMode = null;
            }
            return;
        }

        board.axisLockMode = key;
    }

    function isAxisLockKey(event) {
        var key = event && String(event.key || "").toLowerCase();

        return key === "x" || key === "y";
    }

    function updateHoverGuideFromPointer(board, event, syncControlState) {
        var point;

        if (!board || !event) {
            return;
        }

        point = getCanvasPointerPosition(board, event);

        if (!point) {
            board.hoverGuidePointerPosition = null;
            clearHoverGuide(board);
            return;
        }

        board.hoverGuidePointerPosition = point;
        if (syncControlState) {
            board.hoverGuideControlActive = !!event.ctrlKey;
        }
        updateHoverGuide(board);
    }

    function updateHoverGuideFromKey(board, event) {
        if (!board || !event || event.key !== "Control") {
            return;
        }

        board.hoverGuideControlActive = event.type !== "keyup";
        updateHoverGuide(board);
    }

    function updateHoverGuide(board) {
        if (!board || !board.rules || !board.hoverGuideControlActive || !board.hoverGuidePointerPosition) {
            clearHoverGuide(board);
            return;
        }

        if (typeof board.rules.setPointerGuide === "function") {
            board.rules.setPointerGuide(board.hoverGuidePointerPosition);
        }
    }

    function clearHoverGuide(board) {
        if (board && board.rules && typeof board.rules.clearPointerGuide === "function") {
            board.rules.clearPointerGuide();
        }
    }

    function isPointerInsideCanvas(board, event) {
        var rect;

        if (!event) {
            return false;
        }

        rect = getBoardInputRect(board);

        return event.clientX >= rect.left &&
            event.clientX <= rect.right &&
            event.clientY >= rect.top &&
            event.clientY <= rect.bottom;
    }

    function isPrimaryPaintInput(event) {
        if (!event) {
            return false;
        }

        if (typeof event.isPrimary === "boolean" && !event.isPrimary) {
            return false;
        }

        if (event.type && event.type.indexOf("mouse") === 0 && event.button !== 0) {
            return false;
        }

        if (event.type && event.type.indexOf("pointer") === 0 && event.button !== 0) {
            return false;
        }

        return true;
    }

    function isActivePaintInput(event, activePointerId) {
        if (!event) {
            return false;
        }

        if (typeof event.pointerId === "number" && activePointerId !== null && event.pointerId !== activePointerId) {
            return false;
        }

        return true;
    }

    function capturePointer(canvas, pointerId) {
        if (typeof canvas.setPointerCapture !== "function") {
            return;
        }

        try {
            canvas.setPointerCapture(pointerId);
        } catch (error) {
            return;
        }
    }

    function clamp(value, min, max) {
        return Math.max(min, Math.min(max, value));
    }

    function startTempPreview(board, event) {
        if (currentPaintToolMode === PAINT_TOOL_MODES.GRADIENT) {
            startGradientPreview(board, event);
            return;
        }

        if (isStraightLineToolMode()) {
            startStraightLinePreview(board, event);
            return;
        }

        if (isRandomLinesLineStrokeMode()) {
            startRandomLinesLinePreview(board, event);
            return;
        }

        startTempSquare(board, event);
    }

    function updateTempPreview(board, event) {
        board.previewPointerPosition = getPreviewPointerPosition(board, event);

        if (currentPaintToolMode === PAINT_TOOL_MODES.GRADIENT) {
            updateGradientPreview(board, event);
            return;
        }

        if (isStraightLineToolMode()) {
            updateStraightLinePreview(board, event);
            return;
        }

        if (isRandomLinesLineStrokeMode()) {
            updateStraightLinePreview(board, event);
            return;
        }

        updateTempSquare(board, event);
    }

    function updateTempPreviewFromLastPoint(board, event) {
        if (!board || !board.previewPointerPosition) {
            return;
        }

        if (currentPaintToolMode === PAINT_TOOL_MODES.GRADIENT) {
            updateGradientPreviewToPoint(board, board.previewPointerPosition, event);
            return;
        }

        if (isStraightLineToolMode()) {
            updateStraightLinePreviewToPoint(board, board.previewPointerPosition, event);
            return;
        }

        if (isRandomLinesLineStrokeMode()) {
            updateStraightLinePreviewToPoint(board, board.previewPointerPosition, event);
            return;
        }

        if (isLassoSelectionToolMode() && isBoxSelectionTool() && board.pointerStartPosition) {
            var adjustedEnd = getBoxSelectionEndPoint(board, board.pointerStartPosition, board.previewPointerPosition, event);

            renderBoxSelectionPreview(
                board,
                getBoxSelectionFromPoint(board, board.pointerStartPosition, adjustedEnd, event),
                adjustedEnd
            );
            return;
        }

        updateTempSquareToPoint(board, board.previewPointerPosition, event);
    }

    function startTempSquare(board, event) {
        if (!isTempPreviewToolMode()) {
            return;
        }

        if (global.PaintBoardTempLayer && global.PaintBoardTempLayer.startShape) {
            global.PaintBoardTempLayer.startShape(board.tempLayerElement, getPreviewPointerPosition(board, event), {
                oval: isOvalToolMode()
            });
            return;
        }

        if (!global.PaintBoardTempLayer || !global.PaintBoardTempLayer.startSquare) {
            return;
        }

        global.PaintBoardTempLayer.startSquare(board.tempLayerElement, getPreviewPointerPosition(board, event));
    }

    function updateTempSquare(board, event) {
        updateTempSquareToPoint(board, getPreviewPointerPosition(board, event), event);
    }

    function updateTempSquareToPoint(board, rawPoint, event) {
        var point;
        var options;
        var points;

        if (!isTempPreviewToolMode()) {
            return;
        }

        if (global.PaintBoardTempLayer && global.PaintBoardTempLayer.updateShape) {
            points = getShapeDrawPoints(board.pointerStartPosition, rawPoint, getPreviewModifierEvent(board, event));
            options = {
                oval: isOvalToolMode()
            };
            if (global.PaintBoardTempLayer.updateShapeBounds) {
                global.PaintBoardTempLayer.updateShapeBounds(board.tempLayerElement, points.from, points.to, options);
            } else {
                global.PaintBoardTempLayer.updateShape(board.tempLayerElement, points.to, options);
            }
            return;
        }

        if (!global.PaintBoardTempLayer || !global.PaintBoardTempLayer.updateSquare) {
            return;
        }

        point = getShapeEndPoint(board.pointerStartPosition, rawPoint, getPreviewModifierEvent(board, event));
        global.PaintBoardTempLayer.updateSquare(board.tempLayerElement, point);
    }

    function clearTempSquare(board) {
        if (board && board.cropSession) {
            return;
        }

        if (!global.PaintBoardTempLayer || !global.PaintBoardTempLayer.clear) {
            return;
        }

        global.PaintBoardTempLayer.clear(board.tempLayerElement);
    }

    function startGradientPreview(board, event) {
        if (!global.PaintBoardTempLayer || !global.PaintBoardTempLayer.startLine) {
            return;
        }

        global.PaintBoardTempLayer.startLine(board.tempLayerElement, getSelectionPointerPosition(board, event));
    }

    function updateGradientPreview(board, event) {
        updateGradientPreviewToPoint(board, getSelectionPointerPosition(board, event), event);
    }

    function updateGradientPreviewToPoint(board, rawPoint, event) {
        var fromPoint = board.pointerStartPosition;
        var toPoint;

        if (!global.PaintBoardTempLayer || !global.PaintBoardTempLayer.updateLine) {
            return;
        }

        if (!fromPoint) {
            return;
        }

        toPoint = getGradientEndPoint(fromPoint, rawPoint, event);
        global.PaintBoardTempLayer.updateLine(board.tempLayerElement, toPoint);
    }

    function startStraightLinePreview(board, event) {
        if (!global.VirtualLine) {
            return;
        }

        if (board.straightLinePreview) {
            board.straightLinePreview.destroy();
        }

        board.straightLinePreview = global.VirtualLine(board.tempLayerElement, mapLineDesignToVirtualLineOptions(board));
        board.straightLinePreview.start(getSelectionPointerPosition(board, event));
    }

    function startRandomLinesLinePreview(board, event) {
        if (!global.VirtualLine) {
            return;
        }

        if (board.straightLinePreview) {
            board.straightLinePreview.destroy();
        }

        board.straightLinePreview = global.VirtualLine(board.tempLayerElement, mapRandomLinesToVirtualLineOptions(board));
        board.straightLinePreview.start(getSelectionPointerPosition(board, event));
    }

    function updateStraightLinePreview(board, event) {
        updateStraightLinePreviewToPoint(board, getSelectionPointerPosition(board, event), event);
    }

    function updateStraightLinePreviewToPoint(board, rawPoint, event) {
        var fromPoint = board.pointerStartPosition;
        var toPoint;

        if (!board.straightLinePreview || !fromPoint) {
            return;
        }

        toPoint = getGradientEndPoint(fromPoint, rawPoint, event);
        board.straightLinePreview.update(toPoint);
    }

    function mapLineDesignToVirtualLineOptions(board) {
        var lineDesign = getCurrentStoredLineDesign();
        var designWeight = lineDesign ? getLineDesignWeightInPixels(lineDesign) : NaN;

        return {
            width: isNaN(designWeight) ? Math.max(1, getCurrentBrushSize(board)) : Math.max(1, designWeight),
            color: lineDesign && lineDesign.color ? lineDesign.color : getCurrentPreviewPaintColor(board),
            capStyle: lineDesign && lineDesign.cap ? lineDesign.cap : "butt",
            dashArray: lineDesign && lineDesign.dashed && Array.isArray(lineDesign.dashes) ? lineDesign.dashes : null,
            opacity: 0.8,
            die: false
        };
    }

    function mapRandomLinesToVirtualLineOptions(board) {
        var brush = getCurrentRandomLinesBrush();

        return {
            width: Math.max(1, brush.lineWidth),
            color: "#000000",
            capStyle: "round",
            dashArray: null,
            opacity: 0.8,
            die: false
        };
    }

    function getLineDesignWeightInPixels(lineDesign) {
        var weight = Number(lineDesign.weight);

        if (isNaN(weight)) {
            return NaN;
        }

        return lineDesign.unit === "pt" ? weight * (96 / 72) : weight;
    }

    function updateBrushHoverPreview(board, event) {
        var point;
        var radius;
        var size;
        var brush;
        var image;
        var dims;

        if (isSpacePanModeActive() || isSpacePanKey(event)) {
            clearBrushHoverPreview(board);
            return;
        }

        if (!isBrushHoverPreviewToolMode()) {
            return;
        }

        if (!global.PaintBoardTempLayer || !global.PaintBoardTempLayer.showCircle) {
            return;
        }

        point = getCanvasPointerPosition(board, event);

        if (!point) {
            if (isRandomLinesLineStrokeMode() && global.PaintBoardTempLayer.clearBrushOutline) {
                global.PaintBoardTempLayer.clearBrushOutline(board.tempLayerElement);
                return;
            }

            clearBrushHoverPreview(board);
            return;
        }

        if (isSquareBrushHoverPreviewToolMode()) {
            if (!global.PaintBoardTempLayer.showSquare) {
                return;
            }

            size = getCurrentHoverBrushSize(board);
            global.PaintBoardTempLayer.showSquare(board.tempLayerElement, point, size);
            return;
        }

        if (currentPaintToolMode === PAINT_TOOL_MODES.IMAGES && global.PaintBoardTempLayer.showRectangle) {
            brush = getCurrentImageBrush();
            image = getImageBrushImage(brush);
            dims = getImageBrushPreviewDimensions(brush, image);

            if (dims) {
                global.PaintBoardTempLayer.showRectangle(
                    board.tempLayerElement,
                    point,
                    dims.width,
                    dims.height,
                    {
                        angle: normalizeImageBrushAngle(brush && brush.angle),
                        outline: {
                            points: brush && brush.outline,
                            width: dims.sourceWidth,
                            height: dims.sourceHeight
                        }
                    }
                );
                return;
            }
        }

        radius = getCurrentHoverBrushSize(board) / 2;
        global.PaintBoardTempLayer.showCircle(board.tempLayerElement, point, radius);
    }

    function clearBrushHoverPreview(board) {
        clearTempSquare(board);
    }

    function isBrushHoverPreviewToolMode(mode) {
        var toolMode = mode || currentPaintToolMode;

        return toolMode === PAINT_TOOL_MODES.OLD_BRUSH ||
            toolMode === PAINT_TOOL_MODES.DESIGNED_BRUSH ||
            toolMode === PAINT_TOOL_MODES.DESIGNED_BRUSH_2 ||
            toolMode === PAINT_TOOL_MODES.STAR_GENERATOR ||
            toolMode === PAINT_TOOL_MODES.HARMONOGRAPH ||
            toolMode === PAINT_TOOL_MODES.EMOJI ||
            toolMode === PAINT_TOOL_MODES.IMAGES ||
            toolMode === PAINT_TOOL_MODES.RANDOM_LINES ||
            toolMode === PAINT_TOOL_MODES.PENCIL_TOOL ||
            toolMode === PAINT_TOOL_MODES.SQUARED_POINTS ||
            toolMode === PAINT_TOOL_MODES.ROUND_POINTS ||
            toolMode === PAINT_TOOL_MODES.SQUARED_LINES ||
            toolMode === PAINT_TOOL_MODES.ROUND_LINES ||
            toolMode === PAINT_TOOL_MODES.REMOVE;
    }

    function isSquareBrushHoverPreviewToolMode(mode) {
        var toolMode = mode || currentPaintToolMode;

        return toolMode === PAINT_TOOL_MODES.SQUARED_POINTS ||
            (toolMode === PAINT_TOOL_MODES.PENCIL_TOOL && isCurrentPencilSquareBrushMode()) ||
            toolMode === PAINT_TOOL_MODES.SQUARED_LINES ||
            toolMode === PAINT_TOOL_MODES.REMOVE;
    }

    function getCurrentHoverBrushSize(board) {
        var brush = null;
        var width;
        var height;

        if (currentPaintToolMode === PAINT_TOOL_MODES.OLD_BRUSH) {
            return Math.max(1, getCurrentRetroBrush().size);
        }

        if (currentPaintToolMode === PAINT_TOOL_MODES.DESIGNED_BRUSH) {
            brush = getCurrentDesignedBrush();
            if (brush) {
                return Math.max(
                    getCurrentDesignedBrushPaintWidth(brush),
                    getCurrentDesignedBrushPaintHeight(brush)
                );
            }
        }

        if (currentPaintToolMode === PAINT_TOOL_MODES.DESIGNED_BRUSH_2) {
            brush = getCurrentDesignedBrush2();
        }

        if (currentPaintToolMode === PAINT_TOOL_MODES.STAR_GENERATOR) {
            return Math.max(1, getCurrentStar().outerRadius * 2);
        }

        if (currentPaintToolMode === PAINT_TOOL_MODES.RANDOM_LINES) {
            return Math.max(1, getCurrentRandomLinesBrush().brushWidth);
        }

        if (currentPaintToolMode === PAINT_TOOL_MODES.HARMONOGRAPH) {
            return getCurrentHarmonographVisibleBrushSize(board);
        }

        if (currentPaintToolMode === PAINT_TOOL_MODES.EMOJI) {
            return getCurrentEmojiBrushSize();
        }

        if (currentPaintToolMode === PAINT_TOOL_MODES.IMAGES) {
            return getCurrentImageBrushSize();
        }

        if (!brush) {
            return Math.max(1, getCurrentBrushSize(board));
        }

        width = brush.naturalWidth || brush.width || getCurrentBrushSize(board);
        height = brush.naturalHeight || brush.height || width;

        return Math.max(1, Math.max(width, height));
    }

    function isSpacePanModeActive() {
        return !!(document.body && document.body.className.indexOf("paint-board-pan-mode") !== -1);
    }

    function isSpacePanKey(event) {
        return !!(event && (event.key === " " || event.key === "Spacebar" || event.code === "Space"));
    }

    function isEscapeKey(event) {
        return !!(event && (event.key === "Escape" || event.key === "Esc" || event.code === "Escape"));
    }

    function isLassoSelectionToolMode() {
        return currentPaintToolMode === PAINT_TOOL_MODES.LASSO_SELECTION;
    }

    function isPointerToolMode() {
        return currentPaintToolMode === PAINT_TOOL_MODES.POINTER_TOOL;
    }

    function isFreehandSelectionTool() {
        return currentSelectionToolType === SELECTION_TOOL_TYPES.FREEHAND;
    }

    function isPolygonalSelectionTool() {
        return currentSelectionToolType === SELECTION_TOOL_TYPES.POLYGONAL;
    }

    function isRectangleSelectionTool() {
        return currentSelectionToolType === SELECTION_TOOL_TYPES.RECTANGLE;
    }

    function isOvalSelectionTool() {
        return currentSelectionToolType === SELECTION_TOOL_TYPES.OVAL;
    }

    function isBoxSelectionTool() {
        return isRectangleSelectionTool() || isOvalSelectionTool();
    }

    function startLassoSelection(board, event) {
        if (canMoveSelectionWithPointer(board, event)) {
            startSelectionMove(board, event);
            return;
        }

        if (isPolygonalSelectionTool()) {
            addPolygonalSelectionPoint(board, event);
            return;
        }

        if (isBoxSelectionTool()) {
            startBoxSelection(board, event);
            return;
        }

        startFreehandSelection(board, event);
    }

    function updateLassoSelection(board, event) {
        if (board.selectionMove) {
            updateSelectionMove(board, event);
            return;
        }

        if (isPolygonalSelectionTool()) {
            updatePolygonalSelectionPreview(board, event);
            return;
        }

        if (isBoxSelectionTool()) {
            updateBoxSelectionPreview(board, event);
            return;
        }

        updateFreehandSelection(board, event);
    }

    function startFreehandSelection(board, event) {
        var point = getSelectionPointerPosition(board, event);

        clearSelectionDraft(board);
        if (currentSelectionBehavior === SELECTION_BEHAVIORS.NORMAL) {
            clearSelection(board);
        }
        board.lassoSelectionStroke = {
            points: [point],
            lastPoint: point
        };
        board.pointerStartPosition = point;
        board.previewPointerPosition = point;
        renderLassoSelectionPreview(board, board.lassoSelectionStroke.points);
    }

    function updateFreehandSelection(board, event) {
        var stroke = board.lassoSelectionStroke;
        var point;

        if (!stroke) {
            return;
        }

        point = getSelectionPointerPosition(board, event);

        if (getPointDistance(stroke.lastPoint, point) >= 2) {
            stroke.points.push(point);
            stroke.lastPoint = point;
        }

        board.previewPointerPosition = point;
        renderLassoSelectionPreview(board, stroke.points);
    }

    function finishFreehandSelection(board, event) {
        var stroke = board.lassoSelectionStroke;
        var point;
        var points;

        if (!stroke) {
            return;
        }

        point = getSelectionPointerPosition(board, event);

        if (getPointDistance(stroke.lastPoint, point) >= 2) {
            stroke.points.push(point);
        }

        points = simplifyLassoPoints(stroke.points);
        board.lassoSelectionStroke = null;
        clearTempSquare(board);

        if (points.length < 3) {
            clearSelection(board);
            return;
        }

        setPolygonSelection(board, "freehand", points);
        renderLassoSelection(board);
    }

    function addPolygonalSelectionPoint(board, event) {
        var point = getSelectionPointerPosition(board, event);
        var path = board.polygonalSelectionPath;

        if (!path) {
            clearSelectionDraft(board);
            if (currentSelectionBehavior === SELECTION_BEHAVIORS.NORMAL) {
                clearSelection(board);
            }
            board.polygonalSelectionPath = {
                points: [point],
                previewPoint: point
            };
            renderPolygonalSelectionPreview(board);
            return;
        }

        if (path.points.length >= 3 && getPointDistance(path.points[0], point) <= 8) {
            finishPolygonalSelection(board, event);
            return;
        }

        path.points.push(point);
        path.previewPoint = point;
        renderPolygonalSelectionPreview(board);
    }

    function updatePolygonalSelectionPreview(board, event) {
        var path = board.polygonalSelectionPath;

        if (!path) {
            return;
        }

        path.previewPoint = getSelectionPointerPosition(board, event);
        renderPolygonalSelectionPreview(board);
    }

    function finishPolygonalSelection(board, event) {
        var path = board.polygonalSelectionPath;
        var points;

        if (!path) {
            return;
        }

        if (event && event.detail < 2 && path.points.length >= 3) {
            path.previewPoint = getSelectionPointerPosition(board, event);
        }

        points = simplifyLassoPoints(path.points);
        board.polygonalSelectionPath = null;
        clearTempSquare(board);

        if (points.length < 3) {
            clearSelection(board);
            return;
        }

        setPolygonSelection(board, "polygonal", points);
        renderLassoSelection(board);
    }

    function renderPolygonalSelectionPreview(board) {
        var path = board.polygonalSelectionPath;
        var points;

        if (!path || !path.points.length) {
            return;
        }

        points = path.points.slice();

        if (path.previewPoint && getPointDistance(points[points.length - 1], path.previewPoint) > 0) {
            points.push(path.previewPoint);
        }

        renderLassoSelectionPreview(board, points);
    }

    function startBoxSelection(board, event) {
        var point = getSelectionPointerPosition(board, event);

        clearSelectionDraft(board);
        if (currentSelectionBehavior === SELECTION_BEHAVIORS.NORMAL) {
            clearSelection(board);
        }
        board.pointerStartPosition = point;
        board.previewPointerPosition = point;
        renderBoxSelectionPreview(board, point, point);
    }

    function updateBoxSelectionPreview(board, event) {
        var fromPoint = board.pointerStartPosition;
        var toPoint;
        var adjustedEnd;

        if (!fromPoint) {
            return;
        }

        toPoint = getSelectionPointerPosition(board, event);
        board.previewPointerPosition = toPoint;
        adjustedEnd = getBoxSelectionEndPoint(board, fromPoint, toPoint, event);
        renderBoxSelectionPreview(board, getBoxSelectionFromPoint(board, fromPoint, adjustedEnd, event), adjustedEnd);
    }

    function getBoxSelectionEndPoint(board, fromPoint, toPoint, event) {
        var modifierEvent = getPreviewModifierEvent(board, event);

        if (fromPoint && toPoint && modifierEvent.shiftKey) {
            return getSquareEndPoint(fromPoint, toPoint);
        }

        return toPoint;
    }

    function getBoxSelectionFromPoint(board, fromPoint, toPoint, event) {
        var modifierEvent = getPreviewModifierEvent(board, event);

        if (!modifierEvent.altKey) {
            return fromPoint;
        }

        return {
            x: 2 * fromPoint.x - toPoint.x,
            y: 2 * fromPoint.y - toPoint.y
        };
    }

    function finishBoxSelection(board, event) {
        var fromPoint = board.pointerStartPosition;
        var toPoint;
        var adjustedFrom;
        var bounds;

        if (!fromPoint) {
            return;
        }

        toPoint = getBoxSelectionEndPoint(board, fromPoint, getSelectionPointerPosition(board, event), event);
        adjustedFrom = getBoxSelectionFromPoint(board, fromPoint, toPoint, event);
        bounds = getSelectionBoundsFromPoints(adjustedFrom, toPoint);
        clearTempSquare(board);

        if (bounds.width < 1 || bounds.height < 1) {
            clearSelection(board);
            return;
        }

        if (isOvalSelectionTool()) {
            setOvalSelection(board, bounds);
            return;
        }

        setRectangleSelection(board, bounds);
    }

    function renderBoxSelectionPreview(board, fromPoint, toPoint) {
        var bounds = getSelectionBoundsFromPoints(fromPoint, toPoint);
        var showCross;
        var centerPoint;

        if (!board || !board.tempLayerElement) {
            return;
        }

        showCross = board.previewModifierState && board.previewModifierState.altKey;
        centerPoint = showCross ? board.pointerStartPosition : null;
        board.tempLayerElement.innerHTML = getBoxSelectionSvgString(board, bounds, isOvalSelectionTool(), centerPoint);
    }

    function setPolygonSelection(board, type, points) {
        var maskCanvas = createPolygonSelectionMask(board, points);

        if (isSelectionMaskEmpty(maskCanvas)) {
            clearSelection(board);
            return;
        }

        applySelectionBehavior(board, {
            type: type,
            points: points,
            bounds: getLassoBounds(points),
            maskCanvas: maskCanvas
        });
    }

    function setRectangleSelection(board, bounds) {
        var maskCanvas = createRectangleSelectionMask(board, bounds);

        if (isSelectionMaskEmpty(maskCanvas)) {
            clearSelection(board);
            return;
        }

        applySelectionBehavior(board, {
            type: "rectangle",
            bounds: bounds,
            maskCanvas: maskCanvas
        });
        renderLassoSelection(board);
    }

    function setOvalSelection(board, bounds) {
        var maskCanvas = createOvalSelectionMask(board, bounds);

        if (isSelectionMaskEmpty(maskCanvas)) {
            clearSelection(board);
            return;
        }

        applySelectionBehavior(board, {
            type: "oval",
            bounds: bounds,
            maskCanvas: maskCanvas
        });
        renderLassoSelection(board);
    }

    function applySelectionBehavior(board, nextSelection) {
        var combinedMask;

        if (!board.selection || currentSelectionBehavior === SELECTION_BEHAVIORS.NORMAL) {
            board.selection = nextSelection;
            notifySelectionStateChange(board);
            return;
        }

        if (currentSelectionBehavior === SELECTION_BEHAVIORS.ADD) {
            combinedMask = combineSelectionMasks(board, board.selection.maskCanvas, nextSelection.maskCanvas, "source-over");
        } else if (currentSelectionBehavior === SELECTION_BEHAVIORS.REMOVE) {
            combinedMask = combineSelectionMasks(board, board.selection.maskCanvas, nextSelection.maskCanvas, "destination-out");
        }

        if (!combinedMask || isSelectionMaskEmpty(combinedMask)) {
            clearSelection(board);
            return;
        }

        board.selection = {
            type: "mask",
            bounds: getSelectionMaskBounds(combinedMask),
            maskCanvas: combinedMask
        };
        notifySelectionStateChange(board);
    }

    function clearSelection(board) {
        if (!board) {
            return;
        }

        board.selection = null;
        board.lassoSelectionStroke = null;
        board.polygonalSelectionPath = null;
        board.selectionMove = null;

        if (board.selectionLayerElement) {
            board.selectionLayerElement.innerHTML = "";
        }

        clearTempSquare(board);
        clearSelectionMoveCursor(board);
        notifySelectionStateChange(board);
    }

    function selectAll(board) {
        var maskCanvas;
        var maskContext;
        var bounds;

        if (!board || !board.canvas ||
            board.canvas.width <= 0 || board.canvas.height <= 0) {
            return false;
        }

        maskCanvas = createSelectionMaskCanvas(board);
        maskContext = getReadableCanvasContext(maskCanvas);
        maskContext.fillStyle = "#ffffff";
        maskContext.fillRect(0, 0, maskCanvas.width, maskCanvas.height);
        bounds = {
            left: 0,
            top: 0,
            right: maskCanvas.width,
            bottom: maskCanvas.height,
            width: maskCanvas.width,
            height: maskCanvas.height
        };

        board.selection = {
            type: "rectangle",
            bounds: bounds,
            maskCanvas: maskCanvas
        };
        clearSelectionDraft(board);
        renderLassoSelection(board);
        notifySelectionStateChange(board);
        return true;
    }

    function reverseSelection(board) {
        var reversedMask;
        var reversedContext;

        if (!hasActiveSelection(board)) {
            return false;
        }

        reversedMask = createSelectionMaskCanvas(board);
        reversedContext = getReadableCanvasContext(reversedMask);
        reversedContext.fillStyle = "#ffffff";
        reversedContext.fillRect(0, 0, reversedMask.width, reversedMask.height);
        reversedContext.globalCompositeOperation = "destination-out";
        reversedContext.drawImage(board.selection.maskCanvas, 0, 0);
        reversedContext.globalCompositeOperation = "source-over";

        if (isSelectionMaskEmpty(reversedMask)) {
            clearSelection(board);
            return true;
        }

        board.selection = {
            type: "mask",
            bounds: getSelectionMaskBounds(reversedMask),
            maskCanvas: reversedMask
        };
        clearSelectionDraft(board);
        renderLassoSelection(board);
        notifySelectionStateChange(board);
        return true;
    }

    function clearSelectionDraft(board) {
        if (!board) {
            return;
        }

        board.lassoSelectionStroke = null;
        board.polygonalSelectionPath = null;
        board.pointerStartPosition = null;
        board.previewPointerPosition = null;
        clearTempSquare(board);
    }

    function offsetBounds(bounds, dx, dy) {
        if (!bounds) {
            return bounds;
        }

        return {
            left: bounds.left + dx,
            top: bounds.top + dy,
            right: bounds.right + dx,
            bottom: bounds.bottom + dy,
            width: bounds.width,
            height: bounds.height
        };
    }

    function buildTranslatedSelection(board, baseSelection, dx, dy) {
        var movedMask;
        var movedContext;
        var moved;

        if (!baseSelection || !baseSelection.maskCanvas) {
            return null;
        }

        movedMask = createSelectionMaskCanvas(board);
        movedContext = getReadableCanvasContext(movedMask);
        movedContext.drawImage(baseSelection.maskCanvas, dx, dy);

        if (isSelectionMaskEmpty(movedMask)) {
            return null;
        }

        moved = {
            type: baseSelection.type,
            maskCanvas: movedMask,
            bounds: baseSelection.bounds ?
                offsetBounds(baseSelection.bounds, dx, dy) :
                getSelectionMaskBounds(movedMask)
        };

        if (baseSelection.points) {
            moved.points = baseSelection.points.map(function(point) {
                return {
                    x: point.x + dx,
                    y: point.y + dy
                };
            });
        }

        return moved;
    }

    function nudgeSelection(board, dx, dy) {
        var moved;

        if (!hasActiveSelection(board) || (!dx && !dy)) {
            return false;
        }

        moved = buildTranslatedSelection(board, board.selection, dx, dy);

        if (!moved) {
            return false;
        }

        board.selection = moved;
        renderLassoSelection(board);
        notifySelectionStateChange(board);
        return true;
    }

    function canMoveSelectionWithPointer(board, event) {
        var isSelectionMoveMode = isLassoSelectionToolMode() || isPointerToolMode();

        if (isPointerAutoSelectLayerEnabled()) {
            return !!getPointerAutoSelectLayer(board, event);
        }

        // A focused folder answers for the whole subtree: when none of its
        // layers can move, the pointer must not fall back to moving the
        // unrelated paint layer that board.activeLayerId still points at.
        if (isActiveFolderPointerMove(board)) {
            return canMoveActiveFolderWithPointer(board, event);
        }

        if (isPointerToolMode() && !hasActiveSelection(board)) {
            return !isLayerEffectivelyBlocked(board, getActiveLayer(board)) &&
                !!getCanvasPointerPosition(board, event);
        }

        return isSelectionMoveMode &&
            (isPointerToolMode() || currentSelectionBehavior === SELECTION_BEHAVIORS.NORMAL) &&
            hasActiveSelection(board) &&
            isPointInSelection(board, getSelectionPointerPosition(board, event));
    }

    function getActiveLayer(board) {
        var i;

        if (!board || !board.layers || !board.activeLayerId) {
            return null;
        }

        for (i = 0; i < board.layers.length; i++) {
            if (board.layers[i] && board.layers[i].id === board.activeLayerId) {
                return board.layers[i];
            }
        }

        return null;
    }

    function isLayerEffectivelyBlocked(board, layer) {
        var manager = global.PaintBoardLayersManager;

        if (manager && manager.isEffectivelyBlocked) {
            return manager.isEffectivelyBlocked(board.layers, layer);
        }

        return !!(layer && layer.blocked && !layer.background);
    }

    function isLayerEffectivelyVisible(board, layer) {
        var manager = global.PaintBoardLayersManager;

        if (manager && manager.isEffectivelyVisible) {
            return manager.isEffectivelyVisible(board.layers, layer);
        }

        return !!layer && layer.visible !== false;
    }

    function canUseToolOnEffectivelyBlockedLayer() {
        return currentPaintToolMode === PAINT_TOOL_MODES.CROP_BOARD ||
            currentPaintToolMode === PAINT_TOOL_MODES.INK_DROPPER ||
            currentPaintToolMode === PAINT_TOOL_MODES.MAGIC_WAND ||
            isLassoSelectionToolMode() ||
            isPointerToolMode();
    }

    function getLayerCanvas(board, layerId) {
        var layerElement;

        if (!board || !board.layersElement || !layerId) {
            return null;
        }

        layerElement = board.layersElement.querySelector('[data-layer="' + layerId + '"]');
        return layerElement ?
            layerElement.querySelector('[data-paint-target="board"]') :
            null;
    }

    function isLayerVisibleAtPoint(board, layer, point) {
        var canvas;
        var context;
        var pixel;
        var x;
        var y;

        if (!board || !layer || !point ||
            !isLayerEffectivelyVisible(board, layer) ||
            isLayerEffectivelyBlocked(board, layer)) {
            return false;
        }

        if (typeof layer.opacity === "number" && layer.opacity <= 0) {
            return false;
        }

        canvas = getLayerCanvas(board, layer.id);
        if (!canvas) {
            return false;
        }

        x = Math.floor(point.x);
        y = Math.floor(point.y);
        if (x < 0 || y < 0 || x >= canvas.width || y >= canvas.height) {
            return false;
        }

        context = canvas.getContext("2d");
        pixel = context.getImageData(x, y, 1, 1).data;
        return pixel[3] > 0;
    }

    function getTopLayerAtPoint(board, point) {
        var ordered;
        var i;

        if (!board || !board.layers || !point) {
            return null;
        }

        ordered = board.layers.slice().sort(function(a, b) {
            return getLayerOrderFromBottom(b) - getLayerOrderFromBottom(a);
        });

        for (i = 0; i < ordered.length; i++) {
            if (isLayerVisibleAtPoint(board, ordered[i], point)) {
                return ordered[i];
            }
        }

        return null;
    }

    function getLayerOrderFromBottom(layer) {
        return typeof layer["order-from-the-bottom"] === "number" ?
            layer["order-from-the-bottom"] :
            0;
    }

    function isPointerAutoSelectLayerEnabled() {
        return !!(isPointerToolMode() &&
            global.App &&
            global.App.memory &&
            global.App.memory.pointerAutoSelectLayer);
    }

    function getPointerAutoSelectLayer(board, event) {
        if (!isPointerAutoSelectLayerEnabled()) {
            return null;
        }

        return getTopLayerAtPoint(board, getCanvasPointerPosition(board, event));
    }

    function activatePointerAutoSelectLayer(board, event) {
        var layer = getPointerAutoSelectLayer(board, event);

        if (!layer) {
            return null;
        }

        if (layer.id !== board.activeLayerId && board.setActiveLayer(layer.id)) {
            if (global.AppOpenWindows && global.AppOpenWindows.refreshLayersPanel) {
                global.AppOpenWindows.refreshLayersPanel(board);
            }
        }

        return layer;
    }

    // When the row focused in the Layers panel is a folder, the pointer tool
    // translates every paint layer of its subtree instead of the single active
    // layer. board.activeLayerId always points at a paint layer, so the folder
    // is read from board.activeNodeId, which is the row the panel focuses.
    function getActiveFolderNode(board) {
        var manager = global.PaintBoardLayersManager;
        var node;

        if (!board || !board.layers || !board.activeNodeId ||
            !manager || !manager.findLayerNodeById || !manager.isFolderLayer) {
            return null;
        }

        node = manager.findLayerNodeById(board.layers, board.activeNodeId);

        return manager.isFolderLayer(node) ? node : null;
    }

    // Auto-select owns the pointer when it is on: it focuses a paint layer
    // under the cursor, so the folder is no longer what the panel has selected.
    function isActiveFolderPointerMove(board) {
        return !!(isPointerToolMode() &&
            !isPointerAutoSelectLayerEnabled() &&
            !hasActiveSelection(board) &&
            getActiveFolderNode(board));
    }

    function getFolderMoveLayers(board, folder) {
        var manager = global.PaintBoardLayersManager;
        var subtreeIds;

        if (!folder || !manager || !manager.getSubtreeIds || !manager.isPaintLayer) {
            return [];
        }

        subtreeIds = manager.getSubtreeIds(board.layers, folder.id);

        return board.layers.filter(function(layer) {
            return !!layer &&
                subtreeIds.indexOf(layer.id) >= 0 &&
                manager.isPaintLayer(layer) &&
                !layer.background &&
                !isLayerEffectivelyBlocked(board, layer) &&
                !!getLayerCanvas(board, layer.id);
        });
    }

    function canMoveActiveFolderWithPointer(board, event) {
        if (!isActiveFolderPointerMove(board) ||
            !getCanvasPointerPosition(board, event)) {
            return false;
        }

        return getFolderMoveLayers(board, getActiveFolderNode(board)).length > 0;
    }

    function getFolderMoveLayerMaskCanvas(board, layer) {
        var manager = global.PaintBoardLayersManager;

        if (!layer || !layer.mask || layer.mask.linked === false ||
            !manager || !manager.getLayerMaskCanvas) {
            return null;
        }

        return manager.getLayerMaskCanvas(board, layer.id);
    }

    function createFolderMoveCanvasEntry(canvas, isMask) {
        return {
            canvas: canvas,
            snapshot: copyCanvas(canvas),
            isMask: !!isMask
        };
    }

    function collectFolderMoveCanvases(board, layers) {
        var entries = [];

        layers.forEach(function(layer) {
            var layerCanvas = getLayerCanvas(board, layer.id);
            var maskCanvas = getFolderMoveLayerMaskCanvas(board, layer);

            if (layerCanvas) {
                entries.push(createFolderMoveCanvasEntry(layerCanvas, false));
            }

            if (maskCanvas) {
                entries.push(createFolderMoveCanvasEntry(maskCanvas, true));
            }
        });

        return entries;
    }

    function startFolderMove(board, event) {
        var layers = getFolderMoveLayers(board, getActiveFolderNode(board));
        var entries = collectFolderMoveCanvases(board, layers);

        if (!entries.length) {
            return;
        }

        beginUndoableAction(board);
        if (board.pendingUndoSnapshot) {
            board.pendingUndoSnapshot.extraCanvases = entries.map(function(entry) {
                return {
                    canvas: entry.canvas,
                    snapshot: entry.snapshot
                };
            });
        }

        board.selectionMove = {
            startPoint: getSelectionPointerPosition(board, event),
            originSelection: null,
            moveContent: true,
            fullLayerMove: false,
            folderMove: true,
            folderCanvases: entries,
            folderHasMasks: entries.some(function(entry) {
                return entry.isMask;
            }),
            moved: false
        };

        setSelectionMoveCursor(board, true);
    }

    // Each entry keeps the canvas as it was on mouse down, so every frame is
    // drawn from that snapshot instead of accumulating offsets.
    function drawFolderMove(move, offsetX, offsetY) {
        move.folderCanvases.forEach(function(entry) {
            var context = entry.canvas.getContext("2d");

            context.clearRect(0, 0, entry.canvas.width, entry.canvas.height);
            if (entry.isMask) {
                context.fillStyle = "#ffffff";
                context.fillRect(0, 0, entry.canvas.width, entry.canvas.height);
            }
            context.drawImage(entry.snapshot, offsetX, offsetY);
        });
    }

    function scheduleFolderMoveMaskRefresh(board) {
        var schedule;

        if (!board || board.pendingFolderMoveMaskRefresh) {
            return;
        }

        schedule = global.requestAnimationFrame || function(callback) {
            return global.setTimeout(callback, 16);
        };
        board.pendingFolderMoveMaskRefresh = true;
        schedule(function() {
            board.pendingFolderMoveMaskRefresh = false;
            refreshLayerMasks(board);
        });
    }

    function finishFolderMove(board, event) {
        var move = board.selectionMove;

        updateSelectionMove(board, event);
        board.selectionMove = null;
        setSelectionMoveCursor(board, false);

        if (move.folderHasMasks) {
            refreshLayerMasks(board);
        }

        commitUndoableAction(board);

        if (move.moved && global.AppOpenWindows &&
            global.AppOpenWindows.refreshLayersPanel) {
            global.AppOpenWindows.refreshLayersPanel(board);
        }
    }

    function getPointerSelectionSourceFillColor(board) {
        var activeLayer = getActiveLayer(board);

        if (board && board.activePaintTarget === "mask") {
            return "#ffffff";
        }

        if (!activeLayer || !activeLayer.background) {
            return null;
        }

        if (global.AppOpenWindows && typeof global.AppOpenWindows.getBackgroundColor === "function") {
            return global.AppOpenWindows.getBackgroundColor();
        }

        return board && board.backgroundColor ? board.backgroundColor : "#ffffff";
    }

    function createSelectionMoveImageLayer(board, selection) {
        var selectedCanvas = document.createElement("canvas");
        var selectedContext;

        selectedCanvas.width = board.canvas.width;
        selectedCanvas.height = board.canvas.height;
        selectedContext = selectedCanvas.getContext("2d");
        selectedContext.drawImage(board.canvas, 0, 0);
        selectedContext.globalCompositeOperation = "destination-in";
        selectedContext.drawImage(selection.maskCanvas, 0, 0);
        selectedContext.globalCompositeOperation = "source-over";

        return selectedCanvas;
    }

    function clearSelectionPixelsWithFill(board, selection, fillColor) {
        var fillCanvas;
        var fillContext;

        board.context.save();
        board.context.globalCompositeOperation = "destination-out";
        board.context.drawImage(selection.maskCanvas, 0, 0);
        board.context.restore();

        if (!fillColor) {
            return;
        }

        fillCanvas = document.createElement("canvas");
        fillCanvas.width = board.canvas.width;
        fillCanvas.height = board.canvas.height;
        fillContext = fillCanvas.getContext("2d");
        fillContext.drawImage(selection.maskCanvas, 0, 0);
        fillContext.globalCompositeOperation = "source-in";
        fillContext.fillStyle = fillColor;
        fillContext.fillRect(0, 0, fillCanvas.width, fillCanvas.height);
        fillContext.globalCompositeOperation = "source-over";
        board.context.drawImage(fillCanvas, 0, 0);
    }

    function createFullLayerMoveSelection(board) {
        var maskCanvas;
        var maskContext;

        if (!board || !board.canvas || board.canvas.width <= 0 || board.canvas.height <= 0) {
            return null;
        }

        maskCanvas = createSelectionMaskCanvas(board);
        maskContext = getReadableCanvasContext(maskCanvas);
        maskContext.fillStyle = "#ffffff";
        maskContext.fillRect(0, 0, maskCanvas.width, maskCanvas.height);

        return {
            type: "layer",
            bounds: {
                left: 0,
                top: 0,
                right: maskCanvas.width,
                bottom: maskCanvas.height,
                width: maskCanvas.width,
                height: maskCanvas.height
            },
            maskCanvas: maskCanvas
        };
    }

    function startSelectionMove(board, event) {
        var originSelection;
        var fullLayerMove = false;
        var autoSelectedLayer;
        var linkedCompanionCanvas;

        clearSelectionDraft(board);
        autoSelectedLayer = activatePointerAutoSelectLayer(board, event);
        if (autoSelectedLayer) {
            if (hasActiveSelection(board)) {
                originSelection = board.selection;
            } else {
                originSelection = createFullLayerMoveSelection(board);
                fullLayerMove = true;
            }
        } else if (isPointerAutoSelectLayerEnabled()) {
            return;
        } else if (isActiveFolderPointerMove(board)) {
            startFolderMove(board, event);
            return;
        } else if (hasActiveSelection(board)) {
            originSelection = board.selection;
        } else if (isPointerToolMode()) {
            if (isLayerEffectivelyBlocked(board, getActiveLayer(board))) {
                return;
            }
            originSelection = createFullLayerMoveSelection(board);
            fullLayerMove = true;
        }

        if (!originSelection) {
            return;
        }

        board.selectionMove = {
            startPoint: getSelectionPointerPosition(board, event),
            originSelection: originSelection,
            moveContent: isPointerToolMode(),
            fullLayerMove: fullLayerMove,
            moved: false
        };

        if (board.selectionMove.moveContent) {
            beginUndoableAction(board);
            board.selectionMove.selectionPixelsCanvas = createSelectionMoveImageLayer(board, originSelection);
            clearSelectionPixelsWithFill(board, originSelection, getPointerSelectionSourceFillColor(board));
            board.selectionMove.baseCanvas = copyBoardCanvas(board);
            board.context.drawImage(board.selectionMove.selectionPixelsCanvas, 0, 0);
            markUndoableChange(board);
            board.selectionMove.moved = true;

            if (fullLayerMove) {
                linkedCompanionCanvas = getLinkedPointerMoveCompanionCanvas(board);
                if (linkedCompanionCanvas) {
                    board.selectionMove.linkedCompanionCanvas = linkedCompanionCanvas;
                    board.selectionMove.linkedCompanionSnapshot = copyCanvas(linkedCompanionCanvas);
                    board.selectionMove.linkedCompanionIsMask =
                        linkedCompanionCanvas.getAttribute("data-paint-target") === "mask";

                    if (board.pendingUndoSnapshot) {
                        board.pendingUndoSnapshot.companionCanvas = linkedCompanionCanvas;
                        board.pendingUndoSnapshot.companionSnapshot = board.selectionMove.linkedCompanionSnapshot;
                    }
                }
            }
        }

        setSelectionMoveCursor(board, true);
    }

    function updateSelectionMove(board, event) {
        var move = board.selectionMove;
        var point;
        var moved;
        var offsetX;
        var offsetY;

        if (!move) {
            return;
        }

        point = getSelectionPointerPosition(board, event);
        offsetX = point.x - move.startPoint.x;
        offsetY = point.y - move.startPoint.y;

        if (move.folderMove) {
            drawFolderMove(move, offsetX, offsetY);
            if (offsetX || offsetY) {
                move.moved = true;
                markUndoableChange(board);
            }
            if (move.folderHasMasks) {
                scheduleFolderMoveMaskRefresh(board);
            }
            return;
        }

        if (move.fullLayerMove) {
            if (move.moveContent && move.baseCanvas && move.selectionPixelsCanvas) {
                board.context.clearRect(0, 0, board.canvas.width, board.canvas.height);
                board.context.drawImage(move.baseCanvas, 0, 0);
                board.context.drawImage(move.selectionPixelsCanvas, offsetX, offsetY);
                moveLinkedPointerCompanion(board, move, offsetX, offsetY);
                if (board.activePaintTarget === "mask") {
                    scheduleActiveLayerMaskRefresh(board, true);
                }
                move.moved = true;
            }
            return;
        }

        moved = buildTranslatedSelection(
            board,
            move.originSelection,
            offsetX,
            offsetY
        );

        if (moved) {
            board.selection = moved;
            if (move.moveContent && move.baseCanvas && move.selectionPixelsCanvas) {
                board.context.clearRect(0, 0, board.canvas.width, board.canvas.height);
                board.context.drawImage(move.baseCanvas, 0, 0);
                board.context.drawImage(move.selectionPixelsCanvas, offsetX, offsetY);
                move.moved = true;
            }
            renderLassoSelection(board);
            notifySelectionStateChange(board);
        }
    }

    function finishSelectionMove(board, event) {
        var movedContent;
        var movedLinkedCompanion;

        if (!board.selectionMove) {
            return;
        }

        if (board.selectionMove.folderMove) {
            finishFolderMove(board, event);
            return;
        }

        movedContent = !!(board.selectionMove.moveContent && board.selectionMove.moved);
        movedLinkedCompanion = !!board.selectionMove.linkedCompanionCanvas;
        updateSelectionMove(board, event);
        board.selectionMove = null;
        setSelectionMoveCursor(board, false);

        if (movedContent) {
            refreshActiveLayerMask(board, true);
            commitUndoableAction(board);
            if (movedLinkedCompanion && global.AppOpenWindows &&
                global.AppOpenWindows.refreshLayersPanel) {
                global.AppOpenWindows.refreshLayersPanel(board);
            }
        }
    }

    function getLinkedPointerMoveCompanionCanvas(board) {
        var activeLayer = getActiveLayer(board);

        if (!activeLayer || !activeLayer.mask || activeLayer.mask.linked === false) {
            return null;
        }

        if (board.activePaintTarget === "mask") {
            return getLayerCanvas(board, activeLayer.id);
        }

        if (global.PaintBoardLayersManager &&
            global.PaintBoardLayersManager.getLayerMaskCanvas) {
            return global.PaintBoardLayersManager.getLayerMaskCanvas(board, activeLayer.id);
        }

        return null;
    }

    function moveLinkedPointerCompanion(board, move, offsetX, offsetY) {
        var context;

        if (!move.linkedCompanionCanvas || !move.linkedCompanionSnapshot) {
            return;
        }

        context = move.linkedCompanionCanvas.getContext("2d");
        context.clearRect(
            0,
            0,
            move.linkedCompanionCanvas.width,
            move.linkedCompanionCanvas.height
        );
        if (move.linkedCompanionIsMask) {
            context.fillStyle = "#ffffff";
            context.fillRect(
                0,
                0,
                move.linkedCompanionCanvas.width,
                move.linkedCompanionCanvas.height
            );
        }
        context.drawImage(move.linkedCompanionSnapshot, offsetX, offsetY);
        if (move.linkedCompanionIsMask || board.activePaintTarget === "mask") {
            scheduleActiveLayerMaskRefresh(board, true);
        }
    }

    function setSelectionMoveCursor(board, grabbing) {
        if (!board || !board.canvas) {
            return;
        }

        board.canvas.style.cursor = grabbing ? "grabbing" : "grab";
    }

    function clearSelectionMoveCursor(board) {
        if (!board || !board.canvas) {
            return;
        }

        board.canvas.style.cursor = "";
    }

    function updateSelectionHoverCursor(board, event) {
        if (board.selectionMove) {
            setSelectionMoveCursor(board, true);
            return;
        }

        if (canMoveSelectionWithPointer(board, event)) {
            setSelectionMoveCursor(board, false);
            return;
        }

        clearSelectionMoveCursor(board);
    }

    function isArrowKey(event) {
        return !!(event && (
            event.key === "ArrowLeft" ||
            event.key === "ArrowRight" ||
            event.key === "ArrowUp" ||
            event.key === "ArrowDown"
        ));
    }

    function isImageBrushResizeKey(event) {
        return !!(event && (isImageBrushGrowKey(event) || isImageBrushShrinkKey(event)));
    }

    function isImageBrushGrowKey(event) {
        return !!(event && (
            event.key === "+" ||
            event.key === "=" ||
            event.code === "NumpadAdd"
        ));
    }

    function isImageBrushShrinkKey(event) {
        return !!(event && (
            event.key === "-" ||
            event.code === "NumpadSubtract"
        ));
    }

    function getProgressiveImageBrushResizeStep() {
        var currentSize = Math.max(16, getCurrentImageBrushSize());
        var speedFactor = getImageBrushResizeSpeedFactor();

        return Math.max(4, Math.min(40, Math.round(currentSize * speedFactor)));
    }

    function getImageBrushResizeSpeedFactor() {
        var speed = 2;
        var factors = {
            1: 0.035,
            2: 0.05,
            3: 0.065,
            4: 0.08,
            5: 0.1
        };

        if (global.AppOpenWindows && typeof global.AppOpenWindows.getCurrentImageBrushScaleSpeed === "function") {
            speed = parseInt(global.AppOpenWindows.getCurrentImageBrushScaleSpeed(), 10);
        }

        if (!factors[speed]) {
            speed = 2;
        }

        return factors[speed];
    }

    function getArrowKeyDelta(event) {
        if (event.key === "ArrowLeft") {
            return { dx: -1, dy: 0 };
        }

        if (event.key === "ArrowRight") {
            return { dx: 1, dy: 0 };
        }

        if (event.key === "ArrowUp") {
            return { dx: 0, dy: -1 };
        }

        if (event.key === "ArrowDown") {
            return { dx: 0, dy: 1 };
        }

        return { dx: 0, dy: 0 };
    }

    function isEditableEventTarget(target) {
        var tagName;

        if (!target) {
            return false;
        }

        if (target.isContentEditable) {
            return true;
        }

        tagName = target.tagName ? target.tagName.toLowerCase() : "";

        return tagName === "input" || tagName === "textarea" || tagName === "select";
    }

    function renderLassoSelectionPreview(board, points) {
        if (!board || !board.tempLayerElement) {
            return;
        }

        board.tempLayerElement.innerHTML = getLassoSvgString(points, false);
    }

    function renderLassoSelection(board) {
        if (!board || !board.selectionLayerElement || !board.selection) {
            return;
        }

        if (board.selection.type === "mask") {
            board.selectionLayerElement.innerHTML = getMaskSelectionHtml(board.selection.maskCanvas);
            return;
        }

        if (board.selection.points) {
            board.selectionLayerElement.innerHTML = getLassoSvgString(board.selection.points, true);
            return;
        }

        if (board.selection.bounds) {
            board.selectionLayerElement.innerHTML = getBoxSelectionSvgString(board, board.selection.bounds, board.selection.type === "oval");
        }
    }

    function getLassoSvgString(points, closed) {
        var pointString;
        var shapeTag;

        if (!points || !points.length) {
            return "";
        }

        pointString = points.map(function(point) {
            return escapeHtml(point.x) + "," + escapeHtml(point.y);
        }).join(" ");

        shapeTag = closed ? "polygon" : "polyline";

        return "<svg class=\"paint-board-lasso-svg\" xmlns=\"http://www.w3.org/2000/svg\">" +
            (closed ? "<polygon class=\"paint-board-lasso-fill\" points=\"" + pointString + "\"></polygon>" : "") +
            "<" + shapeTag + " class=\"paint-board-lasso-outline paint-board-lasso-outline-dark\" points=\"" + pointString + "\"></" + shapeTag + ">" +
            "<" + shapeTag + " class=\"paint-board-lasso-outline paint-board-lasso-outline-light\" points=\"" + pointString + "\"></" + shapeTag + ">" +
            "</svg>";
    }

    function getBoxSelectionSvgString(board, bounds, oval, centerPoint) {
        var shape;
        var zoom = getBoardRenderZoom(board);
        var inset = 0.5 / zoom;
        var strokeLeft;
        var strokeTop;
        var strokeWidth;
        var strokeHeight;
        var crossSize;

        if (!bounds) {
            return "";
        }

        strokeLeft = bounds.left + inset;
        strokeTop = bounds.top + inset;
        strokeWidth = Math.max(0, bounds.width - (inset * 2));
        strokeHeight = Math.max(0, bounds.height - (inset * 2));

        if (oval) {
            shape = "<ellipse class=\"paint-board-lasso-fill\" cx=\"" + escapeHtml(bounds.left + (bounds.width / 2)) + "\" cy=\"" + escapeHtml(bounds.top + (bounds.height / 2)) + "\" rx=\"" + escapeHtml(bounds.width / 2) + "\" ry=\"" + escapeHtml(bounds.height / 2) + "\"></ellipse>" +
                "<ellipse class=\"paint-board-lasso-outline paint-board-lasso-outline-dark\" cx=\"" + escapeHtml(strokeLeft + (strokeWidth / 2)) + "\" cy=\"" + escapeHtml(strokeTop + (strokeHeight / 2)) + "\" rx=\"" + escapeHtml(strokeWidth / 2) + "\" ry=\"" + escapeHtml(strokeHeight / 2) + "\"></ellipse>" +
                "<ellipse class=\"paint-board-lasso-outline paint-board-lasso-outline-light\" cx=\"" + escapeHtml(strokeLeft + (strokeWidth / 2)) + "\" cy=\"" + escapeHtml(strokeTop + (strokeHeight / 2)) + "\" rx=\"" + escapeHtml(strokeWidth / 2) + "\" ry=\"" + escapeHtml(strokeHeight / 2) + "\"></ellipse>";
        } else {
            shape = "<rect class=\"paint-board-lasso-fill\" x=\"" + escapeHtml(bounds.left) + "\" y=\"" + escapeHtml(bounds.top) + "\" width=\"" + escapeHtml(bounds.width) + "\" height=\"" + escapeHtml(bounds.height) + "\"></rect>" +
                "<rect class=\"paint-board-lasso-outline paint-board-lasso-outline-dark\" x=\"" + escapeHtml(strokeLeft) + "\" y=\"" + escapeHtml(strokeTop) + "\" width=\"" + escapeHtml(strokeWidth) + "\" height=\"" + escapeHtml(strokeHeight) + "\"></rect>" +
                "<rect class=\"paint-board-lasso-outline paint-board-lasso-outline-light\" x=\"" + escapeHtml(strokeLeft) + "\" y=\"" + escapeHtml(strokeTop) + "\" width=\"" + escapeHtml(strokeWidth) + "\" height=\"" + escapeHtml(strokeHeight) + "\"></rect>";
        }

        if (centerPoint) {
            crossSize = 5 / zoom;
            shape += "<path class=\"paint-board-lasso-cross\" d=\"M " + escapeHtml(centerPoint.x) + " " + escapeHtml(centerPoint.y - crossSize) + " L " + escapeHtml(centerPoint.x) + " " + escapeHtml(centerPoint.y + crossSize) + " M " + escapeHtml(centerPoint.x - crossSize) + " " + escapeHtml(centerPoint.y) + " L " + escapeHtml(centerPoint.x + crossSize) + " " + escapeHtml(centerPoint.y) + "\"></path>";
        }

        return "<svg class=\"paint-board-lasso-svg\" xmlns=\"http://www.w3.org/2000/svg\">" + shape + "</svg>";
    }

    function getBoardRenderZoom(board) {
        var zoom = parseFloat(board && board.element && board.element.getAttribute("data-zoom"));

        if (isNaN(zoom) || zoom <= 0) {
            return 1;
        }

        return zoom;
    }

    function getMaskSelectionHtml(maskCanvas) {
        var pathData;

        if (!maskCanvas) {
            return "";
        }

        pathData = getSelectionMaskPathData(maskCanvas, createSelectionSvgBudget(maskCanvas));

        if (!pathData) {
            return "";
        }

        return "<svg class=\"paint-board-lasso-svg\" xmlns=\"http://www.w3.org/2000/svg\">" +
            "<path class=\"paint-board-lasso-outline paint-board-lasso-outline-dark\" d=\"" + escapeHtml(pathData) + "\"></path>" +
            "<path class=\"paint-board-lasso-outline paint-board-lasso-outline-light\" d=\"" + escapeHtml(pathData) + "\"></path>" +
            "</svg>";
    }

    function simplifyLassoPoints(points) {
        var simplified = [];
        var i;

        for (i = 0; i < points.length; i++) {
            if (!simplified.length || getPointDistance(simplified[simplified.length - 1], points[i]) >= 1) {
                simplified.push({
                    x: points[i].x,
                    y: points[i].y
                });
            }
        }

        return simplified;
    }

    function getPointDistance(a, b) {
        var dx;
        var dy;

        if (!a || !b) {
            return 0;
        }

        dx = b.x - a.x;
        dy = b.y - a.y;

        return Math.sqrt((dx * dx) + (dy * dy));
    }

    function getLassoBounds(points) {
        var left = points[0].x;
        var top = points[0].y;
        var right = points[0].x;
        var bottom = points[0].y;
        var i;

        for (i = 1; i < points.length; i++) {
            left = Math.min(left, points[i].x);
            top = Math.min(top, points[i].y);
            right = Math.max(right, points[i].x);
            bottom = Math.max(bottom, points[i].y);
        }

        return {
            left: left,
            top: top,
            right: right,
            bottom: bottom,
            width: right - left,
            height: bottom - top
        };
    }

    function getSelectionBoundsFromPoints(fromPoint, toPoint) {
        var left = Math.min(fromPoint.x, toPoint.x);
        var top = Math.min(fromPoint.y, toPoint.y);
        var right = Math.max(fromPoint.x, toPoint.x);
        var bottom = Math.max(fromPoint.y, toPoint.y);

        return {
            left: left,
            top: top,
            right: right,
            bottom: bottom,
            width: right - left,
            height: bottom - top
        };
    }

    function createSelectionMaskCanvas(board) {
        var maskCanvas = document.createElement("canvas");

        maskCanvas.width = board.canvas.width;
        maskCanvas.height = board.canvas.height;

        return maskCanvas;
    }

    // The actual binarize/feather pixel logic lives in one place only:
    // PaintBoardLayersManager (the "masks" module), which every consumer of
    // B/W mask-like canvases shares. See applyMaskFeatherOptions there.
    function applySelectionFeatherOptionsToMask(maskCanvas) {
        var options = currentSelectionFeatherOptions;
        var result = maskCanvas;

        if (global.PaintBoardLayersManager && global.PaintBoardLayersManager.applyMaskFeatherOptions) {
            result = global.PaintBoardLayersManager.applyMaskFeatherOptions(maskCanvas, options);
        }

        result.selectionFeatherOptions = copySelectionFeatherOptions(options);
        return result;
    }

    function createPolygonSelectionMask(board, points) {
        var maskCanvas = createSelectionMaskCanvas(board);
        var maskContext = getReadableCanvasContext(maskCanvas);
        var i;

        maskContext.fillStyle = "#ffffff";
        maskContext.beginPath();
        maskContext.moveTo(points[0].x, points[0].y);

        for (i = 1; i < points.length; i++) {
            maskContext.lineTo(points[i].x, points[i].y);
        }

        maskContext.closePath();
        maskContext.fill();

        return applySelectionFeatherOptionsToMask(maskCanvas);
    }

    function createRectangleSelectionMask(board, bounds) {
        var maskCanvas = createSelectionMaskCanvas(board);
        var maskContext = getReadableCanvasContext(maskCanvas);

        maskContext.fillStyle = "#ffffff";
        maskContext.fillRect(bounds.left, bounds.top, bounds.width, bounds.height);

        return applySelectionFeatherOptionsToMask(maskCanvas);
    }

    function createOvalSelectionMask(board, bounds) {
        var maskCanvas = createSelectionMaskCanvas(board);
        var maskContext = getReadableCanvasContext(maskCanvas);

        maskContext.fillStyle = "#ffffff";
        maskContext.beginPath();
        maskContext.ellipse(
            bounds.left + (bounds.width / 2),
            bounds.top + (bounds.height / 2),
            bounds.width / 2,
            bounds.height / 2,
            0,
            0,
            Math.PI * 2
        );
        maskContext.fill();

        return applySelectionFeatherOptionsToMask(maskCanvas);
    }

    function combineSelectionMasks(board, baseMaskCanvas, nextMaskCanvas, operation) {
        var combinedMask = createSelectionMaskCanvas(board);
        var combinedContext = getReadableCanvasContext(combinedMask);

        combinedContext.drawImage(baseMaskCanvas, 0, 0);
        combinedContext.globalCompositeOperation = operation;
        combinedContext.drawImage(nextMaskCanvas, 0, 0);
        combinedContext.globalCompositeOperation = "source-over";

        return combinedMask;
    }

    function isSelectionMaskEmpty(maskCanvas) {
        return !getSelectionMaskBounds(maskCanvas);
    }

    function getSelectionMaskBounds(maskCanvas) {
        var maskContext = getReadableCanvasContext(maskCanvas);
        var imageData = maskContext.getImageData(0, 0, maskCanvas.width, maskCanvas.height);
        var data = imageData.data;
        var left = maskCanvas.width;
        var top = maskCanvas.height;
        var right = -1;
        var bottom = -1;
        var x;
        var y;
        var index;

        for (y = 0; y < maskCanvas.height; y++) {
            for (x = 0; x < maskCanvas.width; x++) {
                index = ((y * maskCanvas.width) + x) * 4;

                if (data[index + 3] === 0) {
                    continue;
                }

                left = Math.min(left, x);
                top = Math.min(top, y);
                right = Math.max(right, x);
                bottom = Math.max(bottom, y);
            }
        }

        if (right < left || bottom < top) {
            return null;
        }

        return {
            left: left,
            top: top,
            right: right + 1,
            bottom: bottom + 1,
            width: (right - left) + 1,
            height: (bottom - top) + 1
        };
    }

    function getSelectionMaskPathData(maskCanvas, budget) {
        var loops = getSelectionMaskBoundaryLoops(maskCanvas, budget);
        var pathParts = [];
        var i;

        if (!loops || isSelectionSvgBudgetCancelled(budget, "path-build")) {
            return "";
        }

        for (i = 0; i < loops.length; i++) {
            if (!consumeSelectionSvgBudget(budget, "path-loop")) {
                return "";
            }

            if (loops[i].length < 2) {
                continue;
            }

            pathParts.push(getSelectionBoundaryLoopPathData(loops[i]));
        }

        return pathParts.join(" ");
    }

    function getSelectionBoundaryLoopPathData(loop) {
        var commands = ["M " + loop[0].x + " " + loop[0].y];
        var i;

        for (i = 1; i < loop.length; i++) {
            commands.push("L " + loop[i].x + " " + loop[i].y);
        }

        commands.push("Z");

        return commands.join(" ");
    }

    function getSelectionMaskBoundaryLoops(maskCanvas, budget) {
        var maskContext = getReadableCanvasContext(maskCanvas);
        var maskImageData = maskContext.getImageData(0, 0, maskCanvas.width, maskCanvas.height);
        var maskData = maskImageData.data;
        var edgesByStart = {};
        var loops = [];
        var x;
        var y;

        for (y = 0; y < maskCanvas.height; y++) {
            for (x = 0; x < maskCanvas.width; x++) {
                if (!consumeSelectionSvgBudget(budget, "mask-scan")) {
                    return null;
                }

                if (!isSelectionMaskPixelFilled(maskData, maskCanvas.width, maskCanvas.height, x, y)) {
                    continue;
                }

                if (!isSelectionMaskPixelFilled(maskData, maskCanvas.width, maskCanvas.height, x, y - 1)) {
                    if (!consumeSelectionSvgBudget(budget, "edge-add")) {
                        return null;
                    }
                    addSelectionBoundaryEdge(edgesByStart, x, y, x + 1, y);
                }

                if (!isSelectionMaskPixelFilled(maskData, maskCanvas.width, maskCanvas.height, x + 1, y)) {
                    if (!consumeSelectionSvgBudget(budget, "edge-add")) {
                        return null;
                    }
                    addSelectionBoundaryEdge(edgesByStart, x + 1, y, x + 1, y + 1);
                }

                if (!isSelectionMaskPixelFilled(maskData, maskCanvas.width, maskCanvas.height, x, y + 1)) {
                    if (!consumeSelectionSvgBudget(budget, "edge-add")) {
                        return null;
                    }
                    addSelectionBoundaryEdge(edgesByStart, x + 1, y + 1, x, y + 1);
                }

                if (!isSelectionMaskPixelFilled(maskData, maskCanvas.width, maskCanvas.height, x - 1, y)) {
                    if (!consumeSelectionSvgBudget(budget, "edge-add")) {
                        return null;
                    }
                    addSelectionBoundaryEdge(edgesByStart, x, y + 1, x, y);
                }
            }
        }

        while (true) {
            var startKey = getFirstSelectionBoundaryEdgeKey(edgesByStart);

            if (!consumeSelectionSvgBudget(budget, "loop-discovery")) {
                return null;
            }

            if (!startKey) {
                break;
            }

            loops.push(traceSelectionBoundaryLoop(edgesByStart, startKey, budget));
            if (isSelectionSvgBudgetCancelled(budget, "loop-trace")) {
                return null;
            }
        }

        return loops;
    }

    function addSelectionBoundaryEdge(edgesByStart, startX, startY, endX, endY) {
        var key = getSelectionPointKey(startX, startY);

        if (!edgesByStart[key]) {
            edgesByStart[key] = [];
        }

        edgesByStart[key].push({
            start: {
                x: startX,
                y: startY
            },
            end: {
                x: endX,
                y: endY
            }
        });
    }

    function getFirstSelectionBoundaryEdgeKey(edgesByStart) {
        var key;

        for (key in edgesByStart) {
            if (Object.prototype.hasOwnProperty.call(edgesByStart, key) && edgesByStart[key].length) {
                return key;
            }
        }

        return null;
    }

    function traceSelectionBoundaryLoop(edgesByStart, startKey, budget) {
        var edge = removeSelectionBoundaryEdge(edgesByStart, startKey);
        var firstPoint = edge.start;
        var loop = [firstPoint, edge.end];
        var currentPoint = edge.end;
        var currentKey;
        var guard = 0;

        while ((currentPoint.x !== firstPoint.x || currentPoint.y !== firstPoint.y) && guard < 100000) {
            if (!consumeSelectionSvgBudget(budget, "loop-point")) {
                break;
            }

            currentKey = getSelectionPointKey(currentPoint.x, currentPoint.y);
            edge = removeSelectionBoundaryEdge(edgesByStart, currentKey);

            if (!edge) {
                break;
            }

            currentPoint = edge.end;
            loop.push(currentPoint);
            guard++;
        }

        return simplifySelectionBoundaryLoop(loop);
    }

    function createSelectionSvgBudget(maskCanvas) {
        return {
            cancelled: false,
            count: 0,
            mode: normalizeSelectionSvgBudgetMode(SELECTION_SVG_ITERATION_MODE),
            startedAt: getSelectionSvgBudgetNow(),
            lastElapsed: 0,
            limit: SELECTION_SVG_ITERATION_LIMIT,
            timeLimit: SELECTION_SVG_ITERATION_TIME,
            width: maskCanvas ? maskCanvas.width : 0,
            height: maskCanvas ? maskCanvas.height : 0
        };
    }

    function consumeSelectionSvgBudget(budget, phase) {
        if (!budget) {
            return true;
        }

        if (budget.cancelled) {
            return false;
        }

        budget.count += 1;

        if (budget.mode === "TIME") {
            if (budget.count % SELECTION_SVG_TIME_CHECK_INTERVAL !== 0) {
                return true;
            }

            budget.lastElapsed = getSelectionSvgBudgetElapsed(budget);
            if (budget.lastElapsed <= budget.timeLimit) {
                return true;
            }

            cancelSelectionSvgBudget(budget, phase, "time limit exceeded");
            return false;
        }

        if (budget.count <= budget.limit) {
            return true;
        }

        cancelSelectionSvgBudget(budget, phase, "iteration limit exceeded");
        return false;
    }

    function cancelSelectionSvgBudget(budget, phase, reason) {
        budget.cancelled = true;
        console.error(
            "Selection SVG generation cancelled: " + reason + ".",
            {
                phase: phase,
                mode: budget.mode,
                iterations: budget.count,
                limit: budget.limit,
                elapsed: getSelectionSvgBudgetElapsedForLog(budget),
                timeLimit: budget.timeLimit,
                width: budget.width,
                height: budget.height
            }
        );
        notifySelectionSvgGenerationError();
    }

    function isSelectionSvgBudgetCancelled(budget) {
        return !!(budget && budget.cancelled);
    }

    function notifySelectionSvgGenerationError() {
        if (typeof global.ajsrnotify !== "function") {
            return;
        }

        global.ajsrnotify({
            msg: "Selection preview is too complex to display.",
            type: "error",
            position: "right",
            timeout: 2200
        });
    }

    function normalizeSelectionSvgBudgetMode(mode) {
        var normalized = String(mode || "").toUpperCase();

        return normalized === "TIME" ? "TIME" : "COUNT";
    }

    function getSelectionSvgBudgetNow() {
        if (global.performance && typeof global.performance.now === "function") {
            return global.performance.now();
        }

        return Date.now();
    }

    function getSelectionSvgBudgetElapsed(budget) {
        return getSelectionSvgBudgetNow() - budget.startedAt;
    }

    function getSelectionSvgBudgetElapsedForLog(budget) {
        if (budget.lastElapsed) {
            return budget.lastElapsed;
        }

        return getSelectionSvgBudgetElapsed(budget);
    }

    function removeSelectionBoundaryEdge(edgesByStart, key) {
        var edges = edgesByStart[key];
        var edge;

        if (!edges || !edges.length) {
            return null;
        }

        edge = edges.shift();

        if (!edges.length) {
            delete edgesByStart[key];
        }

        return edge;
    }

    function simplifySelectionBoundaryLoop(loop) {
        var simplified = [];
        var i;
        var previous;
        var current;
        var next;

        if (!loop.length) {
            return simplified;
        }

        simplified.push(loop[0]);

        for (i = 1; i < loop.length - 1; i++) {
            previous = simplified[simplified.length - 1];
            current = loop[i];
            next = loop[i + 1];

            if ((previous.x === current.x && current.x === next.x) ||
                (previous.y === current.y && current.y === next.y)) {
                continue;
            }

            simplified.push(current);
        }

        simplified.push(loop[loop.length - 1]);

        return simplified;
    }

    function getSelectionPointKey(x, y) {
        return x + "," + y;
    }

    function isSelectionMaskPixelFilled(maskData, width, height, x, y) {
        var index;

        if (x < 0 || y < 0 || x >= width || y >= height) {
            return false;
        }

        index = ((y * width) + x) * 4;

        return maskData[index + 3] > 0;
    }

    function hasActiveSelection(board) {
        return !!(board && board.selection && board.selection.maskCanvas);
    }

    function isPointInSelection(board, point) {
        var maskContext;
        var pixel;

        if (!hasActiveSelection(board) || !point) {
            return true;
        }

        if (point.x < 0 || point.y < 0 || point.x >= board.canvas.width || point.y >= board.canvas.height) {
            return false;
        }

        maskContext = getReadableCanvasContext(board.selection.maskCanvas);
        pixel = maskContext.getImageData(Math.floor(point.x), Math.floor(point.y), 1, 1).data;

        return pixel[3] > 0;
    }

    function paintWithSelection(board, paintCallback) {
        var beforeCanvas;

        if (!hasActiveSelection(board)) {
            paintCallback();
            return;
        }

        beforeCanvas = copyBoardCanvas(board);
        paintCallback();
        applySelectionMaskToPaint(board, beforeCanvas);
    }

    function copyBoardCanvas(board) {
        return copyCanvas(board.canvas);
    }

    function copyCanvas(sourceCanvas) {
        var clonedCanvas = document.createElement("canvas");
        var clonedContext;

        clonedCanvas.width = sourceCanvas.width;
        clonedCanvas.height = sourceCanvas.height;
        clonedContext = clonedCanvas.getContext("2d");
        clonedContext.drawImage(sourceCanvas, 0, 0);

        return clonedCanvas;
    }

    function getClipboardCanvas(board) {
        var bounds;
        var clipboardCanvas;
        var clipboardContext;

        if (!hasActiveSelection(board)) {
            return board.canvas;
        }

        bounds = getSelectionMaskBounds(board.selection.maskCanvas);
        if (!bounds) {
            return board.canvas;
        }

        clipboardCanvas = document.createElement("canvas");
        clipboardCanvas.width = bounds.width;
        clipboardCanvas.height = bounds.height;
        clipboardContext = clipboardCanvas.getContext("2d");
        clipboardContext.drawImage(
            board.canvas,
            bounds.left,
            bounds.top,
            bounds.width,
            bounds.height,
            0,
            0,
            bounds.width,
            bounds.height
        );
        clipboardContext.globalCompositeOperation = "destination-in";
        clipboardContext.drawImage(
            board.selection.maskCanvas,
            bounds.left,
            bounds.top,
            bounds.width,
            bounds.height,
            0,
            0,
            bounds.width,
            bounds.height
        );
        clipboardContext.globalCompositeOperation = "source-over";

        return clipboardCanvas;
    }

    function createActiveLayerExportCanvas(board) {
        var sourceCanvas;
        var selectionMask;
        var bounds;
        var sourceContext;

        if (!global.PaintBoardLayersManager ||
            !global.PaintBoardLayersManager.createRenderedLayerCanvas) {
            return null;
        }

        sourceCanvas = global.PaintBoardLayersManager.createRenderedLayerCanvas(
            board,
            board.activeLayerId
        );
        if (!sourceCanvas) {
            return null;
        }

        if (hasActiveSelection(board) && board.selection && board.selection.maskCanvas) {
            selectionMask = board.selection.maskCanvas;
            bounds = getSelectionMaskBounds(selectionMask);
            if (!bounds) {
                return null;
            }

            sourceContext = sourceCanvas.getContext("2d");
            sourceContext.globalCompositeOperation = "destination-in";
            sourceContext.drawImage(selectionMask, 0, 0);
            sourceContext.globalCompositeOperation = "source-over";
            if (!getCanvasAlphaBounds(sourceCanvas)) {
                return null;
            }
            return cropCanvasToBounds(sourceCanvas, bounds);
        }

        bounds = getCanvasAlphaBounds(sourceCanvas);
        return bounds ? cropCanvasToBounds(sourceCanvas, bounds) : null;
    }

    function getCanvasAlphaBounds(canvas) {
        var context = canvas.getContext("2d");
        var data = context.getImageData(0, 0, canvas.width, canvas.height).data;
        var left = canvas.width;
        var top = canvas.height;
        var right = -1;
        var bottom = -1;
        var x;
        var y;
        var alphaIndex;

        for (y = 0; y < canvas.height; y += 1) {
            for (x = 0; x < canvas.width; x += 1) {
                alphaIndex = ((y * canvas.width) + x) * 4 + 3;
                if (data[alphaIndex] > 0) {
                    left = Math.min(left, x);
                    top = Math.min(top, y);
                    right = Math.max(right, x);
                    bottom = Math.max(bottom, y);
                }
            }
        }

        if (right < left || bottom < top) {
            return null;
        }

        return {
            left: left,
            top: top,
            width: right - left + 1,
            height: bottom - top + 1
        };
    }

    function cropCanvasToBounds(sourceCanvas, bounds) {
        var outputCanvas = sourceCanvas.ownerDocument.createElement("canvas");

        outputCanvas.width = bounds.width;
        outputCanvas.height = bounds.height;
        outputCanvas.getContext("2d").drawImage(
            sourceCanvas,
            bounds.left,
            bounds.top,
            bounds.width,
            bounds.height,
            0,
            0,
            bounds.width,
            bounds.height
        );
        return outputCanvas;
    }

    function applySelectionMaskToPaint(board, beforeCanvas) {
        var selectedCanvas = document.createElement("canvas");
        var selectedContext;

        selectedCanvas.width = board.canvas.width;
        selectedCanvas.height = board.canvas.height;
        selectedContext = selectedCanvas.getContext("2d");
        selectedContext.drawImage(board.canvas, 0, 0);
        selectedContext.globalCompositeOperation = "destination-in";
        selectedContext.drawImage(board.selection.maskCanvas, 0, 0);

        board.context.clearRect(0, 0, board.canvas.width, board.canvas.height);
        board.context.drawImage(beforeCanvas, 0, 0);

        if (currentPaintToolMode === PAINT_TOOL_MODES.REMOVE) {
            applyEraseMaskToPaint(board, beforeCanvas, selectedCanvas);
            return;
        }

        board.context.drawImage(selectedCanvas, 0, 0);
    }

    function applyEraseMaskToPaint(board, beforeCanvas, selectedCanvas) {
        var width = board.canvas.width;
        var height = board.canvas.height;
        var invertCanvas = document.createElement("canvas");
        var invertCtx;

        invertCanvas.width = width;
        invertCanvas.height = height;
        invertCtx = invertCanvas.getContext("2d");
        invertCtx.fillStyle = "#ffffff";
        invertCtx.fillRect(0, 0, width, height);
        invertCtx.globalCompositeOperation = "destination-out";
        invertCtx.drawImage(selectedCanvas, 0, 0);
        invertCtx.globalCompositeOperation = "source-over";
        invertCtx.globalCompositeOperation = "destination-in";
        invertCtx.drawImage(board.selection.maskCanvas, 0, 0);
        invertCtx.globalCompositeOperation = "source-over";

        board.context.save();
        board.context.globalCompositeOperation = "destination-out";
        board.context.drawImage(invertCanvas, 0, 0);
        board.context.restore();
    }

    function fillSelectionWithFrontColor(board) {
        if (!hasActiveSelection(board)) {
            return false;
        }

        beginUndoableAction(board);
        markUndoableChange(board);
        paintWithSelection(board, function() {
            board.context.fillStyle = getCurrentPaintColor(board);
            board.context.fillRect(0, 0, board.canvas.width, board.canvas.height);
        });
        commitUndoableAction(board);

        return true;
    }

    function fillSelectionOrActiveLayerWithColor(board, color) {
        beginUndoableAction(board);
        markUndoableChange(board);
        paintWithSelection(board, function() {
            board.context.fillStyle = color;
            board.context.fillRect(0, 0, board.canvas.width, board.canvas.height);
        });
        commitUndoableAction(board);

        return true;
    }

    function deleteSelection(board) {
        if (!hasActiveSelection(board)) {
            return false;
        }

        beginUndoableAction(board);
        markUndoableChange(board);
        board.context.save();
        board.context.globalCompositeOperation = "destination-out";
        board.context.drawImage(board.selection.maskCanvas, 0, 0);
        board.context.restore();
        commitUndoableAction(board);

        return true;
    }

    function escapeHtml(value) {
        return String(value)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function startPointerAction(board, event) {
        if (currentPaintToolMode === PAINT_TOOL_MODES.CROP_BOARD) {
            event.preventDefault();
            if (!board.cropSession && startCropSession(board, { empty: true })) {
                startCropDrag(board, event);
            }
            return;
        }

        if (currentPaintToolMode === PAINT_TOOL_MODES.INK_DROPPER) {
            event.preventDefault();
            inkDropperPointerEvent(board, event);
            return;
        }

        if (isLassoSelectionToolMode()) {
            event.preventDefault();
            startLassoSelection(board, event);
            return;
        }

        if (isPointerToolMode()) {
            event.preventDefault();
            if (canMoveSelectionWithPointer(board, event)) {
                startSelectionMove(board, event);
            }
            return;
        }

        if (currentPaintToolMode === PAINT_TOOL_MODES.MAGIC_WAND) {
            event.preventDefault();
            magicWandPointerEvent(board, event);
            return;
        }

        if (isLayerEffectivelyBlocked(board, getActiveLayer(board))) {
            return;
        }

        beginUndoableAction(board);

        if (currentPaintToolMode === PAINT_TOOL_MODES.PAINT_BUCKET) {
            event.preventDefault();
            paintBucketPointerEvent(board, event);
            return;
        }

        if (currentPaintToolMode === PAINT_TOOL_MODES.PATTERN_BUCKET) {
            event.preventDefault();
            patternBucketPointerEvent(board, event);
            return;
        }

        if (currentPaintToolMode === PAINT_TOOL_MODES.GRADIENT) {
            event.preventDefault();
            board.pointerStartPosition = getSelectionPointerPosition(board, event);
            board.previewPointerPosition = board.pointerStartPosition;
            return;
        }

        if (isStraightLineToolMode()) {
            event.preventDefault();
            board.pointerStartPosition = getSelectionPointerPosition(board, event);
            board.previewPointerPosition = board.pointerStartPosition;
            return;
        }

        if (isRandomLinesLineStrokeMode()) {
            event.preventDefault();
            board.pointerStartPosition = getSelectionPointerPosition(board, event);
            board.previewPointerPosition = board.pointerStartPosition;
            return;
        }

        if (isShapeToolMode()) {
            event.preventDefault();
            board.pointerStartPosition = getSelectionPointerPosition(board, event);
            board.previewPointerPosition = board.pointerStartPosition;
            return;
        }

        paintPointerEvent(board, event);
    }

    function continuePointerAction(board, event) {
        if (currentPaintToolMode === PAINT_TOOL_MODES.CROP_BOARD) {
            return;
        }

        if (currentPaintToolMode === PAINT_TOOL_MODES.INK_DROPPER) {
            return;
        }

        if (currentPaintToolMode === PAINT_TOOL_MODES.PAINT_BUCKET) {
            return;
        }

        if (currentPaintToolMode === PAINT_TOOL_MODES.PATTERN_BUCKET) {
            return;
        }

        if (isLassoSelectionToolMode()) {
            updateLassoSelection(board, event);
            return;
        }

        if (isPointerToolMode()) {
            if (board.selectionMove) {
                updateSelectionMove(board, event);
            }
            return;
        }

        if (currentPaintToolMode === PAINT_TOOL_MODES.MAGIC_WAND) {
            return;
        }

        if (currentPaintToolMode === PAINT_TOOL_MODES.GRADIENT) {
            return;
        }

        if (isStraightLineToolMode()) {
            return;
        }

        if (isRandomLinesLineStrokeMode()) {
            return;
        }

        if (isShapeToolMode()) {
            return;
        }

        paintPointerEvent(board, event);
    }

    function paintPointerEvent(board, event) {
        var point = getStrokePaintPointerPosition(board, event);

        event.preventDefault();

        if (!point) {
            board.lastPointerPosition = null;
            board.designedBrush2Stroke = null;
            return;
        }

        if (isContinuousLineToolMode() && !board.lastPointerPosition) {
            markUndoableChange(board);
            paintWithSelection(board, function() {
                paintWithPencilOpacity(board, function() {
                    paintContinuousLineStart(board, point);
                });
            });
            scheduleActiveLayerMaskRefresh(board);
            board.lastPointerPosition = point;
            return;
        }

        markUndoableChange(board);

        paintWithSelection(board, function() {
            paintWithPencilOpacity(board, function() {
            if (currentPaintToolMode === PAINT_TOOL_MODES.REMOVE) {
                board.context.save();
                board.context.globalCompositeOperation = "destination-out";
            }

            if (currentPaintToolMode === PAINT_TOOL_MODES.OLD_BRUSH && board.lastPointerPosition) {
                paintOldBrushLine(board, board.lastPointerPosition, point);
            } else if (currentPaintToolMode === PAINT_TOOL_MODES.SQUARED_LINES && board.lastPointerPosition) {
                paintSquaredLine(board, board.lastPointerPosition, point);
            } else if (currentPaintToolMode === PAINT_TOOL_MODES.PENCIL_TOOL &&
                    getCurrentPencilBrushMode() === PAINT_TOOL_MODES.SQUARED_LINES &&
                    board.lastPointerPosition) {
                paintSquaredLine(board, board.lastPointerPosition, point);
            } else if (currentPaintToolMode === PAINT_TOOL_MODES.PENCIL_TOOL &&
                    getCurrentPencilBrushMode() === PAINT_TOOL_MODES.ROUND_LINES &&
                    board.lastPointerPosition) {
                paintRoundLine(board, board.lastPointerPosition, point);
            } else if (currentPaintToolMode === PAINT_TOOL_MODES.REMOVE && board.lastPointerPosition) {
                paintSquaredLine(board, board.lastPointerPosition, point);
            } else if (currentPaintToolMode === PAINT_TOOL_MODES.ROUND_LINES && board.lastPointerPosition) {
                paintRoundLine(board, board.lastPointerPosition, point);
            } else if (currentPaintToolMode === PAINT_TOOL_MODES.DESIGNED_BRUSH) {
                paintDesignedBrush(board, point.x, point.y);
            } else if (currentPaintToolMode === PAINT_TOOL_MODES.DESIGNED_BRUSH_2) {
                paintDesignedBrush2(board, point.x, point.y);
            } else if (currentPaintToolMode === PAINT_TOOL_MODES.STAR_GENERATOR) {
                paintStarGeneratorBrush(board, point.x, point.y);
            } else if (currentPaintToolMode === PAINT_TOOL_MODES.HARMONOGRAPH) {
                paintHarmonographBrush(board, point.x, point.y);
            } else if (currentPaintToolMode === PAINT_TOOL_MODES.EMOJI) {
                if (board.lastPointerPosition) {
                    paintEmojiBrushLine(board, board.lastPointerPosition, point);
                } else if (isPointInsideCanvas(board, point)) {
                    paintEmojiBrush(board, point.x, point.y);
                }
            } else if (currentPaintToolMode === PAINT_TOOL_MODES.IMAGES) {
                if (board.lastPointerPosition) {
                    paintImageBrushLine(board, board.lastPointerPosition, point);
                } else if (isPointInsideCanvas(board, point)) {
                    paintImageBrush(board, point.x, point.y);
                }
            } else if (currentPaintToolMode === PAINT_TOOL_MODES.RANDOM_LINES) {
                paintRandomLinesBrush(board, point.x, point.y);
            } else if (currentPaintToolMode === PAINT_TOOL_MODES.ROUND_POINTS ||
                    (currentPaintToolMode === PAINT_TOOL_MODES.PENCIL_TOOL &&
                    getCurrentPencilBrushMode() === PAINT_TOOL_MODES.ROUND_POINTS)) {
                if (isPointInsideCanvas(board, point)) {
                    paintRoundPoint(board, point.x, point.y);
                }
            } else if (currentPaintToolMode === PAINT_TOOL_MODES.OLD_BRUSH) {
                if (isPointInsideCanvas(board, point)) {
                    paintOldBrushStamp(board, point.x, point.y);
                }
            } else {
                if (isPointInsideCanvas(board, point)) {
                    paintSquaredPoint(board, point.x, point.y);
                }
            }

            if (currentPaintToolMode === PAINT_TOOL_MODES.REMOVE) {
                board.context.restore();
            }
            });
        });

        scheduleActiveLayerMaskRefresh(board);
        board.lastPointerPosition = point;
    }

    function paintWithPencilOpacity(board, paintCallback) {
        var opacity;

        if (currentPaintToolMode !== PAINT_TOOL_MODES.PENCIL_TOOL) {
            paintCallback();
            return;
        }

        opacity = Number(global.App && global.App.memory &&
            global.App.memory.currentPencilOpacity);
        if (!isFinite(opacity)) {
            opacity = 100;
        }

        board.context.save();
        board.context.globalAlpha *= Math.max(0, Math.min(opacity, 100)) / 100;
        paintCallback();
        board.context.restore();
    }

    function isContinuousLineToolMode() {
        return currentPaintToolMode === PAINT_TOOL_MODES.SQUARED_LINES ||
            (currentPaintToolMode === PAINT_TOOL_MODES.PENCIL_TOOL && isCurrentPencilLineBrushMode()) ||
            currentPaintToolMode === PAINT_TOOL_MODES.ROUND_LINES ||
            currentPaintToolMode === PAINT_TOOL_MODES.OLD_BRUSH;
    }

    function isDragPaintToolMode() {
        return currentPaintToolMode === PAINT_TOOL_MODES.SQUARED_POINTS ||
            currentPaintToolMode === PAINT_TOOL_MODES.PENCIL_TOOL ||
            currentPaintToolMode === PAINT_TOOL_MODES.ROUND_POINTS ||
            currentPaintToolMode === PAINT_TOOL_MODES.SQUARED_LINES ||
            currentPaintToolMode === PAINT_TOOL_MODES.ROUND_LINES ||
            currentPaintToolMode === PAINT_TOOL_MODES.OLD_BRUSH ||
            currentPaintToolMode === PAINT_TOOL_MODES.DESIGNED_BRUSH ||
            currentPaintToolMode === PAINT_TOOL_MODES.DESIGNED_BRUSH_2 ||
            currentPaintToolMode === PAINT_TOOL_MODES.STAR_GENERATOR ||
                currentPaintToolMode === PAINT_TOOL_MODES.HARMONOGRAPH ||
            currentPaintToolMode === PAINT_TOOL_MODES.EMOJI ||
            currentPaintToolMode === PAINT_TOOL_MODES.IMAGES ||
            currentPaintToolMode === PAINT_TOOL_MODES.RANDOM_LINES ||
            currentPaintToolMode === PAINT_TOOL_MODES.REMOVE;
    }

    function paintContinuousLineStart(board, point) {
        if (currentPaintToolMode === PAINT_TOOL_MODES.ROUND_LINES ||
                (currentPaintToolMode === PAINT_TOOL_MODES.PENCIL_TOOL &&
                getCurrentPencilBrushMode() === PAINT_TOOL_MODES.ROUND_LINES)) {
            paintRoundPoint(board, point.x, point.y);
            return;
        }

        if (currentPaintToolMode === PAINT_TOOL_MODES.OLD_BRUSH) {
            paintOldBrushStamp(board, point.x, point.y);
            return;
        }

        paintSquaredPoint(board, point.x, point.y);
    }

    function paintShapePointerEvent(board, event) {
        var fromPoint = board.pointerStartPosition;
        var rawPoint;
        var points;

        if (!fromPoint) {
            return;
        }

        rawPoint = getSelectionPointerPosition(board, event);
        points = getShapeDrawPoints(fromPoint, rawPoint, getPreviewModifierEvent(board, event));
        if (event && typeof event.preventDefault === "function") {
            event.preventDefault();
        }
        markUndoableChange(board);
        paintWithSelection(board, function() {
            paintShape(board, points.from, points.to);
        });
        scheduleActiveLayerMaskRefresh(board);
    }

    function paintGradientPointerEvent(board, event) {
        var fromPoint = board.pointerStartPosition;
        var toPoint = getGradientEndPoint(fromPoint, getSelectionPointerPosition(board, event), event);

        if (!fromPoint) {
            return;
        }

        event.preventDefault();
        markUndoableChange(board);
        paintWithSelection(board, function() {
            paintGradient(board, fromPoint, toPoint);
        });
        scheduleActiveLayerMaskRefresh(board);
    }

    function paintStraightLinePointerEvent(board, event) {
        var fromPoint = board.pointerStartPosition;
        var rawPoint;
        var toPoint;
        var lineDesign;

        if (!fromPoint) {
            return;
        }

        rawPoint = getSelectionPointerPosition(board, event);
        toPoint = getGradientEndPoint(fromPoint, rawPoint, event);
        lineDesign = getCurrentStoredLineDesign();

        if (board.straightLinePreview) {
            board.straightLinePreview.finish(toPoint);
            board.straightLinePreview = null;
        }

        if (event && typeof event.preventDefault === "function") {
            event.preventDefault();
        }
        markUndoableChange(board);
        paintWithSelection(board, function() {
            paintLine(board, fromPoint, toPoint, "butt", "miter", lineDesign);
        });
        scheduleActiveLayerMaskRefresh(board);
    }

    function paintRandomLinesLinePointerEvent(board, event) {
        var fromPoint = board.pointerStartPosition;
        var rawPoint;
        var toPoint;

        if (!fromPoint) {
            return;
        }

        rawPoint = getSelectionPointerPosition(board, event);
        toPoint = getGradientEndPoint(fromPoint, rawPoint, event);

        if (board.straightLinePreview) {
            board.straightLinePreview.finish(toPoint);
            board.straightLinePreview = null;
        }

        if (event && typeof event.preventDefault === "function") {
            event.preventDefault();
        }

        markUndoableChange(board);
        paintWithSelection(board, function() {
            paintRandomLinesBrushStroke(board, fromPoint, toPoint);
        });
        scheduleActiveLayerMaskRefresh(board);
    }

    function getGradientEndPoint(fromPoint, toPoint, event) {
        var dx;
        var dy;
        var angle;
        var distance;
        var snappedAngle;
        var step = Math.PI / 36;

        if (!fromPoint || !toPoint || !event || !event.shiftKey) {
            return toPoint;
        }

        dx = toPoint.x - fromPoint.x;
        dy = toPoint.y - fromPoint.y;
        distance = Math.sqrt((dx * dx) + (dy * dy));

        if (distance === 0) {
            return toPoint;
        }

        angle = Math.atan2(dy, dx);
        snappedAngle = Math.round(angle / step) * step;

        return {
            x: Math.round(fromPoint.x + Math.cos(snappedAngle) * distance),
            y: Math.round(fromPoint.y + Math.sin(snappedAngle) * distance)
        };
    }

    function paintBucketPointerEvent(board, event) {
        var point = getPointerPosition(board, event);

        if (!isPointInSelection(board, point)) {
            return;
        }

        paintWithSelection(board, function() {
            paintBucket(board, point.x, point.y);
        });
        markUndoableChange(board);
        scheduleActiveLayerMaskRefresh(board);
    }

    function patternBucketPointerEvent(board, event) {
        var point = getPointerPosition(board, event);

        if (!isPointInSelection(board, point)) {
            return;
        }

        paintWithSelection(board, function() {
            paintPatternBucket(board, point.x, point.y);
        });
        markUndoableChange(board);
        scheduleActiveLayerMaskRefresh(board);
    }

    function inkDropperPointerEvent(board, event) {
        var point = getPointerPosition(board, event);
        var imageData = getInkDropperImageData(board, point);
        var color = pixelDataToHex(imageData.data);

        notifyInkDropperColorSelected(color, board, point);
    }

    // Samples what the user actually sees: the composite of every visible layer,
    // unless the tool has been switched to active-layer-only sampling.
    function getInkDropperImageData(board, point) {
        var sourceCanvas;
        var sourceContext;

        sourceCanvas = getInkDropperSampleCanvas(board);
        sourceContext = getInkDropperSampleContext(board, sourceCanvas);

        return sourceContext.getImageData(point.x, point.y, 1, 1);
    }

    function getInkDropperSampleCanvas(board) {
        var compositeCanvas;

        if (currentInkDropperOptions.sampleAllLayers) {
            compositeCanvas = composeVisibleLayers(board, board.canvas.width, board.canvas.height);
            if (compositeCanvas && getReadableCanvasContext(compositeCanvas)) {
                return compositeCanvas;
            }
        }

        return board.canvas;
    }

    function getInkDropperSampleContext(board, sourceCanvas) {
        return sourceCanvas === board.canvas ?
            board.context :
            getReadableCanvasContext(sourceCanvas);
    }

    function isInsideBoard(board, x, y) {
        return !!board && !!board.canvas &&
            Number.isFinite(x) && Number.isFinite(y) &&
            x >= 0 && y >= 0 &&
            x < board.canvas.width && y < board.canvas.height;
    }

    function toSampledPixel(data) {
        return {
            r: data[0],
            g: data[1],
            b: data[2],
            a: data[3],
            hex: pixelDataToHex(data)
        };
    }

    // Read-only sampling for previews (the ink dropper magnifier): returns the
    // very pixel the ink dropper would pick at that board position, so both go
    // through getInkDropperImageData and honor the sampleAllLayers option.
    function samplePixelAt(board, x, y) {
        var pointX = Math.floor(x);
        var pointY = Math.floor(y);

        if (!isInsideBoard(board, pointX, pointY)) {
            return null;
        }

        return toSampledPixel(getInkDropperImageData(board, { x: pointX, y: pointY }).data);
    }

    // Draws a square region of what the ink dropper samples, scaled to fill the
    // destination canvas, and reports the pixel at its center. The region is
    // always odd-sized so that center pixel is the one at x,y. Used by the ink
    // dropper magnifier lens: one composite serves both the zoom and the color.
    function drawSampleRegion(board, targetContext, options) {
        var config = options || {};
        var size = normalizeSampleRegionSize(config.size);
        var centerX = Math.floor(config.x);
        var centerY = Math.floor(config.y);
        var targetCanvas = targetContext && targetContext.canvas;
        var half = Math.floor(size / 2);
        var sourceCanvas;
        var sourceContext;

        if (!targetCanvas || !targetCanvas.width || !targetCanvas.height ||
            !isInsideBoard(board, centerX, centerY)) {
            return null;
        }

        sourceCanvas = getInkDropperSampleCanvas(board);
        sourceContext = getInkDropperSampleContext(board, sourceCanvas);

        // A source rectangle reaching past the board edge is clipped together
        // with its destination, so the center pixel stays centered.
        targetContext.imageSmoothingEnabled = false;
        targetContext.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
        targetContext.drawImage(
            sourceCanvas,
            centerX - half,
            centerY - half,
            size,
            size,
            0,
            0,
            targetCanvas.width,
            targetCanvas.height
        );

        return {
            x: centerX,
            y: centerY,
            size: size,
            center: toSampledPixel(sourceContext.getImageData(centerX, centerY, 1, 1).data)
        };
    }

    function normalizeSampleRegionSize(size) {
        var normalized = Math.max(1, Math.floor(size) || 1);

        return normalized % 2 === 0 ? normalized + 1 : normalized;
    }

    function magicWandPointerEvent(board, event) {
        var point = getPointerPosition(board, event);
        var sampleX = clamp(Math.floor(point.x), 0, board.canvas.width - 1);
        var sampleY = clamp(Math.floor(point.y), 0, board.canvas.height - 1);
        var maskCanvas = createMagicWandMask(board, sampleX, sampleY, currentMagicWandOptions);
        var behavior = event && event.shiftKey ?
            SELECTION_BEHAVIORS.ADD :
            currentSelectionBehavior;

        if (!maskCanvas || isSelectionMaskEmpty(maskCanvas)) {
            if (behavior === SELECTION_BEHAVIORS.NORMAL) {
                clearSelection(board);
            }

            return;
        }

        var previousBehavior = currentSelectionBehavior;
        currentSelectionBehavior = behavior;
        applySelectionBehavior(board, {
            type: "mask",
            bounds: getSelectionMaskBounds(maskCanvas),
            maskCanvas: maskCanvas
        });
        currentSelectionBehavior = previousBehavior;

        renderLassoSelection(board);
    }

    function createMagicWandMask(board, startX, startY, options) {
        var width = board.canvas.width;
        var height = board.canvas.height;
        var sourceImageData;
        var sourceData;
        var reference;
        var matcher;
        var matched;
        var maskCanvas;
        var maskContext;
        var maskImageData;

        if (width <= 0 || height <= 0) {
            return null;
        }

        sourceImageData = getMagicWandSourceImageData(board, width, height, options);
        if (!sourceImageData || !sourceImageData.data) {
            return null;
        }

        sourceData = sourceImageData.data;
        reference = getMagicWandReferenceColor(sourceData, width, startX, startY);
        matcher = createMagicWandMatcher(options, reference);

        if (options && options.contiguous) {
            matched = magicWandFloodFill(sourceData, width, height, startX, startY, matcher);
        } else {
            matched = magicWandGlobalMatch(sourceData, width, height, matcher);
        }

        maskCanvas = createSelectionMaskCanvas(board);
        maskContext = getReadableCanvasContext(maskCanvas);
        maskImageData = maskContext.createImageData(width, height);

        fillMagicWandMask(maskImageData.data, matched, width, height);

        if (options && options.antiAlias) {
            applyMagicWandAntiAlias(maskImageData.data, matched, width, height);
        }

        maskContext.putImageData(maskImageData, 0, 0);

        return maskCanvas;
    }

    function getMagicWandSourceImageData(board, width, height, options) {
        var sourceCanvas;
        var sourceContext;

        if (options && options.sampleAllLayers) {
            sourceCanvas = composeVisibleLayers(board, width, height);
            sourceContext = sourceCanvas && getReadableCanvasContext(sourceCanvas);
            if (sourceContext) {
                return sourceContext.getImageData(0, 0, width, height);
            }
        }

        return board.context.getImageData(0, 0, width, height);
    }

    // Returns a canvas with every visible layer flattened. The canvas is cached
    // on the board and redrawn on each call, so sampling on every pointer move
    // (the ink dropper magnifier) does not allocate a board-sized copy per move.
    function composeVisibleLayers(board, width, height) {
        var doc = (board.layersElement && board.layersElement.ownerDocument) || document;
        var manager = global.PaintBoardLayersManager;
        var compositeCanvas = board.visibleLayersSampleCanvas;
        var compositeContext;
        var orderedLayers;

        if (!compositeCanvas) {
            compositeCanvas = doc.createElement("canvas");
            board.visibleLayersSampleCanvas = compositeCanvas;
        }

        if (compositeCanvas.width !== width) {
            compositeCanvas.width = width;
        }
        if (compositeCanvas.height !== height) {
            compositeCanvas.height = height;
        }

        compositeContext = getReadableCanvasContext(compositeCanvas);
        compositeContext.clearRect(0, 0, width, height);

        // Preferred path: the layers manager owns layer opacity, masks and blend
        // modes. The loop below is the fallback for boards it cannot handle.
        if (manager && manager.drawFlattenedLayers &&
            manager.drawFlattenedLayers(compositeContext, board)) {
            return compositeCanvas;
        }

        if (!board.layers || !board.layers.length || !board.layersElement) {
            // Single-canvas board (useLayers: false): what is visible is that
            // canvas, so the composite is a copy of it rather than empty.
            compositeContext.drawImage(board.canvas, 0, 0);
            return compositeCanvas;
        }

        orderedLayers = board.layers.slice().sort(function(a, b) {
            var aOrder = typeof a["order-from-the-bottom"] === "number" ?
                a["order-from-the-bottom"] : 0;
            var bOrder = typeof b["order-from-the-bottom"] === "number" ?
                b["order-from-the-bottom"] : 0;

            return aOrder - bOrder;
        });

        orderedLayers.forEach(function(layer) {
            var layerElement;
            var layerCanvas;
            var opacity;
            var blendMode;

            if (global.PaintBoardLayersManager && global.PaintBoardLayersManager.isEffectivelyVisible) {
                if (!global.PaintBoardLayersManager.isEffectivelyVisible(board.layers, layer)) {
                    return;
                }
            } else if (layer.visible === false) {
                return;
            }

            layerElement = board.layersElement.querySelector('[data-layer="' + layer.id + '"]');
            layerCanvas = layerElement &&
                layerElement.querySelector('[data-paint-target="board"]');
            if (!layerCanvas) {
                return;
            }

            opacity = Number(layer.opacity);
            if (!isFinite(opacity)) {
                opacity = 100;
            }
            opacity = Math.max(0, Math.min(100, opacity));
            if (opacity <= 0) {
                return;
            }

            blendMode = layer.blendMode || layer["blend-mode"] || "source-over";

            compositeContext.save();
            compositeContext.globalCompositeOperation = blendMode;
            compositeContext.globalAlpha = opacity / 100;
            compositeContext.drawImage(layerCanvas, 0, 0);
            compositeContext.restore();
        });

        return compositeCanvas;
    }

    function getMagicWandReferenceColor(data, width, x, y) {
        var index = ((y * width) + x) * 4;
        var reference = {
            r: data[index],
            g: data[index + 1],
            b: data[index + 2],
            a: data[index + 3]
        };

        reference.lab = rgbToLab(reference.r, reference.g, reference.b);

        return reference;
    }

    function createMagicWandMatcher(options, reference) {
        var tolerance = normalizeMagicWandTolerance(options ? options.tolerance : 0);
        var mode = normalizeMagicWandMode(options ? options.mode : DEFAULT_MAGIC_WAND_MODE);

        if (mode === MAGIC_WAND_MODES.PHOTOSHOP) {
            return createMagicWandPhotoshopMatcher(tolerance, reference);
        }

        if (mode === MAGIC_WAND_MODES.PERCEPTUAL) {
            return createMagicWandPerceptualMatcher(tolerance, reference);
        }

        return createMagicWandFastMatcher(tolerance, reference);
    }

    function createMagicWandFastMatcher(tolerance, reference) {
        var maxDistance = (tolerance / 100) * MAGIC_WAND_MAX_DISTANCE;
        var thresholdSquared = maxDistance * maxDistance;

        return function(data, index) {
            var dr = data[index] - reference.r;
            var dg = data[index + 1] - reference.g;
            var db = data[index + 2] - reference.b;
            var da = data[index + 3] - reference.a;

            return ((dr * dr) + (dg * dg) + (db * db) + (da * da)) <= thresholdSquared;
        };
    }

    function createMagicWandPhotoshopMatcher(tolerance, reference) {
        var channelTolerance = (tolerance / 100) * 255;

        return function(data, index) {
            return Math.abs(data[index] - reference.r) <= channelTolerance &&
                Math.abs(data[index + 1] - reference.g) <= channelTolerance &&
                Math.abs(data[index + 2] - reference.b) <= channelTolerance &&
                Math.abs(data[index + 3] - reference.a) <= channelTolerance;
        };
    }

    function createMagicWandPerceptualMatcher(tolerance, reference) {
        var threshold = (tolerance / 100) * MAGIC_WAND_MAX_LAB_DISTANCE;
        var referenceLab = reference.lab;

        return function(data, index) {
            var lab = rgbToLab(data[index], data[index + 1], data[index + 2]);
            var dl = lab.l - referenceLab.l;
            var da = lab.a - referenceLab.a;
            var db = lab.b - referenceLab.b;
            var alphaDiff = Math.abs(data[index + 3] - reference.a);

            if (alphaDiff > (tolerance / 100) * 255) {
                return false;
            }

            return Math.sqrt((dl * dl) + (da * da) + (db * db)) <= threshold;
        };
    }

    function rgbToLab(r, g, b) {
        var sr = magicWandSrgbToLinear(r / 255);
        var sg = magicWandSrgbToLinear(g / 255);
        var sb = magicWandSrgbToLinear(b / 255);
        var x = ((sr * 0.4124) + (sg * 0.3576) + (sb * 0.1805)) / 0.95047;
        var y = ((sr * 0.2126) + (sg * 0.7152) + (sb * 0.0722)) / 1;
        var z = ((sr * 0.0193) + (sg * 0.1192) + (sb * 0.9505)) / 1.08883;
        var fx = magicWandLabPivot(x);
        var fy = magicWandLabPivot(y);
        var fz = magicWandLabPivot(z);

        return {
            l: (116 * fy) - 16,
            a: 500 * (fx - fy),
            b: 200 * (fy - fz)
        };
    }

    function magicWandSrgbToLinear(channel) {
        if (channel <= 0.04045) {
            return channel / 12.92;
        }

        return Math.pow((channel + 0.055) / 1.055, 2.4);
    }

    function magicWandLabPivot(value) {
        if (value > 0.008856) {
            return Math.pow(value, 1 / 3);
        }

        return (7.787 * value) + (16 / 116);
    }

    function magicWandFloodFill(data, width, height, startX, startY, matcher) {
        var matched = new Uint8Array(width * height);
        var stack = [(startY * width) + startX];
        var pixel;
        var x;
        var y;

        while (stack.length) {
            pixel = stack.pop();

            if (matched[pixel]) {
                continue;
            }

            if (!matcher(data, pixel * 4)) {
                continue;
            }

            matched[pixel] = 1;
            x = pixel % width;
            y = (pixel - x) / width;

            if (x > 0) {
                stack.push(pixel - 1);
            }

            if (x < width - 1) {
                stack.push(pixel + 1);
            }

            if (y > 0) {
                stack.push(pixel - width);
            }

            if (y < height - 1) {
                stack.push(pixel + width);
            }
        }

        return matched;
    }

    function magicWandGlobalMatch(data, width, height, matcher) {
        var matched = new Uint8Array(width * height);
        var total = width * height;
        var pixel;

        for (pixel = 0; pixel < total; pixel++) {
            if (matcher(data, pixel * 4)) {
                matched[pixel] = 1;
            }
        }

        return matched;
    }

    function fillMagicWandMask(maskData, matched, width, height) {
        var total = width * height;
        var pixel;
        var index;

        for (pixel = 0; pixel < total; pixel++) {
            if (!matched[pixel]) {
                continue;
            }

            index = pixel * 4;
            maskData[index] = 255;
            maskData[index + 1] = 255;
            maskData[index + 2] = 255;
            maskData[index + 3] = 255;
        }
    }

    function applyMagicWandAntiAlias(maskData, matched, width, height) {
        var total = width * height;
        var pixel;
        var index;
        var x;
        var y;
        var neighbors;

        for (pixel = 0; pixel < total; pixel++) {
            if (matched[pixel]) {
                continue;
            }

            x = pixel % width;
            y = (pixel - x) / width;
            neighbors = countMagicWandMatchedNeighbors(matched, width, height, x, y);

            if (neighbors === 0) {
                continue;
            }

            index = pixel * 4;
            maskData[index] = 255;
            maskData[index + 1] = 255;
            maskData[index + 2] = 255;
            maskData[index + 3] = Math.round((neighbors / 8) * 160);
        }
    }

    function countMagicWandMatchedNeighbors(matched, width, height, x, y) {
        var count = 0;
        var offsetX;
        var offsetY;
        var neighborX;
        var neighborY;

        for (offsetY = -1; offsetY <= 1; offsetY++) {
            for (offsetX = -1; offsetX <= 1; offsetX++) {
                if (offsetX === 0 && offsetY === 0) {
                    continue;
                }

                neighborX = x + offsetX;
                neighborY = y + offsetY;

                if (neighborX < 0 || neighborY < 0 || neighborX >= width || neighborY >= height) {
                    continue;
                }

                if (matched[(neighborY * width) + neighborX]) {
                    count++;
                }
            }
        }

        return count;
    }

    function paintAt(board, x, y) {
        var point = {
            x: x,
            y: y
        };

        if (!isPointInSelection(board, point)) {
            return;
        }

        beginUndoableAction(board);
        markUndoableChange(board);
        paintWithSelection(board, function() {
            paintSquaredPoint(board, x, y);
        });
        commitUndoableAction(board);
    }

    function paintSquaredPoint(board, x, y) {
        var size = Math.max(1, getCurrentBrushSize(board));
        var offset = Math.floor(size / 2);
        var left = Math.round(x - offset);
        var top = Math.round(y - offset);

        if (getCurrentBrushStroke()) {
            paintHardSquareStroke(board, left, top, size);
            return;
        }

        board.context.fillStyle = getCurrentPaintColor(board);
        board.context.fillRect(left, top, size, size);
    }

    function paintRoundPoint(board, x, y) {
        var size = Math.max(1, getCurrentBrushSize(board));
        var radius = size / 2;

        if (!getCurrentBrushAntialiasing()) {
            paintHardRoundPoint(board, x, y, radius, getCurrentBrushStroke());
            return;
        }

        board.context.beginPath();
        board.context.arc(x, y, radius, 0, Math.PI * 2);

        if (getCurrentBrushStroke()) {
            board.context.strokeStyle = getCurrentPaintColor(board);
            board.context.lineWidth = 1;
            board.context.stroke();
            return;
        }

        board.context.fillStyle = getCurrentPaintColor(board);
        board.context.fill();
    }

    function paintHardSquareStroke(board, left, top, size) {
        var color = getCurrentPaintColor(board);

        board.context.fillStyle = color;
        board.context.fillRect(left, top, size, 1);
        board.context.fillRect(left, top + size - 1, size, 1);
        board.context.fillRect(left, top, 1, size);
        board.context.fillRect(left + size - 1, top, 1, size);
    }

    function paintHardRoundPoint(board, x, y, radius, strokeOnly) {
        var centerX = Math.round(x);
        var centerY = Math.round(y);
        var outerRadius = Math.max(0.5, radius);
        var innerRadius = Math.max(0, outerRadius - 1);
        var outerSq = outerRadius * outerRadius;
        var innerSq = innerRadius * innerRadius;
        var left = Math.floor(centerX - outerRadius);
        var top = Math.floor(centerY - outerRadius);
        var right = Math.ceil(centerX + outerRadius);
        var bottom = Math.ceil(centerY + outerRadius);
        var px;
        var py;
        var dx;
        var dy;
        var distanceSq;

        board.context.fillStyle = getCurrentPaintColor(board);

        for (py = top; py <= bottom; py++) {
            for (px = left; px <= right; px++) {
                dx = px - centerX;
                dy = py - centerY;
                distanceSq = (dx * dx) + (dy * dy);

                if (distanceSq <= outerSq && (!strokeOnly || distanceSq >= innerSq)) {
                    board.context.fillRect(px, py, 1, 1);
                }
            }
        }
    }

    function paintSquaredLine(board, fromPoint, toPoint) {
        paintStampLine(board, fromPoint, toPoint, paintSquaredPoint);
    }

    function paintRoundLine(board, fromPoint, toPoint) {
        paintStampLine(board, fromPoint, toPoint, paintRoundPoint);
    }

    function paintStampLine(board, fromPoint, toPoint, paintStamp) {
        var size = Math.max(1, getCurrentBrushSize(board));
        var spacing = Math.max(1, Math.floor(size / 2));
        var dx = toPoint.x - fromPoint.x;
        var dy = toPoint.y - fromPoint.y;
        var distance = Math.sqrt((dx * dx) + (dy * dy));
        var steps = Math.max(1, Math.ceil(distance / spacing));
        var i;
        var t;

        for (i = 0; i <= steps; i++) {
            t = i / steps;
            paintStamp(board, fromPoint.x + (dx * t), fromPoint.y + (dy * t));
        }
    }

    function paintOldBrushLine(board, fromPoint, toPoint) {
        var brush = getCurrentRetroBrush();
        var size = Math.max(1, brush.size);
        var spacing = Math.max(1, Math.floor(size / 5));
        var dx = toPoint.x - fromPoint.x;
        var dy = toPoint.y - fromPoint.y;
        var distance = Math.sqrt(dx * dx + dy * dy);
        var steps = Math.max(1, Math.ceil(distance / spacing));
        var i;
        var t;

        for (i = 0; i <= steps; i++) {
            t = i / steps;
            paintOldBrushStamp(board, fromPoint.x + dx * t, fromPoint.y + dy * t);
        }
    }

    function paintOldBrushStamp(board, x, y) {
        var brush = getCurrentRetroBrush();
        var size = Math.max(1, brush.size);
        var radius = Math.max(1, size / 2);
        var color = getCurrentPaintColor(board);
        var dotSize = Math.max(1, brush.pointSize);
        var step = dotSize + Math.max(0, brush.pointSpacing);
        var phaseX = positiveModulo(Math.round(x), step);
        var phaseY = positiveModulo(Math.round(y), step);
        var left = Math.floor(x - radius);
        var top = Math.floor(y - radius);
        var right = Math.ceil(x + radius);
        var bottom = Math.ceil(y + radius);
        var px;
        var py;
        var dx;
        var dy;

        board.context.fillStyle = color;

        for (py = top - positiveModulo(top - phaseY, step); py <= bottom; py += step) {
            for (px = left - positiveModulo(left - phaseX, step); px <= right; px += step) {
                dx = px - x;
                dy = py - y;

                if ((dx * dx) + (dy * dy) <= radius * radius) {
                    board.context.fillRect(Math.round(px), Math.round(py), dotSize, dotSize);
                }
            }
        }
    }

    function positiveModulo(value, divisor) {
        return ((value % divisor) + divisor) % divisor;
    }

    function paintLine(board, fromPoint, toPoint, lineCap, lineJoin, lineDesignOverride) {
        var lineDesign = lineDesignOverride || getCurrentStoredLineDesign();
        var designWeight = lineDesign ? getLineDesignWeightInPixels(lineDesign) : NaN;
        var designLimit = lineDesign ? Number(lineDesign.limit) : NaN;
        var size = isNaN(designWeight) ? Math.max(1, getCurrentBrushSize(board)) : Math.max(1, designWeight);

        if (lineDesign && lineDesign.antialiasing === false) {
            paintHardLine(board, fromPoint, toPoint, size, lineDesign);
        } else {
            board.context.save();
            board.context.beginPath();
            board.context.strokeStyle = lineDesign && lineDesign.color ? lineDesign.color : getCurrentPaintColor(board);
            board.context.lineWidth = size;
            board.context.lineCap = lineDesign ? lineDesign.cap : lineCap;
            board.context.lineJoin = lineDesign ? lineDesign.corner : lineJoin;
            board.context.miterLimit = lineDesign && !isNaN(designLimit) ? designLimit : board.context.miterLimit;
            board.context.setLineDash(lineDesign && lineDesign.dashed && Array.isArray(lineDesign.dashes) ? lineDesign.dashes : []);
            board.context.moveTo(fromPoint.x, fromPoint.y);
            board.context.lineTo(toPoint.x, toPoint.y);
            board.context.stroke();
            board.context.restore();
        }

        paintLineArrowheads(board, fromPoint, toPoint, lineDesign);
    }

    function paintLineArrowheads(board, fromPoint, toPoint, lineDesign) {
        if (!lineDesign) {
            return;
        }

        if (lineDesign.arrowStart && lineDesign.arrowStart !== "none") {
            paintLineArrowhead(board, fromPoint, toPoint, lineDesign.arrowStart, lineDesign.startScale, lineDesign);
        }

        if (lineDesign.arrowEnd && lineDesign.arrowEnd !== "none") {
            paintLineArrowhead(board, toPoint, fromPoint, lineDesign.arrowEnd, lineDesign.endScale, lineDesign);
        }
    }

    function paintLineArrowhead(board, tip, awayFromPoint, arrowType, scalePercent, lineDesign) {
        var dx = tip.x - awayFromPoint.x;
        var dy = tip.y - awayFromPoint.y;
        var length = Math.sqrt((dx * dx) + (dy * dy));
        var size = 8 * (Number(scalePercent) || 100) / 100;
        var color = lineDesign && lineDesign.color ? lineDesign.color : getCurrentPaintColor(board);
        var ux;
        var uy;
        var perpX;
        var perpY;
        var backX;
        var backY;

        if (length === 0) {
            return;
        }

        ux = dx / length;
        uy = dy / length;
        perpX = -uy;
        perpY = ux;
        backX = tip.x - (ux * size);
        backY = tip.y - (uy * size);

        board.context.save();
        board.context.fillStyle = color;
        board.context.strokeStyle = color;

        if (arrowType === "triangle") {
            board.context.beginPath();
            board.context.moveTo(tip.x, tip.y);
            board.context.lineTo(backX + (perpX * size), backY + (perpY * size));
            board.context.lineTo(backX - (perpX * size), backY - (perpY * size));
            board.context.closePath();
            board.context.fill();
        } else if (arrowType === "bar") {
            board.context.lineWidth = 2;
            board.context.beginPath();
            board.context.moveTo(tip.x + (perpX * size), tip.y + (perpY * size));
            board.context.lineTo(tip.x - (perpX * size), tip.y - (perpY * size));
            board.context.stroke();
        } else if (arrowType === "circle") {
            board.context.beginPath();
            board.context.arc(tip.x, tip.y, size, 0, Math.PI * 2);
            board.context.fill();
        }

        board.context.restore();
    }

    function paintHardLine(board, fromPoint, toPoint, size, lineDesign) {
        var points = getHardLinePoints(fromPoint, toPoint);
        var width = Math.max(1, Math.round(size));
        var half = Math.floor(width / 2);
        var color = lineDesign && lineDesign.color ? lineDesign.color : getCurrentPaintColor(board);
        var dashState = createHardLineDashState(lineDesign);

        board.context.save();
        board.context.fillStyle = color;

        points.forEach(function(point, index) {
            if (dashState && !isHardLineDashOn(dashState, index)) {
                return;
            }

            board.context.fillRect(point.x - half, point.y - half, width, width);
        });

        board.context.restore();
    }

    function getHardLinePoints(fromPoint, toPoint) {
        var x0 = Math.round(fromPoint.x);
        var y0 = Math.round(fromPoint.y);
        var x1 = Math.round(toPoint.x);
        var y1 = Math.round(toPoint.y);
        var dx = Math.abs(x1 - x0);
        var dy = Math.abs(y1 - y0);
        var sx = x0 < x1 ? 1 : -1;
        var sy = y0 < y1 ? 1 : -1;
        var err = dx - dy;
        var points = [];
        var e2;

        while (true) {
            points.push({ x: x0, y: y0 });

            if (x0 === x1 && y0 === y1) {
                break;
            }

            e2 = err * 2;

            if (e2 > -dy) {
                err -= dy;
                x0 += sx;
            }

            if (e2 < dx) {
                err += dx;
                y0 += sy;
            }
        }

        return points;
    }

    function createHardLineDashState(lineDesign) {
        var dashes;

        if (!lineDesign || !lineDesign.dashed || !Array.isArray(lineDesign.dashes)) {
            return null;
        }

        dashes = lineDesign.dashes.map(function(value) {
            return Math.max(0, Math.round(Number(value) || 0));
        }).filter(function(value) {
            return value > 0;
        });

        if (!dashes.length) {
            return null;
        }

        return {
            dashes: dashes,
            total: dashes.reduce(function(total, value) {
                return total + value;
            }, 0)
        };
    }

    function isHardLineDashOn(dashState, index) {
        var offset = index % dashState.total;
        var total = 0;
        var i;

        for (i = 0; i < dashState.dashes.length; i++) {
            total += dashState.dashes[i];

            if (offset < total) {
                return i % 2 === 0;
            }
        }

        return true;
    }

    function paintDesignedBrush(board, x, y) {
        var brush = getCurrentDesignedBrush();
        var width;
        var height;
        var paintWidth;
        var paintHeight;
        var tintedBrush;

        if (!brush) {
            paintRoundPoint(board, x, y);
            return;
        }

        width = brush.naturalWidth || brush.width;
        height = brush.naturalHeight || brush.height;
        tintedBrush = getTintedBrush(brush, width, height, getCurrentPaintColor(board));
        paintWidth = getCurrentDesignedBrushPaintWidth(brush);
        paintHeight = getCurrentDesignedBrushPaintHeight(brush);
        board.context.drawImage(tintedBrush, x - paintWidth / 2, y - paintHeight / 2, paintWidth, paintHeight);
    }

    function paintStarGeneratorBrush(board, x, y) {
        var star = getCurrentStar();
        var vertices = getStarVertices(x, y, star);
        var i;

        board.context.save();
        board.context.fillStyle = getCurrentPaintColor(board);
        board.context.beginPath();
        board.context.moveTo(vertices[0].x, vertices[0].y);

        for (i = 1; i < vertices.length; i++) {
            board.context.lineTo(vertices[i].x, vertices[i].y);
        }

        board.context.closePath();
        board.context.fill();
        board.context.restore();
    }

    function paintHarmonographBrush(board, x, y) {
        var brush = getCurrentHarmonographBrush();
        var width;
        var height;
        var tintedBrush;

        if (!brush) {
            paintRoundPoint(board, x, y);
            return;
        }

        width = brush.naturalWidth || brush.width;
        height = brush.naturalHeight || brush.height;
        tintedBrush = getTintedBrush(brush, width, height, getCurrentPaintColor(board));
        board.context.drawImage(tintedBrush, x - width / 2, y - height / 2, width, height);
    }

    function paintEmojiBrushLine(board, fromPoint, toPoint) {
        var size = getCurrentEmojiBrushSize();
        var spacing = Math.max(1, Math.floor(size * 0.75));
        var dx = toPoint.x - fromPoint.x;
        var dy = toPoint.y - fromPoint.y;
        var distance = Math.sqrt((dx * dx) + (dy * dy));
        var steps = Math.max(1, Math.ceil(distance / spacing));
        var i;
        var t;

        for (i = 0; i <= steps; i++) {
            t = i / steps;
            paintEmojiBrush(board, fromPoint.x + (dx * t), fromPoint.y + (dy * t));
        }
    }

    function paintImageBrushLine(board, fromPoint, toPoint) {
        var size = getCurrentImageBrushSize();
        var spacing = Math.max(1, Math.floor(size * 0.75));
        var dx = toPoint.x - fromPoint.x;
        var dy = toPoint.y - fromPoint.y;
        var distance = Math.sqrt((dx * dx) + (dy * dy));
        var steps = Math.max(1, Math.ceil(distance / spacing));
        var i;
        var t;

        for (i = 0; i <= steps; i++) {
            t = i / steps;
            paintImageBrush(board, fromPoint.x + (dx * t), fromPoint.y + (dy * t));
        }
    }

    function paintEmojiBrush(board, x, y) {
        var brush = getCurrentEmojiBrush();
        var image = getEmojiBrushImage(brush);
        var size = getCurrentEmojiBrushSize();

        if (image && image.complete && image.naturalWidth) {
            board.context.drawImage(image, x - size / 2, y - size / 2, size, size);
            return;
        }

        if (brush && brush.unicode) {
            board.context.save();
            board.context.font = size + "px \"Twemoji Mozilla\", \"Apple Color Emoji\", \"Segoe UI Emoji\", sans-serif";
            board.context.textAlign = "center";
            board.context.textBaseline = "middle";
            board.context.fillText(brush.unicode, x, y);
            board.context.restore();
            return;
        }

        paintRoundPoint(board, x, y);
    }

    function getEmojiBrushImage(brush) {
        if (!brush || !brush.svgUrl) {
            return null;
        }

        if (!brush.image || brush.image.src !== brush.svgUrl) {
            brush.image = new Image();
            brush.image.crossOrigin = "anonymous";
            brush.image.src = brush.svgUrl;
        }

        return brush.image;
    }

    function paintImageBrush(board, x, y) {
        var brush = getCurrentImageBrush();
        var image = getImageBrushImage(brush);
        var sourceImage = image;
        var dims = getImageBrushRenderDimensions(brush, image);
        var angle = normalizeImageBrushAngle(brush && brush.angle);
        var angleRad = angle * Math.PI / 180;
        var colorize = !!(brush && brush.colorize);
        var tintKeepShading = !!(brush && brush.tintKeepShading);
        var crazy = !!(brush && brush.crazy);
        var crazy2 = !!(brush && brush.crazy2);
        var grayscale = !!(brush && brush.grayscale);
        var paintColor = crazy || crazy2 ?
            (getCrazyPaintColor(board, { perLine: true }) || getCurrentPaintColor(board)) :
            getCurrentPaintColor(board);
        var opacity = normalizeImageBrushOpacity(brush && brush.opacity);

        if (image && image.complete && image.naturalWidth) {
            if (tintKeepShading) {
                sourceImage = getTintedBrushKeepShading(image, dims.sourceWidth, dims.sourceHeight, paintColor);
            } else if (colorize) {
                sourceImage = getTintedBrush(image, dims.sourceWidth, dims.sourceHeight, paintColor);
            } else if (crazy2) {
                sourceImage = getCrazy2TintedImageBrush(
                    image,
                    dims.sourceWidth,
                    dims.sourceHeight,
                    paintColor,
                    brush.crazyBrightness
                );
            } else if (crazy) {
                sourceImage = getCrazyTintedImageBrush(
                    image,
                    dims.sourceWidth,
                    dims.sourceHeight,
                    paintColor,
                    brush.crazyBrightness
                );
            }

            board.context.save();
            board.context.globalAlpha = opacity / 100;

            // Grayscale complements the color mode instead of replacing it, so it runs last:
            // the filter desaturates whatever sourceImage the tint branch above produced.
            // Doing it on the destination draw also keeps SVG brushes crisp at any size,
            // since it never forces the source through an intermediate raster.
            if (grayscale) {
                board.context.filter = "grayscale(1)";
            }

            if (angle !== 0) {
                board.context.translate(x, y);
                board.context.rotate(angleRad);
                board.context.drawImage(sourceImage, -dims.width / 2, -dims.height / 2, dims.width, dims.height);
            } else {
                board.context.drawImage(sourceImage, x - dims.width / 2, y - dims.height / 2, dims.width, dims.height);
            }

            board.context.restore();
            return;
        }

        paintRoundPoint(board, x, y);
    }

    function normalizeImageBrushOpacity(value) {
        var opacity = parseInt(value, 10);

        if (isNaN(opacity)) {
            return 100;
        }

        return Math.max(0, Math.min(100, opacity));
    }

    function getImageBrushImage(brush) {
        if (!brush || !brush.dataUrl) {
            return null;
        }

        if (!brush.image || brush.image.src !== brush.dataUrl) {
            brush.image = new Image();
            brush.image.src = brush.dataUrl;
        }

        return brush.image;
    }

    function normalizeImageBrushAngle(angle) {
        var numericAngle = parseInt(angle, 10);

        if (isNaN(numericAngle)) {
            return 0;
        }

        return Math.max(0, Math.min(360, numericAngle));
    }

    function getImageBrushRenderDimensions(brush, image) {
        var sourceWidth = Math.max(1, (image && (image.naturalWidth || image.width)) || (brush && brush.width) || 1);
        var sourceHeight = Math.max(1, (image && (image.naturalHeight || image.height)) || (brush && brush.height) || sourceWidth);
        var size = getCurrentImageBrushSize();
        var useRealSize = !!(brush && brush.useRealSize);
        var ratio = sourceWidth / Math.max(1, sourceHeight);
        var width;
        var height;

        if (useRealSize) {
            return {
                width: sourceWidth,
                height: sourceHeight,
                sourceWidth: sourceWidth,
                sourceHeight: sourceHeight
            };
        }

        if (ratio >= 1) {
            width = size;
            height = Math.max(1, Math.round(size / ratio));
        } else {
            height = size;
            width = Math.max(1, Math.round(size * ratio));
        }

        return {
            width: width,
            height: height,
            sourceWidth: sourceWidth,
            sourceHeight: sourceHeight
        };
    }

    function getImageBrushPreviewDimensions(brush, image) {
        var dims = getImageBrushRenderDimensions(brush, image);

        return dims ? {
            width: dims.width,
            height: dims.height,
            // Coordinate space the brush outline points live in.
            sourceWidth: dims.sourceWidth,
            sourceHeight: dims.sourceHeight
        } : null;
    }

    function getStarVertices(x, y, star) {
        var vertices = [];
        var total = star.points * 2;
        var angleStep = Math.PI / star.points;
        var startAngle = -Math.PI / 2;
        var i;
        var radius;
        var angle;

        for (i = 0; i < total; i++) {
            radius = i % 2 === 0 ? star.outerRadius : star.innerRadius;
            angle = startAngle + (i * angleStep);
            vertices.push({
                x: x + Math.cos(angle) * radius,
                y: y + Math.sin(angle) * radius
            });
        }

        return vertices;
    }

    function paintRandomLinesBrush(board, x, y) {
        var brush = getCurrentRandomLinesBrush();
        var count = getRandomLinesSegmentCount(brush);
        var radius = brush.brushWidth / 2;
        var lineWidth = Math.max(1, brush.lineWidth);
        var i;
        var center;
        var angle;
        var length;
        var dx;
        var dy;
        var x0;
        var y0;
        var x1;
        var y1;
        var color;

        board.context.save();

        if (brush.antialiasing) {
            board.context.lineCap = "round";
            board.context.lineWidth = lineWidth;
        }

        for (i = 0; i < count; i++) {
            center = getRandomPointInRadius(x, y, radius);
            angle = (Math.random() * Math.PI) - (Math.PI / 2);
            length = getRandomLinesSegmentLength(brush);
            dx = Math.cos(angle) * length / 2;
            dy = Math.sin(angle) * length / 2;
            x0 = center.x - dx;
            y0 = center.y - dy;
            x1 = center.x + dx;
            y1 = center.y + dy;
            color = getRandomLinesSegmentColor(board, brush, i);

            if (brush.antialiasing) {
                board.context.strokeStyle = color;
                board.context.beginPath();
                board.context.moveTo(x0, y0);
                board.context.lineTo(x1, y1);
                board.context.stroke();
            } else {
                paintAliasedLineSegment(board.context, x0, y0, x1, y1, Math.round(lineWidth), color);
            }
        }

        board.context.restore();
    }

    function paintRandomLinesBrushStroke(board, fromPoint, toPoint) {
        var brush = getCurrentRandomLinesBrush();
        var dx = toPoint.x - fromPoint.x;
        var dy = toPoint.y - fromPoint.y;
        var distance = Math.sqrt((dx * dx) + (dy * dy));
        var spacing = Math.max(1, Math.round(brush.brushWidth / 5));
        var steps = Math.max(1, Math.ceil(distance / spacing));
        var i;
        var t;

        for (i = 0; i <= steps; i++) {
            t = i / steps;
            paintRandomLinesBrush(board, fromPoint.x + (dx * t), fromPoint.y + (dy * t));
        }
    }

    function bresenhamPoints(x0, y0, x1, y1) {
        var points = [];
        var dx;
        var dy;
        var sx;
        var sy;
        var err;
        var e2;
        var x;
        var y;

        x0 = Math.round(x0);
        y0 = Math.round(y0);
        x1 = Math.round(x1);
        y1 = Math.round(y1);
        dx = Math.abs(x1 - x0);
        dy = -Math.abs(y1 - y0);
        sx = x0 < x1 ? 1 : -1;
        sy = y0 < y1 ? 1 : -1;
        err = dx + dy;
        x = x0;
        y = y0;

        while (true) {
            points.push({ x: x, y: y });

            if (x === x1 && y === y1) {
                break;
            }

            e2 = 2 * err;

            if (e2 >= dy) {
                err += dy;
                x += sx;
            }

            if (e2 <= dx) {
                err += dx;
                y += sy;
            }
        }

        return points;
    }

    function paintAliasedLineSegment(ctx, x0, y0, x1, y1, thickness, color) {
        var half = Math.floor(Math.max(1, thickness) / 2);
        var size = Math.max(1, thickness);

        ctx.fillStyle = color;

        bresenhamPoints(x0, y0, x1, y1).forEach(function(point) {
            ctx.fillRect(point.x - half, point.y - half, size, size);
        });
    }

    function getRandomPointInRadius(x, y, radius) {
        var angle = Math.random() * Math.PI * 2;
        var distance = Math.sqrt(Math.random()) * radius;

        return {
            x: x + Math.cos(angle) * distance,
            y: y + Math.sin(angle) * distance
        };
    }

    function getRandomLinesSegmentLength(brush) {
        var minLength = Math.max(3, brush.lineWidth * 2);
        var maxLength = Math.max(minLength, brush.brushWidth * 0.55);

        return minLength + (Math.random() * (maxLength - minLength));
    }

    function getRandomLinesSegmentCount(brush) {
        return Math.round(10 + (brush.density * 130 / 100));
    }

    function getRandomLinesSegmentColor(board, brush, index) {
        if (brush.colorMode === "alternate") {
            return index % 2 === 0 ? getCurrentFrontPaintColor(board) : getCurrentBackgroundPaintColor(board);
        }

        if (brush.colorMode === "crazy") {
            return getCrazyPaintColor(board, { perLine: true }) || getCurrentFrontPaintColor(board);
        }

        return getCurrentFrontPaintColor(board);
    }

    function paintDesignedBrush2(board, x, y) {
        var brush = getCurrentDesignedBrush2();
        var brushConfig;
        var width;
        var height;
        var tintedBrush;

        if (!brush) {
            paintRoundPoint(board, x, y);
            return;
        }

        brushConfig = brush.brush || {};
        if (brushConfig.algorithm === "B") {
            board.designedBrush2Stroke = null;
            paintDesignedBrush2Grid(board, brush, brushConfig, x, y);
            return;
        }

        if (brushConfig.algorithm === "C") {
            paintDesignedBrush2Continuous(board, brush, brushConfig, x, y);
            return;
        }

        width = brush.naturalWidth || brush.width;
        height = brush.naturalHeight || brush.height;
        board.designedBrush2Stroke = null;
        tintedBrush = getTintedBrush(brush, width, height, getCurrentPaintColor(board));
        board.context.drawImage(tintedBrush, x - width / 2, y - height / 2, width, height);
    }

    function paintDesignedBrush2Grid(board, brush, brushConfig, x, y) {
        var gridSize = Math.max(10, parseInt(brushConfig.gridSize, 10) || 200);
        var gridX = Math.round(x / gridSize) * gridSize;
        var gridY = Math.round(y / gridSize) * gridSize;
        var width = brush.naturalWidth || brush.width;
        var height = brush.naturalHeight || brush.height;
        var tintedBrush = getTintedBrush(brush, width, height, getCurrentPaintColor(board));

        board.context.drawImage(tintedBrush, gridX - width / 2, gridY - height / 2, width, height);
    }

    function paintDesignedBrush2Continuous(board, brush, brushConfig, x, y) {
        var width = brush.naturalWidth || brush.width;
        var height = brush.naturalHeight || brush.height;
        var spacing = Math.max(1, width * 0.15);
        var stroke = board.designedBrush2Stroke;
        var tintedBrush = getTintedBrush(brush, width, height, getCurrentPaintColor(board));
        var dx;
        var dy;
        var distance;
        var travel;
        var t;
        var stampX;
        var stampY;

        if (!stroke || stroke.algorithm !== brushConfig.algorithm || stroke.brush !== brush) {
            stampDesignedBrush(board, tintedBrush, width, height, x, y);
            board.designedBrush2Stroke = {
                algorithm: brushConfig.algorithm,
                brush: brush,
                x: x,
                y: y,
                remainder: 0
            };
            return;
        }

        dx = x - stroke.x;
        dy = y - stroke.y;
        distance = Math.sqrt(dx * dx + dy * dy);

        if (distance === 0) {
            return;
        }

        travel = spacing - stroke.remainder;
        while (travel <= distance) {
            t = travel / distance;
            stampX = stroke.x + dx * t;
            stampY = stroke.y + dy * t;
            stampDesignedBrush(board, tintedBrush, width, height, stampX, stampY);
            travel += spacing;
        }

        board.designedBrush2Stroke = {
            algorithm: brushConfig.algorithm,
            brush: brush,
            x: x,
            y: y,
            remainder: (stroke.remainder + distance) % spacing
        };
    }

    function stampDesignedBrush(board, brush, width, height, x, y) {
        board.context.drawImage(brush, x - width / 2, y - height / 2, width, height);
    }

    function paintBucket(board, x, y) {
        var imageData = board.context.getImageData(0, 0, board.canvas.width, board.canvas.height);
        var data = imageData.data;
        var fillColor = getRgb(getCurrentPaintColor(board));
        var maskData = getBucketMaskData(board, x, y);
        var total;
        var pixel;
        var index;

        if (!maskData) {
            return;
        }

        fillColor.a = 255;
        total = imageData.width * imageData.height;

        for (pixel = 0; pixel < total; pixel++) {
            if (maskData[(pixel * 4) + 3] <= 0) {
                continue;
            }

            index = pixel * 4;
            data[index] = fillColor.r;
            data[index + 1] = fillColor.g;
            data[index + 2] = fillColor.b;
            data[index + 3] = 255;
        }

        board.context.putImageData(imageData, 0, 0);
    }

    function paintPatternBucket(board, x, y) {
        var pattern = getCurrentPattern();
        var patternData;
        var imageData;
        var data;
        var maskData;
        var total;
        var pixel;
        var index;
        var xPos;
        var yPos;
        var patternColor;
        var frontColor = getRgb(getCurrentPaintColor(board));
        var useFrontColor = getCurrentPatternUseFrontColor();

        if (!pattern || !pattern.image || !pattern.image.complete) {
            return;
        }

        patternData = getPatternImageData(pattern);

        if (!patternData) {
            return;
        }

        imageData = board.context.getImageData(0, 0, board.canvas.width, board.canvas.height);
        data = imageData.data;
        maskData = getBucketMaskData(board, x, y);

        if (!maskData) {
            return;
        }

        total = imageData.width * imageData.height;

        for (pixel = 0; pixel < total; pixel++) {
            if (maskData[(pixel * 4) + 3] <= 0) {
                continue;
            }

            xPos = pixel % imageData.width;
            yPos = (pixel - xPos) / imageData.width;
            index = pixel * 4;
            patternColor = getPatternPixelColor(patternData, xPos, yPos, frontColor, useFrontColor);
            data[index] = patternColor.r;
            data[index + 1] = patternColor.g;
            data[index + 2] = patternColor.b;
            data[index + 3] = patternColor.a;
        }

        board.context.putImageData(imageData, 0, 0);
    }

    function getBucketMaskData(board, x, y) {
        var sampleX = clamp(Math.floor(x), 0, board.canvas.width - 1);
        var sampleY = clamp(Math.floor(y), 0, board.canvas.height - 1);
        var maskCanvas = createMagicWandMask(board, sampleX, sampleY, currentBucketOptions);
        var maskContext;

        if (!maskCanvas || isSelectionMaskEmpty(maskCanvas)) {
            return null;
        }

        maskContext = getReadableCanvasContext(maskCanvas);
        return maskContext.getImageData(0, 0, board.canvas.width, board.canvas.height).data;
    }

    function getPatternImageData(pattern) {
        var canvas;
        var context;
        var width = Math.max(1, pattern.width || pattern.size || 16);
        var height = Math.max(1, pattern.height || pattern.size || width);

        if (pattern.imageData) {
            return pattern.imageData;
        }

        canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        context = getReadableCanvasContext(canvas);
        context.drawImage(pattern.image, 0, 0, width, height);
        pattern.imageData = context.getImageData(0, 0, width, height);

        return pattern.imageData;
    }

    function getPatternPixelColor(patternData, x, y, frontColor, useFrontColor) {
        var px = positiveModulo(x, patternData.width);
        var py = positiveModulo(y, patternData.height);
        var index = getPixelIndex(patternData.width, px, py);
        var data = patternData.data;
        var brightness;

        if (useFrontColor && isPatternMonochrome(patternData)) {
            brightness = (data[index] + data[index + 1] + data[index + 2]) / 3;

            if (brightness < 128) {
                return {
                    r: frontColor.r,
                    g: frontColor.g,
                    b: frontColor.b,
                    a: data[index + 3]
                };
            }
        }

        return {
            r: data[index],
            g: data[index + 1],
            b: data[index + 2],
            a: data[index + 3]
        };
    }

    function isPatternMonochrome(patternData) {
        var data = patternData.data;
        var index;
        var min;
        var max;

        if (typeof patternData.isMonochrome === "boolean") {
            return patternData.isMonochrome;
        }

        patternData.isMonochrome = true;

        for (index = 0; index < data.length; index += 4) {
            if (data[index + 3] === 0) {
                continue;
            }

            min = Math.min(data[index], data[index + 1], data[index + 2]);
            max = Math.max(data[index], data[index + 1], data[index + 2]);

            if (max - min > 2) {
                patternData.isMonochrome = false;
                break;
            }
        }

        return patternData.isMonochrome;
    }

    function getPixelIndex(width, x, y) {
        return ((y * width) + x) * 4;
    }

    function getPixelColor(data, width, x, y) {
        var index = getPixelIndex(width, x, y);

        return {
            r: data[index],
            g: data[index + 1],
            b: data[index + 2],
            a: data[index + 3]
        };
    }

    function pixelDataToHex(data) {
        return "#" + toHex(data[0]) + toHex(data[1]) + toHex(data[2]);
    }

    function toHex(value) {
        var text = Math.max(0, Math.min(255, value)).toString(16);

        return text.length === 1 ? "0" + text : text;
    }

    function notifyInkDropperColorSelected(color, board, point) {
        var event;
        var detail = {
            color: color,
            board: board.element,
            paintBoard: board,
            x: point.x,
            y: point.y
        };

        if (typeof global.CustomEvent === "function") {
            event = new global.CustomEvent("paint-board-color-picked", {
                detail: detail
            });
        } else {
            event = document.createEvent("CustomEvent");
            event.initCustomEvent("paint-board-color-picked", false, false, detail);
        }

        global.dispatchEvent(event);
    }

    function colorsMatchAt(data, index, color) {
        return data[index] === color.r &&
            data[index + 1] === color.g &&
            data[index + 2] === color.b &&
            data[index + 3] === color.a;
    }

    function colorsMatch(left, right) {
        return left.r === right.r &&
            left.g === right.g &&
            left.b === right.b &&
            (left.a === undefined || right.a === undefined || left.a === right.a);
    }

    function getTintedBrush(brush, width, height, color) {
        var canvas = document.createElement("canvas");
        var context;

        canvas.width = width;
        canvas.height = height;
        context = canvas.getContext("2d");
        context.drawImage(brush, 0, 0, width, height);
        context.globalCompositeOperation = "source-in";
        context.fillStyle = color;
        context.fillRect(0, 0, width, height);

        return canvas;
    }

    function getTintedBrushKeepShading(brush, width, height, color) {
        var canvas = document.createElement("canvas");
        var context;
        var tint = getRgb(color);
        var imageData;
        var data;
        var i;
        var luminance;

        if (!tint) {
            return getTintedBrush(brush, width, height, color);
        }

        canvas.width = width;
        canvas.height = height;
        context = canvas.getContext("2d");
        context.drawImage(brush, 0, 0, width, height);
        imageData = context.getImageData(0, 0, width, height);
        data = imageData.data;

        for (i = 0; i < data.length; i += 4) {
            if (data[i + 3] === 0) {
                continue;
            }

            luminance = ((0.2126 * data[i]) + (0.7152 * data[i + 1]) + (0.0722 * data[i + 2])) / 255;
            data[i] = Math.round(tint.r * luminance);
            data[i + 1] = Math.round(tint.g * luminance);
            data[i + 2] = Math.round(tint.b * luminance);
        }

        context.putImageData(imageData, 0, 0);
        return canvas;
    }

    // Images Picker Crazy mode treats the darkest source pixels as the Crazy
    // base color and uses source brightness only to create lighter shades of
    // that same color. This is intentionally separate from the shared Crazy
    // color generator and from the regular tint shading algorithm.
    function getCrazyTintedImageBrush(brush, width, height, color, brightness) {
        var canvas = document.createElement("canvas");
        var context;
        var tint = getRgb(color);
        var imageData;
        var data;
        var i;
        var sourceIntensity;
        var highlightAmount;
        var highlightStrength = 0.65;
        var brightnessAdjustment = parseFloat(brightness) / 100;
        var red;
        var green;
        var blue;

        if (isNaN(brightnessAdjustment)) {
            brightnessAdjustment = 0;
        }
        brightnessAdjustment = Math.max(-1, Math.min(1, brightnessAdjustment));

        if (!tint) {
            return getTintedBrush(brush, width, height, color);
        }

        canvas.width = width;
        canvas.height = height;
        context = canvas.getContext("2d");
        context.drawImage(brush, 0, 0, width, height);
        imageData = context.getImageData(0, 0, width, height);
        data = imageData.data;

        for (i = 0; i < data.length; i += 4) {
            if (data[i + 3] === 0) {
                continue;
            }

            sourceIntensity = Math.max(data[i], data[i + 1], data[i + 2]) / 255;
            highlightAmount = sourceIntensity * highlightStrength;
            red = tint.r + ((255 - tint.r) * highlightAmount);
            green = tint.g + ((255 - tint.g) * highlightAmount);
            blue = tint.b + ((255 - tint.b) * highlightAmount);
            data[i] = Math.round(adjustCrazyImageBrightness(red, brightnessAdjustment));
            data[i + 1] = Math.round(adjustCrazyImageBrightness(green, brightnessAdjustment));
            data[i + 2] = Math.round(adjustCrazyImageBrightness(blue, brightnessAdjustment));
        }

        context.putImageData(imageData, 0, 0);
        return canvas;
    }

    function adjustCrazyImageBrightness(channel, adjustment) {
        if (adjustment < 0) {
            return channel * (1 + adjustment);
        }

        return channel + ((255 - channel) * adjustment);
    }

    function getCrazy2TintedImageBrush(brush, width, height, color, brightness) {
        var canvas = document.createElement("canvas");
        var context;
        var tint = getRgb(color);
        var imageData;
        var data;
        var histogram = new Array(256).fill(0);
        var visiblePixelCount = 0;
        var lowLuminance;
        var highLuminance;
        var luminanceRange;
        var tintHsl;
        var darkLightness;
        var brightnessAdjustment = parseFloat(brightness) / 100;
        var i;
        var luminance;
        var tone;
        var contrastTone;
        var middleWeight;
        var saturation;
        var lightness;
        var rgb;

        if (!tint) {
            return getTintedBrush(brush, width, height, color);
        }

        if (isNaN(brightnessAdjustment)) {
            brightnessAdjustment = 0;
        }
        brightnessAdjustment = Math.max(-1, Math.min(1, brightnessAdjustment));

        canvas.width = width;
        canvas.height = height;
        context = canvas.getContext("2d");
        context.drawImage(brush, 0, 0, width, height);
        imageData = context.getImageData(0, 0, width, height);
        data = imageData.data;

        for (i = 0; i < data.length; i += 4) {
            if (data[i + 3] === 0) {
                continue;
            }

            luminance = getPixelLuminance(data[i], data[i + 1], data[i + 2]);
            histogram[luminance] += 1;
            visiblePixelCount += 1;
        }

        if (!visiblePixelCount) {
            return canvas;
        }

        lowLuminance = getHistogramPercentile(histogram, visiblePixelCount, 0.01);
        highLuminance = getHistogramPercentile(histogram, visiblePixelCount, 0.99);
        luminanceRange = Math.max(1, highLuminance - lowLuminance);
        tintHsl = rgbToHsl(tint.r, tint.g, tint.b);
        darkLightness = Math.min(0.35, lowLuminance / 255);

        for (i = 0; i < data.length; i += 4) {
            if (data[i + 3] === 0) {
                continue;
            }

            luminance = getPixelLuminance(data[i], data[i + 1], data[i + 2]);
            tone = Math.max(0, Math.min(1, (luminance - lowLuminance) / luminanceRange));
            contrastTone = Math.max(0, Math.min(1, ((tone - 0.5) * 1.12) + 0.5));
            middleWeight = 4 * contrastTone * (1 - contrastTone);
            saturation = Math.min(1, tintHsl.s + ((1 - tintHsl.s) * 0.35 * middleWeight));
            saturation *= 1 - (0.75 * contrastTone * contrastTone);
            lightness = darkLightness + ((0.94 - darkLightness) * contrastTone);
            rgb = hslToRgb(tintHsl.h, saturation, lightness);
            data[i] = Math.round(adjustCrazyImageBrightness(rgb.r, brightnessAdjustment));
            data[i + 1] = Math.round(adjustCrazyImageBrightness(rgb.g, brightnessAdjustment));
            data[i + 2] = Math.round(adjustCrazyImageBrightness(rgb.b, brightnessAdjustment));
        }

        context.putImageData(imageData, 0, 0);
        return canvas;
    }

    function getPixelLuminance(red, green, blue) {
        return Math.max(0, Math.min(255, Math.round(
            (0.2126 * red) + (0.7152 * green) + (0.0722 * blue)
        )));
    }

    function getHistogramPercentile(histogram, total, percentile) {
        var target = Math.max(1, Math.ceil(total * percentile));
        var count = 0;
        var i;

        for (i = 0; i < histogram.length; i += 1) {
            count += histogram[i];
            if (count >= target) {
                return i;
            }
        }

        return histogram.length - 1;
    }

    function rgbToHsl(red, green, blue) {
        var r = red / 255;
        var g = green / 255;
        var b = blue / 255;
        var max = Math.max(r, g, b);
        var min = Math.min(r, g, b);
        var delta = max - min;
        var hue = 0;
        var saturation = 0;
        var lightness = (max + min) / 2;

        if (delta !== 0) {
            saturation = delta / (1 - Math.abs((2 * lightness) - 1));
            if (max === r) {
                hue = 60 * (((g - b) / delta) % 6);
            } else if (max === g) {
                hue = 60 * (((b - r) / delta) + 2);
            } else {
                hue = 60 * (((r - g) / delta) + 4);
            }
        }

        if (hue < 0) {
            hue += 360;
        }

        return { h: hue, s: saturation, l: lightness };
    }

    function hslToRgb(hue, saturation, lightness) {
        var chroma = (1 - Math.abs((2 * lightness) - 1)) * saturation;
        var section = hue / 60;
        var secondary = chroma * (1 - Math.abs((section % 2) - 1));
        var offset = lightness - (chroma / 2);
        var red = 0;
        var green = 0;
        var blue = 0;

        if (section < 1) {
            red = chroma;
            green = secondary;
        } else if (section < 2) {
            red = secondary;
            green = chroma;
        } else if (section < 3) {
            green = chroma;
            blue = secondary;
        } else if (section < 4) {
            green = secondary;
            blue = chroma;
        } else if (section < 5) {
            red = secondary;
            blue = chroma;
        } else {
            red = chroma;
            blue = secondary;
        }

        return {
            r: (red + offset) * 255,
            g: (green + offset) * 255,
            b: (blue + offset) * 255
        };
    }

    function paintShape(board, fromPoint, toPoint) {
        if (currentPaintToolMode === PAINT_TOOL_MODES.FILLED_SQUARES) {
            paintSquare(board, fromPoint, toPoint, true);
        } else if (currentPaintToolMode === PAINT_TOOL_MODES.FILLED_RECTANGLES) {
            paintRectangle(board, fromPoint, toPoint, true);
        } else if (currentPaintToolMode === PAINT_TOOL_MODES.FILLED_CIRCLES) {
            paintCircle(board, fromPoint, toPoint, true);
        } else if (currentPaintToolMode === PAINT_TOOL_MODES.STROKED_SQUARES) {
            paintSquare(board, fromPoint, toPoint, false);
        } else if (currentPaintToolMode === PAINT_TOOL_MODES.STROKED_RECTANGLES) {
            paintRectangle(board, fromPoint, toPoint, false);
        } else if (currentPaintToolMode === PAINT_TOOL_MODES.STROKED_CIRCLES) {
            paintCircle(board, fromPoint, toPoint, false);
        } else if (currentPaintToolMode === PAINT_TOOL_MODES.FILLED_OVALS) {
            paintOval(board, fromPoint, toPoint, true);
        } else if (currentPaintToolMode === PAINT_TOOL_MODES.STROKED_OVALS) {
            paintOval(board, fromPoint, toPoint, false);
        }
    }

    function paintGradient(board, fromPoint, toPoint) {
        var gradientConfig = getCurrentGradient();
        var stops = gradientConfig.stops || [];
        var gradient;
        var i;
        var stop;

        if (gradientConfig.retro) {
            paintRetroGradient(board, gradientConfig, fromPoint, toPoint);
            return;
        }

        gradient = createCanvasGradient(board, gradientConfig, fromPoint, toPoint);

        for (i = 0; i < stops.length; i++) {
            stop = stops[i];
            gradient.addColorStop(clamp(stop.offset, 0, 1), stop.color);
        }

        board.context.save();
        clipGradientBounds(board, gradientConfig, fromPoint, toPoint);
        board.context.fillStyle = gradient;
        board.context.fillRect(0, 0, board.canvas.width, board.canvas.height);
        board.context.restore();
    }

    function clipGradientBounds(board, gradientConfig, fromPoint, toPoint) {
        var dx;
        var dy;
        var radius;
        var strip;

        if (!gradientConfig.bounded) {
            return;
        }

        board.context.beginPath();

        if (gradientConfig.type === "radial") {
            dx = toPoint.x - fromPoint.x;
            dy = toPoint.y - fromPoint.y;
            radius = Math.max(1, Math.sqrt((dx * dx) + (dy * dy)));
            board.context.arc(fromPoint.x, fromPoint.y, radius, 0, Math.PI * 2);
        } else {
            strip = getLinearGradientStrip(fromPoint, toPoint, board.canvas.width, board.canvas.height);
            board.context.moveTo(strip.a.x, strip.a.y);
            board.context.lineTo(strip.b.x, strip.b.y);
            board.context.lineTo(strip.c.x, strip.c.y);
            board.context.lineTo(strip.d.x, strip.d.y);
            board.context.closePath();
        }

        board.context.clip();
    }

    function createCanvasGradient(board, gradientConfig, fromPoint, toPoint) {
        var dx;
        var dy;
        var radius;

        if (gradientConfig.type === "radial") {
            dx = toPoint.x - fromPoint.x;
            dy = toPoint.y - fromPoint.y;
            radius = Math.max(1, Math.sqrt((dx * dx) + (dy * dy)));

            return board.context.createRadialGradient(
                fromPoint.x,
                fromPoint.y,
                0,
                fromPoint.x,
                fromPoint.y,
                radius
            );
        }

        if (fromPoint.x === toPoint.x && fromPoint.y === toPoint.y) {
            toPoint = {
                x: fromPoint.x + 1,
                y: fromPoint.y
            };
        }

        return board.context.createLinearGradient(fromPoint.x, fromPoint.y, toPoint.x, toPoint.y);
    }

    function paintRetroGradient(board, gradientConfig, fromPoint, toPoint) {
        var stops = gradientConfig.stops || [];
        var fromColor = getRgb((stops[0] && stops[0].color) || "#000000");
        var toColor = getRgb((stops[stops.length - 1] && stops[stops.length - 1].color) || "#ffffff");
        var imageData = getRetroGradientImageData(board, gradientConfig);
        var data = imageData.data;
        var x;
        var y;
        var index;
        var useFrom;
        var color;

        if (isErrorDiffusionMethod(gradientConfig.ditheringMethod)) {
            paintErrorDiffusionGradient(board, imageData, gradientConfig, fromPoint, toPoint, fromColor, toColor);
            return;
        }

        for (y = 0; y < imageData.height; y++) {
            for (x = 0; x < imageData.width; x++) {
                if (!isInsideGradientBounds(gradientConfig, fromPoint, toPoint, x, y)) {
                    continue;
                }

                useFrom = shouldUseRetroFromColor(gradientConfig, fromPoint, toPoint, x, y);
                color = useFrom ? fromColor : toColor;
                index = getPixelIndex(imageData.width, x, y);
                setImageDataPixel(data, index, color);
            }
        }

        board.context.putImageData(imageData, 0, 0);
    }

    function getRetroGradientImageData(board, gradientConfig) {
        if (gradientConfig.bounded) {
            return board.context.getImageData(0, 0, board.canvas.width, board.canvas.height);
        }

        return board.context.createImageData(board.canvas.width, board.canvas.height);
    }

    function shouldUseRetroFromColor(gradientConfig, fromPoint, toPoint, x, y) {
        var bayer8 = getBayer8x8();
        var bayer4 = getBayer4x4();
        var options = getDitheringOptions(gradientConfig);
        var t = getGradientT(gradientConfig, fromPoint, toPoint, x, y);
        var fromAmount = 1 - t;
        var threshold;

        if (gradientConfig.ditheringMethod === "halftone") {
            return shouldUseHalftone(x, y, fromAmount, options.halftoneCellSize);
        }

        if (gradientConfig.ditheringMethod === "pattern") {
            threshold = getPatternThreshold(x, y, fromAmount, options.patternLevels, options.patternCellSize);
        } else if (gradientConfig.ditheringMethod === "noise") {
            threshold = getScaledNoiseThreshold(x, y, options.noiseAmount);
        } else if (gradientConfig.ditheringMethod === "blue-noise") {
            threshold = getScaledBlueNoiseThreshold(x, y, options.noiseAmount);
        } else if (gradientConfig.ditheringMethod === "ordered-bayer-4x4") {
            threshold = (bayer4[y % 4][x % 4] + 0.5) / 16;
        } else {
            threshold = (bayer8[y % 8][x % 8] + 0.5) / 64;
        }

        return fromAmount >= threshold;
    }

    function paintErrorDiffusionGradient(board, imageData, gradientConfig, fromPoint, toPoint, fromColor, toColor) {
        var data = imageData.data;
        var width = imageData.width;
        var height = imageData.height;
        var errorBuffer = new Array(width * height);
        var kernel = getErrorDiffusionKernel(gradientConfig.ditheringMethod);
        var options = getDitheringOptions(gradientConfig);
        var x;
        var y;
        var bufferIndex;
        var dataIndex;
        var value;
        var output;
        var error;
        var i;
        var item;

        for (y = 0; y < height; y++) {
            for (x = 0; x < width; x++) {
                errorBuffer[(y * width) + x] = 1 - getGradientT(gradientConfig, fromPoint, toPoint, x, y);
            }
        }

        for (y = 0; y < height; y++) {
            for (x = 0; x < width; x++) {
                if (!isInsideGradientBounds(gradientConfig, fromPoint, toPoint, x, y)) {
                    continue;
                }

                bufferIndex = (y * width) + x;
                dataIndex = getPixelIndex(width, x, y);
                value = clamp(errorBuffer[bufferIndex], 0, 1);
                output = value >= 0.5 ? 1 : 0;
                error = value - output;
                setImageDataPixel(data, dataIndex, output ? fromColor : toColor);
                for (i = 0; i < kernel.items.length; i++) {
                    item = kernel.items[i];
                    diffuseGradientError(errorBuffer, width, height, x + item.x, y + item.y, error * item.weight / kernel.divisor * options.diffusionStrength);
                }
            }
        }

        board.context.putImageData(imageData, 0, 0);
    }

    function diffuseGradientError(buffer, width, height, x, y, error) {
        if (x < 0 || x >= width || y < 0 || y >= height) {
            return;
        }

        buffer[(y * width) + x] += error;
    }

    function isErrorDiffusionMethod(method) {
        return method === "floyd-steinberg" ||
            method === "atkinson" ||
            method === "stucki" ||
            method === "jarvis";
    }

    function getErrorDiffusionKernel(method) {
        if (method === "atkinson") {
            return {
                divisor: 8,
                items: [
                    { x: 1, y: 0, weight: 1 },
                    { x: 2, y: 0, weight: 1 },
                    { x: -1, y: 1, weight: 1 },
                    { x: 0, y: 1, weight: 1 },
                    { x: 1, y: 1, weight: 1 },
                    { x: 0, y: 2, weight: 1 }
                ]
            };
        }

        if (method === "stucki") {
            return {
                divisor: 42,
                items: [
                    { x: 1, y: 0, weight: 8 }, { x: 2, y: 0, weight: 4 },
                    { x: -2, y: 1, weight: 2 }, { x: -1, y: 1, weight: 4 }, { x: 0, y: 1, weight: 8 }, { x: 1, y: 1, weight: 4 }, { x: 2, y: 1, weight: 2 },
                    { x: -2, y: 2, weight: 1 }, { x: -1, y: 2, weight: 2 }, { x: 0, y: 2, weight: 4 }, { x: 1, y: 2, weight: 2 }, { x: 2, y: 2, weight: 1 }
                ]
            };
        }

        if (method === "jarvis") {
            return {
                divisor: 48,
                items: [
                    { x: 1, y: 0, weight: 7 }, { x: 2, y: 0, weight: 5 },
                    { x: -2, y: 1, weight: 3 }, { x: -1, y: 1, weight: 5 }, { x: 0, y: 1, weight: 7 }, { x: 1, y: 1, weight: 5 }, { x: 2, y: 1, weight: 3 },
                    { x: -2, y: 2, weight: 1 }, { x: -1, y: 2, weight: 3 }, { x: 0, y: 2, weight: 5 }, { x: 1, y: 2, weight: 3 }, { x: 2, y: 2, weight: 1 }
                ]
            };
        }

        return {
            divisor: 16,
            items: [
                { x: 1, y: 0, weight: 7 },
                { x: -1, y: 1, weight: 3 },
                { x: 0, y: 1, weight: 5 },
                { x: 1, y: 1, weight: 1 }
            ]
        };
    }

    function setImageDataPixel(data, index, color) {
        data[index] = color.r;
        data[index + 1] = color.g;
        data[index + 2] = color.b;
        data[index + 3] = 255;
    }

    function getNoiseThreshold(x, y) {
        var value = Math.sin((x * 12.9898) + (y * 78.233)) * 43758.5453;

        return value - Math.floor(value);
    }

    function getBlueNoiseThreshold(x, y) {
        var value = (getNoiseThreshold(x, y) + getNoiseThreshold(x + 19, y + 37) * 0.5) % 1;

        return value;
    }

    function getScaledNoiseThreshold(x, y, amount) {
        return clamp(0.5 + ((getNoiseThreshold(x, y) - 0.5) * amount), 0, 1);
    }

    function getScaledBlueNoiseThreshold(x, y, amount) {
        return clamp(0.5 + ((getBlueNoiseThreshold(x, y) - 0.5) * amount), 0, 1);
    }

    function shouldUseHalftone(x, y, fromAmount, cellSize) {
        var cx = (x % cellSize) - ((cellSize - 1) / 2);
        var cy = (y % cellSize) - ((cellSize - 1) / 2);
        var radius = fromAmount * (cellSize * 0.62);

        return (cx * cx) + (cy * cy) <= radius * radius;
    }

    function getPatternThreshold(x, y, fromAmount, levels, cellSize) {
        var level = Math.floor(fromAmount * levels);
        var patternIndex = (x % cellSize) + ((y % cellSize) * cellSize);
        var limit = Math.round((level / Math.max(1, levels)) * cellSize * cellSize);

        return patternIndex < limit ? 0.25 : 0.85;
    }

    function getDitheringOptions(gradientConfig) {
        var options = gradientConfig.ditheringOptions || {};

        return {
            diffusionStrength: normalizeNumber(options.diffusionStrength, 1),
            noiseAmount: normalizeNumber(options.noiseAmount, 1),
            halftoneCellSize: normalizeNumber(options.halftoneCellSize, 6),
            patternLevels: normalizeNumber(options.patternLevels, 6),
            patternCellSize: normalizeNumber(options.patternCellSize, 4)
        };
    }

    function normalizeNumber(value, fallback) {
        var number = Number(value);

        return Number.isFinite(number) ? number : fallback;
    }

    function getGradientT(gradientConfig, fromPoint, toPoint, x, y) {
        var dx = toPoint.x - fromPoint.x;
        var dy = toPoint.y - fromPoint.y;
        var lengthSquared = (dx * dx) + (dy * dy);
        var radius;
        var px;
        var py;

        if (gradientConfig.type === "radial") {
            radius = Math.max(1, Math.sqrt(lengthSquared));
            px = x - fromPoint.x;
            py = y - fromPoint.y;

            return clamp(Math.sqrt((px * px) + (py * py)) / radius, 0, 1);
        }

        if (lengthSquared === 0) {
            return 0;
        }

        return clamp(getLinearGradientProjection(fromPoint, toPoint, x, y), 0, 1);
    }

    function isInsideGradientBounds(gradientConfig, fromPoint, toPoint, x, y) {
        var dx;
        var dy;
        var radius;
        var px;
        var py;
        var projection;

        if (!gradientConfig.bounded) {
            return true;
        }

        if (gradientConfig.type === "radial") {
            dx = toPoint.x - fromPoint.x;
            dy = toPoint.y - fromPoint.y;
            radius = Math.max(1, Math.sqrt((dx * dx) + (dy * dy)));
            px = x - fromPoint.x;
            py = y - fromPoint.y;

            return ((px * px) + (py * py)) <= radius * radius;
        }

        projection = getLinearGradientProjection(fromPoint, toPoint, x, y);

        return projection >= 0 && projection <= 1;
    }

    function getLinearGradientProjection(fromPoint, toPoint, x, y) {
        var dx = toPoint.x - fromPoint.x;
        var dy = toPoint.y - fromPoint.y;
        var lengthSquared = (dx * dx) + (dy * dy);

        if (lengthSquared === 0) {
            return 0;
        }

        return (((x - fromPoint.x) * dx) + ((y - fromPoint.y) * dy)) / lengthSquared;
    }

    function getLinearGradientStrip(fromPoint, toPoint, canvasWidth, canvasHeight) {
        var dx = toPoint.x - fromPoint.x;
        var dy = toPoint.y - fromPoint.y;
        var length = Math.sqrt((dx * dx) + (dy * dy)) || 1;
        var perpX = -dy / length;
        var perpY = dx / length;
        var reach = Math.sqrt((canvasWidth * canvasWidth) + (canvasHeight * canvasHeight)) + length;

        return {
            a: {
                x: fromPoint.x + perpX * reach,
                y: fromPoint.y + perpY * reach
            },
            b: {
                x: fromPoint.x - perpX * reach,
                y: fromPoint.y - perpY * reach
            },
            c: {
                x: toPoint.x - perpX * reach,
                y: toPoint.y - perpY * reach
            },
            d: {
                x: toPoint.x + perpX * reach,
                y: toPoint.y + perpY * reach
            }
        };
    }

    function getBayer8x8() {
        return [
            [0, 32, 8, 40, 2, 34, 10, 42],
            [48, 16, 56, 24, 50, 18, 58, 26],
            [12, 44, 4, 36, 14, 46, 6, 38],
            [60, 28, 52, 20, 62, 30, 54, 22],
            [3, 35, 11, 43, 1, 33, 9, 41],
            [51, 19, 59, 27, 49, 17, 57, 25],
            [15, 47, 7, 39, 13, 45, 5, 37],
            [63, 31, 55, 23, 61, 29, 53, 21]
        ];
    }

    function getBayer4x4() {
        return [
            [0, 8, 2, 10],
            [12, 4, 14, 6],
            [3, 11, 1, 9],
            [15, 7, 13, 5]
        ];
    }

    function paintSquare(board, fromPoint, toPoint, fill) {
        paintRectangle(board, fromPoint, getSquareEndPoint(fromPoint, toPoint), fill);
    }

    function paintCircle(board, fromPoint, toPoint, fill) {
        paintOval(board, fromPoint, getSquareEndPoint(fromPoint, toPoint), fill);
    }

    function paintRectangle(board, fromPoint, toPoint, fill) {
        var rect = getShapeRect(fromPoint, toPoint);

        board.context.fillStyle = getCurrentPaintColor(board);
        board.context.strokeStyle = getCurrentPaintColor(board);
        board.context.lineWidth = fill ? Math.max(1, getCurrentBrushSize(board)) : getCurrentShapeStrokeWidth(board);

        if (fill) {
            board.context.fillRect(rect.x, rect.y, rect.width, rect.height);
        } else {
            board.context.strokeRect(rect.x, rect.y, rect.width, rect.height);
        }
    }

    function paintOval(board, fromPoint, toPoint, fill) {
        var rect = getShapeRect(fromPoint, toPoint);

        board.context.beginPath();
        board.context.fillStyle = getCurrentPaintColor(board);
        board.context.strokeStyle = getCurrentPaintColor(board);
        board.context.lineWidth = fill ? Math.max(1, getCurrentBrushSize(board)) : getCurrentShapeStrokeWidth(board);
        board.context.ellipse(
            rect.x + rect.width / 2,
            rect.y + rect.height / 2,
            Math.abs(rect.width / 2),
            Math.abs(rect.height / 2),
            0,
            0,
            Math.PI * 2
        );

        if (fill) {
            board.context.fill();
        } else {
            board.context.stroke();
        }
    }

    function getShapeRect(fromPoint, toPoint) {
        return {
            x: Math.min(fromPoint.x, toPoint.x),
            y: Math.min(fromPoint.y, toPoint.y),
            width: Math.abs(toPoint.x - fromPoint.x),
            height: Math.abs(toPoint.y - fromPoint.y)
        };
    }

    function getSquareEndPoint(fromPoint, toPoint) {
        var width = toPoint.x - fromPoint.x;
        var height = toPoint.y - fromPoint.y;
        var side = Math.max(Math.abs(width), Math.abs(height));

        return {
            x: fromPoint.x + (width < 0 ? -side : side),
            y: fromPoint.y + (height < 0 ? -side : side)
        };
    }

    function getShapeEndPoint(fromPoint, toPoint, event) {
        if (!fromPoint || !toPoint) {
            return toPoint;
        }

        if (usesFixedAspectShape(event)) {
            return getSquareEndPoint(fromPoint, toPoint);
        }

        return toPoint;
    }

    function getShapeDrawPoints(fromPoint, rawPoint, event) {
        var toPoint = getShapeEndPoint(fromPoint, rawPoint, event);
        var dx;
        var dy;

        if (!fromPoint || !toPoint || !event || !event.altKey) {
            return {
                from: fromPoint,
                to: toPoint
            };
        }

        dx = toPoint.x - fromPoint.x;
        dy = toPoint.y - fromPoint.y;

        return {
            from: {
                x: fromPoint.x - dx,
                y: fromPoint.y - dy
            },
            to: toPoint
        };
    }

    function usesFixedAspectShape(event) {
        if (currentPaintToolMode === PAINT_TOOL_MODES.FILLED_SQUARES ||
            currentPaintToolMode === PAINT_TOOL_MODES.FILLED_CIRCLES ||
            currentPaintToolMode === PAINT_TOOL_MODES.STROKED_SQUARES ||
            currentPaintToolMode === PAINT_TOOL_MODES.STROKED_CIRCLES) {
            return true;
        }

        if (!event || !event.shiftKey) {
            return false;
        }

        return currentPaintToolMode === PAINT_TOOL_MODES.FILLED_RECTANGLES ||
            currentPaintToolMode === PAINT_TOOL_MODES.FILLED_OVALS ||
            currentPaintToolMode === PAINT_TOOL_MODES.STROKED_RECTANGLES ||
            currentPaintToolMode === PAINT_TOOL_MODES.STROKED_OVALS;
    }

    function isShapeToolMode() {
        return currentPaintToolMode === PAINT_TOOL_MODES.FILLED_SQUARES ||
            currentPaintToolMode === PAINT_TOOL_MODES.FILLED_RECTANGLES ||
            currentPaintToolMode === PAINT_TOOL_MODES.FILLED_CIRCLES ||
            currentPaintToolMode === PAINT_TOOL_MODES.FILLED_OVALS ||
            currentPaintToolMode === PAINT_TOOL_MODES.STROKED_SQUARES ||
            currentPaintToolMode === PAINT_TOOL_MODES.STROKED_RECTANGLES ||
            currentPaintToolMode === PAINT_TOOL_MODES.STROKED_CIRCLES ||
            currentPaintToolMode === PAINT_TOOL_MODES.STROKED_OVALS;
    }

    function isStraightLineToolMode() {
        return currentPaintToolMode === PAINT_TOOL_MODES.STRAIGHT_LINE;
    }

    function isRandomLinesLineStrokeMode() {
        return currentPaintToolMode === PAINT_TOOL_MODES.RANDOM_LINES &&
            getCurrentRandomLinesBrush().strokeMode === "line";
    }

    function canStartActionOutsideCanvas() {
        return isLassoSelectionToolMode() ||
            isDragPaintToolMode() ||
            isStraightLineToolMode() ||
            isShapeToolMode() ||
            currentPaintToolMode === PAINT_TOOL_MODES.GRADIENT;
    }

    function isOvalToolMode() {
        return currentPaintToolMode === PAINT_TOOL_MODES.FILLED_CIRCLES ||
            currentPaintToolMode === PAINT_TOOL_MODES.FILLED_OVALS ||
            currentPaintToolMode === PAINT_TOOL_MODES.STROKED_CIRCLES ||
            currentPaintToolMode === PAINT_TOOL_MODES.STROKED_OVALS;
    }

    function isTempPreviewToolMode() {
        return currentPaintToolMode === PAINT_TOOL_MODES.FILLED_SQUARES ||
            currentPaintToolMode === PAINT_TOOL_MODES.FILLED_RECTANGLES ||
            currentPaintToolMode === PAINT_TOOL_MODES.FILLED_CIRCLES ||
            currentPaintToolMode === PAINT_TOOL_MODES.FILLED_OVALS ||
            currentPaintToolMode === PAINT_TOOL_MODES.STROKED_SQUARES ||
            currentPaintToolMode === PAINT_TOOL_MODES.STROKED_RECTANGLES ||
            currentPaintToolMode === PAINT_TOOL_MODES.STROKED_CIRCLES ||
            currentPaintToolMode === PAINT_TOOL_MODES.STROKED_OVALS;
    }

    function drawImage(board, image, x, y) {
        beginUndoableAction(board);
        markUndoableChange(board);
        paintWithSelection(board, function() {
            board.context.drawImage(image, x || 0, y || 0);
        });
        commitUndoableAction(board);
    }

    function transformActiveLayer(board) {
        var activeLayer = null;
        var sourceCanvas;
        var snapshot;
        var snapshotContext;
        var i;

        if (!board || !board.layers) {
            return false;
        }

        for (i = 0; i < board.layers.length; i++) {
            if (board.layers[i].id === board.activeLayerId) {
                activeLayer = board.layers[i];
                break;
            }
        }

        if (!activeLayer || activeLayer.background) {
            return false;
        }

        sourceCanvas = board.canvas;
        if (!sourceCanvas) {
            return false;
        }

        if (board.floatingPaste) {
            commitFloatingPaste(board);
        }

        snapshot = document.createElement("canvas");
        snapshot.width = sourceCanvas.width;
        snapshot.height = sourceCanvas.height;
        snapshotContext = snapshot.getContext("2d");
        snapshotContext.drawImage(sourceCanvas, 0, 0);

        // Lift the active layer content into a floating paste so it can be
        // transformed with the same tools used when pasting a bitmap. The undo
        // snapshot is captured before clearing the layer so committing or
        // undoing the transform restores the original pixels.
        beginUndoableAction(board);
        markUndoableChange(board);
        board.context.clearRect(0, 0, sourceCanvas.width, sourceCanvas.height);

        startFloatingPaste(board, snapshot, {
            liftedLayerId: activeLayer.id,
            liftedCanvas: sourceCanvas,
            liftedSnapshot: snapshot
        });

        return true;
    }

    function startFloatingPaste(board, image, metadata) {
        var size;
        var layer;
        var canvas;
        var context;
        var handlesLayer;
        var floatingPaste;

        if (!board || !image) {
            return;
        }

        cancelCropSession(board);
        cancelFloatingPaste(board);
        size = getImageDrawSize(image);
        layer = document.createElement("div");
        canvas = document.createElement("canvas");
        context = canvas.getContext("2d");
        handlesLayer = document.createElement("div");

        layer.id = board.id + "-floating-paste-layer";
        layer.className = "paint-board-floating-paste-layer";
        layer.setAttribute("data-layer", layer.id);
        layer.setAttribute("data-type", "TEMP");
        layer.style.width = board.canvas.width + "px";
        layer.style.height = board.canvas.height + "px";

        canvas.className = "paint-board-floating-paste-canvas";
        canvas.width = board.canvas.width;
        canvas.height = board.canvas.height;
        canvas.style.width = board.canvas.width + "px";
        canvas.style.height = board.canvas.height + "px";

        // Handles and the dashed outline live on a separate SVG overlay (like the
        // lasso selection) so they can extend outside the official board area, up
        // to the window content area. This is also the interactive surface.
        handlesLayer.id = board.id + "-floating-paste-handles";
        handlesLayer.className = "paint-board-floating-paste-handles";
        handlesLayer.setAttribute("data-layer", handlesLayer.id);
        handlesLayer.setAttribute("data-type", "TEMP");
        handlesLayer.style.width = board.canvas.width + "px";
        handlesLayer.style.height = board.canvas.height + "px";
        handlesLayer.title = "Scale mode: press T to distort corners independently.";

        layer.appendChild(canvas);
        board.overlaysElement.insertBefore(layer, board.tempLayerElement);
        board.overlaysElement.insertBefore(handlesLayer, board.tempLayerElement);
        if (board.element && board.element.classList) {
            board.element.classList.add("paint-board-has-floating-paste");
        }

        floatingPaste = {
            image: image,
            metadata: metadata || null,
            layer: layer,
            canvas: canvas,
            context: context,
            handlesLayer: handlesLayer,
            x: 0,
            y: 0,
            width: size.width,
            height: size.height,
            corners: createFloatingPasteRectangleCorners(0, 0, size.width, size.height),
            startCorners: null,
            warpPoints: createFloatingPasteWarpGrid(
                createFloatingPasteRectangleCorners(0, 0, size.width, size.height)
            ),
            startWarpPoints: null,
            warpRoundBehavior: false,
            transformOperation: "scale",
            distortMode: false,
            transformAlgorithms: {
                scale: global.ImageTransformRegistry ?
                    global.ImageTransformRegistry.getDefaultAlgorithm("scale") :
                    "nearest-neighbor",
                rotate: global.ImageTransformRegistry ?
                    global.ImageTransformRegistry.getDefaultAlgorithm("rotate") :
                    "smooth",
                skew: global.ImageTransformRegistry ?
                    global.ImageTransformRegistry.getDefaultAlgorithm("skew") :
                    "smooth",
                distort: global.ImageTransformRegistry ?
                    global.ImageTransformRegistry.getDefaultAlgorithm("distort") :
                    "pixel-warp",
                perspective: global.ImageTransformRegistry ?
                    global.ImageTransformRegistry.getDefaultAlgorithm("perspective") :
                    "projective",
                warp: global.ImageTransformRegistry ?
                    global.ImageTransformRegistry.getDefaultAlgorithm("warp") :
                    "smooth"
            },
            isDragging: false,
            dragAction: null,
            resizeHandle: null,
            pointerId: null,
            dragOffsetX: 0,
            dragOffsetY: 0,
            startX: 0,
            startY: 0,
            startWidth: 0,
            startHeight: 0,
            startPointerX: 0,
            startPointerY: 0,
            aspectRatio: size.height ? size.width / size.height : 1,
            pointerDown: null,
            pointerMove: null,
            pointerUp: null,
            pointerHover: null,
            doubleClick: null,
            keyDown: null
        };

        floatingPaste.pointerDown = function(event) {
            startFloatingPasteDrag(board, event);
        };
        floatingPaste.pointerMove = function(event) {
            moveFloatingPaste(board, event);
        };
        floatingPaste.pointerUp = function(event) {
            stopFloatingPasteDrag(board, event);
        };
        floatingPaste.pointerHover = function(event) {
            updateFloatingPasteCursor(board, event);
        };
        floatingPaste.doubleClick = function(event) {
            event.preventDefault();
            commitFloatingPaste(board);
        };
        floatingPaste.keyDown = function(event) {
            handleFloatingPasteKeyDown(board, event);
        };

        board.floatingPaste = floatingPaste;
        handlesLayer.addEventListener("pointerdown", floatingPaste.pointerDown);
        handlesLayer.addEventListener("pointermove", floatingPaste.pointerHover);
        handlesLayer.addEventListener("dblclick", floatingPaste.doubleClick);
        document.addEventListener("pointermove", floatingPaste.pointerMove, true);
        document.addEventListener("pointerup", floatingPaste.pointerUp, true);
        document.addEventListener("pointercancel", floatingPaste.pointerUp, true);
        document.addEventListener("keydown", floatingPaste.keyDown);
        renderFloatingPaste(board);
        notifyFloatingPasteChange(board, true);
    }

    function getImageDrawSize(image) {
        return {
            width: image.naturalWidth || image.videoWidth || image.width || 0,
            height: image.naturalHeight || image.videoHeight || image.height || 0
        };
    }

    function renderFloatingPaste(board) {
        var paste = board && board.floatingPaste;

        if (!paste) {
            return;
        }

        paste.context.clearRect(0, 0, paste.canvas.width, paste.canvas.height);
        drawFloatingPasteImage(paste.context, paste);
        if (paste.transformOperation === "warp") {
            drawFloatingPasteWarpGrid(
                paste.context,
                paste.warpPoints,
                paste.warpRoundBehavior
            );
        }
        paste.handlesLayer.innerHTML = getFloatingPasteHandlesSvg(paste);
    }

    function getFloatingPasteHandlesSvg(paste) {
        var corners = paste.corners;
        var outlinePoints;
        var handles;
        var handleClass;
        var markup;
        var i;

        outlinePoints = corners.map(function(corner) {
            return escapeHtml(corner.x) + "," + escapeHtml(corner.y);
        }).join(" ");

        handles = getFloatingPasteHandles(paste);
        handleClass = paste.transformOperation === "scale" ?
            "paint-board-floating-paste-handle paint-board-floating-paste-handle-scale" :
            "paint-board-floating-paste-handle paint-board-floating-paste-handle-transform";

        markup = "<svg class=\"paint-board-floating-paste-svg\" xmlns=\"http://www.w3.org/2000/svg\">" +
            "<polygon class=\"paint-board-lasso-outline paint-board-lasso-outline-dark\" points=\"" + outlinePoints + "\"></polygon>" +
            "<polygon class=\"paint-board-lasso-outline paint-board-lasso-outline-light\" points=\"" + outlinePoints + "\"></polygon>";

        for (i = 0; i < handles.length; i++) {
            markup += "<rect class=\"" + handleClass + "\" x=\"" + escapeHtml(handles[i].left) +
                "\" y=\"" + escapeHtml(handles[i].top) +
                "\" width=\"" + escapeHtml(handles[i].size) +
                "\" height=\"" + escapeHtml(handles[i].size) + "\"></rect>";
        }

        markup += "</svg>";
        return markup;
    }

    function startFloatingPasteDrag(board, event) {
        var paste = board && board.floatingPaste;
        var point;
        var handle;

        if (!paste || !isPrimaryPaintInput(event)) {
            return;
        }

        point = getSelectionPointerPosition(board, event);
        handle = getFloatingPasteHandleAtPoint(paste, point);

        if (!handle && !isPointInsideBounds(point, paste)) {
            commitFloatingPaste(board);
            return;
        }

        event.preventDefault();
        event.stopPropagation();
        paste.isDragging = true;
        paste.dragAction = handle ? "resize" : "move";
        paste.resizeHandle = handle;
        paste.pointerId = typeof event.pointerId === "number" ? event.pointerId : null;
        paste.dragOffsetX = point.x - paste.x;
        paste.dragOffsetY = point.y - paste.y;
        paste.startX = paste.x;
        paste.startY = paste.y;
        paste.startWidth = paste.width;
        paste.startHeight = paste.height;
        paste.startPointerX = point.x;
        paste.startPointerY = point.y;
        paste.startCorners = cloneFloatingPasteCorners(paste.corners);
        paste.startWarpPoints = cloneFloatingPasteCorners(paste.warpPoints);
        paste.aspectRatio = paste.height ? paste.width / paste.height : 1;
        paste.handlesLayer.style.cursor = getFloatingPasteCursor(handle);
        capturePointer(paste.handlesLayer, event.pointerId);
    }

    function moveFloatingPaste(board, event) {
        var paste = board && board.floatingPaste;
        var point;

        if (!paste || !paste.isDragging) {
            return;
        }

        if (paste.pointerId !== null && typeof event.pointerId === "number" && event.pointerId !== paste.pointerId) {
            return;
        }

        event.preventDefault();
        point = getSelectionPointerPosition(board, event);
        if (paste.dragAction === "resize" && paste.transformOperation === "rotate") {
            rotateFloatingPaste(board, point, event);
        } else if (paste.dragAction === "resize" && paste.transformOperation === "skew") {
            skewFloatingPaste(board, point);
        } else if (paste.dragAction === "resize" && paste.transformOperation === "perspective") {
            perspectiveFloatingPaste(board, point);
        } else if (paste.dragAction === "resize" && paste.transformOperation === "warp") {
            warpFloatingPaste(board, point);
        } else if (paste.dragAction === "resize" && paste.transformOperation === "distort") {
            distortFloatingPaste(board, point);
        } else if (paste.dragAction === "resize") {
            resizeFloatingPaste(board, point, event);
        } else {
            moveFloatingPasteBy(board, Math.round(point.x - paste.startPointerX), Math.round(point.y - paste.startPointerY));
        }
        renderFloatingPaste(board);
    }

    function resizeFloatingPaste(board, point, event) {
        var paste = board && board.floatingPaste;
        var handle;
        var left;
        var top;
        var right;
        var bottom;
        var width;
        var height;
        var aspectWidth;
        var aspectHeight;

        if (!paste || !paste.resizeHandle) {
            return;
        }

        handle = paste.resizeHandle;
        left = paste.startX;
        top = paste.startY;
        right = paste.startX + paste.startWidth;
        bottom = paste.startY + paste.startHeight;

        if (handle.indexOf("w") !== -1) {
            left = point.x;
        }

        if (handle.indexOf("e") !== -1) {
            right = point.x;
        }

        if (handle.indexOf("n") !== -1) {
            top = point.y;
        }

        if (handle.indexOf("s") !== -1) {
            bottom = point.y;
        }

        width = Math.max(1, right - left);
        height = Math.max(1, bottom - top);

        if (event && event.shiftKey && paste.aspectRatio > 0 && handle.length === 2) {
            if (width / height > paste.aspectRatio) {
                aspectWidth = height * paste.aspectRatio;
                if (handle.indexOf("w") !== -1) {
                    left = right - aspectWidth;
                } else {
                    right = left + aspectWidth;
                }
            } else {
                aspectHeight = width / paste.aspectRatio;
                if (handle.indexOf("n") !== -1) {
                    top = bottom - aspectHeight;
                } else {
                    bottom = top + aspectHeight;
                }
            }
        }

        if (right < left) {
            aspectWidth = left;
            left = right;
            right = aspectWidth;
        }

        if (bottom < top) {
            aspectHeight = top;
            top = bottom;
            bottom = aspectHeight;
        }

        paste.x = Math.round(left);
        paste.y = Math.round(top);
        paste.width = Math.max(1, Math.round(right - left));
        paste.height = Math.max(1, Math.round(bottom - top));
        paste.corners = scaleFloatingPasteCorners(
            paste.startCorners,
            paste.startX,
            paste.startY,
            paste.startWidth,
            paste.startHeight,
            paste.x,
            paste.y,
            paste.width,
            paste.height
        );
    }

    function distortFloatingPaste(board, point) {
        var paste = board && board.floatingPaste;
        var cornerIndex;

        if (!paste || !paste.resizeHandle || !paste.startCorners) {
            return;
        }

        cornerIndex = getFloatingPasteCornerIndex(paste.resizeHandle);
        if (cornerIndex < 0) {
            return;
        }

        paste.corners = cloneFloatingPasteCorners(paste.startCorners);
        paste.corners[cornerIndex] = {
            x: Math.round(point.x),
            y: Math.round(point.y)
        };
        updateFloatingPasteBounds(paste);
    }

    function warpFloatingPaste(board, point) {
        var paste = board && board.floatingPaste;
        var pointIndex;

        if (!paste || !paste.resizeHandle || !paste.startWarpPoints) {
            return;
        }

        pointIndex = getFloatingPasteWarpPointIndex(paste.resizeHandle);
        if (pointIndex < 0) {
            return;
        }

        paste.warpPoints = cloneFloatingPasteCorners(paste.startWarpPoints);
        paste.warpPoints[pointIndex] = {
            x: Math.round(point.x),
            y: Math.round(point.y)
        };
        syncFloatingPasteCornersFromWarp(paste);
        updateFloatingPasteBoundsFromPoints(paste, paste.warpPoints);
    }

    function rotateFloatingPaste(board, point, event) {
        var paste = board && board.floatingPaste;
        var center;
        var startAngle;
        var currentAngle;
        var angle;
        var cosine;
        var sine;

        if (!paste || !paste.startCorners) {
            return;
        }

        center = getCornersCenter(paste.startCorners);
        startAngle = Math.atan2(paste.startPointerY - center.y, paste.startPointerX - center.x);
        currentAngle = Math.atan2(point.y - center.y, point.x - center.x);
        angle = currentAngle - startAngle;
        if (event && event.shiftKey) {
            angle = Math.round(angle / (Math.PI / 12)) * (Math.PI / 12);
        }
        cosine = Math.cos(angle);
        sine = Math.sin(angle);
        paste.corners = paste.startCorners.map(function(corner) {
            var x = corner.x - center.x;
            var y = corner.y - center.y;

            return {
                x: center.x + (x * cosine) - (y * sine),
                y: center.y + (x * sine) + (y * cosine)
            };
        });
        updateFloatingPasteBounds(paste);
    }

    function skewFloatingPaste(board, point) {
        var paste = board && board.floatingPaste;
        var deltaX;
        var deltaY;
        var indexes;

        if (!paste || !paste.startCorners || !paste.resizeHandle) {
            return;
        }

        deltaX = point.x - paste.startPointerX;
        deltaY = point.y - paste.startPointerY;
        paste.corners = cloneFloatingPasteCorners(paste.startCorners);
        indexes = {
            n: [0, 1],
            e: [1, 2],
            s: [2, 3],
            w: [3, 0]
        }[paste.resizeHandle];
        if (!indexes) {
            return;
        }
        indexes.forEach(function(index) {
            if (paste.resizeHandle === "n" || paste.resizeHandle === "s") {
                paste.corners[index].x += deltaX;
            } else {
                paste.corners[index].y += deltaY;
            }
        });
        updateFloatingPasteBounds(paste);
    }

    function perspectiveFloatingPaste(board, point) {
        var paste = board && board.floatingPaste;
        var cornerIndex;
        var deltaX;
        var deltaY;
        var partnerIndex;

        if (!paste || !paste.startCorners || !paste.resizeHandle) {
            return;
        }

        cornerIndex = getFloatingPasteCornerIndex(paste.resizeHandle);
        if (cornerIndex < 0) {
            return;
        }
        deltaX = point.x - paste.startPointerX;
        deltaY = point.y - paste.startPointerY;
        paste.corners = cloneFloatingPasteCorners(paste.startCorners);
        paste.corners[cornerIndex] = {
            x: paste.startCorners[cornerIndex].x + deltaX,
            y: paste.startCorners[cornerIndex].y + deltaY
        };

        if (Math.abs(deltaX) >= Math.abs(deltaY)) {
            partnerIndex = [3, 2, 1, 0][cornerIndex];
            paste.corners[partnerIndex].x -= deltaX;
        } else {
            partnerIndex = [1, 0, 3, 2][cornerIndex];
            paste.corners[partnerIndex].y -= deltaY;
        }
        updateFloatingPasteBounds(paste);
    }

    function moveFloatingPasteBy(board, deltaX, deltaY) {
        var paste = board && board.floatingPaste;
        var i;

        if (!paste || !paste.startCorners) {
            return;
        }

        paste.corners = cloneFloatingPasteCorners(paste.startCorners);
        for (i = 0; i < paste.corners.length; i++) {
            paste.corners[i].x += deltaX;
            paste.corners[i].y += deltaY;
        }
        if (paste.transformOperation === "warp" && paste.startWarpPoints) {
            paste.warpPoints = cloneFloatingPasteCorners(paste.startWarpPoints);
            for (i = 0; i < paste.warpPoints.length; i++) {
                paste.warpPoints[i].x += deltaX;
                paste.warpPoints[i].y += deltaY;
            }
            syncFloatingPasteCornersFromWarp(paste);
            updateFloatingPasteBoundsFromPoints(paste, paste.warpPoints);
            return;
        }
        updateFloatingPasteBounds(paste);
    }

    function stopFloatingPasteDrag(board, event) {
        var paste = board && board.floatingPaste;

        if (!paste || !paste.isDragging) {
            return;
        }

        if (paste.pointerId !== null && event && typeof event.pointerId === "number" && event.pointerId !== paste.pointerId) {
            return;
        }

        paste.isDragging = false;
        paste.dragAction = null;
        paste.resizeHandle = null;
        paste.startCorners = null;
        paste.startWarpPoints = null;
        paste.pointerId = null;
        renderFloatingPaste(board);
        if (event) {
            updateFloatingPasteCursor(board, event);
        }
    }

    function updateFloatingPasteCursor(board, event) {
        var paste = board && board.floatingPaste;
        var point;
        var handle;

        if (!paste || paste.isDragging) {
            return;
        }

        point = getSelectionPointerPosition(board, event);
        handle = getFloatingPasteHandleAtPoint(paste, point);
        paste.handlesLayer.style.cursor = getFloatingPasteCursor(handle || (isPointInsideBounds(point, paste) ? "move" : null));
    }

    function handleFloatingPasteKeyDown(board, event) {
        var paste = board && board.floatingPaste;

        if (!paste || isEditableKeyboardTarget(event.target)) {
            return;
        }

        if (String(event.key).toLowerCase() === "t" && !event.repeat && !paste.isDragging) {
            event.preventDefault();
            setFloatingPasteDistortMode(board, !paste.distortMode);
            return;
        }

        if (event.key === "Enter") {
            event.preventDefault();
            commitFloatingPaste(board);
            return;
        }

        if (event.key === "Escape") {
            event.preventDefault();
            cancelFloatingPaste(board);
        }
    }

    function setFloatingPasteDistortMode(board, active) {
        return setFloatingPasteTransformOperation(board, active ? "distort" : "scale");
    }

    function setFloatingPasteTransformOperation(board, operation) {
        var paste = board && board.floatingPaste;

        if (!paste || paste.isDragging) {
            return false;
        }

        if (isImmediateTransformOperation(operation)) {
            return applyImmediateFloatingPasteTransform(board, operation);
        }

        if (!global.ImageTransformRegistry ||
            !global.ImageTransformRegistry.hasOperation(operation)) {
            return false;
        }

        if (operation === "warp" && paste.transformOperation !== "warp") {
            paste.warpPoints = createFloatingPasteWarpGrid(paste.corners);
        }
        paste.transformOperation = operation;
        paste.distortMode = operation === "distort";
        paste.layer.classList.toggle("paint-board-floating-paste-distort", operation !== "scale");
        paste.layer.title = operation + " mode";
        renderFloatingPaste(board);
        notifyFloatingPasteTransformChange(board, operation);
        return true;
    }

    function setFloatingPasteTransformAlgorithm(board, algorithm) {
        var paste = board && board.floatingPaste;
        var operation;

        if (!paste || !global.ImageTransformRegistry ||
            !global.ImageTransformRegistry.hasAlgorithm) {
            return false;
        }

        operation = paste.transformOperation || "scale";
        if (!global.ImageTransformRegistry.hasAlgorithm(operation, algorithm)) {
            return false;
        }

        paste.transformAlgorithms[operation] = algorithm;
        renderFloatingPaste(board);
        return true;
    }

    function setFloatingPasteWarpRoundBehavior(board, active) {
        var paste = board && board.floatingPaste;

        if (!paste) {
            return false;
        }

        paste.warpRoundBehavior = !!active;
        if (paste.transformOperation === "warp") {
            renderFloatingPaste(board);
        }
        return true;
    }

    function cancelFloatingPasteDistortion(board) {
        var paste = board && board.floatingPaste;

        if (!paste || paste.isDragging) {
            return false;
        }

        paste.corners = createFloatingPasteRectangleCorners(
            paste.x,
            paste.y,
            paste.width,
            paste.height
        );
        paste.warpPoints = createFloatingPasteWarpGrid(paste.corners);
        setFloatingPasteTransformOperation(board, "scale");
        return true;
    }

    function notifyFloatingPasteTransformChange(board, operation) {
        var detail = {
            board: board.element,
            paintBoard: board,
            operation: operation
        };
        var event;

        if (typeof global.CustomEvent === "function") {
            event = new global.CustomEvent("paint-board-floating-paste-transform-change", {
                detail: detail
            });
        } else {
            event = document.createEvent("CustomEvent");
            event.initCustomEvent("paint-board-floating-paste-transform-change", false, false, detail);
        }

        global.dispatchEvent(event);
    }

    function isEditableKeyboardTarget(target) {
        var tagName = target && target.tagName ? target.tagName.toLowerCase() : "";

        return tagName === "input" ||
            tagName === "textarea" ||
            tagName === "select" ||
            Boolean(target && target.isContentEditable);
    }

    function isPointInsideBounds(point, bounds) {
        return !!(point && bounds &&
            point.x >= bounds.x &&
            point.y >= bounds.y &&
            point.x <= bounds.x + bounds.width &&
            point.y <= bounds.y + bounds.height);
    }

    function getFloatingPasteHandles(paste) {
        var size = 8;
        var half = size / 2;
        var corners = paste.corners;
        var left;
        var top;
        var centerX;
        var centerY;
        var right;
        var bottom;

        if (paste.transformOperation === "warp") {
            return paste.warpPoints.map(function(point, index) {
                return createFloatingPasteHandle("warp-" + index, point.x, point.y, size, half);
            });
        }

        if (paste.transformOperation === "rotate" ||
            paste.transformOperation === "distort" ||
            paste.transformOperation === "perspective") {
            return [
                createFloatingPasteHandle("nw", corners[0].x, corners[0].y, size, half),
                createFloatingPasteHandle("ne", corners[1].x, corners[1].y, size, half),
                createFloatingPasteHandle("se", corners[2].x, corners[2].y, size, half),
                createFloatingPasteHandle("sw", corners[3].x, corners[3].y, size, half)
            ];
        }

        if (paste.transformOperation === "skew") {
            return [
                createFloatingPasteHandle("n", (corners[0].x + corners[1].x) / 2, (corners[0].y + corners[1].y) / 2, size, half),
                createFloatingPasteHandle("e", (corners[1].x + corners[2].x) / 2, (corners[1].y + corners[2].y) / 2, size, half),
                createFloatingPasteHandle("s", (corners[2].x + corners[3].x) / 2, (corners[2].y + corners[3].y) / 2, size, half),
                createFloatingPasteHandle("w", (corners[3].x + corners[0].x) / 2, (corners[3].y + corners[0].y) / 2, size, half)
            ];
        }

        left = paste.x;
        top = paste.y;
        centerX = paste.x + (paste.width / 2);
        centerY = paste.y + (paste.height / 2);
        right = paste.x + paste.width;
        bottom = paste.y + paste.height;

        return [
            createFloatingPasteHandle("nw", left, top, size, half),
            createFloatingPasteHandle("n", centerX, top, size, half),
            createFloatingPasteHandle("ne", right, top, size, half),
            createFloatingPasteHandle("e", right, centerY, size, half),
            createFloatingPasteHandle("se", right, bottom, size, half),
            createFloatingPasteHandle("s", centerX, bottom, size, half),
            createFloatingPasteHandle("sw", left, bottom, size, half),
            createFloatingPasteHandle("w", left, centerY, size, half)
        ];
    }

    function createFloatingPasteHandle(name, x, y, size, half) {
        return {
            name: name,
            left: x - half,
            top: y - half,
            size: size
        };
    }

    function getFloatingPasteHandleAtPoint(paste, point) {
        var handles;
        var i;
        var handle;

        if (!paste || !point) {
            return null;
        }

        handles = getFloatingPasteHandles(paste);
        for (i = 0; i < handles.length; i++) {
            handle = handles[i];
            if (point.x >= handle.left &&
                point.x <= handle.left + handle.size &&
                point.y >= handle.top &&
                point.y <= handle.top + handle.size) {
                return handle.name;
            }
        }

        return null;
    }

    function getFloatingPasteCursor(handle) {
        if (handle && handle.indexOf("warp-") === 0) {
            return "move";
        }

        if (handle === "nw" || handle === "se") {
            return "nwse-resize";
        }

        if (handle === "ne" || handle === "sw") {
            return "nesw-resize";
        }

        if (handle === "n" || handle === "s") {
            return "ns-resize";
        }

        if (handle === "e" || handle === "w") {
            return "ew-resize";
        }

        if (handle === "move") {
            return "move";
        }

        return "default";
    }

    function commitFloatingPaste(board) {
        var paste = board && board.floatingPaste;

        if (!paste) {
            return false;
        }

        beginUndoableAction(board);
        markUndoableChange(board);
        paintWithSelection(board, function() {
            drawFloatingPasteImage(board.context, paste);
        });
        removeFloatingPaste(board);
        commitUndoableAction(board);
        return true;
    }

    function createFloatingPasteRectangleCorners(x, y, width, height) {
        return [
            { x: x, y: y },
            { x: x + width, y: y },
            { x: x + width, y: y + height },
            { x: x, y: y + height }
        ];
    }

    function cloneFloatingPasteCorners(corners) {
        return corners.map(function(corner) {
            return {
                x: corner.x,
                y: corner.y
            };
        });
    }

    function getFloatingPasteCornerIndex(handle) {
        var index = {
            nw: 0,
            ne: 1,
            se: 2,
            sw: 3
        }[handle];

        return typeof index === "number" ? index : -1;
    }

    function getFloatingPasteWarpPointIndex(handle) {
        var match = /^warp-(\d+)$/.exec(handle || "");
        var index = match ? Number(match[1]) : -1;

        return index >= 0 && index < 16 ? index : -1;
    }

    function updateFloatingPasteBounds(paste) {
        var xs = paste.corners.map(function(corner) {
            return corner.x;
        });
        var ys = paste.corners.map(function(corner) {
            return corner.y;
        });
        var right;
        var bottom;

        paste.x = Math.min.apply(Math, xs);
        paste.y = Math.min.apply(Math, ys);
        right = Math.max.apply(Math, xs);
        bottom = Math.max.apply(Math, ys);
        paste.width = Math.max(1, right - paste.x);
        paste.height = Math.max(1, bottom - paste.y);
    }

    function updateFloatingPasteBoundsFromPoints(paste, points) {
        var xs = points.map(function(point) {
            return point.x;
        });
        var ys = points.map(function(point) {
            return point.y;
        });

        paste.x = Math.min.apply(Math, xs);
        paste.y = Math.min.apply(Math, ys);
        paste.width = Math.max(1, Math.max.apply(Math, xs) - paste.x);
        paste.height = Math.max(1, Math.max.apply(Math, ys) - paste.y);
    }

    function getCornersCenter(corners) {
        var total = corners.reduce(function(result, corner) {
            result.x += corner.x;
            result.y += corner.y;
            return result;
        }, { x: 0, y: 0 });

        return {
            x: total.x / corners.length,
            y: total.y / corners.length
        };
    }

    function scaleFloatingPasteCorners(corners, fromX, fromY, fromWidth, fromHeight, toX, toY, toWidth, toHeight) {
        var safeWidth = fromWidth || 1;
        var safeHeight = fromHeight || 1;

        return corners.map(function(corner) {
            return {
                x: toX + (((corner.x - fromX) / safeWidth) * toWidth),
                y: toY + (((corner.y - fromY) / safeHeight) * toHeight)
            };
        });
    }

    function createFloatingPasteWarpGrid(corners) {
        var points = [];
        var row;
        var column;
        var u;
        var v;

        for (row = 0; row < 4; row += 1) {
            v = row / 3;
            for (column = 0; column < 4; column += 1) {
                u = column / 3;
                points.push({
                    x: lerpNumber(
                        lerpNumber(corners[0].x, corners[1].x, u),
                        lerpNumber(corners[3].x, corners[2].x, u),
                        v
                    ),
                    y: lerpNumber(
                        lerpNumber(corners[0].y, corners[1].y, u),
                        lerpNumber(corners[3].y, corners[2].y, u),
                        v
                    )
                });
            }
        }
        return points;
    }

    function syncFloatingPasteCornersFromWarp(paste) {
        paste.corners = [
            paste.warpPoints[0],
            paste.warpPoints[3],
            paste.warpPoints[15],
            paste.warpPoints[12]
        ].map(function(point) {
            return {
                x: point.x,
                y: point.y
            };
        });
    }

    function lerpNumber(first, second, amount) {
        return first + ((second - first) * amount);
    }

    function traceFloatingPasteOutline(context, corners) {
        context.beginPath();
        context.moveTo(Math.round(corners[0].x) + 0.5, Math.round(corners[0].y) + 0.5);
        context.lineTo(Math.round(corners[1].x) + 0.5, Math.round(corners[1].y) + 0.5);
        context.lineTo(Math.round(corners[2].x) + 0.5, Math.round(corners[2].y) + 0.5);
        context.lineTo(Math.round(corners[3].x) + 0.5, Math.round(corners[3].y) + 0.5);
        context.closePath();
    }

    function drawFloatingPasteWarpGrid(context, points, roundBehavior) {
        var row;
        var column;

        if (!points || points.length !== 16) {
            return;
        }

        context.save();
        context.lineWidth = 1;
        context.strokeStyle = roundBehavior ?
            "rgba(255, 255, 255, 0.28)" :
            "rgba(255, 255, 255, 0.65)";
        context.setLineDash(roundBehavior ? [2, 3] : []);
        context.beginPath();
        for (row = 0; row < 4; row += 1) {
            context.moveTo(points[row * 4].x, points[row * 4].y);
            for (column = 1; column < 4; column += 1) {
                context.lineTo(points[(row * 4) + column].x, points[(row * 4) + column].y);
            }
        }
        for (column = 0; column < 4; column += 1) {
            context.moveTo(points[column].x, points[column].y);
            for (row = 1; row < 4; row += 1) {
                context.lineTo(points[(row * 4) + column].x, points[(row * 4) + column].y);
            }
        }
        context.stroke();

        if (roundBehavior) {
            drawFloatingPasteBezierGrid(context, points);
        }
        context.restore();
    }

    function drawFloatingPasteBezierGrid(context, points) {
        var line;
        var step;
        var point;

        context.strokeStyle = "rgba(255, 255, 255, 0.82)";
        context.setLineDash([]);
        context.beginPath();
        for (line = 0; line < 4; line += 1) {
            for (step = 0; step <= 24; step += 1) {
                point = evaluateFloatingPasteBezierPoint(points, step / 24, line / 3);
                if (step === 0) {
                    context.moveTo(point.x, point.y);
                } else {
                    context.lineTo(point.x, point.y);
                }
            }
        }
        for (line = 0; line < 4; line += 1) {
            for (step = 0; step <= 24; step += 1) {
                point = evaluateFloatingPasteBezierPoint(points, line / 3, step / 24);
                if (step === 0) {
                    context.moveTo(point.x, point.y);
                } else {
                    context.lineTo(point.x, point.y);
                }
            }
        }
        context.stroke();
    }

    function evaluateFloatingPasteBezierPoint(points, u, v) {
        var inverseU = 1 - u;
        var inverseV = 1 - v;
        var basisU = [
            inverseU * inverseU * inverseU,
            3 * inverseU * inverseU * u,
            3 * inverseU * u * u,
            u * u * u
        ];
        var basisV = [
            inverseV * inverseV * inverseV,
            3 * inverseV * inverseV * v,
            3 * inverseV * v * v,
            v * v * v
        ];
        var result = { x: 0, y: 0 };
        var row;
        var column;
        var weight;

        for (row = 0; row < 4; row += 1) {
            for (column = 0; column < 4; column += 1) {
                weight = basisU[column] * basisV[row];
                result.x += points[(row * 4) + column].x * weight;
                result.y += points[(row * 4) + column].y * weight;
            }
        }
        return result;
    }

    function drawFloatingPasteImage(context, paste) {
        var operation = paste.transformOperation || "scale";

        if (global.ImageTransformRegistry && global.ImageTransformRegistry.render) {
            global.ImageTransformRegistry.render(context, paste.image, paste.corners, {
                operation: operation,
                algorithm: paste.transformAlgorithms[operation],
                warpPoints: paste.warpPoints,
                roundBehavior: paste.warpRoundBehavior,
                preview: paste.isDragging
            });
            return;
        }

        context.drawImage(paste.image, paste.x, paste.y, paste.width, paste.height);
    }

    function isImmediateTransformOperation(operation) {
        return operation === "rotate-180" ||
            operation === "rotate-90-cw" ||
            operation === "rotate-90-ccw" ||
            operation === "flip-horizontal" ||
            operation === "flip-vertical";
    }

    function applyImmediateFloatingPasteTransform(board, operation) {
        var paste = board && board.floatingPaste;
        var rendered;
        var transformed;
        var transformedContext;
        var center;
        var width;
        var height;
        var localCorners;
        var localWarpPoints;

        if (!paste) {
            return false;
        }

        width = Math.max(1, Math.ceil(paste.width));
        height = Math.max(1, Math.ceil(paste.height));
        rendered = document.createElement("canvas");
        rendered.width = width;
        rendered.height = height;
        localCorners = paste.corners.map(function(corner) {
            return {
                x: corner.x - paste.x,
                y: corner.y - paste.y
            };
        });
        localWarpPoints = paste.warpPoints.map(function(point) {
            return {
                x: point.x - paste.x,
                y: point.y - paste.y
            };
        });
        if (global.ImageTransformRegistry && global.ImageTransformRegistry.render) {
            global.ImageTransformRegistry.render(rendered.getContext("2d"), paste.image, localCorners, {
                operation: paste.transformOperation || "scale",
                algorithm: paste.transformAlgorithms[paste.transformOperation || "scale"],
                warpPoints: localWarpPoints,
                roundBehavior: paste.warpRoundBehavior
            });
        }

        transformed = document.createElement("canvas");
        if (operation === "rotate-90-cw" || operation === "rotate-90-ccw") {
            transformed.width = height;
            transformed.height = width;
        } else {
            transformed.width = width;
            transformed.height = height;
        }
        transformedContext = transformed.getContext("2d");

        if (operation === "rotate-180") {
            transformedContext.translate(width, height);
            transformedContext.rotate(Math.PI);
        } else if (operation === "rotate-90-cw") {
            transformedContext.translate(height, 0);
            transformedContext.rotate(Math.PI / 2);
        } else if (operation === "rotate-90-ccw") {
            transformedContext.translate(0, width);
            transformedContext.rotate(-Math.PI / 2);
        } else if (operation === "flip-horizontal") {
            transformedContext.translate(width, 0);
            transformedContext.scale(-1, 1);
        } else if (operation === "flip-vertical") {
            transformedContext.translate(0, height);
            transformedContext.scale(1, -1);
        }
        transformedContext.drawImage(rendered, 0, 0);

        center = getCornersCenter(paste.corners);
        paste.image = transformed;
        paste.width = transformed.width;
        paste.height = transformed.height;
        paste.x = center.x - (paste.width / 2);
        paste.y = center.y - (paste.height / 2);
        paste.corners = createFloatingPasteRectangleCorners(paste.x, paste.y, paste.width, paste.height);
        paste.warpPoints = createFloatingPasteWarpGrid(paste.corners);
        paste.transformOperation = "scale";
        paste.distortMode = false;
        paste.layer.classList.remove("paint-board-floating-paste-distort");
        renderFloatingPaste(board);
        notifyFloatingPasteTransformChange(board, "scale");
        return true;
    }

    function cancelFloatingPaste(board) {
        var paste;
        var metadata;
        var liftedContext;

        if (!board || !board.floatingPaste) {
            return false;
        }

        paste = board.floatingPaste;
        metadata = paste.metadata;
        removeFloatingPaste(board, false);

        if (metadata && metadata.liftedSnapshot && metadata.liftedCanvas) {
            liftedContext = metadata.liftedCanvas.getContext("2d");
            liftedContext.clearRect(
                0, 0,
                metadata.liftedCanvas.width,
                metadata.liftedCanvas.height
            );
            liftedContext.drawImage(metadata.liftedSnapshot, 0, 0);
            board.pendingUndoSnapshot = null;
            board.actionHasChanges = false;
        }

        if (metadata &&
            metadata.createdLayerId &&
            board.removeLayer) {
            board.removeLayer(metadata.createdLayerId);
            if (metadata.previousActiveLayerId &&
                board.setLayerSelection) {
                board.setLayerSelection(
                    metadata.previousSelectedLayerIds || [],
                    metadata.previousActiveLayerId
                );
            }
        }

        notifyFloatingPasteChange(board, false);
        return true;
    }

    function removeFloatingPaste(board, suppressNotification) {
        var paste = board && board.floatingPaste;

        if (!paste) {
            return;
        }

        paste.handlesLayer.removeEventListener("pointerdown", paste.pointerDown);
        paste.handlesLayer.removeEventListener("pointermove", paste.pointerHover);
        paste.handlesLayer.removeEventListener("dblclick", paste.doubleClick);
        document.removeEventListener("pointermove", paste.pointerMove, true);
        document.removeEventListener("pointerup", paste.pointerUp, true);
        document.removeEventListener("pointercancel", paste.pointerUp, true);
        document.removeEventListener("keydown", paste.keyDown);

        if (paste.layer.parentNode) {
            paste.layer.parentNode.removeChild(paste.layer);
        }

        if (paste.handlesLayer.parentNode) {
            paste.handlesLayer.parentNode.removeChild(paste.handlesLayer);
        }

        if (board.element && board.element.classList) {
            board.element.classList.remove("paint-board-has-floating-paste");
        }

        if (paste.image && typeof paste.image.close === "function") {
            paste.image.close();
        }

        board.floatingPaste = null;
        if (!suppressNotification) {
            notifyFloatingPasteChange(board, false);
        }
    }

    function notifyFloatingPasteChange(board, active) {
        var detail = {
            board: board.element,
            paintBoard: board,
            active: !!active
        };
        var event;

        if (typeof global.CustomEvent === "function") {
            event = new global.CustomEvent("paint-board-floating-paste-change", {
                detail: detail
            });
        } else {
            event = document.createEvent("CustomEvent");
            event.initCustomEvent("paint-board-floating-paste-change", false, false, detail);
        }

        global.dispatchEvent(event);
    }

    function notifyCropSessionChange(board, active) {
        var crop = board && board.cropSession;
        var detail = {
            board: board && board.element,
            paintBoard: board || null,
            active: !!active
        };
        var event;

        if (crop) {
            detail.x = crop.x;
            detail.y = crop.y;
            detail.width = crop.width;
            detail.height = crop.height;
        }

        if (typeof global.CustomEvent === "function") {
            event = new global.CustomEvent("paint-board-crop-change", {
                detail: detail
            });
        } else {
            event = document.createEvent("CustomEvent");
            event.initCustomEvent("paint-board-crop-change", false, false, detail);
        }

        global.dispatchEvent(event);
    }

    // ------------------------------------------------------------------
    // Crop Board tool
    //
    // Shows an interactive crop rectangle (8 scale-style handles plus a
    // marching-ants outline) on a dedicated overlay that can extend beyond the
    // official board area, exactly like the floating paste handles. Pressing
    // Enter applies the crop, resizing the board to the selected rectangle and
    // shifting every layer's pixels accordingly. The rectangle may be larger,
    // smaller or partly outside the old board, so the result can grow, shrink or
    // cut the old board.
    // ------------------------------------------------------------------

    function startCropSession(board, options) {
        var cropSession;
        var startEmpty = !!(options && options.empty);

        if (!board) {
            return false;
        }

        cancelFloatingPaste(board);
        clearSelection(board);
        cancelCropSession(board);

        clearTempSquare(board);
        board.tempLayerElement.classList.add("paint-board-temp-layer-crop");
        board.tempLayerElement.style.cursor = "default";
        board.tempLayerElement.title = "Crop Board: click and drag to draw a crop rectangle, then drag the handles, press Enter to apply or Escape to cancel.";
        if (board.element && board.element.classList) {
            board.element.classList.add("paint-board-has-crop");
        }

        cropSession = {
            overlay: board.tempLayerElement,
            x: 0,
            y: 0,
            width: startEmpty ? 0 : board.width,
            height: startEmpty ? 0 : board.height,
            isCropping: !startEmpty,
            isDragging: false,
            dragAction: null,
            resizeHandle: null,
            pointerId: null,
            startX: 0,
            startY: 0,
            startWidth: 0,
            startHeight: 0,
            startPointerX: 0,
            startPointerY: 0,
            drawStartX: 0,
            drawStartY: 0,
            lastPointerPoint: null,
            modifierState: {
                shiftKey: false
            },
            squareAspectRatioStoredSize: null,
            pointerDown: null,
            pointerMove: null,
            pointerUp: null,
            pointerHover: null,
            keyChange: null,
            zoomChange: null
        };

        cropSession.pointerDown = function(event) {
            startCropDrag(board, event);
        };
        cropSession.pointerMove = function(event) {
            moveCrop(board, event);
        };
        cropSession.pointerUp = function(event) {
            stopCropDrag(board, event);
        };
        cropSession.pointerHover = function(event) {
            updateCropCursor(board, event);
        };
        cropSession.keyChange = function(event) {
            handleCropKeyChange(board, event);
        };
        cropSession.zoomChange = function(event) {
            if (event.detail && event.detail.board === board.element) {
                renderCropSession(board);
            }
        };

        board.cropSession = cropSession;
        cropSession.overlay.addEventListener("pointermove", cropSession.pointerHover);
        document.addEventListener("pointerdown", cropSession.pointerDown, true);
        document.addEventListener("pointermove", cropSession.pointerMove, true);
        document.addEventListener("pointerup", cropSession.pointerUp, true);
        document.addEventListener("pointercancel", cropSession.pointerUp, true);
        document.addEventListener("keydown", cropSession.keyChange);
        document.addEventListener("keyup", cropSession.keyChange);
        global.addEventListener("paint-board-zoom-change", cropSession.zoomChange);
        if (isCropSquareAspectRatioEnabled()) {
            applyCropSquareAspectRatioToSession(cropSession, true);
        }
        renderCropSession(board);
        notifyCropSessionChange(board, true);
        return true;
    }

    function renderCropSession(board) {
        var crop = board && board.cropSession;

        if (!crop) {
            return;
        }

        if (crop.width === 0 || crop.height === 0) {
            crop.overlay.innerHTML = "";
            notifyCropSessionChange(board, true);
            return true;
        }

        crop.overlay.innerHTML = getCropHandlesSvg(board, crop, {
            x: crop.x + crop.width / 2,
            y: crop.y + crop.height / 2
        });
        notifyCropSessionChange(board, true);
        return true;
    }

    function getCropHandlesSvg(board, crop, centerPoint) {
        var corners = [
            { x: crop.x, y: crop.y },
            { x: crop.x + crop.width, y: crop.y },
            { x: crop.x + crop.width, y: crop.y + crop.height },
            { x: crop.x, y: crop.y + crop.height }
        ];
        var outlinePoints;
        var handles;
        var markup;
        var i;
        var zoom;
        var crossSize;

        outlinePoints = corners.map(function(corner) {
            return escapeHtml(corner.x) + "," + escapeHtml(corner.y);
        }).join(" ");

        handles = getCropHandles(crop, board);

        markup = "<svg class=\"paint-board-crop-svg\" xmlns=\"http://www.w3.org/2000/svg\">";

        if (isCropShieldBlack50Enabled()) {
            markup += getCropShieldSvg(board, crop);
        }

        markup += "<polygon class=\"paint-board-lasso-outline paint-board-lasso-outline-dark\" points=\"" + outlinePoints + "\"></polygon>" +
            "<polygon class=\"paint-board-lasso-outline paint-board-lasso-outline-light\" points=\"" + outlinePoints + "\"></polygon>";

        if (isCropRuleOfThirdsEnabled()) {
            markup += getCropRuleOfThirdsSvg(crop);
        }

        if (crop.isDragging && crop.dragAction === "resize") {
            markup += getCropGeometryIndicatorSvg(crop, board);
        }

        if (crop.isCropping && crop.dragAction !== "draw") {
            for (i = 0; i < handles.length; i++) {
                markup += "<rect class=\"paint-board-crop-handle\" x=\"" + escapeHtml(handles[i].left) +
                    "\" y=\"" + escapeHtml(handles[i].top) +
                    "\" width=\"" + escapeHtml(handles[i].size) +
                    "\" height=\"" + escapeHtml(handles[i].size) + "\"></rect>";
            }
        }

        if (centerPoint) {
            zoom = getBoardRenderZoom(board);
            crossSize = 10 / zoom;
            markup += "<path class=\"paint-board-lasso-cross\" d=\"M " + escapeHtml(centerPoint.x) + " " + escapeHtml(centerPoint.y - crossSize) + " L " + escapeHtml(centerPoint.x) + " " + escapeHtml(centerPoint.y + crossSize) + " M " + escapeHtml(centerPoint.x - crossSize) + " " + escapeHtml(centerPoint.y) + " L " + escapeHtml(centerPoint.x + crossSize) + " " + escapeHtml(centerPoint.y) + "\"></path>";
        }

        markup += "</svg>";
        return markup;
    }

    function getCropShieldSvg(board, crop) {
        var boardWidth = Math.max(1, board && board.width ? board.width : 1);
        var boardHeight = Math.max(1, board && board.height ? board.height : 1);
        var cropRight = crop.x + crop.width;
        var cropBottom = crop.y + crop.height;
        var path = "M0 0H" + boardWidth + "V" + boardHeight + "H0Z" +
            "M" + crop.x + " " + crop.y +
            "H" + cropRight +
            "V" + cropBottom +
            "H" + crop.x + "Z";

        return "<path class=\"paint-board-crop-shield\" fill-rule=\"evenodd\" d=\"" + escapeHtml(path) + "\"></path>";
    }

    function getCropRuleOfThirdsSvg(crop) {
        var left = crop.x;
        var top = crop.y;
        var right = crop.x + crop.width;
        var bottom = crop.y + crop.height;
        var firstThirdX = crop.x + (crop.width / 3);
        var secondThirdX = crop.x + ((crop.width * 2) / 3);
        var firstThirdY = crop.y + (crop.height / 3);
        var secondThirdY = crop.y + ((crop.height * 2) / 3);

        return getCropGuideLineSvg(firstThirdX, top, firstThirdX, bottom) +
            getCropGuideLineSvg(secondThirdX, top, secondThirdX, bottom) +
            getCropGuideLineSvg(left, firstThirdY, right, firstThirdY) +
            getCropGuideLineSvg(left, secondThirdY, right, secondThirdY);
    }

    function getCropGuideLineSvg(x1, y1, x2, y2) {
        return "<line class=\"paint-board-crop-thirds-guide\" x1=\"" + escapeHtml(x1) +
            "\" y1=\"" + escapeHtml(y1) +
            "\" x2=\"" + escapeHtml(x2) +
            "\" y2=\"" + escapeHtml(y2) + "\"></line>";
    }

    function getCropGeometryIndicatorSvg(crop, board) {
        var scale = getBoardScreenPixelScale(board);
        var text = crop.width + "x" + crop.height;
        var fontSize = 12 * scale;
        var paddingX = 6 * scale;
        var paddingY = 4 * scale;
        var pointerOffset = 15 * scale;
        var textWidth = text.length * 7 * scale;
        var boxWidth = textWidth + (paddingX * 2);
        var boxHeight = fontSize + (paddingY * 2);
        var pointer = crop.lastPointerPoint || {
            x: crop.x + crop.width,
            y: crop.y + crop.height
        };
        var left = pointer.x + pointerOffset;
        var top = pointer.y + pointerOffset;
        var centerX = left + (boxWidth / 2);
        var centerY = top + (boxHeight / 2);

        return "<g class=\"paint-board-crop-geometry-indicator\">" +
            "<rect x=\"" + escapeHtml(left) +
            "\" y=\"" + escapeHtml(top) +
            "\" width=\"" + escapeHtml(boxWidth) +
            "\" height=\"" + escapeHtml(boxHeight) + "\"></rect>" +
            "<text x=\"" + escapeHtml(centerX) +
            "\" y=\"" + escapeHtml(centerY) +
            "\" font-size=\"" + escapeHtml(fontSize) + "\">" + escapeHtml(text) + "</text>" +
            "</g>";
    }

    function getCropHandles(crop, board) {
        var size = 8 * getBoardScreenPixelScale(board);
        var half = size / 2;
        var left = crop.x;
        var top = crop.y;
        var centerX = crop.x + (crop.width / 2);
        var centerY = crop.y + (crop.height / 2);
        var right = crop.x + crop.width;
        var bottom = crop.y + crop.height;

        return [
            createFloatingPasteHandle("nw", left, top, size, half),
            createFloatingPasteHandle("n", centerX, top, size, half),
            createFloatingPasteHandle("ne", right, top, size, half),
            createFloatingPasteHandle("e", right, centerY, size, half),
            createFloatingPasteHandle("se", right, bottom, size, half),
            createFloatingPasteHandle("s", centerX, bottom, size, half),
            createFloatingPasteHandle("sw", left, bottom, size, half),
            createFloatingPasteHandle("w", left, centerY, size, half)
        ];
    }

    function getCropHandleAtPoint(crop, point, board) {
        var handles;
        var handle;
        var i;

        if (!crop || !point) {
            return null;
        }

        handles = getCropHandles(crop, board);
        for (i = 0; i < handles.length; i++) {
            handle = handles[i];
            if (point.x >= handle.left &&
                point.x <= handle.left + handle.size &&
                point.y >= handle.top &&
                point.y <= handle.top + handle.size) {
                return handle.name;
            }
        }

        return null;
    }

    function getBoardScreenPixelScale(board) {
        var element = board && board.element ? board.element : board;
        var zoom;

        if (!element || !element.getAttribute) {
            return 1;
        }

        zoom = parseFloat(element.getAttribute("data-zoom"));

        if (!zoom || isNaN(zoom)) {
            return 1;
        }

        return 1 / zoom;
    }

    function startCropDrag(board, event) {
        var crop = board && board.cropSession;
        var point;
        var handle;
        var isCropFullBoard;

        if (!crop || !isPrimaryPaintInput(event)) {
            return;
        }

        if (event.target &&
            !board.element.contains(event.target) &&
            !(crop.overlay && crop.overlay.contains(event.target))) {
            return;
        }

        point = getSelectionPointerPosition(board, event);

        if (!crop.isCropping) {
            crop.isDragging = true;
            crop.dragAction = "draw";
            crop.pointerId = typeof event.pointerId === "number" ? event.pointerId : null;
            crop.drawStartX = point.x;
            crop.drawStartY = point.y;
            crop.startPointerX = point.x;
            crop.startPointerY = point.y;
            crop.startX = 0;
            crop.startY = 0;
            crop.startWidth = 0;
            crop.startHeight = 0;
            crop.x = point.x;
            crop.y = point.y;
            crop.width = 0;
            crop.height = 0;
            crop.lastPointerPoint = point;
            crop.modifierState.shiftKey = !!event.shiftKey;
            event.preventDefault();
            event.stopPropagation();
            capturePointer(crop.overlay, event.pointerId);
            return;
        }

        handle = getCropHandleAtPoint(crop, point, board);

        if (handle) {
            event.preventDefault();
            event.stopPropagation();
            crop.isDragging = true;
            crop.dragAction = "resize";
            crop.resizeHandle = handle;
            crop.pointerId = typeof event.pointerId === "number" ? event.pointerId : null;
            crop.startX = crop.x;
            crop.startY = crop.y;
            crop.startWidth = crop.width;
            crop.startHeight = crop.height;
            crop.startPointerX = point.x;
            crop.startPointerY = point.y;
            crop.lastPointerPoint = point;
            crop.modifierState.shiftKey = !!event.shiftKey;
            crop.overlay.style.cursor = getFloatingPasteCursor(handle);
            capturePointer(crop.overlay, event.pointerId);
            return;
        }

        // When the crop covers the entire board, clicking anywhere starts a new
        // draw (moving a full-board crop would have no effect).
        isCropFullBoard = crop.x === 0 && crop.y === 0 &&
            crop.width === board.width && crop.height === board.height;

        if (!isPointInsideBounds(point, crop) || isCropFullBoard) {
            crop.isDragging = true;
            crop.dragAction = "draw";
            crop.pointerId = typeof event.pointerId === "number" ? event.pointerId : null;
            crop.drawStartX = point.x;
            crop.drawStartY = point.y;
            crop.startPointerX = point.x;
            crop.startPointerY = point.y;
            crop.startX = 0;
            crop.startY = 0;
            crop.startWidth = 0;
            crop.startHeight = 0;
            crop.x = point.x;
            crop.y = point.y;
            crop.width = 0;
            crop.height = 0;
            crop.lastPointerPoint = point;
            crop.modifierState.shiftKey = !!event.shiftKey;
            event.preventDefault();
            event.stopPropagation();
            capturePointer(crop.overlay, event.pointerId);
            return;
        }

        event.preventDefault();
        event.stopPropagation();
        crop.isDragging = true;
        crop.dragAction = "move";
        crop.pointerId = typeof event.pointerId === "number" ? event.pointerId : null;
        crop.startX = crop.x;
        crop.startY = crop.y;
        crop.startWidth = crop.width;
        crop.startHeight = crop.height;
        crop.startPointerX = point.x;
        crop.startPointerY = point.y;
        crop.lastPointerPoint = point;
        crop.modifierState.shiftKey = !!event.shiftKey;
        crop.overlay.style.cursor = getFloatingPasteCursor("move");
        capturePointer(crop.overlay, event.pointerId);
    }

    function moveCrop(board, event) {
        var crop = board && board.cropSession;
        var point;
        var dx;
        var dy;

        if (!crop || !crop.isDragging) {
            return;
        }

        if (crop.pointerId !== null && typeof event.pointerId === "number" && event.pointerId !== crop.pointerId) {
            return;
        }

        event.preventDefault();
        point = getSelectionPointerPosition(board, event);
        crop.lastPointerPoint = point;
        crop.modifierState.shiftKey = !!event.shiftKey;

        if (crop.dragAction === "draw") {
            dx = point.x - crop.drawStartX;
            dy = point.y - crop.drawStartY;
            if (event.shiftKey) {
                dx = (dx >= 0 ? 1 : -1) * Math.max(Math.abs(dx), Math.abs(dy));
                dy = (dy >= 0 ? 1 : -1) * Math.max(Math.abs(dx), Math.abs(dy));
            }
            if (dx >= 0) {
                crop.x = crop.drawStartX;
                crop.width = dx;
            } else {
                crop.x = crop.drawStartX + dx;
                crop.width = -dx;
            }
            if (dy >= 0) {
                crop.y = crop.drawStartY;
                crop.height = dy;
            } else {
                crop.y = crop.drawStartY + dy;
                crop.height = -dy;
            }
        } else if (crop.dragAction === "resize") {
            resizeCrop(crop, point, event);
        } else {
            crop.x = crop.startX + Math.round(point.x - crop.startPointerX);
            crop.y = crop.startY + Math.round(point.y - crop.startPointerY);
        }

        renderCropSession(board);
    }

    function resizeCrop(crop, point, event) {
        var handle = crop.resizeHandle;
        var left = crop.startX;
        var top = crop.startY;
        var right = crop.startX + crop.startWidth;
        var bottom = crop.startY + crop.startHeight;
        var swap;

        if (handle.indexOf("w") !== -1) {
            left = point.x;
        }

        if (handle.indexOf("e") !== -1) {
            right = point.x;
        }

        if (handle.indexOf("n") !== -1) {
            top = point.y;
        }

        if (handle.indexOf("s") !== -1) {
            bottom = point.y;
        }

        if (right < left) {
            swap = left;
            left = right;
            right = swap;
        }

        if (bottom < top) {
            swap = top;
            top = bottom;
            bottom = swap;
        }

        if (isCropSquareAspectRatioEnabled() || isCropShiftSquareAspectRatioActive(crop, event)) {
            resizeCropBoundsToSquare(crop, handle, left, top, right, bottom);
            return;
        }

        crop.x = Math.round(left);
        crop.y = Math.round(top);
        crop.width = Math.max(1, Math.round(right - left));
        crop.height = Math.max(1, Math.round(bottom - top));
    }

    function isCropShiftSquareAspectRatioActive(crop, event) {
        if (event && typeof event.shiftKey === "boolean") {
            return !!event.shiftKey;
        }

        return !!(crop && crop.modifierState && crop.modifierState.shiftKey);
    }

    function resizeCropBoundsToSquare(crop, handle, left, top, right, bottom) {
        var hasWest = handle.indexOf("w") !== -1;
        var hasEast = handle.indexOf("e") !== -1;
        var hasNorth = handle.indexOf("n") !== -1;
        var hasSouth = handle.indexOf("s") !== -1;
        var startRight = crop.startX + crop.startWidth;
        var startBottom = crop.startY + crop.startHeight;
        var centerX = crop.startX + (crop.startWidth / 2);
        var centerY = crop.startY + (crop.startHeight / 2);
        var size;

        if ((hasWest || hasEast) && (hasNorth || hasSouth)) {
            size = Math.max(1, Math.max(right - left, bottom - top));
            left = hasWest ? startRight - size : crop.startX;
            right = hasWest ? startRight : crop.startX + size;
            top = hasNorth ? startBottom - size : crop.startY;
            bottom = hasNorth ? startBottom : crop.startY + size;
        } else if (hasWest || hasEast) {
            size = Math.max(1, right - left);
            left = hasWest ? startRight - size : crop.startX;
            right = hasWest ? startRight : crop.startX + size;
            top = centerY - (size / 2);
            bottom = centerY + (size / 2);
        } else {
            size = Math.max(1, bottom - top);
            left = centerX - (size / 2);
            right = centerX + (size / 2);
            top = hasNorth ? startBottom - size : crop.startY;
            bottom = hasNorth ? startBottom : crop.startY + size;
        }

        crop.x = Math.round(left);
        crop.y = Math.round(top);
        crop.width = Math.max(1, Math.round(right - left));
        crop.height = Math.max(1, Math.round(bottom - top));
    }

    function applyCropSquareAspectRatio(board, active) {
        var crop = board && board.cropSession;

        if (!crop) {
            return false;
        }

        applyCropSquareAspectRatioToSession(crop, active);
        renderCropSession(board);
        return true;
    }

    function applyCropSquareAspectRatioToSession(crop, active) {
        var size;

        if (!crop) {
            return;
        }

        if (active) {
            if (!crop.squareAspectRatioStoredSize) {
                crop.squareAspectRatioStoredSize = {
                    width: crop.width,
                    height: crop.height
                };
            }

            size = Math.max(1, Math.min(crop.width, crop.height));
            crop.width = size;
            crop.height = size;
            return;
        }

        if (crop.squareAspectRatioStoredSize) {
            crop.width = Math.max(1, Math.round(crop.squareAspectRatioStoredSize.width));
            crop.height = Math.max(1, Math.round(crop.squareAspectRatioStoredSize.height));
            crop.squareAspectRatioStoredSize = null;
        }
    }

    function isCropSquareAspectRatioEnabled() {
        return !!(global.App && global.App.memory && global.App.memory.cropSquareAspectRatio);
    }

    function isCropRuleOfThirdsEnabled() {
        return !!(global.App && global.App.memory && global.App.memory.cropRuleOfThirds);
    }

    function isCropShieldBlack50Enabled() {
        return !!(global.App && global.App.memory && global.App.memory.cropShieldBlack50);
    }

    function stopCropDrag(board, event) {
        var crop = board && board.cropSession;

        if (!crop || !crop.isDragging) {
            return;
        }

        if (crop.pointerId !== null && event && typeof event.pointerId === "number" && event.pointerId !== crop.pointerId) {
            return;
        }

        crop.isDragging = false;

        if (crop.dragAction === "draw") {
            if (crop.width > 0 && crop.height > 0) {
                crop.isCropping = true;
            } else {
                crop.x = 0;
                crop.y = 0;
                crop.width = 0;
                crop.height = 0;
                crop.isCropping = false;
            }
        }

        crop.dragAction = null;
        crop.resizeHandle = null;
        crop.pointerId = null;
        renderCropSession(board);
        if (event) {
            updateCropCursor(board, event);
        }
    }

    function updateCropCursor(board, event) {
        var crop = board && board.cropSession;
        var point;
        var handle;

        if (!crop || crop.isDragging) {
            return;
        }

        point = getSelectionPointerPosition(board, event);
        handle = getCropHandleAtPoint(crop, point, board);
        crop.overlay.style.cursor = getFloatingPasteCursor(handle || (isPointInsideBounds(point, crop) ? "move" : null));
    }

    function handleCropKeyChange(board, event) {
        var crop = board && board.cropSession;

        if (!crop || isEditableKeyboardTarget(event.target)) {
            return;
        }

        if (event.key === "Shift") {
            crop.modifierState.shiftKey = event.type !== "keyup";
            if (crop.isDragging && crop.dragAction === "resize" && crop.lastPointerPoint) {
                resizeCrop(crop, crop.lastPointerPoint, null);
                renderCropSession(board);
            }
            return;
        }

        if (event.key === "Enter") {
            event.preventDefault();
            commitCropSession(board);
            return;
        }

        if (event.key === "Escape") {
            event.preventDefault();
            cancelCropSession(board);
        }
    }

    function commitCropSession(board) {
        var crop = board && board.cropSession;
        var cropX;
        var cropY;
        var width;
        var height;

        if (!crop) {
            return false;
        }

        if (!crop.isCropping) {
            cancelCropSession(board);
            return false;
        }

        cropX = crop.x;
        cropY = crop.y;
        width = crop.width;
        height = crop.height;

        // Remove the interactive overlay before resizing so it is not affected by
        // the new board dimensions.
        removeCropSession(board);

        // The crop changes the board dimensions and every layer at once, which the
        // single-layer snapshot undo cannot represent faithfully, so (like the
        // resizeTo API) it is applied directly without an undo step.
        if (!cropBoardTo(board, cropX, cropY, width, height)) {
            return false;
        }
        notifyContentChange(board);
        return true;
    }

    function cancelCropSession(board) {
        if (!board || !board.cropSession) {
            return false;
        }

        removeCropSession(board);
        return true;
    }

    function removeCropSession(board) {
        var crop = board && board.cropSession;

        if (!crop) {
            return;
        }

        crop.overlay.removeEventListener("pointermove", crop.pointerHover);
        document.removeEventListener("pointerdown", crop.pointerDown, true);
        document.removeEventListener("pointermove", crop.pointerMove, true);
        document.removeEventListener("pointerup", crop.pointerUp, true);
        document.removeEventListener("pointercancel", crop.pointerUp, true);
        document.removeEventListener("keydown", crop.keyChange);
        document.removeEventListener("keyup", crop.keyChange);
        global.removeEventListener("paint-board-zoom-change", crop.zoomChange);

        crop.overlay.innerHTML = "";
        crop.overlay.title = "";
        crop.overlay.style.cursor = "";
        crop.overlay.classList.remove("paint-board-temp-layer-crop");

        if (board.element && board.element.classList) {
            board.element.classList.remove("paint-board-has-crop");
        }

        board.cropSession = null;
        notifyCropSessionChange(board, false);
    }

    function getCurrentPaintColor(board) {
        var crazyColor = getCrazyPaintColor(board);

        if (crazyColor) {
            return crazyColor;
        }

        if (global.App && global.App.memory && global.App.memory.currentColor) {
            return global.App.memory.currentColor;
        }

        return board.paintColor;
    }

    function getCurrentPreviewPaintColor(board) {
        if (global.App && global.App.memory && global.App.memory.currentColor) {
            return global.App.memory.currentColor;
        }

        return board.paintColor;
    }

    function getCrazyPaintColor(board, options) {
        var algorithm;
        var colorPickerApi;
        var pickerOptions;
        var color = null;
        var perLine = !!(options && options.perLine);

        if (!global.App || !global.App.memory || !global.App.memory.rainbowCrazyMode) {
            return null;
        }

        algorithm = global.App.memory.rainbowCrazyAlgorithm || "random";
        pickerOptions = {
            jump: !!global.App.memory.rainbowCrazyJump,
            loop: !!global.App.memory.rainbowCrazyLoop,
            around: !!global.App.memory.rainbowCrazyAround,
            aroundSize: global.App.memory.rainbowCrazyAroundSize
        };
        colorPickerApi = global.CrazyColorPickerApi ||
            (global.AppOpenWindows && global.AppOpenWindows.getCrazyColorPickerApi && global.AppOpenWindows.getCrazyColorPickerApi());

        if (algorithm === "random") {
            if (pickerOptions.around && colorPickerApi && colorPickerApi.getRandomAroundColor) {
                color = colorPickerApi.getRandomAroundColor(pickerOptions);
            }

            return color || getRandomPaintColor();
        }

        if (!perLine &&
            board &&
                board.crazyPickerPaintColor &&
                board.crazyPickerPaintColorAlgorithm === algorithm) {
            return board.crazyPickerPaintColor;
        }

        if (algorithm === "picker-vertical" && colorPickerApi && colorPickerApi.getNextColorDown) {
            color = colorPickerApi.getNextColorDown(pickerOptions);
        }

        if (algorithm === "picker-horizontal" && colorPickerApi && colorPickerApi.getNextColorRight) {
            color = colorPickerApi.getNextColorRight(pickerOptions);
        }

        if (color && global.AppOpenWindows && typeof global.AppOpenWindows.setActiveColor === "function") {
            global.AppOpenWindows.setActiveColor(color);
        }

        if (!perLine && board && color) {
            board.crazyPickerPaintColor = color;
            board.crazyPickerPaintColorAlgorithm = algorithm;
            global.setTimeout(function() {
                if (board.crazyPickerPaintColor === color && board.crazyPickerPaintColorAlgorithm === algorithm) {
                    board.crazyPickerPaintColor = null;
                    board.crazyPickerPaintColorAlgorithm = null;
                }
            }, 0);
        }

        return color;
    }

    function getCurrentFrontPaintColor(board) {
        if (global.App && global.App.memory && global.App.memory.currentColor) {
            return global.App.memory.currentColor;
        }

        return board.paintColor;
    }

    function getCurrentBackgroundPaintColor(board) {
        if (global.AppOpenWindows && typeof global.AppOpenWindows.getBackgroundColor === "function") {
            return global.AppOpenWindows.getBackgroundColor();
        }

        return board && board.backgroundColor ? board.backgroundColor : "#ffffff";
    }

    function getRandomPaintColor() {
        var value = Math.floor(Math.random() * 16777216).toString(16);

        while (value.length < 6) {
            value = "0" + value;
        }

        return "#" + value;
    }

    function getCurrentBrushSize(board) {
        if (global.App && global.App.memory && global.App.memory.currentBrushWidth) {
            return global.App.memory.currentBrushWidth;
        }

        return board.brushSize;
    }

    function getCurrentShapeStrokeWidth(board) {
        var lineDesign = getCurrentStoredLineDesign();
        var designWeight = lineDesign ? getLineDesignWeightInPixels(lineDesign) : NaN;
        var lineWidth = global.App && global.App.memory ? Number(global.App.memory.currentLineWidth) : NaN;

        if (!isNaN(designWeight)) {
            return Math.max(1, designWeight);
        }

        if (!isNaN(lineWidth)) {
            return Math.max(1, lineWidth);
        }

        return Math.max(1, getCurrentBrushSize(board));
    }

    function getCurrentBrushStroke() {
        return !!(global.App && global.App.memory && global.App.memory.currentBrushStroke);
    }

    function getCurrentBrushAntialiasing() {
        return !!(global.App && global.App.memory && global.App.memory.currentBrushAntialiasing);
    }

    function getCurrentPencilBrushMode() {
        var mode = global.App && global.App.memory && global.App.memory.currentPencilBrushMode;

        if (mode === PAINT_TOOL_MODES.ROUND_POINTS ||
                mode === PAINT_TOOL_MODES.SQUARED_LINES ||
                mode === PAINT_TOOL_MODES.ROUND_LINES) {
            return mode;
        }

        return PAINT_TOOL_MODES.SQUARED_POINTS;
    }

    function isCurrentPencilLineBrushMode() {
        var mode = getCurrentPencilBrushMode();

        return mode === PAINT_TOOL_MODES.SQUARED_LINES ||
            mode === PAINT_TOOL_MODES.ROUND_LINES;
    }

    function isCurrentPencilSquareBrushMode() {
        var mode = getCurrentPencilBrushMode();

        return mode === PAINT_TOOL_MODES.SQUARED_POINTS ||
            mode === PAINT_TOOL_MODES.SQUARED_LINES;
    }

    function getCurrentStoredLineDesign() {
        if (global.App && global.App.memory && global.App.memory.currentLineDesign) {
            return global.App.memory.currentLineDesign;
        }

        return null;
    }

    function getCurrentDesignedBrush() {
        if (global.App && global.App.memory && global.App.memory.currentDesignedBrush) {
            return global.App.memory.currentDesignedBrush;
        }

        return null;
    }

    function getCurrentHarmonographBrush() {
        var harmonograph = getCurrentHarmonograph();

        if (harmonograph && typeof harmonograph.getDrawingCanvas === "function") {
            return harmonograph.getDrawingCanvas();
        }

        if (global.AppOpenWindows && typeof global.AppOpenWindows.getHarmonographBrushCanvas === "function") {
            return global.AppOpenWindows.getHarmonographBrushCanvas();
        }

        return null;
    }

    function getCurrentHarmonograph() {
        if (global.AppOpenWindows && typeof global.AppOpenWindows.getHarmonographApi === "function") {
            return global.AppOpenWindows.getHarmonographApi();
        }

        return null;
    }

    function getCurrentEmojiBrush() {
        if (global.AppOpenWindows && typeof global.AppOpenWindows.getCurrentEmojiBrush === "function") {
            return global.AppOpenWindows.getCurrentEmojiBrush();
        }

        return {
            unicode: "\uD83D\uDE00",
            svgUrl: "https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/1f600.svg",
            size: 128,
            image: null
        };
    }

    function getCurrentEmojiBrushSize() {
        var brush = getCurrentEmojiBrush();
        var size = brush ? parseInt(brush.size, 10) : 128;

        if (isNaN(size)) {
            size = 128;
        }

        return Math.max(16, Math.min(512, size));
    }

    function getCurrentImageBrush() {
        if (global.AppOpenWindows && typeof global.AppOpenWindows.getCurrentImageBrush === "function") {
            return global.AppOpenWindows.getCurrentImageBrush();
        }

        return {
            dataUrl: null,
            width: 0,
            height: 0,
            size: 128,
            image: null
        };
    }

    function getCurrentImageBrushSize() {
        var brush = getCurrentImageBrush();
        if (brush && brush.useRealSize) {
            return Math.max(1, Math.max(parseInt(brush.width, 10) || 0, parseInt(brush.height, 10) || 0, 1));
        }
        var size = brush ? parseInt(brush.size, 10) : 128;

        if (isNaN(size)) {
            size = 128;
        }

        return Math.max(16, Math.min(512, size));
    }

    function getCurrentHarmonographVisibleBrushSize(board) {
        var brush = getCurrentHarmonographBrush();
        var bounds = brush ? getCanvasVisibleBounds(brush) : null;

        if (bounds) {
            return Math.max(1, Math.max(bounds.width, bounds.height));
        }

        return Math.max(1, getCurrentBrushSize(board));
    }

    function getCanvasVisibleBounds(canvas) {
        var context;
        var imageData;
        var data;
        var width;
        var height;
        var left;
        var top;
        var right;
        var bottom;
        var x;
        var y;
        var index;

        if (!canvas || !canvas.width || !canvas.height || !canvas.getContext) {
            return null;
        }

        width = canvas.width;
        height = canvas.height;
        context = canvas.getContext("2d");
        imageData = context.getImageData(0, 0, width, height);
        data = imageData.data;
        left = width;
        top = height;
        right = -1;
        bottom = -1;

        for (y = 0; y < height; y++) {
            for (x = 0; x < width; x++) {
                index = ((y * width) + x) * 4;

                if (data[index + 3] === 0) {
                    continue;
                }

                left = Math.min(left, x);
                top = Math.min(top, y);
                right = Math.max(right, x);
                bottom = Math.max(bottom, y);
            }
        }

        if (right < left || bottom < top) {
            return null;
        }

        return {
            width: (right - left) + 1,
            height: (bottom - top) + 1
        };
    }

    function getCurrentStar() {
        var current = global.App && global.App.memory && global.App.memory.currentStar ?
            global.App.memory.currentStar :
            null;
        var points = current ? parseInt(current.points, 10) : 5;
        var outerRadius = current ? parseFloat(current.outerRadius) : 96;
        var innerRadius = current ? parseFloat(current.innerRadius) : 44;

        if (isNaN(points)) {
            points = 5;
        }

        if (isNaN(outerRadius)) {
            outerRadius = 96;
        }

        if (isNaN(innerRadius)) {
            innerRadius = 44;
        }

        points = Math.max(3, Math.min(Math.round(points), 24));
        outerRadius = Math.max(1, Math.min(outerRadius, 180));
        innerRadius = Math.max(1, Math.min(innerRadius, outerRadius));

        return {
            points: points,
            outerRadius: outerRadius,
            innerRadius: innerRadius
        };
    }

    function getCurrentRandomLinesBrush() {
        var brush = null;
        var brushWidth;
        var lineWidth;
        var density;
        var colorMode;

        if (global.RandomLinesDesignerApi && typeof global.RandomLinesDesignerApi.getBrush === "function") {
            brush = global.RandomLinesDesignerApi.getBrush();
        }

        if (!brush && global.App && global.App.memory) {
            brush = global.App.memory.currentRandomLinesBrush;
        }

        brush = brush || {};
        brushWidth = Number(brush.brushWidth);
        lineWidth = Number(brush.lineWidth);
        density = Number(brush.density);
        colorMode = String(brush.colorMode || "front").toLowerCase();

        if (isNaN(brushWidth)) {
            brushWidth = 125;
        }

        if (isNaN(lineWidth)) {
            lineWidth = 1;
        }

        if (isNaN(density)) {
            density = 35;
        }

        if (colorMode !== "alternate" && colorMode !== "crazy") {
            colorMode = "front";
        }

        return {
            brushWidth: Math.max(10, Math.min(Math.round(brushWidth), 256)),
            lineWidth: Math.max(1, Math.min(Math.round(lineWidth), 10)),
            density: Math.max(0, Math.min(Math.round(density), 100)),
            antialiasing: !!brush.antialiasing,
            colorMode: colorMode,
            strokeMode: String(brush.strokeMode || "brush").toLowerCase() === "line" ? "line" : "brush"
        };
    }

    function getCurrentDesignedBrushPaintWidth(brush) {
        var value = global.App && global.App.memory ?
            Number(global.App.memory.currentDesignedBrushWidth) :
            NaN;

        if (isNaN(value)) {
            value = brush && (brush.naturalWidth || brush.width);
        }

        if (isNaN(value)) {
            return 256;
        }

        return Math.max(50, Math.min(Math.round(value), 500));
    }

    function getCurrentDesignedBrushPaintHeight(brush) {
        var width = brush && (brush.naturalWidth || brush.width);
        var height = brush && (brush.naturalHeight || brush.height);
        var paintWidth = getCurrentDesignedBrushPaintWidth(brush);

        if (!width || !height) {
            return paintWidth;
        }

        return Math.max(1, Math.round(height * (paintWidth / width)));
    }

    function getCurrentDesignedBrush2() {
        if (global.App && global.App.memory && global.App.memory.currentDesignedBrush2) {
            return global.App.memory.currentDesignedBrush2;
        }

        return null;
    }

    function getCurrentRetroBrush() {
        var brush = global.App && global.App.memory && global.App.memory.currentRetroBrush;

        return {
            size: normalizeBrushNumber(brush && brush.size, 100),
            pointSpacing: normalizeBrushNumber(brush && brush.pointSpacing, 2),
            pointSize: normalizeBrushNumber(brush && brush.pointSize, 1)
        };
    }

    function getCurrentPattern() {
        if (global.App && global.App.memory && global.App.memory.currentPattern) {
            return global.App.memory.currentPattern;
        }

        return null;
    }

    function getCurrentPatternUseFrontColor() {
        return !!(global.App && global.App.memory && global.App.memory.currentPatternUseFrontColor);
    }

    function getCurrentGradient() {
        if (global.App && global.App.memory && global.App.memory.currentGradient) {
            return global.App.memory.currentGradient;
        }

        return {
            type: "linear",
            bounded: false,
            retro: false,
            ditheringMethod: "ordered-bayer-8x8",
            stops: [
                {
                    offset: 0,
                    color: "#000000"
                },
                {
                    offset: 1,
                    color: "#ffffff"
                }
            ]
        };
    }

    function normalizeBrushNumber(value, fallback) {
        var number = Math.round(Number(value));

        if (!Number.isFinite(number)) {
            return fallback;
        }

        return Math.max(1, number);
    }

    function getOppositeColor(color) {
        var rgb = getRgb(color);

        return "rgb(" + (255 - rgb.r) + ", " + (255 - rgb.g) + ", " + (255 - rgb.b) + ")";
    }

    function getRgb(color) {
        var parser = document.createElement("span");
        var value;
        var parts;

        parser.style.color = color;
        document.body.appendChild(parser);
        value = global.getComputedStyle(parser).color;
        document.body.removeChild(parser);

        parts = value.match(/\d+/g);

        if (!parts || parts.length < 3) {
            return { r: 255, g: 255, b: 255 };
        }

        return {
            r: parseInt(parts[0], 10),
            g: parseInt(parts[1], 10),
            b: parseInt(parts[2], 10)
        };
    }

    function save(board, config) {
        var data = board.canvas.toDataURL("image/png");

        if (typeof config.onSave === "function") {
            config.onSave(data, board);
        }

        return data;
    }

    function bindCanvasPaintHandlers(canvas, paintHandlers, supportsPointerEvents, bind) {
        var method = bind ? "addEventListener" : "removeEventListener";

        if (!canvas || !paintHandlers) {
            return;
        }

        if (supportsPointerEvents) {
            canvas[method]("pointerdown", paintHandlers.startPainting);
            canvas[method]("dblclick", paintHandlers.finishPolygonalSelectionFromEvent);
            canvas[method]("pointerenter", paintHandlers.rememberHoverGuidePointer);
            canvas[method]("pointermove", paintHandlers.continuePainting);
            canvas[method]("pointerleave", paintHandlers.leaveCanvas);
        } else {
            canvas[method]("mousedown", paintHandlers.startPainting);
            canvas[method]("dblclick", paintHandlers.finishPolygonalSelectionFromEvent);
            canvas[method]("mouseenter", paintHandlers.rememberHoverGuidePointer);
            canvas[method]("mousemove", paintHandlers.continuePainting);
            canvas[method]("mouseleave", paintHandlers.leaveCanvas);
        }
    }

    function rebindCanvasPaintHandlers(previousCanvas, nextCanvas, paintHandlers, supportsPointerEvents) {
        if (!paintHandlers || previousCanvas === nextCanvas) {
            return;
        }

        bindCanvasPaintHandlers(previousCanvas, paintHandlers, supportsPointerEvents, false);
        bindCanvasPaintHandlers(nextCanvas, paintHandlers, supportsPointerEvents, true);
    }

    function destroy(board, paintHandlers, paintToolChangeHandlers) {
        unregisterBoard(board);
        cancelFloatingPaste(board);
        cancelCropSession(board);

        if (paintHandlers && paintHandlers.supportsPointerEvents) {
            bindCanvasPaintHandlers(
                board.inputCanvas || board.canvas,
                paintHandlers,
                true,
                false
            );
            if (paintHandlers.container) {
                paintHandlers.container.removeEventListener("pointerdown", paintHandlers.startPaintingFromOutside);
                paintHandlers.container.removeEventListener("wheel", paintHandlers.adjustImageBrushSizeWithWheel);
            }
            document.removeEventListener("pointermove", paintHandlers.continuePainting, true);
            document.removeEventListener("pointerup", paintHandlers.endPainting, true);
            document.removeEventListener("pointercancel", paintHandlers.endPainting, true);
        } else if (paintHandlers) {
            bindCanvasPaintHandlers(
                board.inputCanvas || board.canvas,
                paintHandlers,
                false,
                false
            );
            if (paintHandlers.container) {
                paintHandlers.container.removeEventListener("mousedown", paintHandlers.startPaintingFromOutside);
                paintHandlers.container.removeEventListener("wheel", paintHandlers.adjustImageBrushSizeWithWheel);
            }
            document.removeEventListener("mousemove", paintHandlers.continuePainting, true);
            document.removeEventListener("mouseup", paintHandlers.endPainting, true);
        }

        if (paintHandlers && paintHandlers.updatePreviewModifier) {
            document.removeEventListener("keydown", paintHandlers.updatePreviewModifier);
            document.removeEventListener("keyup", paintHandlers.updatePreviewModifier);
        }

        if (paintHandlers && paintHandlers.clearHoverGuideOnBlur) {
            global.removeEventListener("blur", paintHandlers.clearHoverGuideOnBlur);
        }

        if (paintHandlers && paintHandlers.refreshSelectionOnZoomChange) {
            global.removeEventListener("paint-board-zoom-change", paintHandlers.refreshSelectionOnZoomChange);
        }

        if (paintToolChangeHandlers) {
            global.removeEventListener("paint-tools-change", paintToolChangeHandlers.clearPreviewOnPaintToolChange);
            global.removeEventListener("paint-tools-change", paintToolChangeHandlers.clearSelectionDraftOnToolChange);
            global.removeEventListener("paint-selection-tool-change", paintToolChangeHandlers.clearSelectionDraftOnSelectionToolChange);
        }

        if (board.rules && board.rules.element && board.rules.element.parentNode) {
            board.rules.element.parentNode.removeChild(board.rules.element);
        }

        if (board.element.parentNode) {
            board.element.parentNode.removeChild(board.element);
        }
    }

    function updateBoardRulesSize(board, width, height) {
        if (board && board.rules && typeof board.rules.setSize === "function") {
            board.rules.setSize(width, height);
        }
    }

    PaintBoard.getByElement = getBoardByElement;
    global.PaintBoard = PaintBoard;
    global.paintBoard = PaintBoard;
    syncSelectionFeatherWithLayersManager(currentSelectionFeatherOptions);
    global.PaintTools = PaintTools;

}(window));
