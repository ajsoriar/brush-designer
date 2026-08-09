import svgExporterIconUrl from "./components/svgExporter/svg-exporter-icon.png";

(function(global, $) {

    "use strict";

    var be = null;
    var demoWindowCount = 0;
    var appBigColorPicker = null;
    var appBigColorPickerWindow = null;
    var appBigColorPickerTarget = "front";
    var appColorPicker = null;
    var appLineWidthPicker = null;
    var appBrushWidthPicker = null;
    var appPaintTools = null;
    var appLayersPanel = null;
    var appLayersContextMenu = null;
    var appLayersContextMenuSelectionHandler = null;
    var appStarGenerator = null;
    var appBrushDesigner2 = null;
    var appRetroBrushDesigner = null;
    var appRandomLinesDesigner = null;
    var appPatternsView = null;
    var appGradientPanel = null;
    var appLinesDesigner = null;
    var appEmojiPicker = null;
    var appImagesPicker = null;
    var appImagesPickerMenu = null;
    var appHarmonograph = null;
    var harmonographBrushCanvas = null;
    var appSvgExporter = null;
    var appBrightnessContrast = null;
    var appGlobalGoalsPicker = null;
    var DEFAULT_EMOJI_BRUSH = {
        unicode: "\uD83D\uDE00",
        name: "grinning face",
        size: 128
    };
    var DEFAULT_IMAGE_BRUSH = {
        dataUrl: null,
        width: 0,
        height: 0,
        size: 128,
        angle: 0,
        autoRotate: false,
        autoRotateSpeed: 1,
        flipVertical: false,
        flipHorizontal: false,
        grayscale: false,
        useRealSize: false,
        colorize: false,
        tintKeepShading: false,
        crazy: false,
        crazy2: false,
        crazyBrightness: 0,
        opacity: 100,
        outline: [],
        image: null
    };
    var DEFAULT_IMAGE_BRUSH_SCALE_SPEED = 2;
    var syncingLineWidthComponents = false;
    var documentCount = 0;
    var activePaintBoard = null;
    var VISIBLE_PAINT_TOOLS = [
        "PENCIL-TOOL",
        "STRAIGHT-LINE",
        "FILLED-RECTANGLES",
        "FILLED-OVALS",
        "STROKED-RECTANGLES",
        "STROKED-OVALS",
        "LASSO-SELECTION",
        "MAGIC-WAND",
        "PAINT-BUCKET",
        "PATTERN-BUCKET",
        "INK-DROPPER",
        "POINTER-TOOL",
        "GRADIENT",
        "OLD-BRUSH",
        "DESIGNED-BRUSH",
        "DESIGNED-BRUSH-2",
        "RANDOM-LINES",
        "STAR-GENERATOR",
        "HARMONOGRAPH",
        "EMOJI",
        "IMAGES",
        "CROP-BOARD",
        "TEXT",
        "REMOVE"
    ];

    function extend(target, source) {
        var key;

        for (key in source) {
            if (Object.prototype.hasOwnProperty.call(source, key)) {
                target[key] = source[key];
            }
        }

        return target;
    }

    function openEditor() {
        be = $.brushEditor({
            beforeClose: function() {
                global.renderBrushes();
            }
        });

        console.log("be:", be);
        openBrushEditorOutputsWindow();
    }

    function createDemoWindow(type) {
        demoWindowCount += 1;

        if (type === "fixed") {
            WindowsManager.create({
                id: "demo-fixed-window-" + demoWindowCount,
                title: "Fixed window " + demoWindowCount,
                x: 520,
                y: 80,
                width: 300,
                height: 180,
                fixed: true,
                content: "<p>This window is fixed. It cannot move or resize.</p>"
            });
            return;
        }

        if (type === "notResizable") {
            WindowsManager.create({
                id: "demo-not-resizable-window-" + demoWindowCount,
                title: "Movable not resizable " + demoWindowCount,
                x: 180,
                y: 260,
                width: 360,
                height: 220,
                resizable: false,
                content: "<p>This window moves from the top bar, but cannot resize.</p>"
            });
            return;
        }

        if (type === "paintBoard") {
            openPaintBoardWindow();
            return;
        }

        WindowsManager.create({
            id: "demo-resizable-window-" + demoWindowCount,
            title: "Resizable window " + demoWindowCount,
            x: 80,
            y: 80,
            width: 420,
            height: 260,
            content: "<p>This window can move, resize, minimize and close.</p>"
        });
    }

    function newDocument() {
        var existingWindow = WindowsManager.getWindowByWindowId("new-document");

        if (existingWindow) {
            WindowsManager.bringToFront(existingWindow);
            return;
        }

        global.AppClipboard.getNewDocumentInitialSize().then(function(size) {
            openNewDocumentDialog(size);
        });
    }

    function openNewDocumentDialog(size) {
        var existingWindow = WindowsManager.getWindowByWindowId("new-document");
        var dialogWidth = 775;
        var dialogHeight = 320;
        var dialogWindow;
        var dialog;

        if (existingWindow) {
            WindowsManager.bringToFront(existingWindow);
            return;
        }

        dialogWindow = ModalWindow({
            id: "new-document-window",
            windowId: "new-document",
            title: "New",
            width: dialogWidth,
            height: dialogHeight,
            className: "wm-window-new-document"
        });

        dialog = NewDocumentDialog({
            width: size.width,
            height: size.height,
            onCancel: function() {
                dialogWindow.close();
            },
            onOk: function(options) {
                dialogWindow.close();
                openPaintBoardWindow(options);
            }
        });

        dialogWindow.setContent(dialog.element);
    }

    function newDocument2() {
        var existingWindow = WindowsManager.getWindowByWindowId("new-document-2");

        if (existingWindow) {
            WindowsManager.bringToFront(existingWindow);
            return;
        }

        global.AppClipboard.getNewDocumentInitialSize().then(function(size) {
            openNewDocumentDialog2(size);
        });
    }

    function openNewDocumentDialog2(size) {
        var existingWindow = WindowsManager.getWindowByWindowId("new-document-2");
        var dialogWidth = 780;
        var dialogHeight = 625;
        var dialogWindow;
        var dialog;

        if (existingWindow) {
            WindowsManager.bringToFront(existingWindow);
            return;
        }

        dialogWindow = ModalWindow({
            id: "new-document-2-window",
            windowId: "new-document-2",
            title: "New Document",
            width: dialogWidth,
            height: dialogHeight,
            className: "wm-window-new-document-2"
        });

        dialog = NewDocumentDialog2({
            width: size.width,
            height: size.height,
            onCancel: function() {
                dialogWindow.close();
            },
            onOk: function(options) {
                dialogWindow.close();
                openPaintBoardWindow(options);
            }
        });

        dialogWindow.setContent(dialog.element);
    }

    function openMultiPaste() {
        var existingWindow = WindowsManager.getWindowByWindowId("multi-paste");
        var dialogWindow;
        var multiPasteComponent;

        if (existingWindow) {
            WindowsManager.bringToFront(existingWindow);
            return existingWindow;
        }

        dialogWindow = ModalWindow({
            id: "multi-paste-window",
            windowId: "multi-paste",
            title: "Multi Paste",
            width: Math.max(320, Math.min(670, global.innerWidth - 40)),
            height: Math.max(300, Math.min(325, global.innerHeight - 40)),
            className: "wm-window-multi-paste",
            beforeClose: function() {
                if (multiPasteComponent) {
                    multiPasteComponent.destroy();
                    multiPasteComponent = null;
                }
                return true;
            }
        });

        if (!dialogWindow) {
            return null;
        }

        multiPasteComponent = MultiPaste({
            entries: global.AppClipboard.getCopyHistory(),
            onCancel: function() {
                dialogWindow.close();
            },
            onPaste: function(entry) {
                var targetBoard = getActivePaintBoard();

                if (!targetBoard) {
                    return;
                }

                global.AppClipboard.pasteCopyHistoryEntry(targetBoard, entry.id).then(function(pasted) {
                    if (pasted) {
                        dialogWindow.close();
                    }
                }).catch(function(error) {
                    console.log("Multi Paste failed:", error);
                });
            }
        });
        dialogWindow.setContent(multiPasteComponent.element);
        return dialogWindow;
    }

    function openResizeImageWindow() {
        var existingWindow = WindowsManager.getWindowByWindowId("resize-image");
        var targetBoard = getActivePaintBoard();
        var dialogWindow;
        var dialog;
        var initialWidth = targetBoard && targetBoard.canvas ? targetBoard.canvas.width : 800;
        var initialHeight = targetBoard && targetBoard.canvas ? targetBoard.canvas.height : 600;

        if (existingWindow) {
            WindowsManager.bringToFront(existingWindow);
            return existingWindow;
        }

        dialogWindow = ModalWindow({
            id: "resize-image-window",
            windowId: "resize-image",
            title: "Image Size",
            width: Math.max(560, Math.min(650, global.innerWidth - 40)),
            height: Math.max(470, Math.min(560, global.innerHeight - 40)),
            className: "wm-window-resize-image",
            beforeClose: function() {
                if (dialog) {
                    dialog.destroy();
                    dialog = null;
                }
                return true;
            }
        });

        if (!dialogWindow) {
            return null;
        }

        dialog = ResizeImage({
            width: initialWidth,
            height: initialHeight,
            onCancel: function() {
                dialogWindow.close();
            },
            onOk: function(options) {
                var board = getActivePaintBoard();

                if (board && typeof board.resizeTo === "function") {
                    board.resizeTo(options.width, options.height, {
                        resample: options.interpolationId || options.interpolation
                    });
                    refreshLayersPanel(board);
                    updatePaintBoardWindowTitle(board);
                }
                dialogWindow.close();
            }
        });

        dialogWindow.setContent(dialog.element);
        return dialogWindow;
    }

    function openBrightnessContrastWindow() {
        var existingWindow = WindowsManager.getWindowByWindowId("brightness-contrast");
        var targetBoard = getActivePaintBoard();
        var dialogWindow;
        var sourceSnapshot;
        var hasPreview = false;
        var hasChanges = false;
        var accepted = false;

        if (existingWindow) {
            WindowsManager.bringToFront(existingWindow);
            return existingWindow;
        }

        if (!targetBoard || !targetBoard.canvas || !targetBoard.context) {
            notifyMessage("Open a paint board first.", "error");
            return null;
        }

        sourceSnapshot = captureActiveLayerSnapshot(targetBoard);
        if (!sourceSnapshot) {
            notifyMessage("Unable to read the active layer.", "error");
            return null;
        }

        dialogWindow = ModalWindow({
            id: "brightness-contrast-window",
            windowId: "brightness-contrast",
            title: "Brightness/Contrast",
            width: 340,
            height: 150,
            className: "wm-window-brightness-contrast",
            movable: true,
            overlayOpacity: 0,
            beforeClose: function() {
                if (!accepted && hasPreview) {
                    restoreActiveLayerSnapshot(targetBoard, sourceSnapshot);
                    refreshLayersPanel(targetBoard);
                }
                if (appBrightnessContrast) {
                    appBrightnessContrast.destroy();
                    appBrightnessContrast = null;
                }
                return true;
            }
        });

        if (!dialogWindow) {
            return null;
        }

        appBrightnessContrast = BrightnessContrastDialog({
            brightness: 0,
            contrast: 0,
            preview: true,
            useLegacy: true,
            onChange: function(options) {
                if (options.preview) {
                    applyBrightnessContrastPreview(targetBoard, sourceSnapshot, options);
                    hasPreview = true;
                    hasChanges = hasChanges || options.brightness !== 0 || options.contrast !== 0;
                    return;
                }

                if (hasPreview) {
                    restoreActiveLayerSnapshot(targetBoard, sourceSnapshot);
                    refreshLayersPanel(targetBoard);
                    hasPreview = false;
                }
            },
            onCancel: function() {
                restoreActiveLayerSnapshot(targetBoard, sourceSnapshot);
                refreshLayersPanel(targetBoard);
                dialogWindow.close();
            },
            onOk: function(options) {
                if (!options.preview) {
                    applyBrightnessContrastPreview(targetBoard, sourceSnapshot, options);
                }
                hasChanges = hasChanges || options.brightness !== 0 || options.contrast !== 0;
                if (hasChanges) {
                    storeActiveLayerUndoSnapshot(targetBoard, sourceSnapshot);
                    refreshLayersPanel(targetBoard);
                }
                accepted = true;
                dialogWindow.close();
            }
        });

        dialogWindow.setContent(appBrightnessContrast.element);
        return dialogWindow;
    }

    function openPaintBoardWindow(options) {
        var config = options || {};
        var paintBoardWidth = config.width || 800;
        var paintBoardHeight = config.height || 600;
        var windowX = 244;
        var windowY = 105;
        var windowFrameWidth = 18;
        var windowFrameHeight = 66;
        var boardRulesSize = 24;
        var availableWindowSize = WindowsManager.getAvailableWindowSize({
            x: windowX,
            y: windowY
        });
        var desiredWindowWidth = paintBoardWidth + boardRulesSize + windowFrameWidth;
        var desiredWindowHeight = paintBoardHeight + boardRulesSize + windowFrameHeight;
        var paintBoardWindowWidth = Math.min(desiredWindowWidth, availableWindowSize.w || desiredWindowWidth);
        var paintBoardWindowHeight = Math.min(desiredWindowHeight, availableWindowSize.h || desiredWindowHeight);
        var windowIndex = documentCount + 1;
        var paintBoard;
        var rules;
        var paintBoardWindow = WindowsManager.create({
            id: "demo-paint-board-window-" + windowIndex,
            title: "Paint Board " + windowIndex,
            windowGroupName: "paint-boards",
            maxGroupItems: 5,
            x: windowX,
            y: windowY,
            width: paintBoardWindowWidth,
            height: paintBoardWindowHeight,
            resizable: true,
            maximizable: true,
            topBarGradient: {
                a: "#123477",
                b: "#9bc8ef",
                orientation: "horizontal"
            },
            toolsRow: true,
            toolsFooter: true,
            scrollbars: true,
            contentId: "demo-paint-board-window-content-" + windowIndex,
            onResize: function() {
                updatePaintBoardZoomLayout(paintBoard);
            },
            beforeClose: function(currentWindow) {
                return confirmPaintBoardClose(paintBoard, currentWindow);
            }
        });

        if (!paintBoardWindow) {
            return null;
        }

        paintBoardWindow.element.className += " wm-window-paint-board";
        documentCount += 1;

        rules = BoardRules({
            id: "demo-paint-board-rules-" + windowIndex,
            containerId: paintBoardWindow.contentId,
            width: paintBoardWidth,
            height: paintBoardHeight,
            ruleSize: boardRulesSize,
            units: config.units || "px"
        });

        paintBoard = PaintBoard({
            id: "demo-paint-board-" + windowIndex,
            containerId: paintBoardWindow.contentId,
            width: paintBoardWidth,
            height: paintBoardHeight,
            backgroundColor: config.backgroundColor || "#ffffff",
            useLayers: true
        });
        paintBoard.rules = rules;
        rules.setBoardElement(paintBoard.element);
        paintBoard.window = paintBoardWindow;
        paintBoardWindow.element._paintBoard = paintBoard;
        paintBoardWindow.baseTitle = paintBoardWindow.title;
        setActivePaintBoard(paintBoard);
        initPaintBoardToolbar(paintBoard);
        paintBoardWindow.resizeTo(paintBoardWindowWidth, paintBoardWindowHeight);
        setActiveZoomBoard(paintBoard);
        updatePaintBoardWindowTitle(paintBoard);

        paintBoardWindow.element.addEventListener(
            typeof global.PointerEvent === "function" ? "pointerdown" : "mousedown",
            function() {
                setActivePaintBoard(paintBoard);
                setActiveZoomBoard(paintBoard);
                updatePaintBoardWindowTitle(paintBoard);
            }
        );

        return paintBoardWindow;
    }

    function updatePaintBoardZoomLayout(paintBoard) {
        if (!paintBoard || !paintBoard.element || !global.Zoom || !global.Zoom.updateBoardLayout) {
            return;
        }

        global.Zoom.updateBoardLayout(paintBoard.element);
    }

    function initPaintBoardToolbar(paintBoard) {
        var toolbar;
        var undoButton;
        var zoomOptions = [
            { label: "50%", zoom: 0.5 },
            { label: "Actual Size", zoom: 1, title: "100%" },
            { label: "200%", zoom: 2 },
            { label: "400%", zoom: 4 }
        ];

        if (!paintBoard || !paintBoard.window || !paintBoard.window.toolsRowElement) {
            return;
        }

        toolbar = document.createElement("div");
        toolbar.className = "wm-toolbar";

        undoButton = document.createElement("button");
        undoButton.type = "button";
        undoButton.className = "wm-toolbar-btn";
        undoButton.textContent = "Undo";
        undoButton.title = "Undo";
        undoButton.disabled = !paintBoard.canUndo || !paintBoard.canUndo();
        undoButton.addEventListener("click", function() {
            setActivePaintBoard(paintBoard);
            setActiveZoomBoard(paintBoard);

            if (paintBoard.undo && paintBoard.undo()) {
                updatePaintBoardToolbarState(paintBoard);
            }
        });
        toolbar.appendChild(undoButton);

        zoomOptions.forEach(function(option) {
            var button = document.createElement("button");

            button.type = "button";
            button.className = "wm-toolbar-btn";
            button.textContent = option.label;
            button.title = option.title || option.label;
            button.addEventListener("click", function() {
                setActivePaintBoard(paintBoard);
                setActiveZoomBoard(paintBoard);

                if (global.Zoom && global.Zoom.setBoardZoom) {
                    global.Zoom.setBoardZoom(paintBoard.element, option.zoom);
                }
            });

            toolbar.appendChild(button);
        });

        paintBoard.window.toolsRowElement.innerHTML = "";
        paintBoard.window.toolsRowElement.appendChild(toolbar);
        paintBoard.undoButton = undoButton;
        updatePaintBoardToolbarState(paintBoard);
    }

    function updatePaintBoardToolbarState(paintBoard) {
        if (!paintBoard) {
            return;
        }

        if (paintBoard.undoButton) {
            paintBoard.undoButton.disabled = !paintBoard.canUndo || !paintBoard.canUndo();
        }

    }

    function setActiveZoomBoard(paintBoard) {
        if (global.Zoom && global.Zoom.setActiveBoard) {
            global.Zoom.setActiveBoard(paintBoard.element);
        }
    }

    function setActivePaintBoard(paintBoard) {
        if (activePaintBoard === paintBoard) {
            updatePaintBoardWindowActivity();
            return;
        }

        activePaintBoard = paintBoard;
        updatePaintBoardWindowActivity();
        syncLayersPanelBoardSize(paintBoard);
        syncLayersPanelLayers(paintBoard);
        syncLayersPanelWindowTitle(paintBoard);
        notifyActivePaintBoardChange(paintBoard);
    }

    function updatePaintBoardWindowActivity() {
        var paintBoardWindows = document.querySelectorAll(".wm-window-paint-board");
        var activeWindowElement = activePaintBoard &&
            activePaintBoard.window &&
            activePaintBoard.window.element;
        var index;
        var windowElement;
        var isActive;

        for (index = 0; index < paintBoardWindows.length; index += 1) {
            windowElement = paintBoardWindows[index];
            isActive = windowElement === activeWindowElement;
            windowElement.classList.toggle(
                "wm-window-paint-board-inactive",
                !isActive
            );
            windowElement.setAttribute(
                "data-paint-board-active",
                isActive ? "true" : "false"
            );
        }
    }

    function syncLayersPanelBoardSize(paintBoard) {
        var width;
        var height;

        if (!paintBoard || !appLayersPanel) {
            return;
        }

        width = paintBoard.canvas ? paintBoard.canvas.width : paintBoard.width;
        height = paintBoard.canvas ? paintBoard.canvas.height : paintBoard.height;

        if (appLayersPanel.setThumbnailSourceSize) {
            appLayersPanel.setThumbnailSourceSize(width, height);
            return;
        }

        if (appLayersPanel.setBoardSize) {
            appLayersPanel.setBoardSize(width, height);
        }
    }

    function syncLayersPanelLayers(paintBoard) {
        var layers;

        if (!appLayersPanel || !appLayersPanel.setLayers) {
            return;
        }

        if (!paintBoard || !paintBoard.getLayers) {
            appLayersPanel.setLayers([]);
            updateLayersPanelFooterState(appLayersPanel);
            return;
        }

        layers = paintBoard.getLayers();
        appLayersPanel.setLayers(layers, paintBoard.activeNodeId || null);
        updateLayersPanelFooterState(appLayersPanel);
        layers.forEach(function(layer) {
            if (layer.layerType === "folder") {
                return;
            }
            updateLayersPanelThumbnail(paintBoard, layer.id);
            if (layer.mask) {
                updateLayersPanelThumbnail(paintBoard, layer.id, "mask");
            }
        });
    }

    function refreshLayersPanel(paintBoard) {
        var targetBoard = paintBoard || activePaintBoard;

        syncLayersPanelBoardSize(targetBoard);
        syncLayersPanelLayers(targetBoard);
        syncLayersPanelWindowTitle(targetBoard);
    }

    function resizeLayersPanelThumbnailsTo(maxSize) {
        if (!appLayersPanel || !appLayersPanel.resizeThumbnailsTo) {
            return false;
        }

        return appLayersPanel.resizeThumbnailsTo(maxSize);
    }

    function updateLayersPanelThumbnail(paintBoard, layerId, paintTarget) {
        var layerElement;
        var canvas;
        var target = paintTarget === "mask" ? "mask" : "board";

        if (!paintBoard ||
            paintBoard !== activePaintBoard ||
            !appLayersPanel ||
            !appLayersPanel.updateThumbnail ||
            !layerId) {
            return false;
        }

        if (target === "mask" &&
            paintBoard.getLayerMaskCanvas) {
            canvas = paintBoard.getLayerMaskCanvas(layerId);
        } else {
            layerElement = paintBoard.layersElement &&
                paintBoard.layersElement.querySelector('[data-layer="' + layerId + '"]');
            canvas = layerElement && layerElement.querySelector('[data-paint-target="board"]');
        }

        if (!canvas) {
            return false;
        }

        return appLayersPanel.updateThumbnail(layerId, canvas, target);
    }

    function syncLayersPanelWindowTitle(paintBoard) {
        var layersWindow = WindowsManager.getWindowByWindowId("layers-panel");
        var titleElement;
        var contextElement;
        var paintBoardTitle;

        if (!layersWindow || !layersWindow.element) {
            return;
        }

        paintBoardTitle = paintBoard && paintBoard.window ?
            (paintBoard.window.baseTitle || paintBoard.window.title) :
            "";
        layersWindow.setTitle(
            paintBoardTitle ? "Layers (" + paintBoardTitle + ")" : "Layers"
        );

        titleElement = layersWindow.element.querySelector(".wm-title");
        if (!titleElement || !paintBoardTitle) {
            return;
        }

        titleElement.textContent = "Layers ";
        contextElement = document.createElement("span");
        contextElement.className = "wm-title-context";
        contextElement.textContent = "(" + paintBoardTitle + ")";
        titleElement.appendChild(contextElement);
    }

    function notifyActivePaintBoardChange(paintBoard) {
        var event;
        var detail = {
            paintBoard: paintBoard
        };

        if (typeof global.CustomEvent === "function") {
            event = new global.CustomEvent("paint-board-active-change", {
                detail: detail
            });
        } else {
            event = document.createEvent("CustomEvent");
            event.initCustomEvent("paint-board-active-change", false, false, detail);
        }

        global.dispatchEvent(event);
    }

    function updatePaintBoardWindowTitle(paintBoard) {
        var zoom = 1;
        var title;

        if (!paintBoard || !paintBoard.window) {
            return;
        }

        if (paintBoard.element && paintBoard.element.getAttribute("data-zoom")) {
            zoom = parseFloat(paintBoard.element.getAttribute("data-zoom"));
        }

        if (isNaN(zoom)) {
            zoom = 1;
        }

        title = paintBoard.window.baseTitle + " - " + paintBoard.width + "x" + paintBoard.height + " - " + Math.round(zoom * 100) + "%";
        paintBoard.window.setTitle(title);
    }

    function confirmPaintBoardClose(paintBoard, paintBoardWindow) {
        if (!paintBoardWindow || paintBoardWindow.closeConfirmed) {
            clearActivePaintBoard(paintBoard);
            return true;
        }

        if (typeof global.ajsrConfirm !== "function") {
            return true;
        }

        global.ajsrConfirm({
            title: "Close Paint Board",
            message: "Discard this Paint Board? All unsaved data will be lost.",
            okButton: "Discard",
            cancelButton: "Cancel",
            btnFocus: 0,
            style: "z-index: 300001;",
            bgStyle: "z-index: 300000;",
            afterShow: function() {
                disableConfirmBackdropAction();
            },
            onConfirm: function() {
                closePaintBoardAfterConfirmation(paintBoard, paintBoardWindow);
            }
        });

        return false;
    }

    function disableConfirmBackdropAction() {
        var backdrop = document.getElementsByClassName("ajsrConfirm-back-bg")[0];

        if (!backdrop) {
            return;
        }

        backdrop.addEventListener("click", function(event) {
            event.preventDefault();
            event.stopImmediatePropagation();
        }, true);
    }

    function closePaintBoardAfterConfirmation(paintBoard, paintBoardWindow) {
        paintBoardWindow.closeConfirmed = true;
        clearActivePaintBoard(paintBoard);
        paintBoardWindow.close();
    }

    function clearActivePaintBoard(paintBoard) {
        if (activePaintBoard === paintBoard) {
            setActivePaintBoard(null);
        }
    }

    function openBrushDesignerInWindow() {
        var existingWindow = WindowsManager.getWindowByWindowId("brush-designer");

        if (existingWindow) {
            WindowsManager.bringToFront(existingWindow);
            return;
        }

        var brushDesignerWidth = 660;
        var brushDesignerHeight = 700;
        var windowFrameWidth = 16;
        var windowFrameHeight = 66;
        var outerWidth = brushDesignerWidth + windowFrameWidth;
        var outerHeight = brushDesignerHeight + windowFrameHeight;
        var x = Math.max(0, Math.round((global.innerWidth - outerWidth) / 2));
        var y = Math.max(0, Math.round((global.innerHeight - outerHeight) / 2));
        var bdWindow = WindowsManager.create({
            id: "brush-designer-window",
            windowId: "brush-designer",
            title: "Brush Designer",
            x: x,
            y: y,
            width: outerWidth,
            height: outerHeight,
            resizable: false,
            minimizable: false,
            scrollBarX: false,
            scrollBarY: false,
            contentId: "brush-designer-window-content"
        });

        be = $.brushEditor({
            showCloseButton: false,
            beforeClose: function() {
                global.renderBrushes();
                WindowsManager.closeWindow("brush-designer-window");
            }
        });

        $(".be-back-bg").remove();
        $("#window-brush-editor").appendTo(bdWindow.contentElement);
        openBrushEditorOutputsWindow();
    }

    function openBrushDesigner2InWindow() {
        var existingWindow = WindowsManager.getWindowByWindowId("brush-designer-2");

        if (existingWindow) {
            WindowsManager.bringToFront(existingWindow);
            return appBrushDesigner2;
        }

        var brushDesignerWidth = 380;
        var brushDesignerHeight = 475;
        var windowFrameWidth = 0;
        var windowFrameHeight = 0;
        var outerWidth = brushDesignerWidth + windowFrameWidth;
        var outerHeight = brushDesignerHeight + windowFrameHeight;
        var x = Math.max(0, Math.round((global.innerWidth - outerWidth) / 2));
        var y = Math.max(0, Math.round((global.innerHeight - outerHeight) / 2));
        var bdWindow = WindowsManager.create({
            id: "brush-designer-2-window",
            windowId: "brush-designer-2",
            title: "",
            type: "TOOL",
            x: x,
            y: y,
            width: outerWidth,
            height: outerHeight,
            resizable: false,
            minimizable: false,
            scrollBarX: false,
            scrollBarY: false,
            transparentFrame: true,
            cornerRadius: 4,
            boxShadow: "rgba(0, 0, 0, 0.5) 2px 2px 5px 0px",
            contentId: "brush-designer-2-window-content"
        });

        bdWindow.element.className += " wm-window-brush-designer-2";

        appBrushDesigner2 = global.createBrushDesignerV2(bdWindow.contentElement, {
            algorithm: "C",
            onChange: function(brush, designer) {
                global.App.memory.currentBrushDesigner2 = brush;
                global.App.memory.currentDesignedBrush2 = designer.createBrushCanvas();
            }
        });

        return appBrushDesigner2;
    }

    function openRetroBrushDesignerWindow() {
        var existingWindow = WindowsManager.getWindowByWindowId("retro-brush-designer");

        if (existingWindow) {
            WindowsManager.bringToFront(existingWindow);
            return appRetroBrushDesigner;
        }

        var designerWidth = 216;
        var designerHeight = 340;
        var windowFrameWidth = 16;
        var windowFrameHeight = 36;
        var outerWidth = designerWidth + windowFrameWidth;
        var outerHeight = designerHeight + windowFrameHeight;
        var brush = global.App.memory.currentRetroBrush || {};
        var designerWindow = WindowsManager.create({
            id: "retro-brush-designer-window",
            windowId: "retro-brush-designer",
            title: "Retro Brush",
            type: "TOOL",
            x: 20,
            y: 385,
            width: outerWidth,
            height: outerHeight,
            resizable: false,
            minimizable: false,
            scrollBarX: false,
            scrollBarY: false,
            topBarGradient: {
                a: "#00c7e8",
                b: "#2458c7",
                orientation: "horizontal"
            },
            contentId: "retro-brush-designer-window-content"
        });

        appRetroBrushDesigner = global.createRetroBrushDesigner(designerWindow.contentElement, {
            size: brush.size,
            pointSpacing: brush.pointSpacing,
            pointSize: brush.pointSize,
            onChange: function(retroBrush) {
                global.App.memory.currentRetroBrush = retroBrush;
            }
        });

        designerWindow.scaleToContent(appRetroBrushDesigner.options.width, appRetroBrushDesigner.options.height);

        return appRetroBrushDesigner;
    }

    function openRandomLinesDesignerWindow() {
        var existingWindow = WindowsManager.getWindowByWindowId("random-lines-designer");
        var designerWidth;
        var designerHeight;
        var windowFrameWidth;
        var windowFrameHeight;
        var brush;
        var designerWindow;

        if (existingWindow) {
            WindowsManager.bringToFront(existingWindow);
            return appRandomLinesDesigner;
        }

        designerWidth = 200;
        designerHeight = 396;
        windowFrameWidth = 16;
        windowFrameHeight = 36;
        brush = global.App.memory.currentRandomLinesBrush || {};
        designerWindow = WindowsManager.create({
            id: "random-lines-designer-window",
            windowId: "random-lines-designer",
            title: "Random Lines",
            type: "TOOL",
            x: 20,
            y: 385,
            width: designerWidth + windowFrameWidth,
            height: designerHeight + windowFrameHeight,
            resizable: false,
            minimizable: false,
            scrollBarX: false,
            scrollBarY: false,
            topBarGradient: {
                a: "#7c3aed",
                b: "#5b21b6",
                orientation: "horizontal"
            },
            contentId: "random-lines-designer-window-content"
        });

        appRandomLinesDesigner = global.createRandomLinesDesigner(designerWindow.contentElement, {
            brushWidth: brush.brushWidth,
            lineWidth: brush.lineWidth,
            density: brush.density,
            antialiasing: brush.antialiasing,
            colorMode: brush.colorMode,
            strokeMode: brush.strokeMode,
            onChange: function(randomLinesBrush) {
                global.App.memory.currentRandomLinesBrush = randomLinesBrush;
            }
        });

        designerWindow.scaleToContent(appRandomLinesDesigner.options.width, appRandomLinesDesigner.options.height);

        return appRandomLinesDesigner;
    }

    function openPatternsViewWindow() {
        var existingWindow = WindowsManager.getWindowByWindowId("patterns-view");
        var viewWidth = 368;
        var viewHeight = 376;
        var windowFrameWidth = 16;
        var windowFrameHeight = 66;
        var patternsWindow;

        if (existingWindow) {
            WindowsManager.bringToFront(existingWindow);
            return appPatternsView;
        }

        patternsWindow = WindowsManager.create({
            id: "patterns-view-window",
            windowId: "patterns-view",
            title: "Patterns",
            type: "TOOL",
            x: 260,
            y: 590,
            width: viewWidth + windowFrameWidth,
            height: viewHeight + windowFrameHeight,
            resizable: false,
            toolsRow: true,
            scrollBarX: false,
            scrollBarY: false,
            contentId: "patterns-view-window-content"
        });

        appPatternsView = PatternsView({
            id: "app-patterns-view",
            containerId: patternsWindow.contentId,
            columns: 9,
            activePatternId: global.App.memory.currentPattern && global.App.memory.currentPattern.id,
            onSelect: function(pattern) {
                global.App.memory.currentPattern = pattern;
            }
        });

        initPatternsToolbar(patternsWindow, appPatternsView);
        patternsWindow.scaleToContent(appPatternsView.getWidth(), appPatternsView.getHeight());

        return appPatternsView;
    }

    function initPatternsToolbar(patternsWindow, patternsView) {
        var toolbar;
        var select;
        var useFrontColorLabel;
        var useFrontColorInput;
        var collections;

        if (!patternsWindow || !patternsWindow.toolsRowElement || !patternsView || !patternsView.getCollections) {
            return;
        }

        toolbar = document.createElement("div");
        toolbar.className = "wm-toolbar";
        select = document.createElement("select");
        select.className = "wm-toolbar-select";
        collections = patternsView.getCollections();

        collections.forEach(function(collection) {
            var option = document.createElement("option");

            option.value = collection.id;
            option.textContent = collection.collectionName || collection.name || collection.id;
            select.appendChild(option);
        });

        select.value = patternsView.options.collectionId;
        select.addEventListener("change", function() {
            patternsView.setCollection(select.value);
            patternsWindow.scaleToContent(patternsView.getWidth(), patternsView.getHeight());
        });

        useFrontColorLabel = document.createElement("label");
        useFrontColorLabel.className = "wm-toolbar-check";
        useFrontColorInput = document.createElement("input");
        useFrontColorInput.type = "checkbox";
        useFrontColorInput.checked = !!global.App.memory.currentPatternUseFrontColor;
        useFrontColorInput.addEventListener("change", function() {
            global.App.memory.currentPatternUseFrontColor = useFrontColorInput.checked;
        });

        useFrontColorLabel.appendChild(useFrontColorInput);
        useFrontColorLabel.appendChild(document.createTextNode("Use front color"));

        toolbar.appendChild(select);
        toolbar.appendChild(useFrontColorLabel);
        patternsWindow.toolsRowElement.innerHTML = "";
        patternsWindow.toolsRowElement.appendChild(toolbar);
    }

    function openGradientPanelWindow() {
        var existingWindow = WindowsManager.getWindowByWindowId("gradient-panel");
        var panelWidth = 236;
        var panelHeight = 292;
        var windowFrameWidth = 16;
        var windowFrameHeight = 36;
        var gradientWindow;

        if (existingWindow) {
            WindowsManager.bringToFront(existingWindow);
            return appGradientPanel;
        }

        gradientWindow = WindowsManager.create({
            id: "gradient-panel-window",
            windowId: "gradient-panel",
            title: "Gradient Panel",
            type: "TOOL",
            x: 260,
            y: 390,
            width: panelWidth + windowFrameWidth,
            height: panelHeight + windowFrameHeight,
            resizable: false,
            scrollBarX: false,
            scrollBarY: false,
            contentId: "gradient-panel-window-content"
        });

        appGradientPanel = GradientPanel({
            id: "app-gradient-panel",
            containerId: gradientWindow.contentId,
            type: (global.App.memory.currentGradient && global.App.memory.currentGradient.type) || "linear",
            bounded: !!(global.App.memory.currentGradient && global.App.memory.currentGradient.bounded),
            retro: !!(global.App.memory.currentGradient && global.App.memory.currentGradient.retro),
            ditheringMethod: (global.App.memory.currentGradient && global.App.memory.currentGradient.ditheringMethod) || "ordered-bayer-8x8",
            ditheringOptions: global.App.memory.currentGradient && global.App.memory.currentGradient.ditheringOptions,
            fromColor: "#000000",
            toColor: "#ffffff",
            onChange: function(gradient) {
                global.App.memory.currentGradient = gradient;
            }
        });
        global.App.memory.currentGradient = appGradientPanel.getGradient();

        gradientWindow.scaleToContent(appGradientPanel.getWidth(), appGradientPanel.getHeight());

        return appGradientPanel;
    }

    function openBrushEditorOutputsWindow(options) {
        var config = options || {};
        var existingWindow = WindowsManager.getWindowByWindowId("brush-editor-outputs");
        var outputsWidth = 200;
        var outputsHeight = 700;
        var windowFrameWidth = 16;
        var windowFrameHeight = 36;
        var outerWidth = outputsWidth + windowFrameWidth;
        var outerHeight = outputsHeight + windowFrameHeight;
        var x = Math.max(0, global.innerWidth - outerWidth - 20);
        var y = 92;
        var outputsWindow;

        if (existingWindow) {
            WindowsManager.bringToFront(existingWindow);
            if (config.selectFirstIfNone && global.brushEditorOutputs && typeof global.brushEditorOutputs.selectFirstIfNone === "function") {
                global.brushEditorOutputs.selectFirstIfNone();
            }
            return existingWindow;
        }

        outputsWindow = WindowsManager.create({
            id: "brush-editor-outputs-window",
            windowId: "brush-editor-outputs",
            title: "Brush Outputs",
            type: "TOOL",
            x: x,
            y: y,
            width: outerWidth,
            height: outerHeight,
            minWidth: windowFrameWidth + 100,
            minHeight: windowFrameHeight + 100,
            resizable: true,
            resizeContentStep: 100,
            toolsRow: true,
            contentCentered: false,
            topBarGradient: {
                a: "#2563eb",
                b: "#14b8a6",
                orientation: "vertical"
            },
            scrollBarX: false,
            scrollBarY: true,
            contentId: "brush-editor-outputs-window-content"
        });

        global.BrushEditorOutputs({
            containerId: outputsWindow.contentId,
            toolbarElement: outputsWindow.toolsRowElement,
            selectFirstOnReady: !!config.selectFirstIfNone,
            shouldSelectFirst: function() {
                return !(global.App && global.App.memory && global.App.memory.currentDesignedBrush);
            },
            onSizeChange: function(size) {
                outputsWindow.scaleToContent(outputsWindow.contentElement.clientWidth, size.height);
            },
            onCreateBrush: function() {
                openBrushDesignerInWindow();
            },
            onSelect: function(image) {
                global.App.memory.currentDesignedBrush = image;

                if (global.PaintTools) {
                    global.PaintTools.use("DESIGNED-BRUSH");
                }
            }
        });
    }

    function openCrazyColorPickerWindow() {
        var existingWindow = WindowsManager.getWindowByWindowId("crazy-color-picker");

        if (existingWindow) {
            WindowsManager.bringToFront(existingWindow);
            return appColorPicker;
        }

        var pickerWidth = 360;
        var pickerHeight = 220;
        var windowFrameWidth = 16;
        var windowFrameHeight = 36;
        var pickerWindow = WindowsManager.create({
            id: "crazy-color-picker-window",
            windowId: "crazy-color-picker",
            title: "Crazy Color Picker",
            type: "TOOL",
            x: Math.max(0, global.innerWidth - 286),
            y: 468,
            width: pickerWidth + windowFrameWidth,
            height: pickerHeight + windowFrameHeight,
            minWidth: 120,
            //minHeight: 120,
            resizable: true,
            cornerRadius: 100,
            topBarGradient: {
                a: "#2563eb",
                b: "#14b8a6",
                orientation: "horizontal"
            },
            scrollBarX: false,
            scrollBarY: false,
            contentId: "crazy-color-picker-window-content",
            onResize: function(width, height) {
                if (appColorPicker && appColorPicker.resizeTo) {
                    appColorPicker.resizeTo(width, height);
                }
            },
            onResizeEnd: function(width, height, currentWindow) {
                var size;

                if (appColorPicker && appColorPicker.getSize) {
                    size = appColorPicker.getSize();
                    currentWindow.scaleToContent(size.width, size.height);
                }
            }
        });

        appColorPicker = CrazyColorPicker({
            id: "app-crazy-color-picker",
            containerId: pickerWindow.contentId,
            columns: 15,
            rows: 10,
            colorGap: 0,
            activeColor: global.App.memory.currentColor,
            padding: {
                top: 10,
                right: 2,
                bottom: 2,
                left: 2
            },
            resizePolicy: "EXPAND",
            onColorSelected: function(color) {
                setActiveColor(color);
            },
            color: {
                defaultWidth: 17,
                defaultHeight: 17
            }
        });

        pickerWindow.scaleToContent(appColorPicker.getWidth(), appColorPicker.getHeight());

        return appColorPicker;
    }

    function openBigColorPickerWindow(initialColor, target) {
        var existingWindow = WindowsManager.getWindowByWindowId("big-color-picker");
        var openingColor = initialColor || global.App.memory.currentColor;

        appBigColorPickerTarget = (target === "background" || target === "fill") ? target : "front";

        if (existingWindow) {
            if (appBigColorPicker && appBigColorPicker.setActiveColor) {
                appBigColorPicker.setActiveColor(openingColor);
            }
            WindowsManager.bringToFront(existingWindow);
            return appBigColorPicker;
        }

        var pickerWidth = 488;
        var pickerHeight = 338;
        var windowFrameWidth = 16;
        var windowFrameHeight = 36;
        var pickerWindow = WindowsManager.create({
            id: "big-color-picker-window",
            windowId: "big-color-picker",
            title: "Big Color Picker",
            type: "TOOL",
            x: 260,
            y: 40,
            width: pickerWidth + windowFrameWidth,
            height: pickerHeight + windowFrameHeight,
            minWidth: 420,
            minHeight: 350,
            resizable: true,
            scrollBarX: false,
            scrollBarY: false,
            contentId: "big-color-picker-window-content",
            beforeClose: function() {
                appBigColorPickerWindow = null;
                appBigColorPickerTarget = "front";
                if (appBigColorPicker) {
                    appBigColorPicker.destroy();
                    appBigColorPicker = null;
                }
                return true;
            }
        });
        appBigColorPickerWindow = pickerWindow;

        appBigColorPicker = BigColorPicker({
            id: "app-big-color-picker",
            containerId: pickerWindow.contentId,
            width: pickerWidth,
            height: pickerHeight,
            activeColor: openingColor,
            onApply: function(color) {
                applyBigColorPickerColor(color);
                if (appBigColorPickerWindow) {
                    appBigColorPickerWindow.close();
                }
            },
            onCancel: function() {
                if (appBigColorPickerWindow) {
                    appBigColorPickerWindow.close();
                }
            }
        });

        pickerWindow.scaleToContent(appBigColorPicker.getWidth(), appBigColorPicker.getHeight());

        return appBigColorPicker;
    }

    function applyBigColorPickerColor(color) {
        if (appBigColorPickerTarget === "background") {
            if (global.ForegroundBackgroundColorsApi &&
                global.ForegroundBackgroundColorsApi.setBackgroundColor) {
                global.ForegroundBackgroundColorsApi.setBackgroundColor(color);
            }
            return;
        }

        if (appBigColorPickerTarget === "fill") {
            if (typeof global.fillActiveLayerOrSelectionWithColor === "function") {
                global.fillActiveLayerOrSelectionWithColor(color);
            }
            return;
        }

        setActiveColor(color);
    }

    function openSimpleLineWidthPickerWindow() {
        var existingWindow = WindowsManager.getWindowByWindowId("simple-line-width-picker");

        if (existingWindow) {
            WindowsManager.bringToFront(existingWindow);
            return appLineWidthPicker;
        }

        var pickerWidth = 120;
        var pickerHeight = 360;
        var windowFrameWidth = 16;
        var windowFrameHeight = 36;
        var pickerWindow = WindowsManager.create({
            id: "simple-line-width-picker-window",
            windowId: "simple-line-width-picker",
            title: "Line Width",
            type: "TOOL",
            x: 5,
            y: 92,
            width: pickerWidth + windowFrameWidth,
            height: pickerHeight + windowFrameHeight,
            minWidth: 90,
            minimizable: false,
            resizable: false,
            scrollBarX: false,
            scrollBarY: false,
            contentId: "simple-line-width-picker-window-content"
        });

        appLineWidthPicker = SimpleLineWidthPicker({
            id: "app-simple-line-width-picker",
            containerId: pickerWindow.contentId,
            minWidth: 1,
            maxWidth: 27,
            steps: 16,
            activeLineWidth: global.App.memory.currentLineWidth,
            onLineWidthSelected: function(lineWidth, picker, eventMeta) {
                global.App.memory.currentLineWidth = lineWidth;
                syncLinesDesignerFromLineWidth(lineWidth);
                if (!eventMeta || eventMeta.source !== "init") {
                    global.PaintTools.use("STRAIGHT-LINE");
                }
                console.log("Selected line width:", lineWidth);
            }
        });

        pickerWindow.scaleToContent(appLineWidthPicker.getWidth(), appLineWidthPicker.getHeight());

        return appLineWidthPicker;
    }

    function openSimpleBrushWidthPickerWindow() {
        var existingWindow = WindowsManager.getWindowByWindowId("simple-brush-width-picker");

        if (existingWindow) {
            WindowsManager.bringToFront(existingWindow);
            return appBrushWidthPicker;
        }

        var pickerWidth = 240;
        var pickerHeight = 404;
        var windowFrameWidth = 16;
        var windowFrameHeight = 36;
        var pickerWindow = WindowsManager.create({
            id: "simple-brush-width-picker-window",
            windowId: "simple-brush-width-picker",
            title: "Pencil",
            type: "TOOL",
            x: 115,
            y: 92,
            width: pickerWidth + windowFrameWidth,
            height: pickerHeight + windowFrameHeight,
            minWidth: 210,
            toolsRow: true,
            minimizable: false,
            resizable: false,
            cornerRadius: 100,
            topBarGradient: {
                a: "#2563eb",
                b: "#14b8a6",
                orientation: "horizontal"
            },
            scrollBarX: false,
            scrollBarY: false,
            contentId: "simple-brush-width-picker-window-content"
        });

        appBrushWidthPicker = SimpleBrushWidthPicker({
            id: "app-simple-brush-width-picker",
            containerId: pickerWindow.contentId,
            minWidth: 1,
            maxWidth: 27,
            steps: 16,
            maxBrushWidth: 512,
            resetBrushWidth: 200,
            columns: 2,
            activeBrushWidth: global.App.memory.currentBrushWidth,
            activeBrushTool: global.App.memory.currentPencilBrushMode,
            brushShape: global.App.memory.currentBrushShape,
            brushStroke: global.App.memory.currentBrushStroke,
            brushAntialiasing: global.App.memory.currentBrushAntialiasing,
            onBrushWidthSelected: function(brushWidth, picker, eventMeta) {
                global.App.memory.currentBrushWidth = brushWidth;
                syncBrushWidthToolbarValue(pickerWindow.toolsRowElement, brushWidth);
                if ((!eventMeta || eventMeta.source !== "init") && !isBrushWidthPaintToolSelected()) {
                    global.PaintTools.use("PENCIL-TOOL");
                }
                console.log("Selected brush width:", brushWidth);
            },
            onBrushToolChange: function(brushTool) {
                global.App.memory.currentPencilBrushMode = normalizePencilBrushMode(brushTool);
                global.App.memory.currentBrushShape = isRoundPencilBrushMode(brushTool) ? "circle" : "square";
                console.log("Selected pencil brush mode:", brushTool);
            },
            onBrushStrokeChange: function(brushStroke) {
                global.App.memory.currentBrushStroke = brushStroke;
                console.log("Selected brush stroke:", brushStroke);
            },
            onBrushAntialiasingChange: function(brushAntialiasing) {
                global.App.memory.currentBrushAntialiasing = brushAntialiasing;
                console.log("Selected brush antialiasing:", brushAntialiasing);
            }
        });

        renderBrushWidthToolbar(pickerWindow, pickerWindow.toolsRowElement);

        pickerWindow.scaleToContent(appBrushWidthPicker.getWidth(), appBrushWidthPicker.getHeight());

        return appBrushWidthPicker;
    }

    function renderBrushWidthToolbar(pickerWindow, toolsRowElement) {
        var brushWidthRange;
        var pencilOpacityRange;
        var pencilOpacityValue;
        var initialBrushWidth;
        var initialPencilOpacity;

        if (!toolsRowElement) {
            return;
        }

        initialBrushWidth = normalizeConsoleBrushWidth(global.App.memory.currentBrushWidth);
        initialPencilOpacity = normalizePencilOpacity(global.App.memory.currentPencilOpacity);

        toolsRowElement.innerHTML = [
            '<div class="brush-width-tools-row">',
                '<div class="pencil-opacity-control">',
                    '<label class="pencil-opacity-label" for="pencil-opacity-range">Opacity</label>',
                    '<input id="pencil-opacity-range" class="pencil-opacity-range" type="range" min="0" max="100" step="1" value="' + initialPencilOpacity + '" aria-label="Pencil opacity">',
                    '<span class="pencil-opacity-value">' + initialPencilOpacity + '%</span>',
                '</div>',
                '<div class="brush-width-range-line">',
                    '<input id="brush-width-range" class="brush-width-range" type="range" min="1" max="512" step="1" value="' + initialBrushWidth + '" aria-label="Brush width">',
                '</div>',
            '</div>'
        ].join("");

        brushWidthRange = toolsRowElement.querySelector(".brush-width-range");
        pencilOpacityRange = toolsRowElement.querySelector(".pencil-opacity-range");
        pencilOpacityValue = toolsRowElement.querySelector(".pencil-opacity-value");

        if (pencilOpacityRange) {
            pencilOpacityRange.addEventListener("input", function() {
                var value = normalizePencilOpacity(pencilOpacityRange.value);

                pencilOpacityRange.value = String(value);
                global.App.memory.currentPencilOpacity = value;
                if (pencilOpacityValue) {
                    pencilOpacityValue.textContent = value + "%";
                }
                if (global.PaintTools && global.PaintTools.use && !isBrushWidthPaintToolSelected()) {
                    global.PaintTools.use("PENCIL-TOOL");
                }
            });
        }

        if (brushWidthRange) {
            brushWidthRange.addEventListener("input", function() {
                applyBrushWidthToolbarValue(brushWidthRange, brushWidthRange.value);
            });
        }
    }

    function applyBrushWidthToolbarValue(brushWidthRange, brushWidth) {
        var value = normalizeConsoleBrushWidth(brushWidth);

        brushWidthRange.value = String(value);
        global.App.memory.currentBrushWidth = value;

        if (appBrushWidthPicker && appBrushWidthPicker.setActiveBrushWidth) {
            appBrushWidthPicker.setActiveBrushWidth(value);
        }

        if (global.PaintTools && global.PaintTools.use && !isBrushWidthPaintToolSelected()) {
            global.PaintTools.use("PENCIL-TOOL");
        }
    }

    function syncBrushWidthToolbarValue(toolsRowElement, brushWidth) {
        var value = normalizeConsoleBrushWidth(brushWidth);
        var brushWidthRange;

        if (!toolsRowElement) {
            return;
        }

        brushWidthRange = toolsRowElement.querySelector(".brush-width-range");

        if (brushWidthRange) {
            brushWidthRange.value = String(value);
        }
    }

    function isBrushWidthPaintToolSelected() {
        var mode = global.PaintTools && global.PaintTools.getMode ? global.PaintTools.getMode() : null;

        return mode === "SQUARED-POINTS" ||
            mode === "ROUND-POINTS" ||
            mode === "SQUARED-LINES" ||
            mode === "ROUND-LINES" ||
            mode === "PENCIL-TOOL" ||
            mode === "REMOVE";
    }

    function openLinesDesignerWindow() {
        var existingWindow = WindowsManager.getWindowByWindowId("lines-designer");
        var panelWidth = 310;
        var panelHeight = 469;
        var windowFrameWidth = 16;
        var windowFrameHeight = 36;
        var designerWindow;

        if (existingWindow) {
            WindowsManager.bringToFront(existingWindow);
            return appLinesDesigner;
        }

        designerWindow = WindowsManager.create({
            id: "lines-designer-window",
            windowId: "lines-designer",
            title: "Lines Designer",
            type: "TOOL",
            x: 160,
            y: 300,
            width: panelWidth + windowFrameWidth,
            height: panelHeight + windowFrameHeight,
            resizable: false,
            cornerRadius: 100,
            topBarGradient: {
                a: "#2563eb",
                b: "#14b8a6",
                orientation: "horizontal"
            },
            scrollBarX: false,
            scrollBarY: false,
            contentId: "lines-designer-window-content"
        });

        appLinesDesigner = LinesDesigner({
            id: "app-lines-designer",
            containerId: designerWindow.contentId,
            width: panelWidth,
            height: panelHeight,
            current: global.App.memory.currentLineDesign,
            onChange: function(lineDesign) {
                global.App.memory.currentLineDesign = lineDesign;
                global.App.memory.currentLineWidth = lineDesign.weight;
                syncSimpleLineWidthPickerFromLineWidth(lineDesign.weight);
                console.log("Selected line design:", lineDesign);
            }
        });

        designerWindow.scaleToContent(appLinesDesigner.getWidth(), appLinesDesigner.getHeight());

        return appLinesDesigner;
    }

    function normalizeConsoleLineWidth(lineWidth) {
        var value = Math.round(parseFloat(lineWidth));

        if (isNaN(value)) {
            throw new Error("Line width must be a number.");
        }

        return Math.max(1, Math.min(value, 200));
    }

    function normalizeConsoleBrushWidth(brushWidth) {
        var value = Math.round(parseFloat(brushWidth));

        if (isNaN(value)) {
            throw new Error("Brush width must be a number.");
        }

        return Math.max(1, Math.min(value, 512));
    }

    function normalizePencilOpacity(opacity) {
        var value = Math.round(parseFloat(opacity));

        if (isNaN(value)) {
            return 100;
        }

        return Math.max(0, Math.min(value, 100));
    }

    function normalizePencilBrushMode(brushMode) {
        return brushMode === "ROUND-POINTS" ||
            brushMode === "SQUARED-LINES" ||
            brushMode === "ROUND-LINES" ?
            brushMode :
            "SQUARED-POINTS";
    }

    function isRoundPencilBrushMode(brushMode) {
        return brushMode === "ROUND-POINTS" || brushMode === "ROUND-LINES";
    }

    function setSimpleLineWidthPickerWidth(lineWidth) {
        var value = normalizeConsoleLineWidth(lineWidth);

        global.App.memory.currentLineWidth = value;
        syncSimpleLineWidthPickerFromLineWidth(value);
        syncLinesDesignerFromLineWidth(value);

        return value;
    }

    function setSimpleBrushWidthPickerStroke(brushStroke) {
        var value = !!brushStroke;

        global.App.memory.currentBrushStroke = value;

        if (appBrushWidthPicker && appBrushWidthPicker.setBrushStroke) {
            appBrushWidthPicker.setBrushStroke(value);
        }

        return value;
    }

    function setSimpleBrushWidthPickerAntialiasing(brushAntialiasing) {
        var value = !!brushAntialiasing;

        global.App.memory.currentBrushAntialiasing = value;

        if (appBrushWidthPicker && appBrushWidthPicker.setBrushAntialiasing) {
            appBrushWidthPicker.setBrushAntialiasing(value);
        }

        return value;
    }

    function setLinesDesignerWidth(lineWidth) {
        var value = normalizeConsoleLineWidth(lineWidth);
        var lineDesign = extend(extend({}, global.App.memory.currentLineDesign || {}), {
            weight: value,
            active: true
        });

        global.App.memory.currentLineWidth = value;
        global.App.memory.currentLineDesign = lineDesign;
        syncLinesDesignerFromLineDesign(lineDesign);
        syncSimpleLineWidthPickerFromLineWidth(value);

        return value;
    }

    function syncSimpleLineWidthPickerFromLineWidth(lineWidth) {
        var value = normalizeConsoleLineWidth(lineWidth);

        if (syncingLineWidthComponents) {
            return;
        }

        if (!appLineWidthPicker || !appLineWidthPicker.setActiveLineWidth) {
            return;
        }

        syncingLineWidthComponents = true;

        try {
            appLineWidthPicker.setActiveLineWidth(value);
        } finally {
            syncingLineWidthComponents = false;
        }
    }

    function syncLinesDesignerFromLineWidth(lineWidth) {
        var value = normalizeConsoleLineWidth(lineWidth);
        var lineDesign = extend(extend({}, global.App.memory.currentLineDesign || {}), {
            weight: value,
            active: true
        });

        global.App.memory.currentLineDesign = lineDesign;
        syncLinesDesignerFromLineDesign(lineDesign);
    }

    function syncLinesDesignerFromLineDesign(lineDesign) {
        if (syncingLineWidthComponents) {
            return;
        }

        if (!appLinesDesigner || !appLinesDesigner.setLine) {
            return;
        }

        syncingLineWidthComponents = true;

        try {
            appLinesDesigner.setLine(lineDesign);
        } finally {
            syncingLineWidthComponents = false;
        }
    }

    function getSimpleLineWidthPickerApi() {
        return {
            open: openSimpleLineWidthPickerWindow,
            getInstance: function() {
                return appLineWidthPicker;
            },
            setLineWidth: setSimpleLineWidthPickerWidth,
            getLineWidth: function() {
                return appLineWidthPicker && appLineWidthPicker.getActiveLineWidth ? appLineWidthPicker.getActiveLineWidth() : global.App.memory.currentLineWidth;
            }
        };
    }

    function getCrazyColorPickerApi() {
        return {
            open: openCrazyColorPickerWindow,
            getInstance: function() {
                return appColorPicker;
            },
            getActiveColor: function() {
                return appColorPicker && appColorPicker.getActiveColor ? appColorPicker.getActiveColor() : global.App.memory.currentColor;
            },
            getNextColorRight: function(options) {
                return appColorPicker && appColorPicker.getNextColorRight ? appColorPicker.getNextColorRight(options) : null;
            },
            getNextColorDown: function(options) {
                return appColorPicker && appColorPicker.getNextColorDown ? appColorPicker.getNextColorDown(options) : null;
            },
            getRandomAroundColor: function(options) {
                return appColorPicker && appColorPicker.getRandomAroundColor ? appColorPicker.getRandomAroundColor(options) : null;
            },
            getAroundColors: function(options) {
                return appColorPicker && appColorPicker.getAroundColors ? appColorPicker.getAroundColors(options) : [];
            },
            previewRange: previewCrazyColorPickerRange,
            clearPreviewRange: clearCrazyColorPickerPreviewRange,
            selectFirstColumnCenterColor: function(silent) {
                if (!appColorPicker) {
                    openCrazyColorPickerWindow();
                }

                return appColorPicker && appColorPicker.selectFirstColumnCenterColor ? appColorPicker.selectFirstColumnCenterColor(silent) : null;
            }
        };
    }

    function previewCrazyColorPickerRange(size, axis) {
        return appColorPicker && appColorPicker.previewRange ? appColorPicker.previewRange(size, axis) : null;
    }

    function clearCrazyColorPickerPreviewRange() {
        if (appColorPicker && appColorPicker.clearPreviewRange) {
            appColorPicker.clearPreviewRange();
        }
    }

    function setSimpleBrushWidthPickerWidth(brushWidth) {
        var value = normalizeConsoleBrushWidth(brushWidth);
        var pickerWindowElement;

        global.App.memory.currentBrushWidth = value;
        pickerWindowElement = appBrushWidthPicker && appBrushWidthPicker.element ?
            appBrushWidthPicker.element.closest(".wm-window") :
            null;
        syncBrushWidthToolbarValue(pickerWindowElement ? pickerWindowElement.querySelector(".wm-tools-row") : null, value);

        if (appBrushWidthPicker && appBrushWidthPicker.setActiveBrushWidth) {
            appBrushWidthPicker.setActiveBrushWidth(value);
        }

        return value;
    }

    function setSimpleBrushWidthPickerShape(brushShape) {
        var value = brushShape === "square" ? "square" : "circle";

        global.App.memory.currentBrushShape = value;

        if (appBrushWidthPicker && appBrushWidthPicker.setBrushShape) {
            appBrushWidthPicker.setBrushShape(value);
        }

        return value;
    }

    function setSimpleBrushWidthPickerTool(brushTool) {
        var value = normalizePencilBrushMode(brushTool);

        global.App.memory.currentPencilBrushMode = value;
        global.App.memory.currentBrushShape = isRoundPencilBrushMode(value) ? "circle" : "square";

        if (appBrushWidthPicker && appBrushWidthPicker.setBrushTool) {
            appBrushWidthPicker.setBrushTool(value);
        }

        return value;
    }

    function getSimpleBrushWidthPickerApi() {
        return {
            open: openSimpleBrushWidthPickerWindow,
            getInstance: function() {
                return appBrushWidthPicker;
            },
            setBrushWidth: setSimpleBrushWidthPickerWidth,
            getBrushWidth: function() {
                return appBrushWidthPicker && appBrushWidthPicker.getActiveBrushWidth ? appBrushWidthPicker.getActiveBrushWidth() : global.App.memory.currentBrushWidth;
            },
            setBrushShape: setSimpleBrushWidthPickerShape,
            getBrushShape: function() {
                return appBrushWidthPicker && appBrushWidthPicker.getBrushShape ? appBrushWidthPicker.getBrushShape() : global.App.memory.currentBrushShape;
            },
            setBrushTool: setSimpleBrushWidthPickerTool,
            getBrushTool: function() {
                return appBrushWidthPicker && appBrushWidthPicker.getBrushTool ? appBrushWidthPicker.getBrushTool() : global.App.memory.currentPencilBrushMode;
            },
            setBrushStroke: setSimpleBrushWidthPickerStroke,
            getBrushStroke: function() {
                return appBrushWidthPicker && appBrushWidthPicker.getBrushStroke ? appBrushWidthPicker.getBrushStroke() : global.App.memory.currentBrushStroke;
            },
            setBrushAntialiasing: setSimpleBrushWidthPickerAntialiasing,
            getBrushAntialiasing: function() {
                return appBrushWidthPicker && appBrushWidthPicker.getBrushAntialiasing ? appBrushWidthPicker.getBrushAntialiasing() : global.App.memory.currentBrushAntialiasing;
            }
        };
    }

    function getLinesDesignerApi() {
        return {
            open: openLinesDesignerWindow,
            getInstance: function() {
                return appLinesDesigner;
            },
            setLineWidth: setLinesDesignerWidth,
            getLineWidth: function() {
                var lineDesign = global.App.memory.currentLineDesign || {};

                return lineDesign.weight || global.App.memory.currentLineWidth;
            }
        };
    }

    function getRandomLinesDesignerApi() {
        return {
            open: openRandomLinesDesignerWindow,
            getInstance: function() {
                return appRandomLinesDesigner;
            },
            getBrush: function() {
                return appRandomLinesDesigner && appRandomLinesDesigner.getBrush ? appRandomLinesDesigner.getBrush() : global.App.memory.currentRandomLinesBrush;
            }
        };
    }

    function openPaintToolsWindow() {
        var existingWindow = WindowsManager.getWindowByWindowId("paint-tools");

        if (existingWindow) {
            WindowsManager.bringToFront(existingWindow);
            return appPaintTools;
        }

        var btnSize = 75;
        var toolsCount = getPaintToolsCount();
        var columns = 3;
        var rows = Math.max(1, Math.ceil(toolsCount / columns));
        var toolsWidth = columns * btnSize;
        var toolsHeight = rows * btnSize;
        var windowFrameWidth = 16;
        var windowFrameHeight = 36;
        var toolsWindow = WindowsManager.create({
            id: "paint-tools-window",
            windowId: "paint-tools",
            title: "Paint Tools",
            type: "TOOL",
            x: 1,
            y: 105,
            width: toolsWidth + windowFrameWidth,
            height: toolsHeight + windowFrameHeight,
            minWidth: windowFrameWidth + btnSize,
            minHeight: windowFrameHeight + btnSize,
            resizable: true,
            resizeContentStep: btnSize,
            scrollBarX: false,
            scrollBarY: true,
            contentCentered: false,
            contentId: "paint-tools-window-content"
        });

        appPaintTools = PaintToolsComponent({
            id: "app-paint-tools",
            containerId: toolsWindow.contentId,
            btnSize: btnSize,
            rows: rows,
            tools: VISIBLE_PAINT_TOOLS.slice()
        });

        toolsWindow.scaleToContent(appPaintTools.getWidth(), appPaintTools.getHeight());

        return appPaintTools;
    }

    function openLayersPanelWindow() {
        var existingWindow = WindowsManager.getWindowByWindowId("layers-panel");
        var panelWidth = 309;
        var panelHeight = 744;
        var layersWindow;

        if (existingWindow) {
            WindowsManager.bringToFront(existingWindow);
            syncLayersPanelWindowTitle(activePaintBoard);
            return appLayersPanel;
        }

        layersWindow = WindowsManager.create({
            id: "layers-panel-window",
            windowId: "layers-panel",
            title: "Layers",
            type: "TOOL",
            x: null,
            y: 105,
            width: 325,
            height: 780,
            align: "RIGHT",
            minWidth: 250,
            minHeight: 260,
            resizable: true,
            topBarGradient: {
                a: "#123477",
                b: "#9bc8ef",
                orientation: "horizontal"
            },
            toolsRow: true,
            toolsFooter: true,
            scrollBarX: false,
            scrollBarY: false,
            contentId: "layers-panel-window-content",
            onResize: function(width, height) {
                if (appLayersPanel) {
                    appLayersPanel.element.style.width = width + "px";
                    appLayersPanel.element.style.height = height + "px";
                }
            },
            beforeClose: function() {
                destroyLayersPanelContextMenu();
                if (appLayersPanel) {
                    appLayersPanel.destroy();
                    appLayersPanel = null;
                }
                return true;
            }
        });

        appLayersPanel = LayersPanel({
            id: "app-layers-panel",
            containerId: layersWindow.contentId,
            width: panelWidth,
            height: panelHeight,
            boardWidth: activePaintBoard && activePaintBoard.canvas ?
                activePaintBoard.canvas.width : 800,
            boardHeight: activePaintBoard && activePaintBoard.canvas ?
                activePaintBoard.canvas.height : 600,
            onActiveLayerChange: function(layer, activePreview, panel) {
                if (activePaintBoard &&
                    activePaintBoard.setLayerSelection &&
                    layer &&
                    panel) {
                    activePaintBoard.setLayerSelection(
                        panel.getSelectedLayerIds(),
                        layer.id,
                        activePreview
                    );
                }
                updateLayersPanelFooterState(appLayersPanel);
            },
            onSelectionChange: function(layers, activeLayer) {
                // A folder active node is routed through onActiveNodeChange
                // instead (setActiveNode), which knows not to redirect the
                // board's paint-only activeLayerId/canvas to it.
                if (activePaintBoard &&
                    activePaintBoard.setLayerSelection &&
                    activeLayer &&
                    activeLayer.layerType !== "folder") {
                    activePaintBoard.setLayerSelection(
                        layers.map(function(layer) {
                            return layer.id;
                        }),
                        activeLayer.id,
                        appLayersPanel && appLayersPanel.getActivePreview ?
                            appLayersPanel.getActivePreview() :
                            "board"
                    );
                }
                updateLayersPanelFooterState(appLayersPanel);
            },
            onActiveNodeChange: function(node) {
                if (activePaintBoard && activePaintBoard.setActiveNode && node) {
                    activePaintBoard.setActiveNode(node.id);
                }
                updateLayersPanelFooterState(appLayersPanel);
            },
            onFolderExpandedChange: function(folder, expanded) {
                if (activePaintBoard && activePaintBoard.setFolderExpanded && folder) {
                    activePaintBoard.setFolderExpanded(folder.id, expanded);
                }
            },
            onLayerVisibilityChange: function(layer, visible) {
                if (activePaintBoard && activePaintBoard.setLayerVisibility && layer) {
                    activePaintBoard.setLayerVisibility(layer.id, visible);
                }
            },
            onLayerBlockedChange: function(layer, blocked) {
                if (activePaintBoard && activePaintBoard.setLayerBlocked && layer) {
                    activePaintBoard.setLayerBlocked(layer.id, blocked);
                }
            },
            onLayerLabelChange: function(layer, label) {
                if (activePaintBoard && activePaintBoard.setLayerLabel && layer) {
                    activePaintBoard.setLayerLabel(layer.id, label);
                }
            },
            onLayerMaskChange: function(layer, mask) {
                if (activePaintBoard && activePaintBoard.setLayerMask && layer) {
                    activePaintBoard.setLayerMask(layer.id, mask);
                    if (mask) {
                        updateLayersPanelThumbnail(activePaintBoard, layer.id, "mask");
                    }
                }
            },
            onLayerMaskLinkChange: function(layer, linked) {
                if (activePaintBoard && activePaintBoard.setLayerMask && layer && layer.mask) {
                    layer.mask.linked = linked;
                    activePaintBoard.setLayerMask(layer.id, layer.mask);
                }
            },
            onLayerOpacityChange: function(layer, opacity) {
                if (activePaintBoard && activePaintBoard.setLayerOpacity && layer) {
                    activePaintBoard.setLayerOpacity(layer.id, opacity);
                }
            },
            onLayersReorder: function(layers) {
                if (activePaintBoard && activePaintBoard.setLayersOrder) {
                    activePaintBoard.setLayersOrder(layers);
                }
            },
            onLayerHierarchyChange: function(change) {
                if (!activePaintBoard || !activePaintBoard.moveLayerNodes || !change) {
                    return;
                }

                if (activePaintBoard.moveLayerNodes(
                    change.nodeIds,
                    change.targetParentId,
                    change.targetBeforeId,
                    change.insertAfter
                )) {
                    syncLayersPanelLayers(activePaintBoard);
                    updateLayersPanelFooterState(appLayersPanel);
                }
            }
        });
        layersWindow.scaleToContent(appLayersPanel.getWidth(), appLayersPanel.getHeight());
        renderLayersPanelToolsRow(layersWindow.toolsRowElement, appLayersPanel);
        renderLayersPanelFooter(layersWindow.toolsFooterElement, appLayersPanel);
        renderLayersPanelContextMenu(appLayersPanel);
        syncLayersPanelLayers(activePaintBoard);
        syncLayersPanelWindowTitle(activePaintBoard);
        return appLayersPanel;
    }

    function renderLayersPanelContextMenu(layersPanel) {
        var listElement;

        destroyLayersPanelContextMenu();
        if (!layersPanel || !layersPanel.listElement || !global.AppMenu) {
            return;
        }

        listElement = layersPanel.listElement;
        listElement.id = layersPanel.id + "-list";
        appLayersContextMenuSelectionHandler = function(event) {
            var row = event.target.closest("[data-layer-id]");
            var layerId = row && row.getAttribute("data-layer-id");
            var selectedLayerIds = layersPanel.getSelectedLayerIds();

            if (layerId && selectedLayerIds.indexOf(layerId) < 0) {
                layersPanel.setActiveLayer(layerId, false);
            }
            updateLayersPanelContextMenuState(layersPanel);
        };
        listElement.addEventListener("contextmenu", appLayersContextMenuSelectionHandler);

        appLayersContextMenu = global.AppMenu({
            id: layersPanel.id + "-context-menu",
            containerId: layersPanel.id,
            variant: "context",
            contextMenuTarget: listElement.id,
            focusOnOpen: false,
            ariaLabel: "Layers context menu",
            definition: {
                items: [
                    { label: "Delete", action: "deleteLayer" },
                    { label: "Merge Selected Layers", action: "mergeSelectedLayers" },
                    { label: "Duplicate", action: "duplicateLayer" },
                    { label: "Ungroup", action: "ungroupFolder" }
                ]
            },
            actions: {
                deleteLayer: function() {
                    executeApplicationMenuAction("deleteLayer");
                },
                mergeSelectedLayers: function() {
                    executeApplicationMenuAction("mergeSelectedLayers");
                },
                duplicateLayer: function() {
                    executeApplicationMenuAction("duplicateLayer");
                },
                ungroupFolder: function() {
                    var activeNode = layersPanel.getActiveNode && layersPanel.getActiveNode();

                    if (!activeNode || activeNode.layerType !== "folder" ||
                        !activePaintBoard || !activePaintBoard.ungroupFolder) {
                        return;
                    }

                    if (activePaintBoard.ungroupFolder(activeNode.id)) {
                        syncLayersPanelLayers(activePaintBoard);
                        updateLayersPanelFooterState(layersPanel);
                    }
                }
            }
        });
        updateLayersPanelContextMenuState(layersPanel);
    }

    function updateLayersPanelContextMenuState(layersPanel) {
        var manager = global.PaintBoardLayersManager;
        var layers;
        var selectedIds;
        var activeNode;
        var isFolderActive;

        if (!appLayersContextMenu || !layersPanel) {
            return;
        }

        layers = layersPanel.getLayers();
        selectedIds = layersPanel.getSelectedLayerIds();
        activeNode = layersPanel.getActiveNode ? layersPanel.getActiveNode() : null;
        isFolderActive = !!activeNode && activeNode.layerType === "folder";

        appLayersContextMenu.setItemEnabled(
            "deleteLayer",
            !!manager && manager.canDeleteSelection(layers, selectedIds)
        );
        appLayersContextMenu.setItemEnabled(
            "mergeSelectedLayers",
            !!manager && manager.canMergeSelection(layers, selectedIds)
        );
        appLayersContextMenu.setItemEnabled(
            "duplicateLayer",
            !!manager && manager.canDuplicateNode(layers, activeNode && activeNode.id)
        );
        appLayersContextMenu.setItemEnabled("ungroupFolder", isFolderActive);
    }

    function executeApplicationMenuAction(action) {
        if (global.AppMenuApi && global.AppMenuApi.executeAction) {
            return global.AppMenuApi.executeAction(action);
        }

        return undefined;
    }

    function destroyLayersPanelContextMenu() {
        if (appLayersPanel && appLayersPanel.listElement &&
            appLayersContextMenuSelectionHandler) {
            appLayersPanel.listElement.removeEventListener(
                "contextmenu",
                appLayersContextMenuSelectionHandler
            );
        }
        appLayersContextMenuSelectionHandler = null;
        if (appLayersContextMenu) {
            appLayersContextMenu.destroy();
            appLayersContextMenu = null;
        }
    }

    function openEmojiPickerWindow(options) {
        var config = options || {};
        var existingWindow = WindowsManager.getWindowByWindowId("emoji-picker");
        var pickerWidth = 360;
        var pickerHeight = 420;
        var pickerSizeControlHeight = 44;
        var pickerPreviewHeight = 144;
        var pickerContentHeight = pickerHeight + pickerPreviewHeight + pickerSizeControlHeight;
        var selectedEmoji = setCurrentEmojiBrush(config.selectedEmoji || getCurrentEmojiBrush());
        var pickerWindow;

        if (existingWindow) {
            WindowsManager.bringToFront(existingWindow);
            if (appEmojiPicker && appEmojiPicker.setSelectedEmoji) {
                appEmojiPicker.setSelectedEmoji(selectedEmoji);
            }
            if (appEmojiPicker && appEmojiPicker.setBrushSize) {
                appEmojiPicker.setBrushSize(selectedEmoji.size, true);
            }
            return appEmojiPicker;
        }

        pickerWindow = WindowsManager.create({
            id: "emoji-picker-window",
            windowId: "emoji-picker",
            title: "Emoji Picker",
            type: "TOOL",
            x: 80,
            y: 140,
            width: pickerWidth + 16,
            height: pickerContentHeight + 36,
            minWidth: 240,
            minHeight: 240,
            resizable: true,
            scrollBarX: false,
            scrollBarY: false,
            contentCentered: false,
            contentId: "emoji-picker-window-content",
            beforeClose: function() {
                if (appEmojiPicker) {
                    appEmojiPicker.destroy();
                    appEmojiPicker = null;
                }
                return true;
            }
        });

        appEmojiPicker = EmojiPicker({
            id: "app-emoji-picker",
            containerId: pickerWindow.contentId,
            width: pickerWidth,
            height: pickerHeight,
            selectedEmoji: selectedEmoji,
            brushSize: selectedEmoji.size,
            onEmojiSelected: function(emoji, detail) {
                setCurrentEmojiBrush(detail && detail.emoji ? detail.emoji : emoji);
            },
            onBrushSizeChange: function(size) {
                setCurrentEmojiBrush(extend(extend({}, getCurrentEmojiBrush()), {
                    size: size
                }));
            }
        });

        pickerWindow.scaleToContent(pickerWidth, pickerContentHeight);
        return appEmojiPicker;
    }

    function openImagesPickerWindow() {
        var existingWindow = WindowsManager.getWindowByWindowId("images-picker");
        var imagePickerSettings = global.AppSettings &&
            global.AppSettings.panels &&
            global.AppSettings.panels.imagePicker || {};
        var imagesPickerTopBarGradient = {
            a: "#1d4ed8",
            b: "#0ea5a4",
            orientation: "horizontal"
        };
        var pickerWidth = 360;
        var pickerHeight = 420;
        // The Size row carries the resize hint on a second line.
        var pickerSizeControlHeight = 58;
        var pickerOpacityControlHeight = 34;
        // Three group headers (Size / Color / Rotation) plus the Real Size row that the
        // Size group gained when it stopped sharing a row with the flip toggles.
        var pickerGroupingHeight = 89;
        var pickerPreviewHeight = 154;
        var pickerContentHeight = pickerHeight + pickerPreviewHeight +
            pickerSizeControlHeight + pickerOpacityControlHeight + pickerGroupingHeight;
        var selectedImageBrush = getCurrentImageBrush();
        var selectedImageBrushScaleSpeed = getCurrentImageBrushScaleSpeed();
        var pickerWindow;

        if (existingWindow) {
            applyWindowTopBarGradient(existingWindow, imagesPickerTopBarGradient);
            WindowsManager.bringToFront(existingWindow);
            updateImagesPickerWindowTitle();
            if (appImagesPicker && appImagesPicker.refreshLayout) {
                appImagesPicker.refreshLayout();
            }
            if (appImagesPicker && appImagesPicker.setOpacity) {
                appImagesPicker.setOpacity(normalizeImageBrushOpacity(selectedImageBrush.opacity), true);
            }
            if (appImagesPicker && appImagesPicker.setBrushSize) {
                appImagesPicker.setBrushSize(selectedImageBrush.size, true);
            }
            if (appImagesPicker && appImagesPicker.setUseRealSize) {
                appImagesPicker.setUseRealSize(!!selectedImageBrush.useRealSize, true);
            }
            if (appImagesPicker && appImagesPicker.setColorize) {
                appImagesPicker.setColorize(!!selectedImageBrush.colorize, true);
            }
            if (appImagesPicker && appImagesPicker.setTintKeepShading) {
                appImagesPicker.setTintKeepShading(!!selectedImageBrush.tintKeepShading, true);
            }
            if (appImagesPicker && appImagesPicker.setCrazy) {
                appImagesPicker.setCrazy(!!selectedImageBrush.crazy, true);
            }
            if (appImagesPicker && appImagesPicker.setCrazy2) {
                appImagesPicker.setCrazy2(!!selectedImageBrush.crazy2, true);
            }
            if (appImagesPicker && appImagesPicker.setCrazyBrightness) {
                appImagesPicker.setCrazyBrightness(selectedImageBrush.crazyBrightness || 0, true);
            }
            if (appImagesPicker && appImagesPicker.setFrontColor) {
                appImagesPicker.setFrontColor(getFrontColor());
            }
            if (appImagesPicker && appImagesPicker.setScaleSpeed) {
                appImagesPicker.setScaleSpeed(selectedImageBrushScaleSpeed, true);
            }
            if (appImagesPicker && appImagesPicker.setImageAngle) {
                appImagesPicker.setImageAngle(selectedImageBrush.angle || 0, true);
            }
            if (appImagesPicker && appImagesPicker.setAutoRotate) {
                appImagesPicker.setAutoRotate(!!selectedImageBrush.autoRotate, true);
            }
            if (appImagesPicker && appImagesPicker.setAutoRotateSpeed) {
                appImagesPicker.setAutoRotateSpeed(selectedImageBrush.autoRotateSpeed || 1, true);
            }
            if (appImagesPicker && appImagesPicker.setFlipVertical) {
                appImagesPicker.setFlipVertical(!!selectedImageBrush.flipVertical, true);
            }
            if (appImagesPicker && appImagesPicker.setFlipHorizontal) {
                appImagesPicker.setFlipHorizontal(!!selectedImageBrush.flipHorizontal, true);
            }
            if (appImagesPicker && appImagesPicker.setGrayscale) {
                appImagesPicker.setGrayscale(!!selectedImageBrush.grayscale, true);
            }
            return appImagesPicker;
        }

        pickerWindow = WindowsManager.create({
            id: "images-picker-window",
            windowId: "images-picker",
            title: "Images Picker",
            type: "TOOL",
            toolsRow: true,
            x: 80,
            y: 140,
            width: pickerWidth + 16,
            height: pickerContentHeight + 36,
            minWidth: 376,
            minHeight: 240,
            resizable: true,
            topBarGradient: imagesPickerTopBarGradient,
            scrollBarX: false,
            scrollBarY: false,
            contentCentered: false,
            contentId: "images-picker-window-content",
            onResize: function() {
                if (appImagesPicker && appImagesPicker.refreshLayout) {
                    appImagesPicker.refreshLayout();
                }
            },
            beforeClose: function() {
                if (appImagesPicker && appImagesPicker.destroy) {
                    appImagesPicker.destroy();
                    appImagesPicker = null;
                }
                if (appImagesPickerMenu && appImagesPickerMenu.destroy) {
                    appImagesPickerMenu.destroy();
                    appImagesPickerMenu = null;
                }
                return true;
            }
        });

        appImagesPicker = ImagesPicker({
            id: "app-images-picker",
            containerId: pickerWindow.contentId,
            width: pickerWidth,
            height: pickerHeight,
            opacity: normalizeImageBrushOpacity(selectedImageBrush.opacity),
            brushSize: selectedImageBrush.size,
            useRealSize: !!selectedImageBrush.useRealSize,
            colorize: !!selectedImageBrush.colorize,
            tintKeepShading: !!selectedImageBrush.tintKeepShading,
            crazy: !!selectedImageBrush.crazy,
            crazy2: !!selectedImageBrush.crazy2,
            crazyBrightness: selectedImageBrush.crazyBrightness || 0,
            frontColor: getFrontColor(),
            scaleSpeed: selectedImageBrushScaleSpeed,
            imageAngle: selectedImageBrush.angle || 0,
            autoRotate: !!selectedImageBrush.autoRotate,
            autoRotateSpeed: selectedImageBrush.autoRotateSpeed || 1,
            flipVertical: !!selectedImageBrush.flipVertical,
            flipHorizontal: !!selectedImageBrush.flipHorizontal,
            grayscale: !!selectedImageBrush.grayscale,
            autoloadAllGalleries: imagePickerSettings.autoloadAllGalleries === true,
            autoloadDefault: imagePickerSettings.autoloadDefault !== false,
            onImageSelected: function(imageBrush) {
                setCurrentImageBrush(extend(extend({}, getCurrentImageBrush()), imageBrush));

                if (global.PaintTools && typeof global.PaintTools.use === "function") {
                    global.PaintTools.use("IMAGES");
                }
            },
            onOpacityChange: function(opacity) {
                setCurrentImageBrush(extend(extend({}, getCurrentImageBrush()), {
                    opacity: normalizeImageBrushOpacity(opacity)
                }));
            },
            onBrushSizeChange: function(size) {
                setCurrentImageBrush(extend(extend({}, getCurrentImageBrush()), {
                    size: size
                }));
            },
            onUseRealSizeChange: function(useRealSize) {
                setCurrentImageBrush(extend(extend({}, getCurrentImageBrush()), {
                    useRealSize: !!useRealSize
                }));
            },
            onColorizeChange: function(colorize, picker) {
                syncColorModesFromPicker(picker);
            },
            onTintKeepShadingChange: function(tintKeepShading, picker) {
                syncColorModesFromPicker(picker);
            },
            onCrazyChange: function(crazy, picker) {
                syncColorModesFromPicker(picker);
                syncImageBrushCrazyOptions(!!(picker && (picker.crazy || picker.crazy2)), !!(picker && picker.crazy2));
            },
            onCrazy2Change: function(crazy2, picker) {
                syncColorModesFromPicker(picker);
                syncImageBrushCrazyOptions(!!(picker && (picker.crazy || picker.crazy2)), !!(picker && picker.crazy2));
            },
            onCrazyBrightnessChange: function(brightness) {
                setCurrentImageBrush(extend(extend({}, getCurrentImageBrush()), {
                    crazyBrightness: brightness
                }));
            },
            onDeleteImage: function() {
                removeCurrentImageBrushImage();
            },
            onScaleSpeedChange: function(speed) {
                setCurrentImageBrushScaleSpeed(speed);
            },
            onImageAngleChange: function(angle) {
                setCurrentImageBrush(extend(extend({}, getCurrentImageBrush()), {
                    angle: angle
                }));
            },
            onAutoRotateChange: function(autoRotate) {
                setCurrentImageBrush(extend(extend({}, getCurrentImageBrush()), {
                    autoRotate: !!autoRotate
                }));
            },
            onAutoRotateSpeedChange: function(speed) {
                setCurrentImageBrush(extend(extend({}, getCurrentImageBrush()), {
                    autoRotateSpeed: normalizeImageBrushAutoRotateSpeed(speed)
                }));
            },
            onFlipVerticalChange: function(enabled) {
                setCurrentImageBrush(extend(extend({}, getCurrentImageBrush()), {
                    flipVertical: !!enabled
                }));
            },
            onFlipHorizontalChange: function(enabled) {
                setCurrentImageBrush(extend(extend({}, getCurrentImageBrush()), {
                    flipHorizontal: !!enabled
                }));
            },
            onGrayscaleChange: function(enabled) {
                setCurrentImageBrush(extend(extend({}, getCurrentImageBrush()), {
                    grayscale: !!enabled
                }));
            }
        });

        initImagesPickerToolsRowMenu(pickerWindow);
        applyWindowTopBarGradient(pickerWindow, imagesPickerTopBarGradient);
        updateImagesPickerWindowTitle();

        pickerWindow.scaleToContent(pickerWidth, pickerContentHeight);
        return appImagesPicker;
    }

    function applyWindowTopBarGradient(windowRef, gradientConfig) {
        var topLeft;
        var top;
        var topRight;
        var title;
        var gradient;

        if (!windowRef || !windowRef.element || !gradientConfig || !gradientConfig.a || !gradientConfig.b) {
            return;
        }

        topLeft = windowRef.element.querySelector(".wm-top-left");
        top = windowRef.element.querySelector(".wm-top");
        topRight = windowRef.element.querySelector(".wm-top-right");
        title = windowRef.element.querySelector(".wm-title");

        if (!topLeft || !top || !topRight) {
            return;
        }

        gradient = "linear-gradient(to right, " + gradientConfig.a + ", " + gradientConfig.b + ")";
        topLeft.style.background = gradientConfig.a;
        top.style.background = gradient;
        topRight.style.background = gradientConfig.b;

        if (title) {
            title.style.color = "#ffffff";
            title.style.textShadow = "0 1px #000000";
        }
    }

    function initImagesPickerToolsRowMenu(pickerWindow) {
        var menuContainer;

        if (!pickerWindow || !pickerWindow.toolsRowElement || typeof global.AppMenu !== "function") {
            return;
        }

        if (appImagesPickerMenu && appImagesPickerMenu.destroy) {
            appImagesPickerMenu.destroy();
            appImagesPickerMenu = null;
        }

        menuContainer = document.createElement("div");
        menuContainer.id = "images-picker-tools-menu-container";
        pickerWindow.toolsRowElement.innerHTML = "";
        pickerWindow.toolsRowElement.appendChild(menuContainer);

        appImagesPickerMenu = global.AppMenu({
            id: "images-picker-tools-menu",
            containerId: menuContainer.id,
            ariaLabel: "Images picker tools menu",
            definition: {
                menus: [
                    {
                        label: "Gallery",
                        items: [
                            { label: "New...", action: "galleryNew" },
                            { label: "Import", action: "galleryImport" },
                            { label: "Export", action: "gallerySave" },
                            { label: "Close", action: "galleryClose" },
                            { label: "Rename Gallery...", action: "galleryRename" }
                        ]
                    },
                    {
                        label: "Image",
                        items: [
                            { label: "Export", action: "imageExport" },
                            { label: "Import", action: "imageImport" },
                            { label: "Paste in Gallery", action: "imagePasteInGallery" },
                            { label: "Save as...", action: "imageSaveAs" },
                            { label: "Remove", action: "imageRemove" }
                        ]
                    },
                    {
                        label: "Preset",
                        items: [
                            { label: "Reset", action: "presetReset" },
                            { label: "Totally Crazy", action: "presetTotallyCrazy" }
                        ]
                    }
                ]
            },
            actions: {
                galleryNew: function() {
                    createNewImagesPickerGallery();
                },
                galleryImport: function() {
                    importImagesPickerGalleryPreset();
                },
                gallerySave: function() {
                    exportImagesPickerGalleryPreset();
                },
                galleryClose: function() {
                    closeActiveImagesPickerGallery();
                },
                galleryRename: function() {
                    renameImagesPickerGallery();
                },
                imageExport: function() {
                    exportCurrentImageBrushAsPng("image-brush-export.png");
                },
                imageImport: function() {
                    importCurrentImageBrushFromImageFile();
                },
                imagePasteInGallery: function() {
                    if (appImagesPicker && typeof appImagesPicker.pasteImageFromClipboard === "function") {
                        appImagesPicker.pasteImageFromClipboard();
                    }
                },
                imageSaveAs: function() {
                    saveCurrentImageBrushAsWithPrompt();
                },
                imageRemove: function() {
                    removeCurrentImageBrushImage();
                },
                presetReset: function() {
                    resetCurrentImageBrushPreset();
                },
                presetTotallyCrazy: function() {
                    applyTotallyCrazyImageBrushPreset();
                }
            }
        });

        if (appImagesPickerMenu && appImagesPickerMenu.element) {
            appImagesPickerMenu.element.classList.add("app-menu-inline");
        }
    }

    function getImagesPickerGalleryName() {
        if (!global.App || !global.App.memory) {
            return "";
        }

        return String(global.App.memory.imagesPickerGalleryName || "").trim();
    }

    function createNewImagesPickerGallery() {
        var name;
        var gallery;

        if (!appImagesPicker || typeof appImagesPicker.createEmptyGallery !== "function") {
            notifyMessage("Images Picker is not ready to create a gallery.", "error");
            return;
        }

        name = global.prompt("Gallery name", "Gallery");
        if (name === null) {
            return;
        }

        gallery = appImagesPicker.createEmptyGallery(String(name || "").trim() || "Gallery");
        if (!gallery) {
            notifyMessage("Could not create the gallery.", "error");
            return;
        }

        setImagesPickerGalleryName(gallery.label);
        notifyMessage("Gallery created.", "success");
    }

    function closeActiveImagesPickerGallery() {
        var closed;
        var activeName;

        if (!appImagesPicker || typeof appImagesPicker.closeActiveGallery !== "function") {
            notifyMessage("Images Picker is not ready to close a gallery.", "error");
            return;
        }

        closed = appImagesPicker.closeActiveGallery();
        if (!closed) {
            notifyMessage("No active gallery to close.", "error");
            return;
        }

        activeName = getActiveImagesPickerTabLabel();
        setImagesPickerGalleryName(activeName);
        notifyMessage("Gallery closed.", "success");
    }

    function setImagesPickerGalleryName(name) {
        var normalized = String(name || "").trim();

        if (global.App && global.App.memory) {
            global.App.memory.imagesPickerGalleryName = normalized;
        }

        updateImagesPickerWindowTitle();
        return normalized;
    }

    function updateImagesPickerWindowTitle() {
        var imagesWindow = WindowsManager.getWindowByWindowId("images-picker");
        var galleryName = getImagesPickerGalleryName();

        if (!imagesWindow) {
            return;
        }

        imagesWindow.setTitle(galleryName ? "Images Picker - " + galleryName : "Images Picker");
    }

    function renameImagesPickerGallery() {
        var currentName = getActiveImagesPickerTabLabel() || getImagesPickerGalleryName();
        var nextName = global.prompt("Gallery name", currentName || "");
        var normalizedName;
        var finalName;

        if (nextName === null) {
            return;
        }

        normalizedName = String(nextName || "").trim() || "Gallery";
        finalName = renameActiveImagesPickerTabLabel(normalizedName) || normalizedName;
        setImagesPickerGalleryName(finalName);
        notifyMessage("Gallery renamed.", "success");
    }

    function getActiveImagesPickerTabLabel() {
        var activeTab;

        if (!appImagesPicker || !appImagesPicker.bodyTabs || !appImagesPicker.bodyTabs.element) {
            return "";
        }

        activeTab = appImagesPicker.bodyTabs.element.querySelector(".tabs-header .tabs-tab.is-active");
        return activeTab ? String(activeTab.textContent || "").trim() : "";
    }

    function renameActiveImagesPickerTabLabel(name) {
        var tabs;
        var activeTab;
        var normalizedName = String(name || "").trim();
        var used = {};
        var suffix = 2;
        var uniqueName;

        if (!normalizedName || !appImagesPicker || !appImagesPicker.bodyTabs || !appImagesPicker.bodyTabs.element) {
            return normalizedName;
        }

        tabs = appImagesPicker.bodyTabs.element.querySelectorAll(".tabs-header .tabs-tab");
        activeTab = appImagesPicker.bodyTabs.element.querySelector(".tabs-header .tabs-tab.is-active");
        Array.prototype.forEach.call(tabs, function(tab) {
            var key;

            if (tab === activeTab) {
                return;
            }

            key = String(tab.textContent || "").trim().toLowerCase();
            if (key) {
                used[key] = true;
            }
        });

        uniqueName = normalizedName;
        while (used[uniqueName.toLowerCase()]) {
            uniqueName = normalizedName + " (" + suffix + ")";
            suffix += 1;
        }

        if (activeTab) {
            activeTab.textContent = uniqueName;
        }

        return uniqueName;
    }

    function exportImagesPickerGalleryPreset() {
        var gallerySnapshot;

        if (!appImagesPicker || typeof appImagesPicker.getActiveLibrarySnapshot !== "function") {
            notifyMessage("Images Picker is not ready to export a gallery.", "error");
            return;
        }

        gallerySnapshot = appImagesPicker.getActiveLibrarySnapshot();
        if (!gallerySnapshot || !Array.isArray(gallerySnapshot.images) || !gallerySnapshot.images.length) {
            notifyMessage("No active gallery to export.", "error");
            return;
        }

        downloadTextAsFile(
            JSON.stringify(gallerySnapshot, null, 2),
            "images-picker-gallery.json",
            "application/json"
        );
        notifyMessage("Gallery exported.", "success");
    }

    function importImagesPickerGalleryPreset() {
        pickSingleFile(".txt,.json,text/plain,application/json", function(file) {
            var fileName = String(file && file.name || "").toLowerCase();
            var reader = new FileReader();

            if (/\.txt$/i.test(fileName)) {
                if (!appImagesPicker || typeof appImagesPicker.addLibraryFileAsTab !== "function") {
                    notifyMessage("Images Picker is not ready to import a gallery.", "error");
                    return;
                }

                appImagesPicker.addLibraryFileAsTab(file, {
                    onAdded: function(tabInfo) {
                        var label = tabInfo && tabInfo.label ? tabInfo.label : "";

                        if (label) {
                            setImagesPickerGalleryName(label);
                        }
                        notifyMessage("Gallery imported in a new tab.", "success");
                    },
                    onError: function() {
                        notifyMessage("Could not import gallery file.", "error");
                    }
                });
                return;
            }

            reader.onload = function() {
                var parsed;

                try {
                    parsed = JSON.parse(String(reader.result || "{}"));
                } catch (error) {
                    notifyMessage("Invalid gallery preset file.", "error");
                    return;
                }

                if (isGalleryJsonPayload(parsed)) {
                    importGalleryJsonAsNewTab(parsed);
                    return;
                }

                applyImportedImagesPickerPreset(parsed);
            };
            reader.onerror = function() {
                notifyMessage("Could not read gallery preset file.", "error");
            };
            reader.readAsText(file);
        });
    }

    function isGalleryJsonPayload(payload) {
        return !!(payload &&
            payload.format === "images-picker-gallery-v1" &&
            Array.isArray(payload.images) &&
            payload.images.length);
    }

    function importGalleryJsonAsNewTab(galleryData) {
        if (!appImagesPicker || typeof appImagesPicker.addLibraryJsonAsTab !== "function") {
            notifyMessage("Images Picker is not ready to import gallery JSON.", "error");
            return;
        }

        appImagesPicker.addLibraryJsonAsTab(galleryData, {
            onAdded: function(tabInfo) {
                var label = tabInfo && tabInfo.label ? tabInfo.label : "";

                if (label) {
                    setImagesPickerGalleryName(label);
                }
                notifyMessage("Gallery imported in a new tab.", "success");
            },
            onError: function() {
                notifyMessage("Could not import gallery JSON.", "error");
            }
        });
    }

    function applyImportedImagesPickerPreset(presetData) {
        var source;
        var importedBrush;

        if (!presetData || typeof presetData !== "object") {
            notifyMessage("Invalid gallery preset payload.", "error");
            return;
        }

        source = presetData.brush && typeof presetData.brush === "object" ?
            presetData.brush :
            presetData;

        importedBrush = setCurrentImageBrush(extend(extend({}, getCurrentImageBrush()), {
            dataUrl: typeof source.dataUrl === "string" && source.dataUrl ? source.dataUrl : null,
            width: parseInt(source.width, 10) || 0,
            height: parseInt(source.height, 10) || 0,
            size: source.size,
            angle: source.angle,
            autoRotate: source.autoRotate,
            autoRotateSpeed: source.autoRotateSpeed,
            flipVertical: source.flipVertical,
            flipHorizontal: source.flipHorizontal,
            grayscale: source.grayscale,
            useRealSize: source.useRealSize,
            colorize: source.colorize,
            tintKeepShading: source.tintKeepShading,
            crazy: source.crazy,
            crazy2: source.crazy2,
            crazyBrightness: source.crazyBrightness,
            opacity: source.opacity,
            outline: source.outline
        }));

        if (typeof presetData.scaleSpeed !== "undefined") {
            setCurrentImageBrushScaleSpeed(presetData.scaleSpeed);
        }

        if (typeof presetData.name === "string") {
            renameActiveImagesPickerTabLabel(setImagesPickerGalleryName(presetData.name));
        }

        syncImagesPickerFromBrush(importedBrush);
        syncImageBrushCrazyOptions(!!(importedBrush.crazy || importedBrush.crazy2), !!importedBrush.crazy2);
        notifyMessage("Gallery preset imported.", "success");
    }

    function importCurrentImageBrushFromImageFile() {
        pickSingleFile("image/*", function(file) {
            var reader = new FileReader();

            if (appImagesPicker && typeof appImagesPicker.addImageFileToActiveTab === "function") {
                appImagesPicker.addImageFileToActiveTab(file);
            }

            reader.onload = function() {
                applyCurrentImageBrushDataUrl(String(reader.result || ""));
            };
            reader.onerror = function() {
                notifyMessage("Could not read image file.", "error");
            };
            reader.readAsDataURL(file);
        });
    }

    function applyCurrentImageBrushDataUrl(dataUrl) {
        var image;

        if (!dataUrl) {
            notifyMessage("Invalid image data.", "error");
            return;
        }

        image = new Image();
        image.onload = function() {
            var importedBrush = setCurrentImageBrush(extend(extend({}, getCurrentImageBrush()), {
                dataUrl: dataUrl,
                width: image.naturalWidth || image.width || 0,
                height: image.naturalHeight || image.height || 0,
                useRealSize: true
            }));

            if (global.PaintTools && typeof global.PaintTools.use === "function") {
                global.PaintTools.use("IMAGES");
            }

            syncImagesPickerFromBrush(importedBrush);
            notifyMessage("Image imported.", "success");
        };
        image.onerror = function() {
            notifyMessage("Could not decode image file.", "error");
        };
        image.src = dataUrl;
    }

    function exportCurrentImageBrushAsPng(fileName) {
        var brush = getCurrentImageBrush();

        if (!brush || !brush.dataUrl) {
            notifyMessage("No image selected to export.", "error");
            return;
        }

        triggerFileDownload(brush.dataUrl, normalizeDownloadName(fileName, "image-brush.png"));
        notifyMessage("Image exported.", "success");
    }

    function saveCurrentImageBrushAsWithPrompt() {
        var nextName = global.prompt("Save image as", "image-brush.png");

        if (nextName === null) {
            return;
        }

        exportCurrentImageBrushAsPng(nextName);
    }

    function removeCurrentImageBrushImage() {
        var removedFromGallery = false;

        if (appImagesPicker && typeof appImagesPicker.removeSelectedImageFromActiveTab === "function") {
            removedFromGallery = appImagesPicker.removeSelectedImageFromActiveTab({
                silentErrors: true
            }) === true;
        }

        var clearedBrush = setCurrentImageBrush(extend(extend({}, getCurrentImageBrush()), {
            dataUrl: null,
            width: 0,
            height: 0,
            useRealSize: false
        }));

        syncImagesPickerFromBrush(clearedBrush);
        notifyMessage(
            removedFromGallery ?
                "Image removed from gallery, preview and memory." :
                "Image removed from preview and memory.",
            "success"
        );
    }

    function resetCurrentImageBrushPreset() {
        var resetBrush = setCurrentImageBrush(DEFAULT_IMAGE_BRUSH);

        setCurrentImageBrushScaleSpeed(DEFAULT_IMAGE_BRUSH_SCALE_SPEED);
        syncImagesPickerFromBrush(resetBrush);
        syncImageBrushCrazyOptions(false);
        notifyMessage("Image preset reset.", "success");
    }

    function applyTotallyCrazyImageBrushPreset() {
        var crazyBrush = setCurrentImageBrush(extend(extend({}, getCurrentImageBrush()), {
            crazy: true,
            crazy2: false,
            colorize: false,
            tintKeepShading: false,
            useRealSize: false,
            autoRotate: true,
            autoRotateSpeed: 10,
            angle: 0,
            flipVertical: false,
            flipHorizontal: false,
            grayscale: false
        }));

        setCurrentImageBrushScaleSpeed(5);
        syncImagesPickerFromBrush(crazyBrush);
        syncImageBrushCrazyOptions(true, false);
        notifyMessage("Totally crazy preset applied.", "success");
    }

    function syncImagesPickerFromBrush(brush) {
        var normalizedBrush = brush || getCurrentImageBrush();
        var scaleSpeed = getCurrentImageBrushScaleSpeed();

        if (!appImagesPicker) {
            return;
        }

        if (appImagesPicker.setOpacity) {
            appImagesPicker.setOpacity(normalizeImageBrushOpacity(normalizedBrush.opacity), true);
        }
        if (appImagesPicker.setBrushSize) {
            appImagesPicker.setBrushSize(normalizedBrush.size, true);
        }
        if (appImagesPicker.setUseRealSize) {
            appImagesPicker.setUseRealSize(!!normalizedBrush.useRealSize, true);
        }
        if (appImagesPicker.setColorize) {
            appImagesPicker.setColorize(!!normalizedBrush.colorize, true);
        }
        if (appImagesPicker.setTintKeepShading) {
            appImagesPicker.setTintKeepShading(!!normalizedBrush.tintKeepShading, true);
        }
        if (appImagesPicker.setCrazy) {
            appImagesPicker.setCrazy(!!normalizedBrush.crazy, true);
        }
        if (appImagesPicker.setCrazy2) {
            appImagesPicker.setCrazy2(!!normalizedBrush.crazy2, true);
        }
        if (appImagesPicker.setCrazyBrightness) {
            appImagesPicker.setCrazyBrightness(normalizedBrush.crazyBrightness || 0, true);
        }
        if (appImagesPicker.setFrontColor) {
            appImagesPicker.setFrontColor(getFrontColor());
        }
        if (appImagesPicker.setScaleSpeed) {
            appImagesPicker.setScaleSpeed(scaleSpeed, true);
        }
        if (appImagesPicker.setImageAngle) {
            appImagesPicker.setImageAngle(normalizedBrush.angle || 0, true);
        }
        if (appImagesPicker.setAutoRotate) {
            appImagesPicker.setAutoRotate(!!normalizedBrush.autoRotate, true);
        }
        if (appImagesPicker.setAutoRotateSpeed) {
            appImagesPicker.setAutoRotateSpeed(normalizedBrush.autoRotateSpeed || 1, true);
        }
        if (appImagesPicker.setFlipVertical) {
            appImagesPicker.setFlipVertical(!!normalizedBrush.flipVertical, true);
        }
        if (appImagesPicker.setFlipHorizontal) {
            appImagesPicker.setFlipHorizontal(!!normalizedBrush.flipHorizontal, true);
        }
        if (appImagesPicker.setGrayscale) {
            appImagesPicker.setGrayscale(!!normalizedBrush.grayscale, true);
        }

        syncImagesPickerPreviewFromDataUrl(normalizedBrush.dataUrl, normalizedBrush.width, normalizedBrush.height);
    }

    function syncImagesPickerPreviewFromDataUrl(dataUrl, width, height) {
        var previewImage;

        if (!appImagesPicker || !appImagesPicker.setSelectedImage) {
            return;
        }

        if (!dataUrl) {
            appImagesPicker.setSelectedImage(null);
            return;
        }

        previewImage = new Image();
        previewImage.onload = function() {
            var rectWidth = previewImage.naturalWidth || previewImage.width || parseInt(width, 10) || 1;
            var rectHeight = previewImage.naturalHeight || previewImage.height || parseInt(height, 10) || 1;

            appImagesPicker.setSelectedImage({
                spriteImage: previewImage,
                rect: {
                    top: 0,
                    w: rectWidth,
                    h: rectHeight
                },
                slug: "IMPORTED"
            });
        };
        previewImage.onerror = function() {
            appImagesPicker.setSelectedImage(null);
        };
        previewImage.src = dataUrl;
    }

    function getSerializableImageBrush(brush) {
        var current = brush || getCurrentImageBrush();

        return {
            dataUrl: current.dataUrl || null,
            width: current.width || 0,
            height: current.height || 0,
            size: current.size,
            angle: current.angle,
            autoRotate: !!current.autoRotate,
            autoRotateSpeed: current.autoRotateSpeed,
            flipVertical: !!current.flipVertical,
            flipHorizontal: !!current.flipHorizontal,
            grayscale: !!current.grayscale,
            useRealSize: !!current.useRealSize,
            colorize: !!current.colorize,
            tintKeepShading: !!current.tintKeepShading,
            crazy: !!current.crazy,
            crazy2: !!current.crazy2,
            crazyBrightness: normalizeImageBrushCrazyBrightness(current.crazyBrightness),
            opacity: normalizeImageBrushOpacity(current.opacity),
            outline: normalizeImageBrushOutline(current.outline)
        };
    }

    function pickSingleFile(accept, onPick) {
        var input = document.createElement("input");

        input.type = "file";
        input.accept = accept || "*/*";
        input.style.display = "none";
        input.addEventListener("change", function() {
            var file = input.files && input.files[0] ? input.files[0] : null;

            if (input.parentNode) {
                input.parentNode.removeChild(input);
            }

            if (!file || typeof onPick !== "function") {
                return;
            }

            onPick(file);
        });

        document.body.appendChild(input);
        input.click();
    }

    function triggerFileDownload(url, fileName) {
        var anchor = document.createElement("a");

        anchor.href = url;
        anchor.download = fileName || "download";
        anchor.style.display = "none";
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
    }

    function downloadTextAsFile(content, fileName, mimeType) {
        var blob = new Blob([String(content || "")], {
            type: mimeType || "text/plain"
        });
        var blobUrl = URL.createObjectURL(blob);

        triggerFileDownload(blobUrl, normalizeDownloadName(fileName, "download.txt"));
        global.setTimeout(function() {
            URL.revokeObjectURL(blobUrl);
        }, 1000);
    }

    function normalizeDownloadName(fileName, fallbackName) {
        var name = String(fileName || "").trim();

        if (!name) {
            return fallbackName;
        }

        return name.replace(/[\\\\/:*?"<>|]+/g, "_");
    }

    function getCurrentEmojiBrush() {
        if (!global.App || !global.App.memory) {
            return normalizeEmojiBrush(DEFAULT_EMOJI_BRUSH);
        }

        if (!global.App.memory.currentEmojiBrush) {
            return setCurrentEmojiBrush(DEFAULT_EMOJI_BRUSH);
        }

        return global.App.memory.currentEmojiBrush;
    }

    function getCurrentImageBrush() {
        if (!global.App || !global.App.memory) {
            return normalizeImageBrush(DEFAULT_IMAGE_BRUSH);
        }

        if (!global.App.memory.currentImageBrush) {
            return setCurrentImageBrush(DEFAULT_IMAGE_BRUSH);
        }

        return global.App.memory.currentImageBrush;
    }

    function setCurrentImageBrush(imageBrush) {
        var previous = global.App && global.App.memory ? global.App.memory.currentImageBrush : null;
        var brush = normalizeImageBrush(imageBrush, previous);

        if (previous && previous.dataUrl === brush.dataUrl) {
            brush.image = previous.image || null;
        }

        preloadImageBrushImage(brush);

        if (global.App && global.App.memory) {
            global.App.memory.currentImageBrush = brush;
        }

        return brush;
    }

    function adjustCurrentImageBrushSize(delta, options) {
        var current = getCurrentImageBrush();
        var step = parseInt(delta, 10);
        var nextSize;
        var nextBrush;

        if (isNaN(step) || step === 0) {
            return current;
        }

        nextSize = normalizeImageBrushSize((parseInt(current.size, 10) || DEFAULT_IMAGE_BRUSH.size) + step);
        nextBrush = setCurrentImageBrush(extend(extend({}, current), {
            size: nextSize,
            useRealSize: false
        }));

        if (appImagesPicker) {
            if (appImagesPicker.setUseRealSize) {
                appImagesPicker.setUseRealSize(false, true);
            }
            if (appImagesPicker.setBrushSize) {
                appImagesPicker.setBrushSize(nextSize, true);
            }
        }

        if (!options || options.silent !== true) {
            notifyImageBrushSizeChanged(nextSize);
        }

        return nextBrush;
    }

    function getCurrentImageBrushScaleSpeed() {
        if (!global.App || !global.App.memory) {
            return normalizeImageBrushScaleSpeed(DEFAULT_IMAGE_BRUSH_SCALE_SPEED);
        }

        if (typeof global.App.memory.currentImageBrushScaleSpeed === "undefined") {
            return setCurrentImageBrushScaleSpeed(DEFAULT_IMAGE_BRUSH_SCALE_SPEED);
        }

        return normalizeImageBrushScaleSpeed(global.App.memory.currentImageBrushScaleSpeed);
    }

    function setCurrentImageBrushScaleSpeed(speed) {
        var normalized = normalizeImageBrushScaleSpeed(speed);

        if (global.App && global.App.memory) {
            global.App.memory.currentImageBrushScaleSpeed = normalized;
        }

        if (appImagesPicker && appImagesPicker.setScaleSpeed) {
            appImagesPicker.setScaleSpeed(normalized, true);
        }

        return normalized;
    }

    function normalizeImageBrushScaleSpeed(speed) {
        var numericSpeed = parseInt(speed, 10);

        if (isNaN(numericSpeed)) {
            numericSpeed = DEFAULT_IMAGE_BRUSH_SCALE_SPEED;
        }

        return Math.max(1, Math.min(5, numericSpeed));
    }

    function notifyImageBrushSizeChanged(size) {
        global.dispatchEvent(new global.CustomEvent("paint-image-brush-size-change", {
            detail: {
                size: size
            }
        }));
    }

    function normalizeImageBrush(imageBrush, previous) {
        var normalized = imageBrush || DEFAULT_IMAGE_BRUSH;
        var dataUrl = typeof normalized.dataUrl === "string" && normalized.dataUrl ? normalized.dataUrl : null;
        var width = parseInt(normalized.width, 10) || 0;
        var height = parseInt(normalized.height, 10) || 0;
        var size = normalizeImageBrushSize(normalized.size || (previous && previous.size) || DEFAULT_IMAGE_BRUSH.size);
        var useRealSize = !!(normalized.useRealSize);

        return {
            dataUrl: dataUrl,
            width: Math.max(0, width),
            height: Math.max(0, height),
            size: size,
            angle: normalizeImageBrushAngle(normalized.angle),
            autoRotate: !!normalized.autoRotate,
            autoRotateSpeed: normalizeImageBrushAutoRotateSpeed(normalized.autoRotateSpeed),
            flipVertical: !!normalized.flipVertical,
            flipHorizontal: !!normalized.flipHorizontal,
            grayscale: !!normalized.grayscale,
            useRealSize: useRealSize,
            colorize: !!normalized.colorize,
            tintKeepShading: !!normalized.tintKeepShading,
            crazy: !!normalized.crazy && !normalized.crazy2,
            crazy2: !!normalized.crazy2,
            crazyBrightness: normalizeImageBrushCrazyBrightness(normalized.crazyBrightness),
            opacity: normalizeImageBrushOpacity(normalized.opacity),
            outline: normalizeImageBrushOutline(normalized.outline),
            image: null
        };
    }

    // Silhouette of the brush image, in its own pixel space. Fewer than three
    // points cannot describe a shape, so anything shorter is dropped.
    function normalizeImageBrushOutline(outline) {
        var points;

        if (!Array.isArray(outline)) {
            return [];
        }

        points = outline.map(function(point) {
            return {
                x: Number(point && point.x),
                y: Number(point && point.y)
            };
        }).filter(function(point) {
            return isFinite(point.x) && isFinite(point.y);
        });

        return points.length >= 3 ? points : [];
    }

    function normalizeImageBrushAngle(angle) {
        var numericAngle = parseInt(angle, 10);

        if (isNaN(numericAngle)) {
            numericAngle = 0;
        }

        return Math.max(0, Math.min(360, numericAngle));
    }

    function normalizeImageBrushAutoRotateSpeed(speed) {
        var numericSpeed = parseInt(speed, 10);

        if (isNaN(numericSpeed)) {
            numericSpeed = 1;
        }

        return Math.max(1, Math.min(10, numericSpeed));
    }

    function normalizeImageBrushOpacity(value) {
        var opacity = parseInt(value, 10);

        if (isNaN(opacity)) {
            opacity = DEFAULT_IMAGE_BRUSH.opacity;
        }

        return Math.max(0, Math.min(100, opacity));
    }

    function normalizeImageBrushCrazyBrightness(value) {
        var brightness = parseInt(value, 10);

        if (isNaN(brightness)) {
            brightness = 0;
        }

        return Math.max(-100, Math.min(100, brightness));
    }

    function syncColorModesFromPicker(picker) {
        setCurrentImageBrush(extend(extend({}, getCurrentImageBrush()), {
            colorize: !!(picker && picker.colorize),
            tintKeepShading: !!(picker && picker.tintKeepShading),
            crazy: !!(picker && picker.crazy),
            crazy2: !!(picker && picker.crazy2)
        }));
    }

    function syncImageBrushCrazyOptions(enabled, isCrazy2) {
        var api = global.ToolsCrazyOptionsApi;

        if (!api) {
            return;
        }

        if (enabled) {
            if (typeof api.setOptions === "function") {
                api.setOptions({ active: true });
            }

            if (global.App && global.App.memory) {
                global.App.memory.rainbowCrazyMode = true;
            }

            if (!isCrazy2) {
                if (typeof api.applySetup === "function") {
                    api.applySetup("random-lines-crazy");
                } else if (typeof api.selectCrazyPreset === "function") {
                    api.selectCrazyPreset();
                }
            }

            selectCrazyColorPickerFirstColumnCenterColor();
            return;
        }

        if (typeof api.resetSetup === "function") {
            api.resetSetup();
        }

        if (typeof api.setOptions === "function") {
            api.setOptions({ active: false });
        }

        if (global.App && global.App.memory) {
            global.App.memory.rainbowCrazyMode = false;
        }
    }

    function selectCrazyColorPickerFirstColumnCenterColor() {
        var api = global.CrazyColorPickerApi;

        if (api && typeof api.selectFirstColumnCenterColor === "function") {
            api.selectFirstColumnCenterColor();
        }
    }

    function normalizeImageBrushSize(size) {
        var numericSize = parseInt(size, 10);

        if (isNaN(numericSize)) {
            numericSize = DEFAULT_IMAGE_BRUSH.size;
        }

        return Math.max(16, Math.min(512, numericSize));
    }

    function preloadImageBrushImage(brush) {
        if (!brush || !brush.dataUrl || brush.image) {
            return;
        }

        brush.image = new Image();
        brush.image.src = brush.dataUrl;
    }

    function setCurrentEmojiBrush(emoji) {
        var previous = global.App && global.App.memory ? global.App.memory.currentEmojiBrush : null;
        var brush = normalizeEmojiBrush(emoji, previous);

        if (previous && previous.svgUrl === brush.svgUrl) {
            brush.image = previous.image || null;
        }

        preloadEmojiBrushImage(brush);

        if (global.App && global.App.memory) {
            global.App.memory.currentEmojiBrush = brush;
        }

        return brush;
    }

    function normalizeEmojiBrush(emoji, previous) {
        var unicode;
        var name;
        var svgUrl;
        var size;

        if (!emoji) {
            emoji = DEFAULT_EMOJI_BRUSH;
        }

        if (typeof emoji === "string") {
            unicode = emoji;
            name = "";
            svgUrl = null;
        } else {
            unicode = emoji.unicode || DEFAULT_EMOJI_BRUSH.unicode;
            name = emoji.name || emoji.annotation || "";
            svgUrl = emoji.svgUrl || emoji.url || null;
            size = emoji.size;
        }

        return {
            unicode: unicode,
            name: name,
            svgUrl: svgUrl || getTwemojiSvgUrl(unicode),
            size: normalizeEmojiBrushSize(size || (previous && previous.size) || DEFAULT_EMOJI_BRUSH.size),
            image: null
        };
    }

    function normalizeEmojiBrushSize(size) {
        var numericSize = parseInt(size, 10);

        if (isNaN(numericSize)) {
            numericSize = DEFAULT_EMOJI_BRUSH.size;
        }

        return Math.max(16, Math.min(512, numericSize));
    }

    function preloadEmojiBrushImage(brush) {
        if (!brush || !brush.svgUrl || brush.image) {
            return;
        }

        brush.image = new Image();
        brush.image.crossOrigin = "anonymous";
        brush.image.src = brush.svgUrl;
    }

    function getTwemojiSvgUrl(unicode) {
        var codePoints;

        if (!unicode) {
            return null;
        }

        codePoints = Array.from(unicode).map(function(character) {
            return character.codePointAt(0).toString(16);
        }).filter(function(codePoint, index, allCodePoints) {
            return codePoint !== "fe0f" || allCodePoints[index + 1] === "20e3";
        });

        if (!codePoints.length) {
            return null;
        }

        return "https://cdn.jsdelivr.net/gh/twitter/twemoji@14.0.2/assets/svg/" + codePoints.join("-") + ".svg";
    }

    function openHarmonographWindow() {
        var existingWindow = WindowsManager.getWindowByWindowId("harmonograph");
        var harmonographWidth = 441;
        var harmonographHeight = 602;
        var harmonographWindow;

        if (existingWindow) {
            existingWindow.setTitle("Harmonograph");
            WindowsManager.bringToFront(existingWindow);
            return appHarmonograph;
        }

        harmonographWindow = WindowsManager.create({
            id: "harmonograph-window",
            windowId: "harmonograph",
            title: "Harmonograph",
            type: "TOOL",
            x: 120,
            y: 160,
            width: harmonographWidth + 16,
            height: harmonographHeight + 36,
            minWidth: 320,
            minHeight: 260,
            resizable: true,
            scrollBarX: false,
            scrollBarY: false,
            contentCentered: false,
            contentId: "harmonograph-window-content",
            beforeClose: function() {
                if (appHarmonograph) {
                    harmonographBrushCanvas = appHarmonograph.getDrawingCanvas();
                    appHarmonograph.destroy();
                    appHarmonograph = null;
                }
                return true;
            }
        });

        harmonographWindow.element.className += " wm-window-harmonograph";

        appHarmonograph = Harmonograph({
            id: "app-harmonograph",
            containerId: harmonographWindow.contentId,
            width: harmonographWidth,
            height: harmonographHeight
        });

        harmonographWindow.scaleToContent(harmonographWidth, harmonographHeight);
        return appHarmonograph;
    }

    function getHarmonographApi() {
        return appHarmonograph;
    }

    function getHarmonographBrushCanvas() {
        if (appHarmonograph && typeof appHarmonograph.getDrawingCanvas === "function") {
            return appHarmonograph.getDrawingCanvas();
        }

        return harmonographBrushCanvas;
    }

    function renderLayersPanelToolsRow(toolsRowElement, layersPanel) {
        var blockButton;
        var opacityRange;
        var opacityValue;
        var activeTargetLabel;

        if (!toolsRowElement || !layersPanel) {
            return;
        }

        toolsRowElement.innerHTML = [
            '<div class="layers-panel-tools-row">',
                '<button class="layers-panel-toolbar-btn layers-panel-block-btn" type="button" title="Block layer" aria-label="Block layer">Block</button>',
                '<label class="layers-panel-opacity-control" for="layers-panel-opacity-range">Opacity</label>',
                '<input id="layers-panel-opacity-range" class="layers-panel-opacity-range" type="range" min="0" max="100" step="1" value="100" aria-label="Layer opacity">',
                '<span class="layers-panel-opacity-value">100%</span>',
                '<span class="layers-panel-active-target-label" aria-live="polite">Active Target: Layer</span>',
            '</div>'
        ].join("");

        blockButton = toolsRowElement.querySelector(".layers-panel-block-btn");
        opacityRange = toolsRowElement.querySelector(".layers-panel-opacity-range");
        opacityValue = toolsRowElement.querySelector(".layers-panel-opacity-value");
        activeTargetLabel = toolsRowElement.querySelector(".layers-panel-active-target-label");

        function syncOpacityValueLabel() {
            var value = parseInt(opacityRange.value, 10);

            if (!opacityValue) {
                return;
            }

            if (isNaN(value)) {
                value = 100;
            }
            opacityValue.textContent = value + "%";
        }

        blockButton.addEventListener("click", function() {
            if (layersPanel.toggleActiveNodeBlocked()) {
                updateLayersPanelFooterState(layersPanel);
            }
        });
        opacityRange.addEventListener("input", function() {
            var value = parseInt(opacityRange.value, 10);

            if (isNaN(value)) {
                return;
            }

            if (layersPanel.setActiveLayerOpacity) {
                layersPanel.setActiveLayerOpacity(value);
            }
            syncOpacityValueLabel();
            updateLayersPanelFooterState(layersPanel);
        });
        opacityRange.addEventListener("change", syncOpacityValueLabel);
        syncOpacityValueLabel();
        if (activeTargetLabel) {
            activeTargetLabel.textContent = layersPanel.getActivePreview &&
                layersPanel.getActivePreview() === "mask" ?
                "Active Target: Mask" :
                "Active Target: Layer";
        }
        updateLayersPanelFooterState(layersPanel);
    }

    function renderLayersPanelFooter(footerElement, layersPanel) {
        var addButton;
        var addFolderButton;
        var removeButton;
        var addMaskButton;
        var removeMaskButton;

        if (!footerElement || !layersPanel) {
            return;
        }

        footerElement.innerHTML = [
            '<div class="layers-panel-footer-row">',
                '<button class="layers-panel-footer-btn layers-panel-add-btn" type="button" title="Add layer" aria-label="Add layer">+</button>',
                '<button class="layers-panel-footer-btn layers-panel-remove-btn" type="button" title="Remove layer" aria-label="Remove layer">\u2212</button>',
                '<button class="layers-panel-footer-btn layers-panel-add-folder-btn" type="button" title="Add folder" aria-label="Add folder">Add Folder</button>',
            '</div>',
            '<div class="layers-panel-footer-row">',
                '<button class="layers-panel-footer-btn layers-panel-add-mask-btn" type="button" title="Add mask" aria-label="Add mask">Add Mask</button>',
                '<button class="layers-panel-footer-btn layers-panel-remove-mask-btn" type="button" title="Remove mask" aria-label="Remove mask">Rem. Mask</button>',
            '</div>'
        ].join("");

        addButton = footerElement.querySelector(".layers-panel-add-btn");
        addFolderButton = footerElement.querySelector(".layers-panel-add-folder-btn");
        removeButton = footerElement.querySelector(".layers-panel-remove-btn");
        addMaskButton = footerElement.querySelector(".layers-panel-add-mask-btn");
        removeMaskButton = footerElement.querySelector(".layers-panel-remove-mask-btn");

        addButton.addEventListener("click", function() {
            if (activePaintBoard && activePaintBoard.addLayer) {
                activePaintBoard.addLayer();
                syncLayersPanelLayers(activePaintBoard);
                updateLayersPanelFooterState(layersPanel);
                return;
            }

            layersPanel.addLayer();
        });
        addFolderButton.addEventListener("click", function() {
            if (!activePaintBoard || !activePaintBoard.addFolder) {
                return;
            }

            activePaintBoard.addFolder();
            syncLayersPanelLayers(activePaintBoard);
            updateLayersPanelFooterState(layersPanel);
        });
        removeButton.addEventListener("click", function() {
            executeApplicationMenuAction("deleteLayer");
        });
        addMaskButton.addEventListener("click", function() {
            layersPanel.addMaskToActiveLayer();
            updateLayersPanelFooterState(layersPanel);
        });
        removeMaskButton.addEventListener("click", function() {
            layersPanel.removeMaskFromActiveLayer();
            updateLayersPanelFooterState(layersPanel);
        });
        updateLayersPanelFooterState(layersPanel);
    }

    function updateLayersPanelFooterState(layersPanel) {
        var footerElement;
        var removeButton;
        var addFolderButton;
        var addMaskButton;
        var removeMaskButton;
        var blockButton;
        var opacityRange;
        var opacityValue;
        var activeTargetLabel;
        var activeLayer;
        var activeNode;
        var isFolderActive;
        var manager;
        var layers;
        var selectedIds;
        var hasMask;
        var activeOpacity;

        if (!layersPanel || !layersPanel.element) {
            return;
        }

        footerElement = layersPanel.element.closest(".wm-window");
        removeButton = footerElement &&
            footerElement.querySelector(".layers-panel-remove-btn");
        addFolderButton = footerElement &&
            footerElement.querySelector(".layers-panel-add-folder-btn");
        addMaskButton = footerElement &&
            footerElement.querySelector(".layers-panel-add-mask-btn");
        removeMaskButton = footerElement &&
            footerElement.querySelector(".layers-panel-remove-mask-btn");
        blockButton = footerElement &&
            footerElement.querySelector(".layers-panel-block-btn");
        opacityRange = footerElement &&
            footerElement.querySelector(".layers-panel-opacity-range");
        opacityValue = footerElement &&
            footerElement.querySelector(".layers-panel-opacity-value");
        activeTargetLabel = footerElement &&
            footerElement.querySelector(".layers-panel-active-target-label");
        activeLayer = layersPanel.getActiveLayer && layersPanel.getActiveLayer();
        activeNode = layersPanel.getActiveNode ?
            layersPanel.getActiveNode() :
            activeLayer;
        isFolderActive = !!activeNode && activeNode.layerType === "folder";
        manager = global.PaintBoardLayersManager;
        layers = layersPanel.getLayers ? layersPanel.getLayers() : [];
        selectedIds = layersPanel.getSelectedLayerIds ? layersPanel.getSelectedLayerIds() : [];
        hasMask = !!(activeLayer && activeLayer.mask);
        activeOpacity = Math.round(Number(activeLayer && activeLayer.opacity));
        if (isNaN(activeOpacity)) {
            activeOpacity = 100;
        }
        if (activeOpacity < 0) {
            activeOpacity = 0;
        }
        if (activeOpacity > 100) {
            activeOpacity = 100;
        }

        if (removeButton) {
            removeButton.disabled = !manager || !manager.canDeleteSelection(layers, selectedIds);
            removeButton.setAttribute(
                "aria-disabled",
                removeButton.disabled ? "true" : "false"
            );
        }
        if (addFolderButton) {
            addFolderButton.disabled = !activePaintBoard || !activePaintBoard.addFolder;
            addFolderButton.setAttribute(
                "aria-disabled",
                addFolderButton.disabled ? "true" : "false"
            );
        }
        if (blockButton) {
            // Folders can be locked too (isEffectivelyBlocked() inherits it
            // to every descendant board-side); only Background stays fixed.
            blockButton.disabled = !activeNode || !!activeNode.background;
            blockButton.setAttribute(
                "aria-disabled",
                blockButton.disabled ? "true" : "false"
            );
        }
        if (addMaskButton) {
            addMaskButton.disabled = !activeLayer ||
                !!activeLayer.background ||
                hasMask ||
                isFolderActive;
            addMaskButton.setAttribute(
                "aria-disabled",
                addMaskButton.disabled ? "true" : "false"
            );
        }
        if (removeMaskButton) {
            removeMaskButton.disabled = !hasMask || isFolderActive;
            removeMaskButton.setAttribute(
                "aria-disabled",
                removeMaskButton.disabled ? "true" : "false"
            );
        }
        if (opacityRange) {
            opacityRange.disabled = !activeLayer || isFolderActive;
            opacityRange.value = String(activeOpacity);
            opacityRange.setAttribute(
                "aria-disabled",
                opacityRange.disabled ? "true" : "false"
            );
        }
        if (opacityValue) {
            opacityValue.textContent = activeOpacity + "%";
        }
        if (activeTargetLabel) {
            activeTargetLabel.textContent = isFolderActive ?
                "Active Target: Folder" :
                (layersPanel.getActivePreview && layersPanel.getActivePreview() === "mask" ?
                    "Active Target: Mask" :
                    "Active Target: Layer");
        }

        // Keeps the main "Layer" menu bar in sync with the exact same
        // predicates, from the layers panel's own (more complete) set of
        // triggers - this function already runs on every selection/active-
        // node/hierarchy change.
        if (global.AppMenuApi && global.AppMenuApi.syncLayerCommandState) {
            global.AppMenuApi.syncLayerCommandState();
        }
    }

    function openTheGlobalGoalsPickerWindow() {
        var existingWindow = WindowsManager.getWindowByWindowId("global-goals-picker");
        var pickerWindow;
        var activeGoal;

        if (existingWindow) {
            WindowsManager.bringToFront(existingWindow);
            return appGlobalGoalsPicker;
        }

        pickerWindow = WindowsManager.create({
            id: "global-goals-picker-window",
            windowId: "global-goals-picker",
            title: "",
            type: "TOOL",
            x: Math.max(6, global.innerWidth - 220),
            y: 200,
            width: 200,
            height: 227,
            resizable: false,
            minimizable: false,
            scrollBarX: false,
            scrollBarY: false,
            transparentFrame: true,
            cornerRadius: 4,
            boxShadow: "rgba(0, 0, 0, 0.5) 2px 2px 5px 0px",
            contentId: "global-goals-picker-content",
            beforeClose: function() {
                if (appGlobalGoalsPicker) {
                    appGlobalGoalsPicker.destroy();
                    appGlobalGoalsPicker = null;
                }
                return true;
            }
        });

        if (!pickerWindow) {
            return null;
        }

        pickerWindow.element.className += " wm-window-global-goals-picker";

        activeGoal = global.TheGlobalGoalsPickerGoalByColor ?
            global.TheGlobalGoalsPickerGoalByColor(getActiveColors().frontColor) :
            null;

        appGlobalGoalsPicker = TheGlobalGoalsPicker({
            containerId: pickerWindow.contentId,
            activeGoal: activeGoal && activeGoal.index,
            onChange: function(goal) {
                setActiveColor(goal.color);
            }
        });

        return appGlobalGoalsPicker;
    }

    function openTransparentFrameExampleWindow() {
        var existingWindow = WindowsManager.getWindowByWindowId("transparent-frame-example");

        if (existingWindow) {
            WindowsManager.bringToFront(existingWindow);
            return existingWindow;
        }

        return WindowsManager.create({
            id: "transparent-frame-example-window",
            windowId: "transparent-frame-example",
            title: "",
            type: "TOOL",
            x: 200,
            y: 100,
            width: 200,
            height: 227,
            resizable: false,
            minimizable: false,
            closable: true,
            scrollBarX: false,
            scrollBarY: false,
            transparentFrame: true,
            contentId: "transparent-frame-example-content"
        });
    }

    function openStarGeneratorWindow() {
        var existingWindow = WindowsManager.getWindowByWindowId("star-generator");

        if (existingWindow) {
            WindowsManager.bringToFront(existingWindow);
            return appStarGenerator;
        }

        var generatorWidth = 420;
        var generatorHeight = 560;
        var windowFrameWidth = 16;
        var windowFrameHeight = 36;
        var generatorWindow = WindowsManager.create({
            id: "star-generator-window",
            windowId: "star-generator",
            title: "Star",
            type: "TOOL",
            x: 280,
            y: 120,
            width: generatorWidth + windowFrameWidth,
            height: generatorHeight + windowFrameHeight,
            resizable: false,
            minimizable: false,
            scrollBarX: false,
            scrollBarY: false,
            contentId: "star-generator-window-content"
        });

        generatorWindow.element.className += " wm-window-star-generator";
        appStarGenerator = StarGenerator({
            id: "app-star-generator",
            containerId: generatorWindow.contentId,
            width: generatorWidth,
            height: generatorHeight,
            current: global.App.memory.currentStar,
            onChange: function(current) {
                global.App.memory.currentStar = current;
            },
            onCancel: function() {
                generatorWindow.close();
            },
            onGenerate: function(result) {
                global.App.memory.currentStar = result.current;
                global.App.memory.currentDesignedBrush = result.image;

                if (global.PaintTools) {
                    global.PaintTools.use("DESIGNED-BRUSH");
                }

                generatorWindow.close();
            }
        });

        generatorWindow.scaleToContent(appStarGenerator.getWidth(), appStarGenerator.getHeight());

        return appStarGenerator;
    }

    function openSvgExporterWindow() {
        var existingWindow = WindowsManager.getWindowByWindowId("svg-exporter");
        var exporterWidth = 900;
        var exporterHeight = 560;
        var frameWidth = 16;
        var frameHeight = 36;
        var exporterWindow;

        if (existingWindow) {
            WindowsManager.bringToFront(existingWindow);
            return appSvgExporter;
        }

        exporterWindow = WindowsManager.create({
            id: "svg-exporter-window",
            windowId: "svg-exporter",
            title: "SVG Exporter",
            titleBarIcon: {
                imageSrc: svgExporterIconUrl,
                alt: "SVG Exporter"
            },
            topBarGradient: {
                a: "#123477",
                b: "#9bc8ef",
                orientation: "horizontal"
            },
            type: "TOOL",
            x: 260,
            y: 110,
            width: exporterWidth + frameWidth,
            height: exporterHeight + frameHeight,
            minimizable: false,
            scrollBarX: false,
            scrollBarY: false,
            contentId: "svg-exporter-window-content",
            beforeClose: function() {
                if (appSvgExporter && appSvgExporter.destroy) {
                    appSvgExporter.destroy();
                }
                appSvgExporter = null;
                return true;
            }
        });

        exporterWindow.element.className += " wm-window-svg-exporter";

        appSvgExporter = SVGExporter({
            id: "app-svg-exporter",
            containerId: exporterWindow.contentId,
            width: exporterWidth,
            height: exporterHeight,
            onExportToLayer: function(payload) {
                var targetBoard = getActivePaintBoard();
                var newLayer;

                if (!targetBoard || !targetBoard.addLayer || !targetBoard.drawImage) {
                    notifyMessage("Open a paint board first.", "error");
                    return false;
                }

                if (targetBoard.floatingPaste && targetBoard.commitFloatingPaste) {
                    targetBoard.commitFloatingPaste();
                }

                newLayer = targetBoard.addLayer({
                    label: "SVG Layer"
                });
                if (newLayer && targetBoard.setActiveLayer) {
                    targetBoard.setActiveLayer(newLayer.id);
                }

                targetBoard.drawImage(payload.canvas, 0, 0);
                refreshLayersPanel(targetBoard);
                notifyMessage("SVG added as a new layer.", "success");
                return true;
            }
        });

        exporterWindow.scaleToContent(appSvgExporter.getWidth(), appSvgExporter.getHeight());
        return appSvgExporter;
    }

    function captureActiveLayerSnapshot(board) {
        var selectionMaskCanvas = board &&
            board.selection &&
            board.selection.maskCanvas;
        var selectionMaskContext;

        if (!board || !board.canvas || !board.context) {
            return null;
        }

        if (selectionMaskCanvas) {
            selectionMaskContext = selectionMaskCanvas.getContext("2d");
        }

        return {
            width: board.canvas.width,
            height: board.canvas.height,
            backgroundColor: board.backgroundColor,
            imageData: board.context.getImageData(0, 0, board.canvas.width, board.canvas.height),
            selectionMaskData: selectionMaskContext ?
                selectionMaskContext.getImageData(0, 0, board.canvas.width, board.canvas.height).data :
                null
        };
    }

    function restoreActiveLayerSnapshot(board, snapshot) {
        if (!board || !board.context || !snapshot || !snapshot.imageData) {
            return false;
        }

        board.context.putImageData(snapshot.imageData, 0, 0);
        return true;
    }

    function storeActiveLayerUndoSnapshot(board, snapshot) {
        if (!board || !snapshot || !snapshot.imageData) {
            return;
        }

        board.undoSnapshot = {
            width: snapshot.width,
            height: snapshot.height,
            backgroundColor: snapshot.backgroundColor,
            imageData: cloneImageData(snapshot.imageData)
        };
        notifyPaintBoardUndoChange(board);
    }

    function applyBrightnessContrastPreview(board, snapshot, options) {
        var imageData;

        if (!board || !board.context || !snapshot || !snapshot.imageData) {
            return false;
        }

        imageData = cloneImageData(snapshot.imageData);
        adjustBrightnessContrastImageData(
            imageData,
            options.brightness,
            options.contrast,
            options.useLegacy,
            snapshot.imageData,
            snapshot.selectionMaskData
        );
        board.context.putImageData(imageData, 0, 0);
        return true;
    }

    function adjustBrightnessContrastImageData(imageData, brightness, contrast, useLegacy, sourceImageData, selectionMaskData) {
        var data = imageData.data;
        var sourceData = sourceImageData && sourceImageData.data;
        var brightnessOffset = clampPercent(brightness) * 2.55;
        var contrastValue = clampPercent(contrast);
        var contrastFactor = useLegacy ?
            (259 * (contrastValue * 2.55 + 255)) / (255 * (259 - contrastValue * 2.55)) :
            1 + contrastValue / 100;
        var maskAlpha;
        var i;

        for (i = 0; i < data.length; i += 4) {
            data[i] = clampChannel((data[i] - 128) * contrastFactor + 128 + brightnessOffset);
            data[i + 1] = clampChannel((data[i + 1] - 128) * contrastFactor + 128 + brightnessOffset);
            data[i + 2] = clampChannel((data[i + 2] - 128) * contrastFactor + 128 + brightnessOffset);

            if (!selectionMaskData || !sourceData) {
                continue;
            }

            maskAlpha = selectionMaskData[i + 3] / 255;
            if (maskAlpha <= 0) {
                data[i] = sourceData[i];
                data[i + 1] = sourceData[i + 1];
                data[i + 2] = sourceData[i + 2];
                data[i + 3] = sourceData[i + 3];
            } else if (maskAlpha < 1) {
                data[i] = clampChannel(sourceData[i] + (data[i] - sourceData[i]) * maskAlpha);
                data[i + 1] = clampChannel(sourceData[i + 1] + (data[i + 1] - sourceData[i + 1]) * maskAlpha);
                data[i + 2] = clampChannel(sourceData[i + 2] + (data[i + 2] - sourceData[i + 2]) * maskAlpha);
                data[i + 3] = sourceData[i + 3];
            }
        }
    }

    function cloneImageData(imageData) {
        return new ImageData(
            new Uint8ClampedArray(imageData.data),
            imageData.width,
            imageData.height
        );
    }

    function clampPercent(value) {
        var number = parseInt(value, 10);

        if (isNaN(number)) {
            return 0;
        }

        return Math.max(-100, Math.min(100, number));
    }

    function clampChannel(value) {
        return Math.max(0, Math.min(255, Math.round(value)));
    }

    function notifyPaintBoardUndoChange(board) {
        var event;

        if (!board) {
            return;
        }

        if (typeof global.CustomEvent === "function") {
            event = new global.CustomEvent("paint-board-undo-change", {
                detail: {
                    board: board.element,
                    paintBoard: board,
                    canUndo: !!board.undoSnapshot
                }
            });
        } else {
            event = document.createEvent("CustomEvent");
            event.initCustomEvent("paint-board-undo-change", false, false, {
                board: board.element,
                paintBoard: board,
                canUndo: !!board.undoSnapshot
            });
        }

        global.dispatchEvent(event);
    }

    function notifyMessage(message, type) {
        if (typeof global.ajsrnotify !== "function") {
            return;
        }

        global.ajsrnotify({
            msg: message,
            type: type || "success",
            position: "right",
            timeout: 1800
        });
    }

    function getPaintToolsCount() {
        return VISIBLE_PAINT_TOOLS.length;
    }

    function getActivePaintBoard() {
        return activePaintBoard;
    }

    function clearBoard() {
        if (!activePaintBoard) {
            return;
        }

        activePaintBoard.clear();
    }

    function flattenImage() {
        if (!activePaintBoard || !activePaintBoard.flattenImage) {
            return false;
        }

        if (!activePaintBoard.flattenImage()) {
            return false;
        }

        syncLayersPanelLayers(activePaintBoard);
        return true;
    }

    function mergeSelectedLayers() {
        if (!activePaintBoard || !activePaintBoard.mergeSelectedLayers) {
            return false;
        }

        if (!activePaintBoard.mergeSelectedLayers()) {
            return false;
        }

        syncLayersPanelLayers(activePaintBoard);
        return true;
    }

    function setActiveColor(color) {
        var globalGoal;

        global.App.memory.currentColor = color;

        if (appColorPicker && appColorPicker.setActiveColor) {
            appColorPicker.setActiveColor(color, true);
        }

        if (appBigColorPicker && appBigColorPicker.setActiveColor) {
            appBigColorPicker.setActiveColor(color);
        }

        if (appImagesPicker && appImagesPicker.setFrontColor) {
            appImagesPicker.setFrontColor(color);
        }

        if (global.ForegroundBackgroundColorsApi &&
            global.ForegroundBackgroundColorsApi.setFrontColor) {
            global.ForegroundBackgroundColorsApi.setFrontColor(color, true);
        }

        if (appGlobalGoalsPicker) {
            globalGoal = global.TheGlobalGoalsPickerGoalByColor ?
                global.TheGlobalGoalsPickerGoalByColor(color) :
                null;
            if (globalGoal && appGlobalGoalsPicker.setActiveGoal) {
                appGlobalGoalsPicker.setActiveGoal(globalGoal.index);
            } else if (appGlobalGoalsPicker.clearActiveGoal) {
                appGlobalGoalsPicker.clearActiveGoal();
            }
        }
    }

    function getActiveColors() {
        var colors = {
            frontColor: (global.App && global.App.memory && global.App.memory.currentColor) || "#000000",
            backgroundColor: "#ffffff"
        };

        if (global.ForegroundBackgroundColorsApi) {
            if (typeof global.ForegroundBackgroundColorsApi.getColors === "function") {
                colors = global.ForegroundBackgroundColorsApi.getColors();
            } else {
                if (typeof global.ForegroundBackgroundColorsApi.getFrontColor === "function") {
                    colors.frontColor = global.ForegroundBackgroundColorsApi.getFrontColor();
                }
                if (typeof global.ForegroundBackgroundColorsApi.getBackgroundColor === "function") {
                    colors.backgroundColor = global.ForegroundBackgroundColorsApi.getBackgroundColor();
                }
            }
        }

        return {
            frontColor: colors.frontColor,
            backgroundColor: colors.backgroundColor
        };
    }

    function getFrontColor() {
        return getActiveColors().frontColor;
    }

    function getBackgroundColor() {
        return getActiveColors().backgroundColor;
    }

    global.AppOpenWindows = {
        openEditor: openEditor,
        newDocument: newDocument,
        newDocument2: newDocument2,
        openMultiPaste: openMultiPaste,
        createDemoWindow: createDemoWindow,
        openPaintBoardWindow: openPaintBoardWindow,
        openBrushDesignerInWindow: openBrushDesignerInWindow,
        openBrushDesigner2InWindow: openBrushDesigner2InWindow,
        openRetroBrushDesignerWindow: openRetroBrushDesignerWindow,
        openRandomLinesDesignerWindow: openRandomLinesDesignerWindow,
        openPatternsViewWindow: openPatternsViewWindow,
        openGradientPanelWindow: openGradientPanelWindow,
        openBrushEditorOutputsWindow: openBrushEditorOutputsWindow,
        openCrazyColorPickerWindow: openCrazyColorPickerWindow,
        openBigColorPickerWindow: openBigColorPickerWindow,
        openResizeImageWindow: openResizeImageWindow,
        openBrightnessContrastWindow: openBrightnessContrastWindow,
        openSimpleLineWidthPickerWindow: openSimpleLineWidthPickerWindow,
        openSimpleBrushWidthPickerWindow: openSimpleBrushWidthPickerWindow,
        openLinesDesignerWindow: openLinesDesignerWindow,
        setSimpleLineWidthPickerWidth: setSimpleLineWidthPickerWidth,
        setLinesDesignerWidth: setLinesDesignerWidth,
        getCrazyColorPickerApi: getCrazyColorPickerApi,
        previewCrazyColorPickerRange: previewCrazyColorPickerRange,
        clearCrazyColorPickerPreviewRange: clearCrazyColorPickerPreviewRange,
        getSimpleLineWidthPickerApi: getSimpleLineWidthPickerApi,
        getSimpleBrushWidthPickerApi: getSimpleBrushWidthPickerApi,
        getLinesDesignerApi: getLinesDesignerApi,
        getRandomLinesDesignerApi: getRandomLinesDesignerApi,
        getCurrentEmojiBrush: getCurrentEmojiBrush,
        getCurrentImageBrush: getCurrentImageBrush,
        getCurrentImageBrushScaleSpeed: getCurrentImageBrushScaleSpeed,
        setCurrentImageBrush: setCurrentImageBrush,
        adjustCurrentImageBrushSize: adjustCurrentImageBrushSize,
        openPaintToolsWindow: openPaintToolsWindow,
        openLayersPanelWindow: openLayersPanelWindow,
        openEmojiPickerWindow: openEmojiPickerWindow,
        openImagesPickerWindow: openImagesPickerWindow,
        openHarmonographWindow: openHarmonographWindow,
        getHarmonographApi: getHarmonographApi,
        getHarmonographBrushCanvas: getHarmonographBrushCanvas,
        openTheGlobalGoalsPickerWindow: openTheGlobalGoalsPickerWindow,
        openTransparentFrameExampleWindow: openTransparentFrameExampleWindow,
        openStarGeneratorWindow: openStarGeneratorWindow,
        openSvgExporterWindow: openSvgExporterWindow,
        updatePaintBoardWindowTitle: updatePaintBoardWindowTitle,
        updatePaintBoardToolbarState: updatePaintBoardToolbarState,
        updateLayersPanelThumbnail: updateLayersPanelThumbnail,
        refreshLayersPanel: refreshLayersPanel,
        resizeLayersPanelThumbnailsTo: resizeLayersPanelThumbnailsTo,
        getActivePaintBoard: getActivePaintBoard,
        clearBoard: clearBoard,
        flattenImage: flattenImage,
        mergeSelectedLayers: mergeSelectedLayers,
        setActiveColor: setActiveColor,
        getActiveColors: getActiveColors,
        getFrontColor: getFrontColor,
        getBackgroundColor: getBackgroundColor
    };

}(window, jQuery));
