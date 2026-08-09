import svgExporterIconUrl from "./components/svgExporter/svg-exporter-icon.png";
import undoIconUrl from "./images/undo-icon.png";
import fullscreenSpriteUrl from "./components/toolsBarIcon/tools-bar-button.png";
import layoutsIndex from "./layouts/layouts.json";

const layoutModules = import.meta.glob("./layouts/*.json", { eager: true });

(function(global, $) {

    "use strict";

    var currentRandomLinesBrush;

    global.App = global.App || {};
    global.App.memory = global.App.memory || {};
    global.App.memory.currentColor = global.App.memory.currentColor || "#000000";
    global.App.memory.currentLineWidth = global.App.memory.currentLineWidth || 15;
    global.App.memory.currentBrushWidth = global.App.memory.currentBrushWidth || global.App.memory.currentLineWidth;
    global.App.memory.currentBrushShape = global.App.memory.currentBrushShape || "square";
    global.App.memory.currentPencilBrushMode = global.App.memory.currentPencilBrushMode || "SQUARED-POINTS";
    global.App.memory.currentPencilOpacity = typeof global.App.memory.currentPencilOpacity === "number" ?
        global.App.memory.currentPencilOpacity :
        100;
    global.App.memory.currentBrushStroke = global.App.memory.currentBrushStroke || false;
    global.App.memory.currentBrushAntialiasing = global.App.memory.currentBrushAntialiasing || false;
    global.App.memory.cropExpansionFillMode = global.App.memory.cropExpansionFillMode || "background-color";
    global.App.memory.cropSquareAspectRatio = !!global.App.memory.cropSquareAspectRatio;
    global.App.memory.cropRuleOfThirds = typeof global.App.memory.cropRuleOfThirds === "boolean" ?
        global.App.memory.cropRuleOfThirds :
        true;
    global.App.memory.cropShieldBlack50 = typeof global.App.memory.cropShieldBlack50 === "boolean" ?
        global.App.memory.cropShieldBlack50 :
        true;
    global.App.memory.rainbowCrazyMode = global.App.memory.rainbowCrazyMode || false;
    global.App.memory.rainbowCrazyAlgorithm = global.App.memory.rainbowCrazyAlgorithm || "random";
    global.App.memory.rainbowCrazyJump = !!global.App.memory.rainbowCrazyJump;
    global.App.memory.rainbowCrazyLoop = !!global.App.memory.rainbowCrazyLoop;
    global.App.memory.rainbowCrazyAround = !!global.App.memory.rainbowCrazyAround;
    global.App.memory.rainbowCrazyAroundSize = global.App.memory.rainbowCrazyAroundSize || 3;
    global.App.memory.pointerAutoSelectLayer = !!global.App.memory.pointerAutoSelectLayer;
    global.App.memory.currentDesignedBrushWidth = global.App.memory.currentDesignedBrushWidth || 256;
    global.App.memory.currentLineDesign = global.App.memory.currentLineDesign || {
        weight: global.App.memory.currentLineWidth,
        unit: "px",
        cap: "butt",
        corner: "miter",
        limit: 10,
        antialiasing: false,
        dashed: false,
        dashes: [12, 8, 12, 8, 12, 8],
        arrowStart: "none",
        arrowEnd: "none",
        startScale: 100,
        endScale: 100,
        arrowLinked: false
    };
    global.App.memory.currentDesignedBrush = global.App.memory.currentDesignedBrush || null;
    global.App.memory.currentPatternUseFrontColor = global.App.memory.currentPatternUseFrontColor || false;
    global.App.memory.currentGradient = global.App.memory.currentGradient || {
        type: "linear",
        bounded: false,
        retro: false,
        ditheringMethod: "ordered-bayer-8x8",
        ditheringOptions: {
            diffusionStrength: 1,
            noiseAmount: 1,
            halftoneCellSize: 6,
            patternLevels: 6,
            patternCellSize: 4
        },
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
    global.App.memory.currentRetroBrush = global.App.memory.currentRetroBrush || {
        size: 100,
        pointSpacing: 2,
        pointSize: 1
    };
    global.App.memory.currentStar = global.App.memory.currentStar || {
        points: 5,
        outerRadius: 96,
        innerRadius: 44
    };
    currentRandomLinesBrush = global.App.memory.currentRandomLinesBrush;
    if (!currentRandomLinesBrush) {
        currentRandomLinesBrush = {
            brushWidth: 125,
            lineWidth: 1,
            density: 35,
            antialiasing: false,
            colorMode: "front",
            strokeMode: "brush"
        };
    } else if (
        Number(currentRandomLinesBrush.brushWidth) === 20 &&
        Number(currentRandomLinesBrush.lineWidth) === 2 &&
        Number(currentRandomLinesBrush.density) === 35
    ) {
        currentRandomLinesBrush.brushWidth = 125;
        currentRandomLinesBrush.lineWidth = 1;
    }
    global.App.memory.currentRandomLinesBrush = currentRandomLinesBrush;

    var selectionBehaviourComponent = null;
    var toolsSelectFeatherComponent = null;
    var toolsMagicWandOptionsComponent = null;
    var toolsBucketOptionsComponent = null;
    var toolsTransformOptionsComponent = null;
    var toolsPointerOptionsComponent = null;
    var toolsCrazyOptionsComponent = null;
    var toolsCropOptionsComponent = null;
    var foregroundBackgroundColorsComponent = null;
    var appMenuComponent = null;
    var paintBoardContextMenuComponent = null;
    var activeLayoutButton = null;
    var undoToolbarIconComponent = null;
    var svgExporterToolbarIconComponent = null;
    var multipasteToolbarIconComponent = null;
    var fullscreenToolbarIconComponent = null;

    $(document).ready(function() {
        console.log("jQuery document ready!");
        setupGlobalFileDropOpenImage();
        initUndoToolbarIconComponent();
        initSvgExporterToolbarIconComponent();
        initMultipasteToolbarIconComponent();
        initFullscreenToolbarIconComponent();
        initAppMenuComponent();
        initPaintBoardContextMenu();
        initForegroundBackgroundColorsComponent();
        global.AppOpenWindows.openBrushEditorOutputsWindow();
        global.AppOpenWindows.openCrazyColorPickerWindow();
        global.AppOpenWindows.openSimpleLineWidthPickerWindow();
        global.AppOpenWindows.openSimpleBrushWidthPickerWindow();
        global.AppOpenWindows.openPaintToolsWindow();
        global.AppOpenWindows.openLayersPanelWindow();
        initSelectionBehaviourComponent();
        initToolsSelectFeatherComponent();
        initToolsMagicWandOptionsComponent();
        initToolsBucketOptionsComponent();
        initToolsTransformOptionsComponent();
        initToolsPointerOptionsComponent();
        initToolsCrazyOptionsComponent();
        initToolsCropOptionsComponent();
        syncBrushWidthPickerToPaintTool(global.PaintTools && global.PaintTools.getMode ? global.PaintTools.getMode() : null);
        global.AppOpenWindows.createDemoWindow("paintBoard");
        applyDefaultLayout();
        updateFillSelectionButton();
        updateLayerMenuState();
    });

    global.addEventListener("paint-board-zoom-change", function(event) {
        var activePaintBoard = global.AppOpenWindows.getActivePaintBoard();

        if (!activePaintBoard || !event.detail || event.detail.board !== activePaintBoard.element) {
            return;
        }

        global.AppOpenWindows.updatePaintBoardWindowTitle(activePaintBoard);
    });

    global.addEventListener("paint-board-color-picked", function(event) {
        if (!event.detail || !event.detail.color) {
            return;
        }

        global.AppOpenWindows.setActiveColor(event.detail.color);
    });

    global.addEventListener("paint-board-undo-change", function(event) {
        if (!event.detail || !event.detail.paintBoard) {
            return;
        }

        if (global.AppOpenWindows.updatePaintBoardToolbarState) {
            global.AppOpenWindows.updatePaintBoardToolbarState(event.detail.paintBoard);
        }

        updateFillSelectionButton();
        updateLayerMenuState();
    });

    global.addEventListener("paint-board-selection-change", function(event) {
        if (!event.detail || !event.detail.paintBoard) {
            return;
        }

        if (global.AppOpenWindows.updatePaintBoardToolbarState) {
            global.AppOpenWindows.updatePaintBoardToolbarState(event.detail.paintBoard);
        }

        updateFillSelectionButton();
        updateLayerMenuState();
    });

    global.addEventListener("paint-board-content-change", function(event) {
        if (!event.detail || !event.detail.paintBoard) {
            return;
        }

        updateLayerMenuState();

        if (event.detail.refreshLayersPanel) {
            refreshLayersPanel(event.detail.paintBoard);
            return;
        }

        if (!event.detail.layerId || !global.AppOpenWindows.updateLayersPanelThumbnail) {
            return;
        }

        global.AppOpenWindows.updateLayersPanelThumbnail(
            event.detail.paintBoard,
            event.detail.layerId,
            event.detail.paintTarget
        );
    });

    global.addEventListener("paint-board-active-change", function() {
        updateFillSelectionButton();
        updateLayerMenuState();
        syncToolsTransformOptionsVisibility();
        syncToolsCropOptionsVisibility();
    });

    global.addEventListener("paint-board-crop-change", function(event) {
        var activePaintBoard = global.AppOpenWindows.getActivePaintBoard();

        if (!toolsCropOptionsComponent ||
            !event.detail ||
            event.detail.paintBoard !== activePaintBoard) {
            return;
        }

        toolsCropOptionsComponent.setVisible(!!event.detail.active);
        if (event.detail.active) {
            toolsCropOptionsComponent.setCropBounds({
                x: event.detail.x,
                y: event.detail.y,
                width: event.detail.width,
                height: event.detail.height
            });
        }
    });

    global.addEventListener("paint-board-floating-paste-change", function(event) {
        var activePaintBoard = global.AppOpenWindows.getActivePaintBoard();

        if (!event.detail || event.detail.paintBoard !== activePaintBoard) {
            return;
        }

        syncToolsTransformOptionsVisibility();
        if (!event.detail.active) {
            refreshLayersPanel(activePaintBoard);
        }
    });

    global.addEventListener("paint-board-floating-paste-transform-change", function(event) {
        var activePaintBoard = global.AppOpenWindows.getActivePaintBoard();

        if (!toolsTransformOptionsComponent ||
            !event.detail ||
            event.detail.paintBoard !== activePaintBoard) {
            return;
        }

        toolsTransformOptionsComponent.setOperation(event.detail.operation);
        toolsTransformOptionsComponent.setAlgorithm(
            activePaintBoard.floatingPaste.transformAlgorithms[event.detail.operation]
        );
        toolsTransformOptionsComponent.setRoundBehavior(
            activePaintBoard.floatingPaste.warpRoundBehavior
        );
    });

    global.addEventListener("paint-tools-change", function(event) {
        var mode = event.detail && event.detail.mode;

        syncSelectionBehaviourVisibility(mode);
        syncToolsSelectFeatherVisibility(mode);
        syncToolsMagicWandOptionsVisibility(mode);
        syncToolsBucketOptionsVisibility(mode);
        syncToolsPointerOptionsVisibility(mode);
        syncBrushWidthPickerToPaintTool(mode);

        if (mode === "CROP-BOARD") {
            startCropOnActivePaintBoard();
        }

        if (mode === "DESIGNED-BRUSH") {
            global.AppOpenWindows.openBrushEditorOutputsWindow({
                selectFirstIfNone: true
            });
        }

        if (mode === "DESIGNED-BRUSH-2") {
            global.AppOpenWindows.openBrushDesigner2InWindow();
        }

        if (mode === "OLD-BRUSH") {
            global.AppOpenWindows.openRetroBrushDesignerWindow();
        }

        if (mode === "PATTERN-BUCKET") {
            global.AppOpenWindows.openPatternsViewWindow();
        }

        if (mode === "GRADIENT") {
            global.AppOpenWindows.openGradientPanelWindow();
        }

        if (mode === "RANDOM-LINES") {
            global.AppOpenWindows.openRandomLinesDesignerWindow();
        }

        if (mode === "STAR-GENERATOR") {
            global.AppOpenWindows.openStarGeneratorWindow();
        }

        if (mode === "HARMONOGRAPH") {
            global.AppOpenWindows.openHarmonographWindow();
        }

        if (mode === "IMAGES") {
            global.AppOpenWindows.openImagesPickerWindow();
        }

        if (mode === "STRAIGHT-LINE") {
            global.AppOpenWindows.openLinesDesignerWindow();
        }
    });

    function startCropOnActivePaintBoard() {
        var activePaintBoard = global.AppOpenWindows.getActivePaintBoard();

        if (activePaintBoard && typeof activePaintBoard.startCrop === "function") {
            activePaintBoard.startCrop();
        }
    }

    function initSelectionBehaviourComponent() {
        if (!global.SelectionBehaviourComponent) {
            return;
        }

        selectionBehaviourComponent = global.SelectionBehaviourComponent({
            id: "selection-behaviour-toolbar",
            containerId: "selection-behaviour-container",
            visible: false
        });

        syncSelectionBehaviourVisibility(global.PaintTools && global.PaintTools.getMode ? global.PaintTools.getMode() : "");
    }

    function syncSelectionBehaviourVisibility(mode) {
        if (!selectionBehaviourComponent) {
            return;
        }

        if (mode === "LASSO-SELECTION") {
            selectionBehaviourComponent.show();
            return;
        }

        selectionBehaviourComponent.hide();
    }

    function initToolsSelectFeatherComponent() {
        if (!global.ToolsSelectFeatherComponent) {
            return;
        }

        toolsSelectFeatherComponent = global.ToolsSelectFeatherComponent({
            id: "tools-select-feather-toolbar",
            containerId: "tools-select-feather-container",
            visible: false
        });

        syncToolsSelectFeatherVisibility(global.PaintTools && global.PaintTools.getMode ? global.PaintTools.getMode() : "");
    }

    function syncToolsSelectFeatherVisibility(mode) {
        if (!toolsSelectFeatherComponent) {
            return;
        }

        if (mode === "LASSO-SELECTION") {
            toolsSelectFeatherComponent.show();
            return;
        }

        toolsSelectFeatherComponent.hide();
    }

    function initToolsMagicWandOptionsComponent() {
        if (!global.ToolsMagicWandOptionsComponent) {
            return;
        }

        toolsMagicWandOptionsComponent = global.ToolsMagicWandOptionsComponent({
            id: "tools-magic-wand-options-toolbar",
            containerId: "tools-magic-wand-options-container",
            visible: false
        });

        syncToolsMagicWandOptionsVisibility(global.PaintTools && global.PaintTools.getMode ? global.PaintTools.getMode() : "");
    }

    function syncToolsMagicWandOptionsVisibility(mode) {
        if (!toolsMagicWandOptionsComponent) {
            return;
        }

        if (mode === "MAGIC-WAND") {
            toolsMagicWandOptionsComponent.show();
            return;
        }

        toolsMagicWandOptionsComponent.hide();
    }

    function initToolsBucketOptionsComponent() {
        if (!global.ToolsBucketOptionsComponent) {
            return;
        }

        toolsBucketOptionsComponent = global.ToolsBucketOptionsComponent({
            id: "tools-bucket-options-toolbar",
            containerId: "tools-bucket-options-container",
            visible: false
        });

        syncToolsBucketOptionsVisibility(global.PaintTools && global.PaintTools.getMode ? global.PaintTools.getMode() : "");
    }

    function syncToolsBucketOptionsVisibility(mode) {
        if (!toolsBucketOptionsComponent) {
            return;
        }

        if (mode === "PAINT-BUCKET" || mode === "PATTERN-BUCKET") {
            toolsBucketOptionsComponent.show();
            return;
        }

        toolsBucketOptionsComponent.hide();
    }

    function initToolsPointerOptionsComponent() {
        if (!global.ToolsPointerOptionsComponent) {
            return;
        }

        toolsPointerOptionsComponent = global.ToolsPointerOptionsComponent({
            id: "tools-pointer-options-toolbar",
            containerId: "tools-pointer-options-container",
            visible: false,
            autoSelectLayer: global.App.memory.pointerAutoSelectLayer,
            onChange: function(options) {
                global.App.memory.pointerAutoSelectLayer = !!options.autoSelectLayer;
            }
        });
        global.ToolsPointerOptionsApi = toolsPointerOptionsComponent;
        syncToolsPointerOptionsVisibility(global.PaintTools && global.PaintTools.getMode ? global.PaintTools.getMode() : "");
    }

    function syncToolsPointerOptionsVisibility(mode) {
        if (!toolsPointerOptionsComponent) {
            return;
        }

        if (mode === "POINTER-TOOL") {
            toolsPointerOptionsComponent.show();
            return;
        }

        toolsPointerOptionsComponent.hide();
    }

    function initToolsTransformOptionsComponent() {
        if (!global.ToolsTransformOptionsComponent) {
            return;
        }

        toolsTransformOptionsComponent = global.ToolsTransformOptionsComponent({
            id: "tools-transform-options-toolbar",
            containerId: "tools-transform-options-container",
            visible: false,
            onChange: function(operation) {
                var activePaintBoard = global.AppOpenWindows.getActivePaintBoard();

                if (!activePaintBoard || !activePaintBoard.setFloatingPasteTransformOperation) {
                    return;
                }

                activePaintBoard.setFloatingPasteTransformOperation(operation);
            },
            onAlgorithmChange: function(algorithm) {
                var activePaintBoard = global.AppOpenWindows.getActivePaintBoard();

                if (activePaintBoard && activePaintBoard.setFloatingPasteTransformAlgorithm) {
                    activePaintBoard.setFloatingPasteTransformAlgorithm(algorithm);
                }
            },
            onRoundBehaviorChange: function(active) {
                var activePaintBoard = global.AppOpenWindows.getActivePaintBoard();

                if (activePaintBoard && activePaintBoard.setFloatingPasteWarpRoundBehavior) {
                    activePaintBoard.setFloatingPasteWarpRoundBehavior(active);
                }
            },
            onCancel: function() {
                var activePaintBoard = global.AppOpenWindows.getActivePaintBoard();

                if (activePaintBoard && activePaintBoard.cancelFloatingPaste) {
                    activePaintBoard.cancelFloatingPaste();
                }
            },
            onAccept: function() {
                var activePaintBoard = global.AppOpenWindows.getActivePaintBoard();

                if (activePaintBoard && activePaintBoard.commitFloatingPaste) {
                    activePaintBoard.commitFloatingPaste();
                }
            }
        });
        global.ToolsTransformOptionsApi = toolsTransformOptionsComponent;
        syncToolsTransformOptionsVisibility();
    }

    function syncToolsTransformOptionsVisibility() {
        var activePaintBoard;

        if (!toolsTransformOptionsComponent) {
            return;
        }

        activePaintBoard = global.AppOpenWindows && global.AppOpenWindows.getActivePaintBoard ?
            global.AppOpenWindows.getActivePaintBoard() :
            null;

        toolsTransformOptionsComponent.setVisible(!!(activePaintBoard && activePaintBoard.floatingPaste));
        if (activePaintBoard && activePaintBoard.floatingPaste) {
            toolsTransformOptionsComponent.setOperation(
                activePaintBoard.floatingPaste.transformOperation || "scale"
            );
            toolsTransformOptionsComponent.setAlgorithm(
                activePaintBoard.floatingPaste.transformAlgorithms[
                    activePaintBoard.floatingPaste.transformOperation || "scale"
                ]
            );
            toolsTransformOptionsComponent.setRoundBehavior(
                activePaintBoard.floatingPaste.warpRoundBehavior
            );
        }
    }

    function initToolsCrazyOptionsComponent() {
        if (!global.ToolsCrazyOptionsComponent) {
            return;
        }

        toolsCrazyOptionsComponent = global.ToolsCrazyOptionsComponent({
            id: "tools-crazy-options-toolbar",
            containerId: "tools-crazy-options-container",
            visible: true,
            active: global.App.memory.rainbowCrazyMode,
            algorithm: global.App.memory.rainbowCrazyAlgorithm,
            jump: global.App.memory.rainbowCrazyJump,
            loop: global.App.memory.rainbowCrazyLoop,
            around: global.App.memory.rainbowCrazyAround,
            aroundSize: global.App.memory.rainbowCrazyAroundSize,
            onPreset: function() {
                applyCrazyPresetAcrossTools();
            },
            onChange: function(options) {
                global.App.memory.rainbowCrazyMode = options.active;
                global.App.memory.rainbowCrazyAlgorithm = options.algorithm;
                global.App.memory.rainbowCrazyJump = options.jump;
                global.App.memory.rainbowCrazyLoop = options.loop;
                global.App.memory.rainbowCrazyAround = options.around;
                global.App.memory.rainbowCrazyAroundSize = options.aroundSize;
                syncCrazyAroundPreview(options);
                syncRandomLinesColorModeFromCrazyOptions(options);
            }
        });
        global.ToolsCrazyOptionsApi = toolsCrazyOptionsComponent;
        syncCrazyAroundPreview(toolsCrazyOptionsComponent.getOptions());
    }

    function syncCrazyAroundPreview(options) {
        var crazyColorPickerApi = global.AppOpenWindows && global.AppOpenWindows.getCrazyColorPickerApi ?
            global.AppOpenWindows.getCrazyColorPickerApi() :
            null;
        var axis;

        if (!crazyColorPickerApi) {
            return;
        }

        if (!options || !options.around) {
            if (typeof crazyColorPickerApi.clearPreviewRange === "function") {
                crazyColorPickerApi.clearPreviewRange();
            }
            return;
        }

        axis = options.algorithm === "picker-vertical" ? "vertical" : "horizontal";
        if (typeof crazyColorPickerApi.previewRange === "function") {
            crazyColorPickerApi.previewRange(options.aroundSize, axis);
        }
    }

    function applyCrazyPresetAcrossTools() {
        var randomLinesBrush;
        var randomLinesDesigner;
        var crazyColorPickerApi;

        crazyColorPickerApi = global.AppOpenWindows && global.AppOpenWindows.getCrazyColorPickerApi ?
            global.AppOpenWindows.getCrazyColorPickerApi() :
            null;
        if (crazyColorPickerApi && typeof crazyColorPickerApi.selectFirstColumnCenterColor === "function") {
            crazyColorPickerApi.selectFirstColumnCenterColor();
        }

        randomLinesBrush = Object.assign({}, global.App.memory.currentRandomLinesBrush || {});
        randomLinesBrush.colorMode = "crazy";
        global.App.memory.currentRandomLinesBrush = randomLinesBrush;

        randomLinesDesigner = global.RandomLinesDesignerApi && global.RandomLinesDesignerApi.getInstance ?
            global.RandomLinesDesignerApi.getInstance() :
            null;
        if (randomLinesDesigner && typeof randomLinesDesigner.setBrush === "function") {
            randomLinesDesigner.syncedCrazyOptionsColorMode = "crazy";
            randomLinesDesigner.setBrush({ colorMode: "crazy" });
        }
    }

    function syncRandomLinesColorModeFromCrazyOptions(options) {
        var brush;
        var designer;
        var mode = global.PaintTools && global.PaintTools.getMode ? global.PaintTools.getMode() : null;

        if (mode !== "RANDOM-LINES") {
            return;
        }

        brush = global.App.memory.currentRandomLinesBrush || {};
        brush.colorMode = options && options.active ? "crazy" : "front";
        global.App.memory.currentRandomLinesBrush = brush;

        designer = global.RandomLinesDesignerApi && global.RandomLinesDesignerApi.getInstance ?
            global.RandomLinesDesignerApi.getInstance() :
            null;
        if (designer && typeof designer.setBrush === "function") {
            designer.syncedCrazyOptionsColorMode = brush.colorMode;
            designer.setBrush({ colorMode: brush.colorMode });
        }
    }

    function initToolsCropOptionsComponent() {
        if (!global.ToolsCropOptionsComponent) {
            return;
        }

        toolsCropOptionsComponent = global.ToolsCropOptionsComponent({
            id: "tools-crop-options-toolbar",
            containerId: "tools-crop-options-container",
            visible: false,
            fillMode: global.App.memory.cropExpansionFillMode,
            squareAspectRatio: global.App.memory.cropSquareAspectRatio,
            ruleOfThirds: global.App.memory.cropRuleOfThirds,
            shieldBlack50: global.App.memory.cropShieldBlack50,
            onFillModeChange: function(fillMode) {
                global.App.memory.cropExpansionFillMode = fillMode;
            },
            onOptionChange: function(optionName, checked) {
                var activePaintBoard;

                if (optionName === "squareAspectRatio") {
                    global.App.memory.cropSquareAspectRatio = checked;
                } else if (optionName === "ruleOfThirds") {
                    global.App.memory.cropRuleOfThirds = checked;
                } else if (optionName === "shieldBlack50") {
                    global.App.memory.cropShieldBlack50 = checked;
                }

                activePaintBoard = global.AppOpenWindows.getActivePaintBoard();
                if (optionName === "squareAspectRatio" && activePaintBoard && activePaintBoard.setCropSquareAspectRatio) {
                    activePaintBoard.setCropSquareAspectRatio(checked);
                } else if (activePaintBoard && activePaintBoard.refreshCrop) {
                    activePaintBoard.refreshCrop();
                }
            },
            onAccept: function() {
                var activePaintBoard = global.AppOpenWindows.getActivePaintBoard();

                if (activePaintBoard && activePaintBoard.commitCrop) {
                    activePaintBoard.commitCrop();
                }
            },
            onCancel: function() {
                var activePaintBoard = global.AppOpenWindows.getActivePaintBoard();

                if (activePaintBoard && activePaintBoard.cancelCrop) {
                    activePaintBoard.cancelCrop();
                }
            }
        });

        global.ToolsCropOptionsApi = toolsCropOptionsComponent;
        syncToolsCropOptionsVisibility();
    }

    function syncToolsCropOptionsVisibility() {
        var activePaintBoard;
        var crop;

        if (!toolsCropOptionsComponent) {
            return;
        }

        activePaintBoard = global.AppOpenWindows && global.AppOpenWindows.getActivePaintBoard ?
            global.AppOpenWindows.getActivePaintBoard() :
            null;
        crop = activePaintBoard && activePaintBoard.cropSession ? activePaintBoard.cropSession : null;

        toolsCropOptionsComponent.setVisible(!!crop);
        if (crop) {
            toolsCropOptionsComponent.setCropBounds({
                x: crop.x,
                y: crop.y,
                width: crop.width,
                height: crop.height
            });
            toolsCropOptionsComponent.setFillMode(global.App.memory.cropExpansionFillMode);
            toolsCropOptionsComponent.setOptions({
                squareAspectRatio: global.App.memory.cropSquareAspectRatio,
                ruleOfThirds: global.App.memory.cropRuleOfThirds,
                shieldBlack50: global.App.memory.cropShieldBlack50
            });
        }
    }

    function syncBrushWidthPickerToPaintTool(mode) {
        if (mode === "PENCIL-TOOL") {
            global.AppOpenWindows.openSimpleBrushWidthPickerWindow();
        }

        if (mode === "SQUARED-POINTS" || mode === "SQUARED-LINES") {
            global.App.memory.currentPencilBrushMode = mode;
            global.AppOpenWindows.getSimpleBrushWidthPickerApi().setBrushTool(mode);
            global.AppOpenWindows.getSimpleBrushWidthPickerApi().setBrushShape("square");
            global.AppOpenWindows.openSimpleBrushWidthPickerWindow();
            selectPencilPaintTool();
        }

        if (mode === "ROUND-POINTS" || mode === "ROUND-LINES") {
            global.App.memory.currentPencilBrushMode = mode;
            global.AppOpenWindows.getSimpleBrushWidthPickerApi().setBrushTool(mode);
            global.AppOpenWindows.getSimpleBrushWidthPickerApi().setBrushShape("circle");
            global.AppOpenWindows.openSimpleBrushWidthPickerWindow();
            selectPencilPaintTool();
        }
    }

    function selectPencilPaintTool() {
        if (!global.PaintTools || !global.PaintTools.use) {
            return;
        }

        if (global.PaintTools.getMode && global.PaintTools.getMode() === "PENCIL-TOOL") {
            return;
        }

        global.PaintTools.use("PENCIL-TOOL");
    }

    function initForegroundBackgroundColorsComponent() {
        if (!global.ForegroundBackgroundColors) {
            return;
        }

        foregroundBackgroundColorsComponent = global.ForegroundBackgroundColors({
            id: "foreground-background-colors-toolbar",
            containerId: "foreground-background-colors-container",
            frontColor: global.App.memory.currentColor,
            onFrontClick: function(color) {
                global.AppOpenWindows.openBigColorPickerWindow(color, "front");
            },
            onBackgroundClick: function(color) {
                global.AppOpenWindows.openBigColorPickerWindow(color, "background");
            },
            onChange: function(colors) {
                global.AppOpenWindows.setActiveColor(colors.frontColor);
            }
        });
        global.ForegroundBackgroundColorsApi = foregroundBackgroundColorsComponent;
    }

    function initSvgExporterToolbarIconComponent() {
        if (!global.ToolsBarIcon) {
            return;
        }

        svgExporterToolbarIconComponent = global.ToolsBarIcon({
            id: "svg-exporter-toolbar-icon",
            containerId: "svg-exporter-toolbar-icon-container",
            buttons: [
                {
                    id: "svg-exporter-toolbar-button",
                    title: "SVG Exporter",
                    imageSrc: svgExporterIconUrl,
                    imageAlt: "SVG Exporter",
                    onClick: function() {
                        if (global.AppOpenWindows && global.AppOpenWindows.openSvgExporterWindow) {
                            global.AppOpenWindows.openSvgExporterWindow();
                        }
                    }
                }
            ]
        });

        global.SvgExporterToolbarIconApi = svgExporterToolbarIconComponent;
    }

    function initUndoToolbarIconComponent() {
        if (!global.ToolsBarIcon) {
            return;
        }

        undoToolbarIconComponent = global.ToolsBarIcon({
            id: "undo-toolbar-icon",
            containerId: "undo-toolbar-icon-container",
            buttons: [
                {
                    id: "undo-toolbar-button",
                    title: "Undo",
                    imageSrc: undoIconUrl,
                    imageAlt: "Undo",
                    onClick: function() {
                        undoLastAction();
                    }
                }
            ]
        });

        global.UndoToolbarIconApi = undoToolbarIconComponent;
    }

    function toggleFullScreen() {
        if (!document.fullscreenElement) {
            document.documentElement.requestFullscreen().catch(function(error) {
                console.log("Fullscreen request failed:", error);
            });
        } else {
            document.exitFullscreen();
        }
    }

    function initMultipasteToolbarIconComponent() {
        if (!global.ToolsBarIcon) {
            return;
        }

        multipasteToolbarIconComponent = global.ToolsBarIcon({
            id: "multipaste-toolbar-icon",
            containerId: "multipaste-toolbar-icon-container",
            buttons: [
                {
                    id: "multipaste-toolbar-button",
                    title: "Open Multi Paste",
                    useDefaultSprite: true,
                    spriteSrc: fullscreenSpriteUrl,
                    text: "MULTI PASTE",
                    onClick: function() {
                        if (global.AppOpenWindows && typeof global.AppOpenWindows.openMultiPaste === "function") {
                            global.AppOpenWindows.openMultiPaste();
                        }
                    }
                }
            ]
        });

        global.MultiPasteToolbarIconApi = multipasteToolbarIconComponent;
    }

    function initFullscreenToolbarIconComponent() {
        if (!global.ToolsBarIcon) {
            return;
        }

        fullscreenToolbarIconComponent = global.ToolsBarIcon({
            id: "fullscreen-toolbar-icon",
            containerId: "fullscreen-toolbar-icon-container",
            buttons: [
                {
                    id: "fullscreen-toolbar-button",
                    title: "Toggle Full Screen (F11)",
                    useDefaultSprite: true,
                    spriteSrc: fullscreenSpriteUrl,
                    text: "FULL SCREEN",
                    toggle: true,
                    onClick: function() {
                        toggleFullScreen();
                    }
                }
            ]
        });

        document.addEventListener("fullscreenchange", function() {
            if (fullscreenToolbarIconComponent && fullscreenToolbarIconComponent.setToggled) {
                fullscreenToolbarIconComponent.setToggled("fullscreen-toolbar-button", !!document.fullscreenElement);
            }
        });

        global.FullscreenToolbarIconApi = fullscreenToolbarIconComponent;
    }

    function initAppMenuComponent() {
        if (!global.AppMenu) {
            return;
        }

        appMenuComponent = global.AppMenu({
            id: "application-menu",
            containerId: "app-menu-container",
            actions: {
                newDocument: global.AppOpenWindows.newDocument,
                newDocument2: global.AppOpenWindows.newDocument2,
                createPaintBoard: function() {
                    global.AppOpenWindows.openPaintBoardWindow();
                },
                openImage: openImage,
                openProject: openProject,
                saveImage: saveImage,
                downloadFlattenImage: downloadFlattenImage,
                saveImageAs: saveImageAs,
                saveAsPdf: saveAsPdf,
                saveAsProject: saveAsProject,
                copyToClipboard: copyToClipboard,
                copyMergedToClipboard: copyMergedToClipboard,
                pasteFromClipboard: pasteFromClipboard,
                pasteAsNewLayer: pasteAsNewLayer,
                openMultiPaste: global.AppOpenWindows.openMultiPaste,
                openFillBigColorPicker: openFillBigColorPicker,
                transformLayer: transformActiveLayer,
                openResizeImage: global.AppOpenWindows.openResizeImageWindow,
                openBrightnessContrast: global.AppOpenWindows.openBrightnessContrastWindow,
                cropToSelection: cropToSelection,
                addLayer: addLayer,
                deleteLayer: deleteLayer,
                duplicateLayer: duplicateActiveLayer,
                clearBoard: clearBoard,
                clearSelectionContent: deleteActiveSelection,
                selectAll: selectAll,
                unselect: unselect,
                fillSelectionWithFrontColor: fillSelectionWithFrontColor,
                reverseSelection: reverseSelection,
                useSelectionAsNewImagePickerAsset: useSelectionAsNewImagePickerAsset,
                flattenImage: global.AppOpenWindows.flattenImage,
                mergeSelectedLayers: global.AppOpenWindows.mergeSelectedLayers,
                openBrushDesigner: global.AppOpenWindows.openBrushDesignerInWindow,
                openBrushDesigner2: global.AppOpenWindows.openBrushDesigner2InWindow,
                openLinesDesigner: global.AppOpenWindows.openLinesDesignerWindow,
                openStarGenerator: global.AppOpenWindows.openStarGeneratorWindow,
                openPaintTools: global.AppOpenWindows.openPaintToolsWindow,
                openLayers: global.AppOpenWindows.openLayersPanelWindow,
                openGlobalGoalsPicker: global.AppOpenWindows.openTheGlobalGoalsPickerWindow,
                openRandomLinesDesigner: global.AppOpenWindows.openRandomLinesDesignerWindow,
                openEmojiPicker: global.AppOpenWindows.openEmojiPickerWindow,
                openImagesPicker: global.AppOpenWindows.openImagesPickerWindow,
                openHarmonograph: global.AppOpenWindows.openHarmonographWindow,
                openEyes: global.Eyes && global.Eyes.open,
                openColorPicker: global.AppOpenWindows.openCrazyColorPickerWindow,
                openBigColorPicker: global.AppOpenWindows.openBigColorPickerWindow,
                openLineWidthPicker: global.AppOpenWindows.openSimpleLineWidthPickerWindow,
                openBrushWidthPicker: global.AppOpenWindows.openSimpleBrushWidthPickerWindow,
                openSvgExporter: global.AppOpenWindows.openSvgExporterWindow,
                showAbout: showAbout,
                filterDesaturate: global.Filters && global.Filters.desaturate,
                filterInvertColors: global.Filters && global.Filters.invertColors,
                filterBlur: global.Filters && global.Filters.blur,
                filterSepia: global.Filters && global.Filters.sepia,
                filterSolarize: global.Filters && global.Filters.solarize,
                filterPosterize: global.Filters && global.Filters.posterize,
                filterEmboss: global.Filters && global.Filters.emboss,
                filterEdgeDetect: global.Filters && global.Filters.edgeDetect,
                filterSharpen: global.Filters && global.Filters.sharpen,
                filterGrayscaleAvg: global.Filters && global.Filters.grayscaleAvg,
                filterAutoContrast: global.Filters && global.Filters.autoContrast,
                filterRemoveAlpha: global.Filters && global.Filters.removeAlpha,
                downloadLayout: downloadLayout,
                openLayout: openLayout
            }
        });
        global.AppMenuApi = appMenuComponent;
        // Lets app.openWindows.js trigger the same Layer-menu sync from the
        // layers panel's own, more complete set of triggers (every selection/
        // active-node/hierarchy change), instead of re-deriving the same
        // deleteLayer/duplicateLayer/mergeSelectedLayers predicates itself.
        global.AppMenuApi.syncLayerCommandState = updateLayerMenuState;
        populateLayoutsMenu();
    }

    function initPaintBoardContextMenu() {
        if (!global.AppMenu) {
            return;
        }

        paintBoardContextMenuComponent = global.AppMenu({
            id: "paint-board-context-menu",
            containerId: "app-menu-container",
            variant: "context",
            ariaLabel: "Paint Board context menu",
            definition: {
                items: [
                    { label: "Fill with Foreground Color", action: "fillWithForegroundColor" },
                    { label: "Fill with Background Color", action: "fillWithBackgroundColor" },
                    { type: "separator" },
                    { label: "Copy", action: "copy" },
                    { label: "Copy Merged", action: "copyMerged" },
                    { type: "separator" },
                    { label: "Add to Images Picker", action: "addToImagesPicker" }
                ]
            },
            actions: {
                fillWithForegroundColor: fillPaintBoardWithForegroundColor,
                fillWithBackgroundColor: fillPaintBoardWithBackgroundColor,
                copy: copyToClipboard,
                copyMerged: copyMergedToClipboard,
                addToImagesPicker: addPaintBoardToImagesPicker
            }
        });

        document.addEventListener("contextmenu", function(event) {
            var paintBoardElement = event.target && event.target.closest ?
                event.target.closest(".paint-board") :
                null;

            if (!paintBoardElement) {
                return;
            }

            event.preventDefault();
            paintBoardContextMenuComponent.open(event.clientX, event.clientY);
        });
    }

    function populateLayoutsMenu() {
        var layoutsTrigger;
        var layoutsPopup;

        layoutsTrigger = appMenuComponent && appMenuComponent.element &&
            appMenuComponent.element.querySelector(".app-menu-trigger");

        if (!layoutsTrigger) {
            return;
        }

        while (layoutsTrigger && layoutsTrigger.textContent !== "Layouts") {
            layoutsTrigger = layoutsTrigger.parentNode.nextElementSibling &&
                layoutsTrigger.parentNode.nextElementSibling.querySelector(".app-menu-trigger");
        }

        if (!layoutsTrigger) {
            return;
        }

        layoutsPopup = layoutsTrigger.parentNode.querySelector(".app-menu-popup");

        if (!layoutsPopup) {
            return;
        }

        removeDynamicLayoutItems(layoutsPopup);
        ensureLayoutsMenuSeparator(layoutsPopup);

        (layoutsIndex.layouts || []).map(readLayoutIndexEntry).filter(Boolean).forEach(function(layoutEntry) {
            layoutsPopup.appendChild(createLayoutMenuButton(layoutEntry));
        });
    }

    function applyDefaultLayout() {
        var defaultEntry;
        var configuredLayoutName = global.AppSettings &&
            global.AppSettings.layout &&
            global.AppSettings.layout.name;

        (layoutsIndex.layouts || []).some(function(entry) {
            if (configuredLayoutName && configuredLayoutName !== "default" && entry.name === configuredLayoutName) {
                defaultEntry = entry;
                return true;
            }

            if ((!configuredLayoutName || configuredLayoutName === "default") && entry.default) {
                defaultEntry = entry;
                return true;
            }
        });

        if (!defaultEntry) {
            return;
        }

        (function() {
            var layoutModule = layoutModules["./layouts/" + defaultEntry.file];
            var layout = layoutModule && (layoutModule.default || layoutModule);

            if (layout && global.WindowsManager && global.WindowsManager.setLayout) {
                global.WindowsManager.setLayout(layout);
            }
        })();
    }

    function readLayoutIndexEntry(entry) {
        var layoutModule;
        var layout;

        if (!entry || !entry.file) {
            return null;
        }

        layoutModule = layoutModules["./layouts/" + entry.file];
        layout = layoutModule && (layoutModule.default || layoutModule);

        if (!layout || !(layout.windows || layout).length) {
            return null;
        }

        return {
            entry: entry,
            layout: layout
        };
    }

    function createLayoutMenuButton(layoutEntry) {
        var entry = layoutEntry.entry;
        var button = document.createElement("button");

        button.type = "button";
        button.className = "app-menu-item app-menu-layout-item";
        button.textContent = entry.name || entry.file;
        button.setAttribute("role", "menuitem");

        button.addEventListener("click", function() {
            if (global.WindowsManager && global.WindowsManager.setLayout) {
                global.WindowsManager.setLayout(layoutEntry.layout);
                setActiveLayoutButton(button);
                if (appMenuComponent && appMenuComponent.close) {
                    appMenuComponent.close();
                }
            }
        });

        if (entry.default) {
            setActiveLayoutButton(button);
        }

        return button;
    }

    function setActiveLayoutButton(button) {
        if (activeLayoutButton) {
            activeLayoutButton.style.fontWeight = "";
        }

        activeLayoutButton = button;

        if (activeLayoutButton) {
            activeLayoutButton.style.fontWeight = "bold";
        }
    }

    function removeDynamicLayoutItems(layoutsPopup) {
        Array.prototype.forEach.call(layoutsPopup.querySelectorAll(".app-menu-layout-item"), function(item) {
            item.parentNode.removeChild(item);
        });
    }

    function ensureLayoutsMenuSeparator(layoutsPopup) {
        var lastElement = layoutsPopup.lastElementChild;
        var separator;

        if (lastElement && lastElement.classList.contains("app-menu-separator")) {
            return;
        }

        separator = document.createElement("div");
        separator.className = "app-menu-separator";
        separator.setAttribute("role", "separator");
        layoutsPopup.appendChild(separator);
    }

    function showAbout() {
        alert("Brush Designer\nVersion 1.0.0");
    }

    function downloadLayout() {
        var layout = global.WindowsManager && global.WindowsManager.listWindows();
        var blob;
        var url;
        var link;

        if (!layout || !layout.length) {
            return;
        }

        blob = new Blob([JSON.stringify(layout, null, 2)], { type: "application/json" });
        url = URL.createObjectURL(blob);
        link = document.createElement("a");
        link.href = url;
        link.download = "layout-" + Date.now() + ".json";
        link.click();
        URL.revokeObjectURL(url);
    }

    function openLayout() {
        var input = document.createElement("input");

        input.type = "file";
        input.accept = ".json,application/json";
        input.addEventListener("change", function() {
            var file = input.files && input.files[0];
            var reader;

            if (!file) {
                return;
            }

            reader = new FileReader();
            reader.addEventListener("load", function() {
                var layout;

                try {
                    layout = JSON.parse(reader.result);
                } catch (e) {
                    alert("Invalid layout file");
                    return;
                }

                if (global.WindowsManager && global.WindowsManager.setLayout) {
                    global.WindowsManager.setLayout(layout);
                }
            });
            reader.readAsText(file);
        });
        input.click();
    }

    function openImage() {
        var input = document.createElement("input");

        input.type = "file";
        input.accept = "image/*";
        input.addEventListener("change", function() {
            var file = input.files && input.files[0];

            if (file) {
                loadImageFile(file);
            }
        });
        input.click();
    }

    function setupGlobalFileDropOpenImage() {
        document.addEventListener("dragover", function(event) {
            if (!isFileDragEvent(event)) {
                return;
            }

            if (isDropInsideImagesPicker(event.target)) {
                event.preventDefault();
                return;
            }

            event.preventDefault();
            if (event.dataTransfer) {
                event.dataTransfer.dropEffect = "copy";
            }
        }, true);

        document.addEventListener("drop", function(event) {
            var targetBoard;
            var file;

            if (!isFileDragEvent(event)) {
                return;
            }

            if (isDropInsideImagesPicker(event.target)) {
                event.preventDefault();
                return;
            }

            event.preventDefault();
            targetBoard = getPaintBoardFromDropTarget(event.target);
            file = getFirstDroppedImageFile(event);

            if (targetBoard && file) {
                pasteImageFileAsNewLayer(targetBoard, file);
                return;
            }

            if (file) {
                loadImageFile(file);
            }
        }, true);
    }

    function isFileDragEvent(event) {
        var dataTransfer = event && event.dataTransfer;
        var types;
        var index;

        if (!dataTransfer) {
            return false;
        }

        if (dataTransfer.files && dataTransfer.files.length) {
            return true;
        }

        types = dataTransfer.types || [];
        for (index = 0; index < types.length; index += 1) {
            if (types[index] === "Files") {
                return true;
            }
        }

        return false;
    }

    function isDropInsideImagesPicker(target) {
        return !!(target && typeof target.closest === "function" && target.closest(".images-picker"));
    }

    function getPaintBoardFromDropTarget(target) {
        var windowElement;

        if (!target || typeof target.closest !== "function") {
            return null;
        }

        windowElement = target.closest(".wm-window-paint-board");
        if (!windowElement) {
            return null;
        }

        return windowElement._paintBoard || null;
    }

    function getFirstDroppedImageFile(event) {
        var files = event && event.dataTransfer && event.dataTransfer.files;
        var index;
        var file;

        if (!files || !files.length) {
            return null;
        }

        for (index = 0; index < files.length; index += 1) {
            file = files[index];
            if (isImageFile(file)) {
                return file;
            }
        }

        return null;
    }

    function isImageFile(file) {
        var name;

        if (!file) {
            return false;
        }

        if (file.type && /^image\//i.test(file.type)) {
            return true;
        }

        name = file.name || "";
        return /\.(png|jpe?g|gif|bmp|webp|svg|ico|tiff?)$/i.test(name);
    }

    function loadImageFile(file) {
        var image = new Image();
        var objectUrl = URL.createObjectURL(file);

        image.onload = function() {
            var paintBoard;

            URL.revokeObjectURL(objectUrl);
            global.AppOpenWindows.openPaintBoardWindow({
                width: image.naturalWidth || image.width,
                height: image.naturalHeight || image.height,
                backgroundColor: "rgba(0, 0, 0, 0)"
            });
            paintBoard = global.AppOpenWindows.getActivePaintBoard();
            if (!paintBoard) {
                return;
            }

            paintBoard.context.drawImage(image, 0, 0);
            if (paintBoard.window) {
                paintBoard.window.baseTitle = file.name;
                global.AppOpenWindows.updatePaintBoardWindowTitle(paintBoard);
            }
        };
        image.onerror = function() {
            URL.revokeObjectURL(objectUrl);
            showNotify("Unable to open image");
        };
        image.src = objectUrl;
    }

    function pasteFromClipboard() {
        var targetBoard = global.AppOpenWindows.getActivePaintBoard();

        if (!targetBoard) {
            return;
        }

        global.AppClipboard.pasteImageFromClipboard(targetBoard).then(function(pasted) {
            if (pasted) {
                showNotify("Pasted");
            }
        }).catch(function(error) {
            console.log("Paste from clipboard failed:", error);
        });
    }

    function pasteAsNewLayer() {
        var targetBoard = global.AppOpenWindows.getActivePaintBoard();

        pasteToNewLayer(targetBoard, function(board, options) {
            return global.AppClipboard.pasteImageFromClipboard(board, options);
        });
    }

    function pasteImageFileAsNewLayer(targetBoard, file) {
        var objectUrl;
        var image;

        if (!targetBoard || !file) {
            return;
        }

        objectUrl = URL.createObjectURL(file);
        image = new Image();

        image.onload = function() {
            URL.revokeObjectURL(objectUrl);
            pasteToNewLayer(targetBoard, function(board, options) {
                return Promise.resolve(pasteImageElementOnBoard(board, image, options));
            });
        };

        image.onerror = function() {
            URL.revokeObjectURL(objectUrl);
            showNotify("Unable to open image");
        };

        image.src = objectUrl;
    }

    function pasteImageElementOnBoard(board, image, options) {
        if (!board || !image) {
            return false;
        }

        if (options &&
            typeof options.beforePaste === "function" &&
            options.beforePaste(board, image) === false) {
            return false;
        }

        if (board.hasSelection && board.hasSelection() && board.clearSelection) {
            board.clearSelection();
        }

        if (board.floatingPaste && board.commitFloatingPaste) {
            board.commitFloatingPaste();
        }

        if (board.startFloatingPaste) {
            board.startFloatingPaste(image, options && options.floatingPasteMetadata);
            return true;
        }

        if (board.drawImage) {
            board.drawImage(image, 0, 0);
            return true;
        }

        return false;
    }

    function pasteToNewLayer(targetBoard, pasteOperation) {
        var previousActiveLayerId;
        var previousSelectedLayerIds;
        var newLayer;

        if (!targetBoard ||
            !targetBoard.addLayer ||
            !targetBoard.setActiveLayer ||
            typeof pasteOperation !== "function") {
            return;
        }

        if (targetBoard.floatingPaste && targetBoard.commitFloatingPaste) {
            targetBoard.commitFloatingPaste();
        }

        previousActiveLayerId = targetBoard.activeLayerId;
        previousSelectedLayerIds = (targetBoard.selectedLayerIds || []).slice();
        newLayer = targetBoard.addLayer();
        if (!newLayer || !targetBoard.setActiveLayer(newLayer.id)) {
            return;
        }

        refreshLayersPanel(targetBoard);
        pasteOperation(targetBoard, {
            floatingPasteMetadata: {
                createdLayerId: newLayer.id,
                previousActiveLayerId: previousActiveLayerId,
                previousSelectedLayerIds: previousSelectedLayerIds
            },
            beforePaste: function() {
                if (!targetBoard.getLayers().some(function(layer) {
                    return layer.id === newLayer.id;
                })) {
                    return false;
                }

                targetBoard.setActiveLayer(newLayer.id);
                refreshLayersPanel(targetBoard);
                return true;
            }
        }).then(function(pasted) {
            if (!pasted) {
                rollbackNewPasteLayer();
                return;
            }

            showNotify("Pasted as new layer");
        }).catch(function(error) {
            rollbackNewPasteLayer();
            console.log("Paste as new layer failed:", error);
        });

        function rollbackNewPasteLayer() {
            if (targetBoard.removeLayer) {
                targetBoard.removeLayer(newLayer.id);
            }
            if (targetBoard.setLayerSelection && previousActiveLayerId) {
                targetBoard.setLayerSelection(
                    previousSelectedLayerIds,
                    previousActiveLayerId
                );
            }
            refreshLayersPanel(targetBoard);
        }
    }

    function refreshLayersPanel(targetBoard) {
        if (global.AppOpenWindows.refreshLayersPanel) {
            global.AppOpenWindows.refreshLayersPanel(targetBoard);
        }
    }

    function transformActiveLayer() {
        var targetBoard = global.AppOpenWindows.getActivePaintBoard();

        if (!targetBoard || typeof targetBoard.transformActiveLayer !== "function") {
            return;
        }

        if (!targetBoard.transformActiveLayer()) {
            showNotify("Select a layer other than the background to transform");
        }
    }

    function addLayer() {
        var targetBoard = global.AppOpenWindows.getActivePaintBoard();

        if (!targetBoard || typeof targetBoard.addLayer !== "function") {
            return;
        }

        targetBoard.addLayer();
        refreshLayersPanel(targetBoard);
    }

    // The one place that decides whether Delete would do anything and,
    // when it would remove a folder, confirms first - the footer Remove
    // button, the layers panel context menu, and this "Layer > Delete" menu
    // item all end up here instead of each re-deciding on its own.
    function deleteLayer() {
        var targetBoard = global.AppOpenWindows.getActivePaintBoard();
        var manager = global.PaintBoardLayersManager;
        var selectedIds;
        var deletionInfo;

        if (!targetBoard || typeof targetBoard.removeLayers !== "function") {
            return;
        }

        selectedIds = targetBoard.selectedLayerIds ||
            (targetBoard.activeLayerId ? [targetBoard.activeLayerId] : []);

        if (!selectedIds.length) {
            return;
        }

        deletionInfo = manager && manager.getLayerDeletionInfo ?
            manager.getLayerDeletionInfo(targetBoard.layers, selectedIds) :
            null;
        if (deletionInfo && !deletionInfo.nodeIds.length) {
            return;
        }
        if (!deletionInfo && manager && manager.canDeleteSelection &&
            !manager.canDeleteSelection(targetBoard.layers, selectedIds)) {
            return;
        }

        if (deletionInfo && deletionInfo.includesFolder &&
            typeof global.ajsrConfirm === "function") {
            global.ajsrConfirm({
                title: "Delete Folder",
                message: "Deleting the selection will also remove " + deletionInfo.containedPaintCount +
                    " painted layer" + (deletionInfo.containedPaintCount === 1 ? "" : "s") +
                    " inside the selected folder(s).",
                okButton: "Delete",
                cancelButton: "Cancel",
                btnFocus: 1,
                onConfirm: function() {
                    performDeleteLayers(targetBoard, selectedIds);
                }
            });
            return;
        }

        performDeleteLayers(targetBoard, selectedIds);
    }

    function performDeleteLayers(targetBoard, selectedIds) {
        targetBoard.removeLayers(selectedIds);
        refreshLayersPanel(targetBoard);
        updateLayerMenuState();
    }

    function duplicateActiveLayer() {
        var targetBoard = global.AppOpenWindows.getActivePaintBoard();
        var manager = global.PaintBoardLayersManager;
        var duplicatedLayer;

        if (!targetBoard ||
            typeof targetBoard.duplicateActiveLayer !== "function") {
            return null;
        }

        // Same predicate as the layers panel's context menu/footer: a
        // focused folder must not silently duplicate whichever paint layer
        // was last active, just because this action was reached from the
        // main menu instead.
        if (manager && manager.canDuplicateNode &&
            !manager.canDuplicateNode(targetBoard.layers, targetBoard.activeNodeId)) {
            return null;
        }

        if (targetBoard.floatingPaste && targetBoard.commitFloatingPaste) {
            targetBoard.commitFloatingPaste();
        }

        duplicatedLayer = targetBoard.duplicateActiveLayer();
        if (duplicatedLayer) {
            refreshLayersPanel(targetBoard);
            updateLayerMenuState();
        }

        return duplicatedLayer;
    }

    function copyToClipboard() {
        var targetBoard = global.AppOpenWindows.getActivePaintBoard();

        if (!targetBoard) {
            return;
        }

        global.AppClipboard.copyBoardToClipboard(targetBoard).then(function(copied) {
            if (copied) {
                showNotify("Copied");
            }
        }).catch(function(error) {
            console.log("Copy to clipboard failed:", error);
        });
    }

    function copyMergedToClipboard() {
        var targetBoard = global.AppOpenWindows.getActivePaintBoard();

        if (!targetBoard) {
            return;
        }

        global.AppClipboard.copyMergedBoardToClipboard(targetBoard).then(function(copied) {
            if (copied) {
                showNotify("Copied merged");
            }
        }).catch(function(error) {
            console.log("Copy merged to clipboard failed:", error);
        });
    }

    function addPaintBoardToImagesPicker() {
        var targetBoard = global.AppOpenWindows.getActivePaintBoard();
        var sourceCanvas;
        var picker;

        if (!targetBoard) {
            return false;
        }

        sourceCanvas = targetBoard.createActiveLayerCanvas ?
            targetBoard.createActiveLayerCanvas() :
            null;

        if (!sourceCanvas || !sourceCanvas.toBlob) {
            showNotify("The active layer has no visible pixels to add", "error");
            return false;
        }

        picker = global.AppOpenWindows.openImagesPickerWindow ?
            global.AppOpenWindows.openImagesPickerWindow() :
            null;

        if (!picker || typeof picker.addImageFileToActiveTab !== "function") {
            return false;
        }

        sourceCanvas.toBlob(function(blob) {
            var file;

            if (!blob) {
                showNotify("Unable to create the active layer image", "error");
                return;
            }

            file = new File(
                [blob],
                (targetBoard.activeLayerId || "paint-board-layer") + ".png",
                { type: "image/png" }
            );
            picker.addImageFileToActiveTab(file, {
                onAdded: function() {
                    showNotify("Active layer added to Images Picker");
                }
            });
        }, "image/png");
        return true;
    }

    function showNotify(message, type) {
        if (typeof global.ajsrnotify !== "function") {
            return;
        }

        global.ajsrnotify({
            msg: message,
            type: type || "success",
            position: "right",
            timeout: 2000
        });
    }

    function saveImage() {
        var targetBoard = global.AppOpenWindows.getActivePaintBoard();

        if (!targetBoard) {
            return;
        }

        downloadBoardImage(targetBoard);
    }

    function downloadBoardImage(targetBoard, fileName) {
        var link;

        link = document.createElement("a");
        link.href = targetBoard.save();
        link.download = fileName || (targetBoard.id + ".png");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    function downloadFlattenImage() {
        var targetBoard = global.AppOpenWindows.getActivePaintBoard();
        var flattenedCanvas;

        if (!targetBoard || !targetBoard.createFlattenedCanvas) {
            return;
        }

        flattenedCanvas = targetBoard.createFlattenedCanvas();
        if (!flattenedCanvas) {
            return;
        }

        downloadCanvasImage(
            flattenedCanvas,
            targetBoard.id + "-flatten.png"
        );
    }

    function downloadCanvasImage(canvas, fileName) {
        var link = document.createElement("a");

        link.href = canvas.toDataURL("image/png");
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    function saveImageAs() {
        var targetBoard = global.AppOpenWindows.getActivePaintBoard();
        var fileName;

        if (!targetBoard) {
            return;
        }

        fileName = window.prompt("Save image as:", targetBoard.id + ".png");
        if (!fileName) {
            return;
        }
        if (!/\.png$/i.test(fileName)) {
            fileName += ".png";
        }

        downloadBoardImage(targetBoard, fileName);
    }

    function openProject() {
        if (global.ProjectIo && typeof global.ProjectIo.openProject === "function") {
            global.ProjectIo.openProject();
        }
    }

    function saveAsPdf() {
        if (global.PdfExporter && typeof global.PdfExporter.saveAsPdf === "function") {
            global.PdfExporter.saveAsPdf();
        }
    }

    function saveAsProject() {
        if (global.ProjectIo && typeof global.ProjectIo.saveAsProject === "function") {
            global.ProjectIo.saveAsProject();
        }
    }

    function clearBoard() {
        global.AppOpenWindows.clearBoard();
    }

    function openFillBigColorPicker() {
        var targetBoard = global.AppOpenWindows.getActivePaintBoard();

        if (!targetBoard) {
            return false;
        }

        global.AppOpenWindows.openBigColorPickerWindow(global.App.memory.currentColor, "fill");
        return true;
    }

    function fillActiveLayerOrSelectionWithColor(color) {
        var targetBoard = global.AppOpenWindows.getActivePaintBoard();

        if (!targetBoard || typeof targetBoard.fillSelectionOrActiveLayerWithColor !== "function") {
            return false;
        }

        return !!targetBoard.fillSelectionOrActiveLayerWithColor(color);
    }

    function fillPaintBoardWithForegroundColor() {
        if (!foregroundBackgroundColorsComponent) {
            return false;
        }

        return fillActiveLayerOrSelectionWithColor(
            foregroundBackgroundColorsComponent.getFrontColor()
        );
    }

    function fillPaintBoardWithBackgroundColor() {
        if (!foregroundBackgroundColorsComponent) {
            return false;
        }

        return fillActiveLayerOrSelectionWithColor(
            foregroundBackgroundColorsComponent.getBackgroundColor()
        );
    }

    function fillSelectionWithFrontColor() {
        var targetBoard = global.AppOpenWindows.getActivePaintBoard();

        if (!targetBoard || typeof targetBoard.fillSelectionWithFrontColor !== "function") {
            return false;
        }

        if (!targetBoard.hasSelection || !targetBoard.hasSelection()) {
            return false;
        }

        if (targetBoard.fillSelectionWithFrontColor()) {
            updateFillSelectionButton();
            return true;
        }

        return false;
    }

    function updateFillSelectionButton() {
        var button = document.getElementById("fill-selection-front-color-btn");
        var targetBoard = global.AppOpenWindows && global.AppOpenWindows.getActivePaintBoard ?
            global.AppOpenWindows.getActivePaintBoard() :
            null;
        var hasSelection = !!(targetBoard && targetBoard.hasSelection && targetBoard.hasSelection());

        if (button) {
            button.disabled = !hasSelection;
        }

        if (appMenuComponent && appMenuComponent.setItemEnabled) {
            appMenuComponent.setItemEnabled("clearSelectionContent", hasSelection);
            appMenuComponent.setItemEnabled("unselect", hasSelection);
            appMenuComponent.setItemEnabled("fillSelectionWithFrontColor", hasSelection);
            appMenuComponent.setItemEnabled("reverseSelection", hasSelection);
            appMenuComponent.setItemEnabled("cropToSelection", hasSelection);
            appMenuComponent.setItemEnabled("useSelectionAsNewImagePickerAsset", hasSelection);
        }
    }

    // Keeps the "Layer" menu bar items in sync with the same predicates the
    // layers panel's footer/context menu use (layersManager.js), so a folder
    // focused via the panel can't be duplicated, merged, or silently
    // emptied-out by using the menu bar instead.
    function updateLayerMenuState() {
        var targetBoard = global.AppOpenWindows && global.AppOpenWindows.getActivePaintBoard ?
            global.AppOpenWindows.getActivePaintBoard() :
            null;
        var manager = global.PaintBoardLayersManager;
        var layers = (targetBoard && targetBoard.layers) || [];
        var selectedIds = (targetBoard && targetBoard.selectedLayerIds) || [];
        var activeNodeId = targetBoard && targetBoard.activeNodeId;

        if (!appMenuComponent || !appMenuComponent.setItemEnabled || !manager) {
            return;
        }

        appMenuComponent.setItemEnabled(
            "deleteLayer",
            !!targetBoard && manager.canDeleteSelection(layers, selectedIds)
        );
        appMenuComponent.setItemEnabled(
            "duplicateLayer",
            !!targetBoard && manager.canDuplicateNode(layers, activeNodeId)
        );
        appMenuComponent.setItemEnabled(
            "mergeSelectedLayers",
            !!targetBoard && manager.canMergeSelection(layers, selectedIds)
        );
    }

    function useSelectionAsNewImagePickerAsset() {
        var targetBoard = global.AppOpenWindows.getActivePaintBoard();
        var selectionCanvas;
        var dataUrl;
        var currentBrush;
        var nextBrush;
        var picker;
        var spriteImage;

        if (!targetBoard ||
                typeof targetBoard.hasSelection !== "function" ||
                !targetBoard.hasSelection() ||
                typeof targetBoard.getClipboardCanvas !== "function") {
            return false;
        }

        selectionCanvas = targetBoard.getClipboardCanvas();
        if (!selectionCanvas || !selectionCanvas.width || !selectionCanvas.height) {
            return false;
        }

        dataUrl = selectionCanvas.toDataURL("image/png");
        currentBrush = global.AppOpenWindows.getCurrentImageBrush ? global.AppOpenWindows.getCurrentImageBrush() : {};
        nextBrush = Object.assign({}, currentBrush || {}, {
            dataUrl: dataUrl,
            width: selectionCanvas.width,
            height: selectionCanvas.height,
            useRealSize: true
        });

        if (typeof global.AppOpenWindows.setCurrentImageBrush === "function") {
            global.AppOpenWindows.setCurrentImageBrush(nextBrush);
        }

        if (global.PaintTools && typeof global.PaintTools.use === "function") {
            global.PaintTools.use("IMAGES");
        }

        picker = global.AppOpenWindows.openImagesPickerWindow ? global.AppOpenWindows.openImagesPickerWindow() : null;
        if (picker && typeof picker.setSelectedImage === "function") {
            spriteImage = new Image();
            spriteImage.onload = function() {
                picker.setSelectedImage({
                    spriteImage: spriteImage,
                    rect: {
                        top: 0,
                        w: selectionCanvas.width,
                        h: selectionCanvas.height
                    },
                    meta: {
                        order: 0
                    },
                    slug: "selection"
                });
            };
            spriteImage.src = dataUrl;
        }

        showNotify("Selection added to Images Picker");
        return true;
    }

    function cropToSelection() {
        var targetBoard = global.AppOpenWindows.getActivePaintBoard();

        if (!targetBoard || typeof targetBoard.cropToSelection !== "function") {
            return false;
        }

        return targetBoard.cropToSelection();
    }

    function selectAll() {
        var targetBoard = global.AppOpenWindows.getActivePaintBoard();

        if (!targetBoard || typeof targetBoard.selectAll !== "function") {
            return false;
        }

        return targetBoard.selectAll();
    }

    function unselect() {
        var targetBoard = global.AppOpenWindows.getActivePaintBoard();

        if (!targetBoard || typeof targetBoard.clearSelection !== "function") {
            return false;
        }

        targetBoard.clearSelection();
        return true;
    }

    function reverseSelection() {
        var targetBoard = global.AppOpenWindows.getActivePaintBoard();

        if (!targetBoard ||
            typeof targetBoard.reverseSelection !== "function" ||
            !targetBoard.hasSelection ||
            !targetBoard.hasSelection()) {
            return false;
        }

        return targetBoard.reverseSelection();
    }

    function undoLastAction() {
        var targetBoard = global.AppOpenWindows.getActivePaintBoard();

        if (!targetBoard || typeof targetBoard.undo !== "function") {
            return false;
        }

        return targetBoard.undo();
    }

    function deleteActiveSelection() {
        var targetBoard = global.AppOpenWindows.getActivePaintBoard();

        if (!targetBoard ||
            typeof targetBoard.deleteSelection !== "function" ||
            !targetBoard.hasSelection ||
            !targetBoard.hasSelection()) {
            return false;
        }

        return targetBoard.deleteSelection();
    }

    function isEditableTarget(target) {
        if (!target) {
            return false;
        }

        if (target.isContentEditable) {
            return true;
        }

        return !!target.closest("input, textarea, select, [contenteditable=\"true\"]");
    }

    global.addEventListener("keydown", function(event) {
        var isDeleteKey;
        var isLayersPanelTarget;
        var isUndoShortcut;
        var isPasteShortcut;

        if (isEditableTarget(event.target)) {
            return;
        }

        isDeleteKey = !event.ctrlKey &&
            !event.metaKey &&
            !event.altKey &&
            (event.key === "Delete" || event.key === "Backspace");

        if (isDeleteKey) {
            isLayersPanelTarget = event.target && event.target.closest &&
                event.target.closest(".layers-panel");
            if (isLayersPanelTarget) {
                deleteLayer();
                event.preventDefault();
                return;
            }
            if (deleteActiveSelection()) {
                event.preventDefault();
            }
            return;
        }

        isPasteShortcut = (event.ctrlKey || event.metaKey) &&
            !event.altKey &&
            String(event.key || "").toLowerCase() === "v";

        if (isPasteShortcut) {
            event.preventDefault();
            pasteFromClipboard();
            return;
        }

        isUndoShortcut = (event.ctrlKey || event.metaKey) &&
            !event.altKey &&
            String(event.key || "").toLowerCase() === "z";

        if (!isUndoShortcut) {
            return;
        }

        if (undoLastAction()) {
            event.preventDefault();
        }
    });

    function renderBrushes() {
        console.log("beforeClose!");
    }

    function storeImage(data) {
        console.log("storeImage! data:", data);
    }

    global.openEditor = global.AppOpenWindows.openEditor;
    global.newDocument = global.AppOpenWindows.newDocument;
    global.openMultiPaste = global.AppOpenWindows.openMultiPaste;
    global.pasteFromClipboard = pasteFromClipboard;
    global.pasteAsNewLayer = pasteAsNewLayer;
    global.copyToClipboard = copyToClipboard;
    global.copyMergedToClipboard = copyMergedToClipboard;
    global.saveImage = saveImage;
    global.clearBoard = clearBoard;
    global.openFillBigColorPicker = openFillBigColorPicker;
    global.fillActiveLayerOrSelectionWithColor = fillActiveLayerOrSelectionWithColor;
    global.fillSelectionWithFrontColor = fillSelectionWithFrontColor;
    global.reverseSelection = reverseSelection;
    global.undoLastAction = undoLastAction;
    global.createDemoWindow = global.AppOpenWindows.createDemoWindow;
    global.openBrushDesignerInWindow = global.AppOpenWindows.openBrushDesignerInWindow;
    global.openBrushDesigner2InWindow = global.AppOpenWindows.openBrushDesigner2InWindow;
    global.openRetroBrushDesignerWindow = global.AppOpenWindows.openRetroBrushDesignerWindow;
    global.openPatternsViewWindow = global.AppOpenWindows.openPatternsViewWindow;
    global.openGradientPanelWindow = global.AppOpenWindows.openGradientPanelWindow;
    global.openBrushEditorOutputsWindow = global.AppOpenWindows.openBrushEditorOutputsWindow;
    global.openCrazyColorPickerWindow = global.AppOpenWindows.openCrazyColorPickerWindow;
    global.openBigColorPickerWindow = global.AppOpenWindows.openBigColorPickerWindow;
    global.openBrightnessContrastWindow = global.AppOpenWindows.openBrightnessContrastWindow;
    global.openSimpleLineWidthPickerWindow = global.AppOpenWindows.openSimpleLineWidthPickerWindow;
    global.openSimpleBrushWidthPickerWindow = global.AppOpenWindows.openSimpleBrushWidthPickerWindow;
    global.openLinesDesignerWindow = global.AppOpenWindows.openLinesDesignerWindow;
    global.CrazyColorPickerApi = global.AppOpenWindows.getCrazyColorPickerApi();
    global.SimpleLineWidthPickerApi = global.AppOpenWindows.getSimpleLineWidthPickerApi();
    global.SimpleBrushWidthPickerApi = global.AppOpenWindows.getSimpleBrushWidthPickerApi();
    global.LinesDesignerApi = global.AppOpenWindows.getLinesDesignerApi();
    global.RandomLinesDesignerApi = global.AppOpenWindows.getRandomLinesDesignerApi();
    global.openPaintToolsWindow = global.AppOpenWindows.openPaintToolsWindow;
    global.openLayersPanelWindow = global.AppOpenWindows.openLayersPanelWindow;
    global.openTheGlobalGoalsPickerWindow = global.AppOpenWindows.openTheGlobalGoalsPickerWindow;
    global.openStarGeneratorWindow = global.AppOpenWindows.openStarGeneratorWindow;
    global.openRandomLinesDesignerWindow = global.AppOpenWindows.openRandomLinesDesignerWindow;
    global.renderBrushes = renderBrushes;
    global.storeImage = storeImage;

}(window, jQuery));
