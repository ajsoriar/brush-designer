import { getCanvasOutline } from "./canvas-vector-outline.js";

(function(global) {

    "use strict";

    var galleryModules = import.meta.glob("../../galleries/*.json", { eager: true });
    var galleriesIndexModule = galleryModules["../../galleries/lib.json"];
    var galleriesIndex = galleriesIndexModule && (galleriesIndexModule.default || galleriesIndexModule);

    var libraryTxtUrlMap = buildLibraryTxtUrlMap();
    var DEFAULT_LIBRARY_ID = "DEFAULT";
    var PREVIEW_ASSET_MIME = "application/x-images-picker-preview-asset";
    var OUTLINE_RASTER_MAX_SIZE = 512;

    var DEFAULTS = {
        id: null,
        containerId: null,
        width: 360,
        height: 420,
        previewSize: 138,
        opacity: 100,
        brushSize: 128,
        useRealSize: false,
        colorize: false,
        tintKeepShading: false,
        crazy: false,
        crazy2: false,
        crazyBrightness: 0,
        flipVertical: false,
        flipHorizontal: false,
        grayscale: false,
        frontColor: "#000000",
        scaleSpeed: 2,
        imageAngle: 0,
        autoRotate: false,
        autoRotateIntervalMs: 80,
        autoRotateSpeed: 1,
        minOpacity: 0,
        maxOpacity: 100,
        minBrushSize: 16,
        maxBrushSize: 512,
        minScaleSpeed: 1,
        maxScaleSpeed: 5,
        minImageAngle: 0,
        maxImageAngle: 360,
        minAutoRotateSpeed: 1,
        maxAutoRotateSpeed: 10,
        minCrazyBrightness: -100,
        maxCrazyBrightness: 100,
        autoloadAllGalleries: false,
        autoloadDefault: true,
        onImageSelected: null,
        onOpacityChange: null,
        onBrushSizeChange: null,
        onUseRealSizeChange: null,
        onColorizeChange: null,
        onTintKeepShadingChange: null,
        onCrazyChange: null,
        onCrazy2Change: null,
        onCrazyBrightnessChange: null,
        onDeleteImage: null,
        onFlipVerticalChange: null,
        onFlipHorizontalChange: null,
        onGrayscaleChange: null,
        onScaleSpeedChange: null,
        onImageAngleChange: null,
        onAutoRotateChange: null,
        onAutoRotateSpeedChange: null
    };

    var THUMB_IMAGE_SIZE = 90;

    function ImagesPicker(options) {
        var config = extend(extend({}, DEFAULTS), options || {});
        var container = getContainer(config.containerId);
        var opacityControl = document.createElement("div");
        var opacityLabel = document.createElement("span");
        var opacitySlider = document.createElement("input");
        var opacityValue = document.createElement("span");
        var sizeControl = document.createElement("div");
        var sizeLabel = document.createElement("span");
        var sizeSlider = document.createElement("input");
        var sizeValue = document.createElement("span");
        var sizeSectionTitle = document.createElement("div");
        var colorSectionTitle = document.createElement("div");
        var rotationSectionTitle = document.createElement("div");
        var colorModeControl = document.createElement("div");
        var realSizeRow = document.createElement("div");
        var realSizeToggle = document.createElement("label");
        var realSizeCheckbox = document.createElement("input");
        var realSizeLabelWrap = document.createElement("span");
        var realSizeLabelText = document.createElement("span");
        var realSizeMetricText = document.createElement("span");
        var noneControl = document.createElement("label");
        var noneRadio = document.createElement("input");
        var noneLabelText = document.createElement("span");
        var colorizeControl = document.createElement("label");
        var colorizeCheckbox = document.createElement("input");
        var colorizeLabelText = document.createElement("span");
        var tintControl = document.createElement("label");
        var tintCheckbox = document.createElement("input");
        var tintLabelText = document.createElement("span");
        var crazyControl = document.createElement("label");
        var crazyCheckbox = document.createElement("input");
        var crazyLabelText = document.createElement("span");
        var crazy2Control = document.createElement("label");
        var crazy2Checkbox = document.createElement("input");
        var crazy2LabelText = document.createElement("span");
        var crazyBrightnessControl = document.createElement("div");
        var crazyBrightnessLabel = document.createElement("span");
        var crazyBrightnessSlider = document.createElement("input");
        var crazyBrightnessValue = document.createElement("span");
        var crazyBrightnessResetButton = document.createElement("button");
        var colorizeSwatch = document.createElement("span");
        var sizeHint = document.createElement("div");
        var effectsControl = document.createElement("div");
        var flipVerticalControl = document.createElement("label");
        var flipVerticalCheckbox = document.createElement("input");
        var flipVerticalLabel = document.createElement("span");
        var flipHorizontalControl = document.createElement("label");
        var flipHorizontalCheckbox = document.createElement("input");
        var flipHorizontalLabel = document.createElement("span");
        var grayscaleControl = document.createElement("label");
        var grayscaleCheckbox = document.createElement("input");
        var grayscaleLabel = document.createElement("span");
        var scaleSpeedControl = document.createElement("div");
        var scaleSpeedLabel = document.createElement("span");
        var scaleSpeedSlider = document.createElement("input");
        var scaleSpeedValue = document.createElement("span");
        var angleControl = document.createElement("div");
        var angleLabel = document.createElement("span");
        var angleSlider = document.createElement("input");
        var angleValue = document.createElement("span");
        var angleAutoControl = document.createElement("label");
        var angleAutoCheckbox = document.createElement("input");
        var angleAutoText = document.createElement("span");
        var angleResetButton = document.createElement("button");
        var rotateSpeedControl = document.createElement("div");
        var rotateSpeedLabel = document.createElement("span");
        var rotateSpeedSlider = document.createElement("input");
        var rotateSpeedValue = document.createElement("span");
        var preview = document.createElement("div");
        var previewPlaceholder = document.createElement("span");
        var previewCanvas = document.createElement("canvas");
        var previewResolution = document.createElement("div");
        var element = document.createElement("div");
        var bodyPlaceholder = document.createElement("div");
        var componentId = config.id || ("images-picker-" + Date.now());
        var colorModeGroupName = componentId + "-color-mode";
        var mountedRows;
        var component;

        element.id = componentId;
        element.className = "images-picker";
        element.style.width = "100%";
        element.style.height = config.height + "px";

        opacityControl.className = "images-picker-opacity-control";
        opacityLabel.className = "images-picker-opacity-label";
        opacityLabel.textContent = "Opacity";
        opacitySlider.className = "images-picker-opacity-slider";
        opacitySlider.type = "range";
        opacitySlider.min = String(config.minOpacity);
        opacitySlider.max = String(config.maxOpacity);
        opacitySlider.step = "1";
        opacityValue.className = "images-picker-opacity-value";
        opacityControl.appendChild(opacityLabel);
        opacityControl.appendChild(opacitySlider);
        opacityControl.appendChild(opacityValue);

        sizeControl.className = "images-picker-size-control";
        sizeLabel.className = "images-picker-size-label";
        sizeLabel.textContent = "Size";
        sizeSlider.className = "images-picker-size-slider";
        sizeSlider.type = "range";
        sizeSlider.min = String(config.minBrushSize);
        sizeSlider.max = String(config.maxBrushSize);
        sizeSlider.step = "1";
        sizeValue.className = "images-picker-size-value";
        sizeHint.className = "images-picker-size-hint";
        sizeHint.textContent = "Use Shift + mouse wheel or +/- keys.";
        sizeControl.appendChild(sizeLabel);
        sizeControl.appendChild(sizeSlider);
        sizeControl.appendChild(sizeValue);
        // The hint shares the second line with the Real Size toggle.
        sizeControl.appendChild(sizeHint);

        sizeSectionTitle.className = "images-picker-section-title";
        sizeSectionTitle.textContent = "Size";
        colorSectionTitle.className = "images-picker-section-title";
        colorSectionTitle.textContent = "Color";
        rotationSectionTitle.className = "images-picker-section-title";
        rotationSectionTitle.textContent = "Rotation";

        // Color row: the mutually exclusive color modes plus Grayscale, which is a color
        // effect too but stacks on top of them instead of replacing them (hence a checkbox
        // among radios).
        colorModeControl.className = "images-picker-color-mode-control";

        // Real Size belongs with the Size slider: it makes both that slider and Scaling
        // speed inert, since paintBoard.js then stamps at the source's native dimensions.
        realSizeRow.className = "images-picker-real-size-row";
        realSizeToggle.className = "images-picker-effect-control images-picker-real-size-toggle";
        realSizeCheckbox.className = "images-picker-real-size-checkbox";
        realSizeCheckbox.type = "checkbox";
        realSizeLabelWrap.className = "images-picker-real-size-texts";
        realSizeLabelText.className = "images-picker-real-size-label";
        realSizeLabelText.textContent = "Real Size";
        realSizeMetricText.className = "images-picker-real-size-metric";
        realSizeMetricText.textContent = "(-)";
        realSizeLabelWrap.appendChild(realSizeLabelText);
        realSizeLabelWrap.appendChild(realSizeMetricText);
        realSizeToggle.appendChild(realSizeCheckbox);
        realSizeToggle.appendChild(realSizeLabelWrap);
        realSizeRow.appendChild(realSizeToggle);
        sizeControl.appendChild(realSizeRow);

        noneControl.className = "images-picker-none-control";
        noneRadio.className = "images-picker-none-radio";
        noneRadio.type = "radio";
        noneRadio.name = colorModeGroupName;
        noneLabelText.className = "images-picker-none-label";
        noneLabelText.textContent = "None";
        noneControl.appendChild(noneRadio);
        noneControl.appendChild(noneLabelText);
        colorModeControl.appendChild(noneControl);

        colorizeControl.className = "images-picker-colorize-control";
        colorizeCheckbox.className = "images-picker-colorize-checkbox";
        colorizeCheckbox.type = "radio";
        colorizeCheckbox.name = colorModeGroupName;
        colorizeLabelText.className = "images-picker-colorize-label";
        colorizeLabelText.textContent = "Solid";

        tintControl.className = "images-picker-tint-control";
        tintCheckbox.className = "images-picker-tint-checkbox";
        tintCheckbox.type = "radio";
        tintCheckbox.name = colorModeGroupName;
        tintLabelText.className = "images-picker-tint-label";
        tintLabelText.textContent = "Tint";

        colorizeSwatch.className = "images-picker-colorize-swatch";
        colorizeControl.appendChild(colorizeCheckbox);
        colorizeControl.appendChild(colorizeLabelText);
        colorModeControl.appendChild(colorizeControl);
        tintControl.appendChild(tintCheckbox);
        tintControl.appendChild(tintLabelText);
        tintControl.appendChild(colorizeSwatch);
        colorModeControl.appendChild(tintControl);

        crazyControl.className = "images-picker-crazy-control";
        crazyCheckbox.className = "images-picker-crazy-checkbox";
        crazyCheckbox.type = "radio";
        crazyCheckbox.name = colorModeGroupName;
        crazyLabelText.className = "images-picker-crazy-label";
        crazyLabelText.textContent = "Crazy";
        crazyControl.appendChild(crazyCheckbox);
        crazyControl.appendChild(crazyLabelText);
        colorModeControl.appendChild(crazyControl);

        crazy2Control.className = "images-picker-crazy-control";
        crazy2Checkbox.className = "images-picker-crazy-checkbox";
        crazy2Checkbox.type = "radio";
        crazy2Checkbox.name = colorModeGroupName;
        crazy2LabelText.className = "images-picker-crazy-label";
        crazy2LabelText.textContent = "Crazy 2";
        crazy2Control.appendChild(crazy2Checkbox);
        crazy2Control.appendChild(crazy2LabelText);
        colorModeControl.appendChild(crazy2Control);

        crazyBrightnessControl.className = "images-picker-crazy-brightness-control";
        crazyBrightnessLabel.className = "images-picker-crazy-brightness-label";
        crazyBrightnessLabel.textContent = "Crazy Brightness";
        crazyBrightnessSlider.className = "images-picker-crazy-brightness-slider";
        crazyBrightnessSlider.type = "range";
        crazyBrightnessSlider.min = String(config.minCrazyBrightness);
        crazyBrightnessSlider.max = String(config.maxCrazyBrightness);
        crazyBrightnessSlider.step = "1";
        crazyBrightnessValue.className = "images-picker-crazy-brightness-value";
        crazyBrightnessResetButton.className = "images-picker-reset-button images-picker-crazy-brightness-reset";
        crazyBrightnessResetButton.type = "button";
        crazyBrightnessResetButton.textContent = "Reset";
        crazyBrightnessControl.appendChild(crazyBrightnessLabel);
        crazyBrightnessControl.appendChild(crazyBrightnessSlider);
        crazyBrightnessControl.appendChild(crazyBrightnessValue);
        crazyBrightnessControl.appendChild(crazyBrightnessResetButton);

        effectsControl.className = "images-picker-effects-control";

        flipVerticalControl.className = "images-picker-effect-control";
        flipVerticalCheckbox.className = "images-picker-flip-vertical-checkbox";
        flipVerticalCheckbox.type = "checkbox";
        flipVerticalLabel.className = "images-picker-effect-label";
        flipVerticalLabel.textContent = "Flip V";
        flipVerticalControl.appendChild(flipVerticalCheckbox);
        flipVerticalControl.appendChild(flipVerticalLabel);

        flipHorizontalControl.className = "images-picker-effect-control";
        flipHorizontalCheckbox.className = "images-picker-flip-horizontal-checkbox";
        flipHorizontalCheckbox.type = "checkbox";
        flipHorizontalLabel.className = "images-picker-effect-label";
        flipHorizontalLabel.textContent = "Flip H";
        flipHorizontalControl.appendChild(flipHorizontalCheckbox);
        flipHorizontalControl.appendChild(flipHorizontalLabel);

        grayscaleControl.className = "images-picker-effect-control images-picker-grayscale-control";
        grayscaleCheckbox.className = "images-picker-grayscale-checkbox";
        grayscaleCheckbox.type = "checkbox";
        grayscaleLabel.className = "images-picker-effect-label";
        grayscaleLabel.textContent = "Grayscale";
        grayscaleControl.appendChild(grayscaleCheckbox);
        grayscaleControl.appendChild(grayscaleLabel);
        colorModeControl.appendChild(grayscaleControl);

        effectsControl.appendChild(flipHorizontalControl);
        effectsControl.appendChild(flipVerticalControl);

        scaleSpeedControl.className = "images-picker-scale-speed-control";
        scaleSpeedLabel.className = "images-picker-scale-speed-label";
        scaleSpeedLabel.textContent = "Scaling speed";
        scaleSpeedSlider.className = "images-picker-scale-speed-slider";
        scaleSpeedSlider.type = "range";
        scaleSpeedSlider.min = String(config.minScaleSpeed);
        scaleSpeedSlider.max = String(config.maxScaleSpeed);
        scaleSpeedSlider.step = "1";
        scaleSpeedValue.className = "images-picker-scale-speed-value";
        scaleSpeedControl.appendChild(scaleSpeedLabel);
        scaleSpeedControl.appendChild(scaleSpeedSlider);
        scaleSpeedControl.appendChild(scaleSpeedValue);

        angleControl.className = "images-picker-angle-control";
        angleLabel.className = "images-picker-angle-label";
        angleLabel.textContent = "Angle";
        angleSlider.className = "images-picker-angle-slider";
        angleSlider.type = "range";
        angleSlider.min = String(config.minImageAngle);
        angleSlider.max = String(config.maxImageAngle);
        angleSlider.step = "1";
        angleValue.className = "images-picker-angle-value";
        angleAutoControl.className = "images-picker-angle-auto-control";
        angleAutoCheckbox.className = "images-picker-angle-auto-checkbox";
        angleAutoCheckbox.type = "checkbox";
        angleAutoText.className = "images-picker-angle-auto-label";
        angleAutoText.textContent = "auto";
        angleAutoControl.appendChild(angleAutoCheckbox);
        angleAutoControl.appendChild(angleAutoText);
        angleResetButton.className = "images-picker-reset-button images-picker-angle-reset";
        angleResetButton.type = "button";
        angleResetButton.textContent = "Reset";
        angleControl.appendChild(angleLabel);
        angleControl.appendChild(angleSlider);
        angleControl.appendChild(angleValue);
        angleControl.appendChild(angleAutoControl);
        angleControl.appendChild(angleResetButton);

        rotateSpeedControl.className = "images-picker-rotate-speed-control";
        rotateSpeedLabel.className = "images-picker-rotate-speed-label";
        rotateSpeedLabel.textContent = "Rotation speed";
        rotateSpeedSlider.className = "images-picker-rotate-speed-slider";
        rotateSpeedSlider.type = "range";
        rotateSpeedSlider.min = String(config.minAutoRotateSpeed);
        rotateSpeedSlider.max = String(config.maxAutoRotateSpeed);
        rotateSpeedSlider.step = "1";
        rotateSpeedValue.className = "images-picker-rotate-speed-value";
        rotateSpeedControl.appendChild(rotateSpeedLabel);
        rotateSpeedControl.appendChild(rotateSpeedSlider);
        rotateSpeedControl.appendChild(rotateSpeedValue);

        preview.className = "images-picker-preview";
        preview.style.width = "100%";
        preview.draggable = false;
        previewPlaceholder.className = "images-picker-preview-placeholder";
        previewPlaceholder.textContent = "No image selected";
        previewPlaceholder.style.fontSize = Math.max(14, Math.min(20, Math.round(config.previewSize / 8))) + "px";
        previewCanvas.className = "images-picker-preview-canvas";
        previewCanvas.width = Math.max(config.previewSize, config.width);
        previewCanvas.height = config.previewSize;
        previewCanvas.setAttribute("aria-hidden", "true");
        previewCanvas.style.display = "block";
        previewResolution.className = "images-picker-preview-resolution";
        previewResolution.textContent = "-";
        preview.appendChild(previewPlaceholder);
        preview.appendChild(previewCanvas);
        preview.appendChild(previewResolution);

        bodyPlaceholder.id = componentId + "-body";
        bodyPlaceholder.className = "images-picker-body-placeholder";
        element.appendChild(bodyPlaceholder);

        // Panel layout, top to bottom. Controls are grouped by what they act on, and
        // coupled controls stay adjacent: Real Size neutralizes Size and Scaling speed,
        // Crazy Brightness only shows for the two Crazy modes, Rotation speed only does
        // anything while Angle's "auto" is on. Mounting and teardown both walk this list
        // so a row can never be added to one and forgotten in the other.
        mountedRows = [
            sizeSectionTitle,
            sizeControl,
            scaleSpeedControl,
            colorSectionTitle,
            opacityControl,
            colorModeControl,
            crazyBrightnessControl,
            rotationSectionTitle,
            effectsControl,
            angleControl,
            rotateSpeedControl,
            preview
        ];

        component = {
            id: componentId,
            element: element,
            previewElement: preview,
            opacityControl: opacityControl,
            opacityLabel: opacityLabel,
            opacitySlider: opacitySlider,
            opacityValue: opacityValue,
            sizeControl: sizeControl,
            sizeSlider: sizeSlider,
            sizeValue: sizeValue,
            colorModeControl: colorModeControl,
            realSizeRow: realSizeRow,
            realSizeToggle: realSizeToggle,
            realSizeCheckbox: realSizeCheckbox,
            realSizeLabelWrap: realSizeLabelWrap,
            realSizeLabelText: realSizeLabelText,
            realSizeMetricText: realSizeMetricText,
            noneControl: noneControl,
            noneRadio: noneRadio,
            noneLabelText: noneLabelText,
            colorizeControl: colorizeControl,
            colorizeCheckbox: colorizeCheckbox,
            colorizeLabelText: colorizeLabelText,
            tintControl: tintControl,
            tintCheckbox: tintCheckbox,
            tintLabelText: tintLabelText,
            crazyControl: crazyControl,
            crazyCheckbox: crazyCheckbox,
            crazyLabelText: crazyLabelText,
            crazy2Control: crazy2Control,
            crazy2Checkbox: crazy2Checkbox,
            crazy2LabelText: crazy2LabelText,
            crazyBrightnessControl: crazyBrightnessControl,
            crazyBrightnessSlider: crazyBrightnessSlider,
            crazyBrightnessValue: crazyBrightnessValue,
            colorizeSwatch: colorizeSwatch,
            sizeHint: sizeHint,
            effectsControl: effectsControl,
            flipVerticalControl: flipVerticalControl,
            flipVerticalCheckbox: flipVerticalCheckbox,
            flipHorizontalControl: flipHorizontalControl,
            flipHorizontalCheckbox: flipHorizontalCheckbox,
            grayscaleControl: grayscaleControl,
            grayscaleCheckbox: grayscaleCheckbox,
            scaleSpeedControl: scaleSpeedControl,
            scaleSpeedLabel: scaleSpeedLabel,
            scaleSpeedSlider: scaleSpeedSlider,
            scaleSpeedValue: scaleSpeedValue,
            angleControl: angleControl,
            angleLabel: angleLabel,
            angleSlider: angleSlider,
            angleValue: angleValue,
            angleAutoControl: angleAutoControl,
            angleAutoCheckbox: angleAutoCheckbox,
            angleAutoText: angleAutoText,
            angleResetButton: angleResetButton,
            rotateSpeedControl: rotateSpeedControl,
            rotateSpeedLabel: rotateSpeedLabel,
            rotateSpeedSlider: rotateSpeedSlider,
            rotateSpeedValue: rotateSpeedValue,
            previewCanvas: previewCanvas,
            previewPlaceholder: previewPlaceholder,
            previewResolution: previewResolution,
            opacity: normalizeOpacity(config.opacity, config),
            brushSize: normalizeBrushSize(config.brushSize, config),
            useRealSize: !!config.useRealSize,
            colorize: !!config.colorize,
            tintKeepShading: !!config.tintKeepShading,
            crazy: !!config.crazy,
            crazy2: !!config.crazy2,
            crazyBrightness: normalizeCrazyBrightness(config.crazyBrightness, config),
            flipVertical: !!config.flipVertical,
            flipHorizontal: !!config.flipHorizontal,
            grayscale: !!config.grayscale,
            frontColor: normalizeFrontColor(config.frontColor),
            scaleSpeed: normalizeScaleSpeed(config.scaleSpeed, config),
            imageAngle: normalizeImageAngle(config.imageAngle, config),
            autoRotate: !!config.autoRotate,
            autoRotateSpeed: normalizeAutoRotateSpeed(config.autoRotateSpeed, config),
            autoRotateTimerId: null,
            paintToolChangeHandler: null,
            libraryTabData: {},
            selectedImage: null,
            imageContextMenu: null,
            onImageSelected: config.onImageSelected,
            getOpacity: function() {
                return component.opacity;
            },
            setOpacity: function(value, skipCallback) {
                setOpacity(component, config, value, skipCallback);
            },
            getBrushSize: function() {
                return component.brushSize;
            },
            setBrushSize: function(size, skipCallback) {
                setBrushSize(component, config, size, skipCallback);
            },
            setUseRealSize: function(value, skipCallback) {
                setUseRealSize(component, config, value, skipCallback);
            },
            setColorize: function(value, skipCallback) {
                setColorize(component, config, value, skipCallback);
            },
            setTintKeepShading: function(value, skipCallback) {
                setTintKeepShading(component, config, value, skipCallback);
            },
            setCrazy: function(value, skipCallback) {
                setCrazy(component, config, value, skipCallback);
            },
            setCrazy2: function(value, skipCallback) {
                setCrazy2(component, config, value, skipCallback);
            },
            setCrazyBrightness: function(value, skipCallback) {
                setCrazyBrightness(component, config, value, skipCallback);
            },
            setFlipVertical: function(value, skipCallback) {
                setFlipVertical(component, config, value, skipCallback);
            },
            setFlipHorizontal: function(value, skipCallback) {
                setFlipHorizontal(component, config, value, skipCallback);
            },
            setGrayscale: function(value, skipCallback) {
                setGrayscale(component, config, value, skipCallback);
            },
            setFrontColor: function(color) {
                setFrontColor(component, color);
            },
            getScaleSpeed: function() {
                return component.scaleSpeed;
            },
            setScaleSpeed: function(value, skipCallback) {
                setScaleSpeed(component, config, value, skipCallback);
            },
            getImageAngle: function() {
                return component.imageAngle;
            },
            setImageAngle: function(value, skipCallback) {
                setImageAngle(component, config, value, skipCallback);
            },
            setAutoRotate: function(value, skipCallback) {
                setAutoRotate(component, config, value, skipCallback);
            },
            setAutoRotateSpeed: function(value, skipCallback) {
                setAutoRotateSpeed(component, config, value, skipCallback);
            },
            refreshLayout: function() {
                refreshLayout(component, config);
            },
            setSelectedImage: function(selection) {
                setSelectedImage(component, selection);
            },
            addImageFileToActiveTab: function(file, options) {
                addDroppedImageToActiveTab(component, config, file, options || {});
            },
            pasteImageFromClipboard: function() {
                pasteClipboardImageIntoActiveGallery(component, config);
            },
            createEmptyGallery: function(name) {
                return createEmptyGallery(component, config, bodyPlaceholder.id, name);
            },
            closeActiveGallery: function() {
                return closeActiveGallery(component, bodyPlaceholder.id);
            },
            addLibraryFileAsTab: function(file, options) {
                return addDroppedLibraryTab(component, config, bodyPlaceholder.id, file, options || {});
            },
            addLibraryJsonAsTab: function(libraryData, options) {
                return addLibraryDataAsTab(component, config, bodyPlaceholder.id, libraryData, options || {});
            },
            getActiveLibrarySnapshot: function() {
                return getActiveLibrarySnapshot(component);
            },
            removeSelectedImageFromActiveTab: function(options) {
                return removeSelectedImageFromActiveTab(component, config, options || {});
            },
            destroy: function() {
                unbindPaintToolRotationSync(component);
                stopAutoRotate(component);
                if (component.imageContextMenu && component.imageContextMenu.destroy) {
                    component.imageContextMenu.destroy();
                    component.imageContextMenu = null;
                }
                if (component.bodyTabs && component.bodyTabs.destroy) {
                    component.bodyTabs.destroy();
                }
                mountedRows.forEach(function(row) {
                    if (row.parentNode) {
                        row.parentNode.removeChild(row);
                    }
                });
                if (element.parentNode) {
                    element.parentNode.removeChild(element);
                }
            }
        };

        setOpacity(component, config, component.opacity, true);
        setBrushSize(component, config, component.brushSize, true);
        setUseRealSize(component, config, component.useRealSize, true);
        setColorize(component, config, component.colorize, true);
        setTintKeepShading(component, config, component.tintKeepShading, true);
        setCrazy(component, config, component.crazy, true);
        if (component.crazy2) {
            setCrazy2(component, config, true, true);
        }
        setCrazyBrightness(component, config, component.crazyBrightness, true);
        setFlipVertical(component, config, component.flipVertical, true);
        setFlipHorizontal(component, config, component.flipHorizontal, true);
        setGrayscale(component, config, component.grayscale, true);
        setFrontColor(component, component.frontColor);
        setScaleSpeed(component, config, component.scaleSpeed, true);
        setImageAngle(component, config, component.imageAngle, true);
        setAutoRotate(component, config, component.autoRotate, true);
        setAutoRotateSpeed(component, config, component.autoRotateSpeed, true);
        bindPaintToolRotationSync(component, config);
        updateRealSizeLabel(component);

        opacitySlider.addEventListener("input", function() {
            setOpacity(component, config, opacitySlider.value);
        });

        sizeSlider.addEventListener("input", function() {
            if (component.useRealSize) {
                setUseRealSize(component, config, false);
            }
            setBrushSize(component, config, sizeSlider.value);
        });

        realSizeCheckbox.addEventListener("change", function() {
            setUseRealSize(component, config, !!realSizeCheckbox.checked);
        });

        colorizeCheckbox.addEventListener("change", function() {
            setColorize(component, config, !!colorizeCheckbox.checked);
        });

        noneRadio.addEventListener("change", function() {
            if (noneRadio.checked) {
                setColorModes(component, config, false, false, false, false);
            }
        });

        tintCheckbox.addEventListener("change", function() {
            setTintKeepShading(component, config, !!tintCheckbox.checked);
        });

        crazyCheckbox.addEventListener("change", function() {
            setCrazy(component, config, !!crazyCheckbox.checked);
        });

        crazy2Checkbox.addEventListener("change", function() {
            setCrazy2(component, config, !!crazy2Checkbox.checked);
        });

        crazyBrightnessSlider.addEventListener("input", function() {
            setCrazyBrightness(component, config, crazyBrightnessSlider.value);
        });

        crazyBrightnessResetButton.addEventListener("click", function() {
            setCrazyBrightness(component, config, DEFAULTS.crazyBrightness);
        });

        flipVerticalCheckbox.addEventListener("change", function() {
            setFlipVertical(component, config, !!flipVerticalCheckbox.checked);
        });

        flipHorizontalCheckbox.addEventListener("change", function() {
            setFlipHorizontal(component, config, !!flipHorizontalCheckbox.checked);
        });

        grayscaleCheckbox.addEventListener("change", function() {
            setGrayscale(component, config, !!grayscaleCheckbox.checked);
        });

        scaleSpeedSlider.addEventListener("input", function() {
            setScaleSpeed(component, config, scaleSpeedSlider.value);
        });

        angleSlider.addEventListener("input", function() {
            setImageAngle(component, config, angleSlider.value);
        });

        angleResetButton.addEventListener("click", function() {
            setImageAngle(component, config, 0);
        });

        angleAutoCheckbox.addEventListener("change", function() {
            setAutoRotate(component, config, !!angleAutoCheckbox.checked);
        });

        rotateSpeedSlider.addEventListener("input", function() {
            setAutoRotateSpeed(component, config, rotateSpeedSlider.value);
        });

        mountedRows.forEach(function(row) {
            container.appendChild(row);
        });
        container.appendChild(element);

        initImageContextMenu(component, config);

        refreshLayout(component, config);

        bindPreviewAssetDrag(component, config);

        bindLibraryFileDrop(component, config, element, bodyPlaceholder.id);

        if (global.Tabs) {
            bodyPlaceholder.appendChild(renderBodyPlaceholderMessage("Loading image galleries..."));
            loadLibrariesTabs(component, config, bodyPlaceholder.id);
        }

        return component;
    }

    function refreshLayout(component, config) {
        var parent = component && component.element ? component.element.parentNode : null;
        var width = parent && parent.clientWidth ? parent.clientWidth : 0;

        if (!width) {
            return;
        }

        component.element.style.width = width + "px";
        component.previewElement.style.width = width + "px";
        syncPreviewCanvasSize(component, config, width);
    }

    function syncPreviewCanvasSize(component, config, targetWidth) {
        var canvas = component.previewCanvas;
        var nextWidth = Math.max(config.previewSize, Math.round(targetWidth || 0));
        var nextHeight = Math.max(1, Math.round(config.previewSize));
        var selected = component.selectedImage;

        if (!canvas || !nextWidth) {
            return;
        }

        if (canvas.width === nextWidth && canvas.height === nextHeight) {
            return;
        }

        canvas.width = nextWidth;
        canvas.height = nextHeight;

        if (selected) {
            setSelectedImage(component, selected);
        }
    }

    function loadLibrariesTabs(component, config, containerId) {
        try {
            var manifestLibraries = galleriesIndex && galleriesIndex.ImagesLibrary &&
                Array.isArray(galleriesIndex.ImagesLibrary.libs) ?
                galleriesIndex.ImagesLibrary.libs :
                [];
            var librariesWithImages = Object.keys(libraryTxtUrlMap);

            if (manifestLibraries.length) {
                loadManifestGalleryTabs(component, config, containerId, manifestLibraries);
                return;
            }

            if (!config.autoloadAllGalleries) {
                librariesWithImages = config.autoloadDefault ?
                    librariesWithImages.filter(function(slug) {
                        return fallbackLibraryId(slug) === DEFAULT_LIBRARY_ID;
                    }) :
                    [];
            }

            if (!librariesWithImages.length) {
                renderWithoutTabs(component, containerId);
                return;
            }

            loadLibraryDescriptors(librariesWithImages, config.autoloadAllGalleries)
                .then(function(descriptors) {
                    var sortedDescriptors = sortLibraryDescriptors(descriptors);
                    var tabs = sortedDescriptors.map(function(descriptor) {
                        var shouldAutoload = config.autoloadAllGalleries ||
                            (config.autoloadDefault && descriptor.id === DEFAULT_LIBRARY_ID);

                        return {
                            id: "lib-" + descriptor.id,
                            label: descriptor.name,
                            render: function(panel) {
                                prepareLibraryPanel(component, config, panel, descriptor.slug, shouldAutoload, "lib-" + descriptor.id);
                            }
                        };
                    });
                    var defaultTabId = findDefaultTabId(tabs);

                    renderTabs(component, containerId, tabs, defaultTabId, function(tabId, tabsComponent) {
                        var activePanel = tabsComponent.element.querySelector(".tabs-panel.is-active");

                        if (activePanel && typeof activePanel._loadImageLibrary === "function") {
                            activePanel._loadImageLibrary();
                        }
                    });
                })
                .catch(function(error) {
                    renderTabs(component, containerId, [{
                        id: "error",
                        label: "Libraries",
                        content: "Could not load image libraries"
                    }]);
                    console.error(error);
                });
        } catch (error) {
            renderTabs(component, containerId, [{
                id: "error",
                label: "Libraries",
                content: "Could not load image libraries"
            }]);
            console.error(error);
        }
    }

    function loadManifestGalleryTabs(component, config, containerId, libraries) {
        var loadedCount = 0;

        libraries.reduce(function(sequence, entry) {
            return sequence.then(function() {
                var modulePath = "../../galleries/" + String(entry && entry.path || "");
                var galleryModule = galleryModules[modulePath];
                var galleryData = galleryModule && (galleryModule.default || galleryModule);

                if (!galleryData || !Array.isArray(galleryData.images)) {
                    throw new Error("Invalid gallery file: " + modulePath);
                }

                return addLibraryDataAsTab(component, config, containerId, Object.assign({}, galleryData, {
                    id: entry.id || galleryData.id,
                    name: entry.name || galleryData.name
                }), {
                    activate: loadedCount === 0,
                    onAdded: function() {
                        loadedCount += 1;
                    }
                });
            });
        }, Promise.resolve()).then(function() {
            if (!loadedCount) {
                renderWithoutTabs(component, containerId);
            }
        }).catch(function(error) {
            renderTabs(component, containerId, [{
                id: "error",
                label: "Galleries",
                content: "Could not load image galleries"
            }]);
            console.error(error);
        });
    }

    function renderTabs(component, containerId, tabs, activeTabId, onTabChange) {
        if (component.bodyTabs && component.bodyTabs.destroy) {
            component.bodyTabs.destroy();
        }

        component.bodyTabs = global.Tabs({
            id: component.id + "-tabs-runtime",
            containerId: containerId,
            tabs: tabs,
            activeTabId: activeTabId || null,
            onTabChange: onTabChange || null
        });
    }

    function renderWithoutTabs(component, containerId) {
        var container = document.getElementById(containerId);

        if (component.bodyTabs && component.bodyTabs.destroy) {
            component.bodyTabs.destroy();
        }

        component.bodyTabs = null;
        if (container) {
            container.innerHTML = "";
            container.appendChild(renderEmptyBodyPlaceholder());
        }
    }

    function renderEmptyBodyPlaceholder() {
        return renderBodyPlaceholderMessage("No galleries. Drag an image or image library here to create a new gallery.");
    }

    function renderBodyPlaceholderMessage(message) {
        var placeholder = document.createElement("div");

        placeholder.className = "images-picker-body-placeholder-message";
        placeholder.textContent = String(message || "");

        return placeholder;
    }

    function findDefaultTabId(tabs) {
        var defaultId = "lib-" + DEFAULT_LIBRARY_ID;
        var hasDefault = tabs.some(function(tab) {
            return tab.id === defaultId;
        });

        if (hasDefault) {
            return defaultId;
        }

        return tabs[0] ? tabs[0].id : null;
    }

    function sortLibraryDescriptors(descriptors) {
        return descriptors.slice().sort(function(a, b) {
            var aDefault = a.id === DEFAULT_LIBRARY_ID ? 1 : 0;
            var bDefault = b.id === DEFAULT_LIBRARY_ID ? 1 : 0;

            if (aDefault !== bDefault) {
                return bDefault - aDefault;
            }

            return String(a.name || "").localeCompare(String(b.name || ""));
        });
    }

    function loadLibraryDescriptors(slugs, loadHeaders) {
        if (!loadHeaders) {
            return Promise.resolve(slugs.map(function(slug) {
                return {
                    slug: slug,
                    id: fallbackLibraryId(slug),
                    name: slugToLabel(slug)
                };
            }));
        }

        return Promise.all(slugs.map(loadLibraryDescriptor));
    }

    function loadLibraryDescriptor(slug) {
        var txtUrl = libraryTxtUrlMap[slug];

        if (!txtUrl) {
            return Promise.resolve({
                slug: slug,
                id: fallbackLibraryId(slug),
                name: slugToLabel(slug)
            });
        }

        return global.fetch(txtUrl)
            .then(function(response) {
                if (!response.ok) {
                    throw new Error("Failed to load TXT header: " + response.status);
                }

                return response.text();
            })
            .then(function(content) {
                var header = parseTxtHeaderMeta(content);

                return {
                    slug: slug,
                    id: String(header.id || fallbackLibraryId(slug)),
                    name: String(header.name || slugToLabel(slug))
                };
            })
            .catch(function() {
                return {
                    slug: slug,
                    id: fallbackLibraryId(slug),
                    name: slugToLabel(slug)
                };
            });
    }

    function parseTxtHeaderMeta(content) {
        var lines = String(content || "").split(/\r?\n/);
        var result = {
            id: "",
            name: ""
        };
        var index;

        for (index = 0; index < lines.length; index += 1) {
            var line = lines[index];
            var trimmed = String(line || "").trim();
            var separatorIndex;
            var key;
            var value;

            if (!trimmed) {
                continue;
            }

            if (trimmed === "[[IMAGES_JSON]]") {
                break;
            }

            separatorIndex = trimmed.indexOf("=");
            if (separatorIndex < 1) {
                continue;
            }

            key = trimmed.slice(0, separatorIndex).trim();
            value = trimmed.slice(separatorIndex + 1).trim();

            if (key === "id") {
                result.id = value;
            } else if (key === "name") {
                result.name = value;
            }
        }

        return result;
    }

    function fallbackLibraryId(slug) {
        var normalized = toSlug(slug);

        if (!normalized || normalized === "default") {
            return DEFAULT_LIBRARY_ID;
        }

        return normalized.toUpperCase();
    }

    function slugToLabel(slug) {
        var normalized = String(slug || "").replace(/[_-]+/g, " ").trim();

        if (!normalized) {
            return "Library";
        }

        return normalized.replace(/\b\w/g, function(letter) {
            return letter.toUpperCase();
        });
    }

    function collectExistingTabLabels(component) {
        var buttons;

        if (!component || !component.bodyTabs || !component.bodyTabs.element) {
            return [];
        }

        buttons = component.bodyTabs.element.querySelectorAll(".tabs-header .tabs-tab");

        return Array.prototype.map.call(buttons, function(button) {
            return String(button.textContent || "").trim();
        }).filter(function(label) {
            return !!label;
        });
    }

    function buildUniqueTabLabel(baseLabel, existingLabels) {
        var base = String(baseLabel || "").trim() || "Gallery";
        var labels = Array.isArray(existingLabels) ? existingLabels : [];
        var used = {};
        var suffix = 2;
        var candidate = base;

        labels.forEach(function(label) {
            var key = String(label || "").trim().toLowerCase();

            if (key) {
                used[key] = true;
            }
        });

        if (!used[base.toLowerCase()]) {
            return base;
        }

        while (used[candidate.toLowerCase()]) {
            candidate = base + " (" + suffix + ")";
            suffix += 1;
        }

        return candidate;
    }

    function renderLibraryPanel(component, config, panel, slug, tabId) {
        var status = document.createElement("div");
        var txtUrl = libraryTxtUrlMap[slug];
        var wasActive = panel.classList.contains("is-active");

        panel.innerHTML = "";
        panel.className = "tabs-panel images-picker-library-panel" + (wasActive ? " is-active" : "");

        status.className = "images-picker-library-status";
        status.textContent = "Loading...";
        panel.appendChild(status);

        if (!txtUrl) {
            renderLibraryLoadError(component, config, panel, slug);
            return;
        }

        ensureSpriteLibraryTxtLoader()
            .then(function(loader) {
                if (!loader || typeof loader.loadSpriteFromTxtUrl !== "function") {
                    renderLibraryLoadError(component, config, panel, slug);
                    return;
                }

                return loader.loadSpriteFromTxtUrl(txtUrl)
                    .then(function(parsed) {
                        var list;

                        storeTabLibraryData(component, tabId, parsed, slug);
                        panel.innerHTML = "";
                        list = buildThumbList(component, config, parsed, slug, tabId);
                        panel.appendChild(list);

                        if (!parsed.images || !parsed.images.length) {
                            status.textContent = "No images in this library";
                            panel.appendChild(status);
                        }
                    });
            })
            .catch(function(error) {
                renderLibraryLoadError(component, config, panel, slug);
                console.error(error);
            });
    }

    function prepareLibraryPanel(component, config, panel, slug, shouldAutoload, tabId) {
        var loaded = false;
        var wasActive = panel.classList.contains("is-active");

        panel.innerHTML = "";
        panel.className = "tabs-panel images-picker-library-panel" + (wasActive ? " is-active" : "");
        panel._loadImageLibrary = function() {
            if (loaded) {
                return;
            }

            loaded = true;
            renderLibraryPanel(component, config, panel, slug, tabId);
        };

        if (shouldAutoload) {
            panel._loadImageLibrary();
        }
    }

    function renderLibraryLoadError(component, config, panel, slug) {
        var dropArea = document.createElement("div");
        var message = document.createElement("div");
        var hint = document.createElement("div");

        panel.innerHTML = "";
        dropArea.className = "images-picker-library-load-error";
        message.className = "images-picker-library-load-error-message";
        message.textContent = "Could not load";
        hint.className = "images-picker-library-load-error-hint";
        hint.textContent = "Drag a library here to load it";
        dropArea.appendChild(message);
        dropArea.appendChild(hint);
        panel.appendChild(dropArea);

        dropArea.addEventListener("dragover", function(event) {
            if (!isLibraryFileDrag(event)) {
                return;
            }

            event.preventDefault();
            dropArea.classList.add("is-dragging");
            if (event.dataTransfer) {
                event.dataTransfer.dropEffect = "copy";
            }
        });

        dropArea.addEventListener("dragleave", function(event) {
            if (!dropArea.contains(event.relatedTarget)) {
                dropArea.classList.remove("is-dragging");
            }
        });

        dropArea.addEventListener("drop", function(event) {
            var file;

            if (!isLibraryFileDrag(event)) {
                return;
            }

            event.preventDefault();
            event.stopPropagation();
            dropArea.classList.remove("is-dragging");
            file = event.dataTransfer && event.dataTransfer.files && event.dataTransfer.files[0];

            if (!file) {
                return;
            }

            loadDroppedLibrary(component, config, panel, slug, file);
        });
    }

    function loadDroppedLibrary(component, config, panel, slug, file) {
        var status = document.createElement("div");

        if (isJsonLibraryFile(file)) {
            addDroppedLibraryTab(component, config, "", file, {
                onError: function(error) {
                    renderLibraryLoadError(component, config, panel, slug);
                    console.error(error);
                }
            });
            return;
        }

        panel.innerHTML = "";
        status.className = "images-picker-library-status";
        status.textContent = "Loading...";
        panel.appendChild(status);

        ensureSpriteLibraryTxtLoader()
            .then(function(loader) {
                if (!loader || typeof loader.loadSpriteFromTxtContent !== "function") {
                    throw new Error("SpriteLibraryTxtLoader is not available");
                }

                return file.text().then(function(content) {
                    return loader.loadSpriteFromTxtContent(content);
                });
            })
            .then(function(parsed) {
                var list;

                panel.innerHTML = "";
                list = buildThumbList(component, config, parsed, slug);
                panel.appendChild(list);

                if (!parsed.images || !parsed.images.length) {
                    status.textContent = "No images in this library";
                    panel.appendChild(status);
                }
            })
            .catch(function(error) {
                renderLibraryLoadError(component, config, panel, slug);
                console.error(error);
            });
    }

    function bindLibraryFileDrop(component, config, dropTarget, containerId) {
        dropTarget.addEventListener("dragover", function(event) {
            var libraryDrag = isLibraryFileDrag(event);
            var imageDrag = isImageFileDrag(event);

            if (!libraryDrag && !imageDrag) {
                return;
            }

            event.preventDefault();
            if (libraryDrag) {
                dropTarget.classList.add("is-library-dragging");
            } else {
                dropTarget.classList.remove("is-library-dragging");
            }
            if (event.dataTransfer) {
                event.dataTransfer.dropEffect = "copy";
            }
        });

        dropTarget.addEventListener("dragleave", function(event) {
            if (!dropTarget.contains(event.relatedTarget)) {
                dropTarget.classList.remove("is-library-dragging");
            }
        });

        dropTarget.addEventListener("drop", function(event) {
            var libraryFile = getDroppedLibraryFile(event);
            var imageFile = getDroppedImageFile(event);

            if (!libraryFile && !imageFile) {
                return;
            }

            event.preventDefault();
            event.stopPropagation();
            dropTarget.classList.remove("is-library-dragging");

            if (libraryFile) {
                addDroppedLibraryTab(component, config, containerId, libraryFile);
                return;
            }

            addDroppedImageToActiveTab(component, config, imageFile);
        });
    }

    function isLibraryFileDrag(event) {
        var dataTransfer = event.dataTransfer;
        var files;
        var items;
        var index;
        var item;
        var file;

        if (!dataTransfer) {
            return false;
        }

        files = dataTransfer.files;
        if (files && files.length) {
            return isLibraryFile(files[0]);
        }

        items = dataTransfer.items || [];
        for (index = 0; index < items.length; index += 1) {
            item = items[index];

            if (!item || item.kind !== "file") {
                continue;
            }

            if (item.type === "text/plain" || item.type === "application/json") {
                return true;
            }

            if (typeof item.getAsFile === "function") {
                file = item.getAsFile();
                if (isLibraryFile(file)) {
                    return true;
                }
            }
        }

        return false;
    }

    function isFileDrag(event) {
        var dataTransfer = event.dataTransfer;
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

    function getDroppedLibraryFile(event) {
        var files = event.dataTransfer && event.dataTransfer.files;
        var file = files && files[0];

        if (!isLibraryFile(file)) {
            return null;
        }

        return file;
    }

    function isLibraryFile(file) {
        return !!file && /\.(txt|json)$/i.test(file.name || "");
    }

    function isJsonLibraryFile(file) {
        return !!file && /\.json$/i.test(file.name || "");
    }

    function isImageFileDrag(event) {
        var dataTransfer = event && event.dataTransfer;
        var files;
        var items;
        var index;

        if (!dataTransfer) {
            return false;
        }

        files = dataTransfer.files;
        if (files && files.length) {
            return Array.prototype.some.call(files, isImageFile);
        }

        items = dataTransfer.items || [];
        for (index = 0; index < items.length; index += 1) {
            if (items[index] && items[index].type && /^image\//i.test(items[index].type)) {
                return true;
            }
        }

        return false;
    }

    function getDroppedImageFile(event) {
        var files = event && event.dataTransfer && event.dataTransfer.files;
        var index;

        if (!files || !files.length) {
            return null;
        }

        for (index = 0; index < files.length; index += 1) {
            if (isImageFile(files[index])) {
                return files[index];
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

    function addDroppedImageToActiveTab(component, config, file, options) {
        var activeTabId;
        var activePanel;
        var handlers = options || {};
        var tabData;
        var parsed;
        var image = new Image();
        var reader = new FileReader();
        var maxSize = 1024;
        var sourceDataUrl = "";

        function fail(message) {
            notifyMessage(message, "error");
            if (typeof handlers.onError === "function") {
                handlers.onError(message);
            }
        }

        if (!file) {
            return;
        }

        activeTabId = component.bodyTabs && typeof component.bodyTabs.getActiveTab === "function" ?
            component.bodyTabs.getActiveTab() :
            null;
        activePanel = component.bodyTabs && component.bodyTabs.element ?
            component.bodyTabs.element.querySelector(".tabs-panel.is-active") :
            null;

        if (!activeTabId || !activePanel) {
            fail("Open a library tab before dropping images.");
            return;
        }

        tabData = component.libraryTabData[activeTabId] || null;
        if (!tabData || !tabData.parsed) {
            fail("The active library is not ready yet.");
            return;
        }

        parsed = tabData.parsed;
        if (!Array.isArray(parsed.images)) {
            parsed.images = [];
        }

        image.onload = function() {
            var width = image.naturalWidth || image.width || 0;
            var height = image.naturalHeight || image.height || 0;
            var nextOrder;
            var selectedMeta;
            var selectedRect;
            var refreshedList;
            var selectedItem;

            if (!width || !height) {
                fail("Unable to read dropped image size.");
                return;
            }

            if (width > maxSize || height > maxSize) {
                fail("Image too large. Max size is 1024x1024 px.");
                return;
            }

            nextOrder = parsed.images.length + 1;
            parsed.images.push({
                order: nextOrder,
                w: width,
                h: height,
                top: 0,
                imageElement: image,
                name: file.name || ("Image " + nextOrder),
                dataUrl: sourceDataUrl,
                fileType: getImageFileType(file, sourceDataUrl),
                outline: buildImageOutline(image)
            });
            selectedMeta = parsed.images[parsed.images.length - 1];
            selectedRect = {
                top: 0,
                w: width,
                h: height,
                drawW: width,
                drawH: height
            };

            renderParsedLibraryPanel(component, config, activePanel, parsed, tabData.slug || DEFAULT_LIBRARY_ID, activeTabId);

            refreshedList = activePanel.querySelector(".images-picker-outputs-list");
            selectedItem = refreshedList && refreshedList.querySelector('[data-order="' + String(nextOrder) + '"]');

            if (refreshedList && selectedItem) {
                selectThumb(component, refreshedList, selectedItem, image, selectedRect, selectedMeta, tabData.slug || DEFAULT_LIBRARY_ID);
                notifyImageSelected(component, config, image, selectedRect, selectedMeta, tabData.slug || DEFAULT_LIBRARY_ID);
            }

            if (typeof handlers.onAdded === "function") {
                handlers.onAdded({
                    order: nextOrder,
                    width: width,
                    height: height,
                    name: file.name || ("Image " + nextOrder)
                });
            }
        };

        image.onerror = function() {
            fail("Unable to load dropped image.");
        };

        reader.onload = function() {
            sourceDataUrl = typeof reader.result === "string" ? reader.result : "";
            if (!sourceDataUrl) {
                fail("Unable to read dropped image.");
                return;
            }
            image.src = sourceDataUrl;
        };
        reader.onerror = function() {
            fail("Unable to read dropped image.");
        };
        reader.readAsDataURL(file);
    }

    // Gallery images may ship a precomputed `outline`: the silhouette as a list
    // of points in the image's own pixel space. Both [{x, y}, ...] and
    // [[x, y], ...] are accepted, and an { points: [...] } wrapper too.
    function readImageOutline(item) {
        var source = item && item.outline;
        var points;

        if (source && !Array.isArray(source) && Array.isArray(source.points)) {
            source = source.points;
        }

        if (!Array.isArray(source)) {
            return null;
        }

        points = source.map(function(point) {
            if (Array.isArray(point)) {
                return { x: Number(point[0]), y: Number(point[1]) };
            }

            return {
                x: Number(point && point.x),
                y: Number(point && point.y)
            };
        }).filter(function(point) {
            return isFinite(point.x) && isFinite(point.y);
        });

        // Fewer than 3 points cannot describe a silhouette, so it is treated as
        // missing and regenerated.
        return points.length >= 3 ? points : null;
    }

    // Generated once per image when the gallery JSON carries no outline.
    // getCanvasOutline() only takes canvases, so an <img> is rasterized first.
    // Large sources are capped and the points scaled back, since the silhouette
    // is measured on a 96px bitmap anyway.
    function buildImageOutline(source) {
        var width = (source && (source.naturalWidth || source.width)) || 0;
        var height = (source && (source.naturalHeight || source.height)) || 0;
        var canvas;
        var context;
        var scale;
        var outline;

        if (!width || !height) {
            return [];
        }

        scale = Math.min(1, OUTLINE_RASTER_MAX_SIZE / Math.max(width, height));
        canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        context = canvas.getContext("2d");

        if (!context) {
            return [];
        }

        try {
            context.drawImage(source, 0, 0, canvas.width, canvas.height);
            outline = getCanvasOutline(canvas, {
                maxSize: 96,
                simplifyTolerance: 2
            });
        } catch (error) {
            console.warn("Could not build the image outline", error);
            return [];
        }

        return outline.points.map(function(point) {
            return {
                x: Math.round((point.x / scale) * 100) / 100,
                y: Math.round((point.y / scale) * 100) / 100
            };
        });
    }

    // Sprite sheet crops carry neither fileType nor dataUrl: they always come
    // from a raster sheet, so anything that is not an SVG counts as bitmap.
    function isVectorImageMeta(meta) {
        var fileType = meta && meta.fileType ? String(meta.fileType) : "";
        var dataUrl = meta && typeof meta.dataUrl === "string" ? meta.dataUrl : "";

        if (!fileType && dataUrl) {
            fileType = getImageFileType(null, dataUrl);
        }

        return fileType.toLowerCase() === "svg";
    }

    function createImageKindBadge(meta) {
        var badge = document.createElement("div");
        var isVector = isVectorImageMeta(meta);

        badge.className = "images-picker-output-kind " + (isVector ?
            "images-picker-output-kind-vector" :
            "images-picker-output-kind-bitmap");
        badge.title = isVector ? "Vector image" : "Bitmap image";
        badge.setAttribute("aria-hidden", "true");

        return badge;
    }

    function getImageFileType(file, dataUrl) {
        var fileName = file && file.name ? file.name : "";
        var mimeType = file && file.type ? file.type : "";
        var extensionMatch = fileName.match(/\.([a-z0-9]+)$/i);
        var dataUrlMatch;
        var type = extensionMatch ? extensionMatch[1].toLowerCase() : "";

        if (!type && mimeType) {
            type = mimeType.replace(/^image\//i, "").toLowerCase();
        }
        if (!type && dataUrl) {
            dataUrlMatch = String(dataUrl).match(/^data:image\/([^;,]+)/i);
            type = dataUrlMatch ? dataUrlMatch[1].toLowerCase() : "";
        }

        if (type === "svg+xml") {
            return "svg";
        }
        if (type === "jpg" || type === "pjpeg") {
            return "jpeg";
        }
        if (type === "x-ms-bmp") {
            return "bmp";
        }

        return type || "png";
    }

    function removeSelectedImageFromActiveTab(component, config, options) {
        var handlers = options || {};
        var activeTabId;
        var activePanel;
        var tabData;
        var parsed;
        var selectedItem;
        var order;
        var targetIndex = -1;
        var slug;
        var i;

        function fail(message) {
            if (!handlers.silentErrors) {
                notifyMessage(message, "error");
            }
            if (typeof handlers.onError === "function") {
                handlers.onError(message);
            }
            return false;
        }

        activeTabId = component.bodyTabs && typeof component.bodyTabs.getActiveTab === "function" ?
            component.bodyTabs.getActiveTab() :
            null;
        activePanel = component.bodyTabs && component.bodyTabs.element ?
            component.bodyTabs.element.querySelector(".tabs-panel.is-active") :
            null;

        if (!activeTabId || !activePanel) {
            return fail("Open a library tab before removing images.");
        }

        tabData = component.libraryTabData[activeTabId] || null;
        if (!tabData || !tabData.parsed) {
            return fail("The active library is not ready yet.");
        }

        parsed = tabData.parsed;
        slug = tabData.slug || DEFAULT_LIBRARY_ID;

        if (!Array.isArray(parsed.images) || !parsed.images.length) {
            return fail("No images available in this gallery.");
        }

        selectedItem = activePanel.querySelector(".images-picker-output-item.images-picker-output-selected");
        if (!selectedItem) {
            return fail("Select an image in the active gallery first.");
        }

        order = parseInt(selectedItem.getAttribute("data-order"), 10);
        for (i = 0; i < parsed.images.length; i += 1) {
            if ((parseInt(parsed.images[i].order, 10) || (i + 1)) === order) {
                targetIndex = i;
                break;
            }
        }

        if (targetIndex < 0 && component.selectedImage && component.selectedImage.meta) {
            order = parseInt(component.selectedImage.meta.order, 10);
            for (i = 0; i < parsed.images.length; i += 1) {
                if ((parseInt(parsed.images[i].order, 10) || (i + 1)) === order) {
                    targetIndex = i;
                    break;
                }
            }
        }

        if (targetIndex < 0) {
            return fail("Could not resolve selected image in gallery.");
        }

        parsed.images.splice(targetIndex, 1);
        for (i = 0; i < parsed.images.length; i += 1) {
            parsed.images[i].order = i + 1;
        }

        setSelectedImage(component, null);
        renderParsedLibraryPanel(component, config, activePanel, parsed, slug, activeTabId);

        if (typeof handlers.onRemoved === "function") {
            handlers.onRemoved({
                removedOrder: order,
                remaining: parsed.images.length
            });
        }

        return true;
    }

    function addDroppedLibraryTab(component, config, containerId, file, options) {
        var handlers = options || {};

        if (isJsonLibraryFile(file)) {
            return file.text()
                .then(function(content) {
                    return JSON.parse(content);
                })
                .then(function(libraryData) {
                    return addLibraryDataAsTab(component, config, containerId, libraryData, handlers);
                })
                .catch(function(error) {
                    console.error("Could not load dropped gallery JSON", error);
                    if (typeof handlers.onError === "function") {
                        handlers.onError(error);
                    }
                    return null;
                });
        }

        return ensureSpriteLibraryTxtLoader()
            .then(function(loader) {
                if (!loader || typeof loader.loadSpriteFromTxtContent !== "function") {
                    throw new Error("SpriteLibraryTxtLoader is not available");
                }

                return file.text().then(function(content) {
                    return loader.loadSpriteFromTxtContent(content);
                });
            })
            .then(function(parsed) {
                var slug = toSlug(parsed.library || parsed.id || parsed.name || file.name.replace(/\.txt$/i, ""));
                var label = buildUniqueTabLabel(
                    parsed.name || file.name.replace(/\.txt$/i, "") || "Library",
                    collectExistingTabLabels(component)
                );
                var tab = {
                    id: "dropped-" + slug + "-" + Date.now(),
                    label: label,
                    render: function(panel) {
                        renderParsedLibraryPanel(component, config, panel, parsed, slug, tab.id);
                    }
                };

                if (!component.bodyTabs || typeof component.bodyTabs.addTab !== "function") {
                    renderTabs(component, containerId, [tab], tab.id);
                    if (typeof handlers.onAdded === "function") {
                        handlers.onAdded({
                            id: tab.id,
                            label: tab.label,
                            slug: slug
                        });
                    }
                    return tab;
                }

                component.bodyTabs.addTab(tab, true);
                if (typeof handlers.onAdded === "function") {
                    handlers.onAdded({
                        id: tab.id,
                        label: tab.label,
                        slug: slug
                    });
                }

                return tab;
            })
            .catch(function(error) {
                console.error("Could not load dropped library", error);
                if (typeof handlers.onError === "function") {
                    handlers.onError(error);
                }
                return null;
            });
    }

    function createEmptyGallery(component, config, containerId, name) {
        var label = buildUniqueTabLabel(name || "Gallery", collectExistingTabLabels(component));
        var slug = toSlug(label) || ("gallery-" + Date.now());
        var parsed = {
            id: slug.toUpperCase(),
            library: slug,
            name: label,
            images: [],
            imageElement: null
        };
        var tab = {
            id: "new-gallery-" + slug + "-" + Date.now(),
            label: label,
            render: function(panel) {
                renderParsedLibraryPanel(component, config, panel, parsed, slug, tab.id);
            }
        };

        if (!component.bodyTabs || typeof component.bodyTabs.addTab !== "function") {
            renderTabs(component, containerId, [tab], tab.id);
        } else {
            component.bodyTabs.addTab(tab, true);
        }

        return {
            id: tab.id,
            label: label,
            slug: slug
        };
    }

    function closeActiveGallery(component, containerId) {
        var tabs = component && component.bodyTabs;
        var activeTabId = tabs && typeof tabs.getActiveTab === "function" ? tabs.getActiveTab() : null;

        if (!activeTabId || typeof tabs.removeTab !== "function") {
            return false;
        }

        delete component.libraryTabData[activeTabId];
        setSelectedImage(component, null);
        tabs.removeTab(activeTabId);

        if (tabs.getTabCount() === 0) {
            renderWithoutTabs(component, containerId);
        }

        return true;
    }

    function addLibraryDataAsTab(component, config, containerId, libraryData, options) {
        var handlers = options || {};
        var safeData = libraryData && typeof libraryData === "object" ? libraryData : {};
        var inputImages = Array.isArray(safeData.images) ? safeData.images : [];
        var slug = toSlug(safeData.slug || safeData.library || safeData.id || safeData.name || ("imported-" + Date.now()));
        var label = buildUniqueTabLabel(
            String(safeData.name || safeData.label || slugToLabel(slug) || "Imported"),
            collectExistingTabLabels(component)
        );

        if (!inputImages.length) {
            if (typeof handlers.onError === "function") {
                handlers.onError(new Error("No images in imported gallery JSON"));
            }
            return Promise.resolve(null);
        }

        return Promise.all(inputImages.map(function(item, index) {
            var width = parseInt(item && item.width, 10) || parseInt(item && item.w, 10) || 0;
            var height = parseInt(item && item.height, 10) || parseInt(item && item.h, 10) || 0;
            var name = String(item && item.name || ("Image " + (index + 1)));
            var dataUrl = item && item.dataUrl ? String(item.dataUrl) : "";

            if (!dataUrl) {
                return Promise.resolve(null);
            }

            return loadImageFromDataUrl(dataUrl)
                .then(function(image) {
                    return {
                        order: index + 1,
                        w: width || image.naturalWidth || image.width || 0,
                        h: height || image.naturalHeight || image.height || 0,
                        top: 0,
                        imageElement: image,
                        name: name,
                        dataUrl: dataUrl,
                        fileType: String(item && item.fileType || getImageFileType(null, dataUrl)).toLowerCase(),
                        outline: readImageOutline(item) || buildImageOutline(image)
                    };
                })
                .catch(function() {
                    return null;
                });
        })).then(function(imageEntries) {
            var images = imageEntries.filter(function(item) {
                return !!item && item.w > 0 && item.h > 0;
            });
            var tab;
            var parsed;

            if (!images.length) {
                if (typeof handlers.onError === "function") {
                    handlers.onError(new Error("Could not decode images from gallery JSON"));
                }
                return null;
            }

            parsed = {
                id: slug.toUpperCase(),
                library: slug,
                name: label,
                images: images,
                imageElement: null
            };

            tab = {
                id: "imported-json-" + slug + "-" + Date.now(),
                label: label,
                render: function(panel) {
                    renderParsedLibraryPanel(component, config, panel, parsed, slug, tab.id);
                }
            };

            if (!component.bodyTabs || typeof component.bodyTabs.addTab !== "function") {
                renderTabs(component, containerId, [tab], tab.id);
            } else {
                component.bodyTabs.addTab(tab, handlers.activate !== false);
            }

            if (typeof handlers.onAdded === "function") {
                handlers.onAdded({
                    id: tab.id,
                    label: tab.label,
                    slug: slug
                });
            }

            return tab;
        });
    }

    function getActiveLibrarySnapshot(component) {
        var activeTabId;
        var activeButton;
        var tabData;
        var parsed;
        var slug;
        var list;
        var payloadImages = [];
        var runningTop = 0;

        activeTabId = component && component.bodyTabs && typeof component.bodyTabs.getActiveTab === "function" ?
            component.bodyTabs.getActiveTab() :
            null;

        if (!activeTabId || !component || !component.bodyTabs || !component.bodyTabs.element) {
            return null;
        }

        tabData = component.libraryTabData[activeTabId] || null;
        if (!tabData || !tabData.parsed || !Array.isArray(tabData.parsed.images)) {
            return null;
        }

        parsed = tabData.parsed;
        slug = tabData.slug || DEFAULT_LIBRARY_ID;
        activeButton = component.bodyTabs.element.querySelector(".tabs-header .tabs-tab.is-active");
        list = parsed.images;

        list.forEach(function(meta, index) {
            var w = parseInt(meta && meta.w, 10) || 0;
            var h = parseInt(meta && meta.h, 10) || 0;
            var top = meta && typeof meta.top === "number" ? parseInt(meta.top, 10) : runningTop;
            var sourceImage = meta && meta.imageElement ? meta.imageElement : parsed.imageElement;
            var originalDataUrl = meta && typeof meta.dataUrl === "string" ? meta.dataUrl : "";
            var canvas;
            var context;

            if (!w || !h || !sourceImage) {
                if (!(meta && meta.imageElement)) {
                    runningTop += h;
                }
                return;
            }

            if (originalDataUrl) {
                payloadImages.push({
                    order: index + 1,
                    name: String(meta && meta.name || ("Image " + (index + 1))),
                    width: w,
                    height: h,
                    fileType: String(meta.fileType || getImageFileType(null, originalDataUrl)).toLowerCase(),
                    dataUrl: originalDataUrl,
                    outline: readImageOutline(meta) || []
                });
                return;
            }

            canvas = document.createElement("canvas");
            canvas.width = w;
            canvas.height = h;
            context = canvas.getContext("2d");

            if (!context) {
                if (!(meta && meta.imageElement)) {
                    runningTop += h;
                }
                return;
            }

            if (meta && meta.imageElement) {
                context.drawImage(sourceImage, 0, 0, w, h);
            } else {
                context.drawImage(sourceImage, 0, top, w, h, 0, 0, w, h);
                runningTop += h;
            }

            payloadImages.push({
                order: index + 1,
                name: String(meta && meta.name || ("Image " + (index + 1))),
                width: w,
                height: h,
                fileType: "png",
                dataUrl: canvas.toDataURL("image/png"),
                outline: readImageOutline(meta) || buildImageOutline(canvas)
            });
        });

        if (!payloadImages.length) {
            return null;
        }

        return {
            format: "images-picker-gallery-v1",
            name: activeButton ? String(activeButton.textContent || "").trim() : slugToLabel(slug),
            slug: slug,
            images: payloadImages
        };
    }

    function loadImageFromDataUrl(dataUrl) {
        return new Promise(function(resolve, reject) {
            var image;

            if (!dataUrl) {
                reject(new Error("Missing data URL"));
                return;
            }

            image = new Image();
            image.onload = function() {
                resolve(image);
            };
            image.onerror = function() {
                reject(new Error("Invalid data URL image"));
            };
            image.src = dataUrl;
        });
    }

    function renderParsedLibraryPanel(component, config, panel, parsed, slug, tabId) {
        var status;
        var wasActive = panel.classList.contains("is-active");

        storeTabLibraryData(component, tabId, parsed, slug);
        panel.innerHTML = "";
        panel.className = "tabs-panel images-picker-library-panel" + (wasActive ? " is-active" : "");
        panel.appendChild(buildThumbList(component, config, parsed, slug, tabId));

        if (!parsed.images || !parsed.images.length) {
            status = document.createElement("div");
            status.className = "images-picker-library-status";
            status.textContent = "No images in this library";
            panel.appendChild(status);
        }
    }

    function ensureSpriteLibraryTxtLoader() {
        if (global.SpriteLibraryTxtLoader && typeof global.SpriteLibraryTxtLoader.loadSpriteFromTxtUrl === "function") {
            return Promise.resolve(global.SpriteLibraryTxtLoader);
        }

        return waitForSpriteLibraryTxtLoader(20, 50);
    }

    function waitForSpriteLibraryTxtLoader(retries, delayMs) {
        return new Promise(function(resolve) {
            var remaining = Math.max(0, parseInt(retries, 10) || 0);
            var delay = Math.max(0, parseInt(delayMs, 10) || 0);

            function check() {
                if (global.SpriteLibraryTxtLoader && typeof global.SpriteLibraryTxtLoader.loadSpriteFromTxtUrl === "function") {
                    resolve(global.SpriteLibraryTxtLoader);
                    return;
                }

                if (remaining <= 0) {
                    resolve(null);
                    return;
                }

                remaining -= 1;
                global.setTimeout(check, delay);
            }

            check();
        });
    }

    function buildThumbList(component, config, parsed, slug, tabId) {
        var list = document.createElement("ol");
        var currentTop = 0;

        list.id = component.id + "-default-outputs-" + slug;
        list.className = "images-picker-outputs-list images-picker-default-outputs";

        list.addEventListener("dragover", function(event) {
            if (!isPreviewAssetDrag(event)) {
                return;
            }

            event.preventDefault();
            list.classList.add("is-preview-drop-target");
            if (event.dataTransfer) {
                event.dataTransfer.dropEffect = "copy";
            }
        });

        list.addEventListener("dragleave", function(event) {
            if (!list.contains(event.relatedTarget)) {
                list.classList.remove("is-preview-drop-target");
            }
        });

        list.addEventListener("drop", function(event) {
            var payload;
            var panel;

            if (!isPreviewAssetDrag(event)) {
                return;
            }

            event.preventDefault();
            event.stopPropagation();
            list.classList.remove("is-preview-drop-target");

            payload = readPreviewAssetPayload(event);
            if (!payload || !payload.dataUrl) {
                notifyMessage("Unable to read preview asset.", "error");
                return;
            }

            panel = list.closest(".images-picker-library-panel");
            if (!panel) {
                return;
            }

            addPreviewAssetToLibrary(component, config, panel, parsed, slug, tabId, payload);
        });

        (parsed.images || []).forEach(function(meta, index) {
            var li = document.createElement("li");
            var canvas = document.createElement("canvas");
            var thumb;
            var sourceImage = meta && meta.imageElement ? meta.imageElement : parsed.imageElement;
            var sourceTop = meta && typeof meta.top === "number" ? Number(meta.top) : currentTop;

            li.className = "images-picker-output-item";
            li.setAttribute("data-order", String(meta.order || (index + 1)));
            canvas.className = "images-picker-output-canvas";
            canvas.width = THUMB_IMAGE_SIZE;
            canvas.height = THUMB_IMAGE_SIZE;

            thumb = drawThumb(canvas, sourceImage, {
                top: sourceTop,
                w: Number(meta.w || 0),
                h: Number(meta.h || 0)
            });

            if (meta && !meta.imageElement && (typeof meta.top !== "number" || isNaN(meta.top))) {
                // Keep stable crop offsets from the sprite sheet so delete/reorder doesn't shift thumbnails.
                meta.top = sourceTop;
            }

            if (!(meta && meta.imageElement)) {
                currentTop += Number(meta.h || 0);
            }

            if (thumb) {
                li.appendChild(canvas);
                li.appendChild(createImageKindBadge(meta));
                li.addEventListener("click", function() {
                    selectThumb(component, list, li, sourceImage, thumb, meta, slug);
                    notifyImageSelected(component, config, sourceImage, thumb, meta, slug);
                });
                li.addEventListener("contextmenu", function(event) {
                    event.preventDefault();
                    selectThumb(component, list, li, sourceImage, thumb, meta, slug);
                    notifyImageSelected(component, config, sourceImage, thumb, meta, slug);
                    if (component.imageContextMenu && component.imageContextMenu.open) {
                        component.imageContextMenu.open(event.clientX, event.clientY);
                    }
                });
            }

            list.appendChild(li);
        });

        return list;
    }

    function initImageContextMenu(component, config) {
        if (!global.AppMenu || component.imageContextMenu) {
            return;
        }

        component.imageContextMenu = global.AppMenu({
            id: component.id + "-image-context-menu",
            containerId: component.id,
            variant: "context",
            ariaLabel: "Image actions",
            definition: {
                menus: [{
                    items: [
                        { label: "Copy", action: "copyImage" },
                        { label: "Paste", action: "pasteImage" },
                        { label: "Delete Image", action: "deleteImage" }
                    ]
                }]
            },
            actions: {
                copyImage: function() {
                    copySelectedImageToClipboard(component);
                },
                pasteImage: function() {
                    pasteClipboardImageIntoActiveGallery(component, config);
                },
                deleteImage: function() {
                    if (typeof config.onDeleteImage === "function") {
                        config.onDeleteImage(component);
                        return;
                    }

                    removeSelectedImageFromActiveTab(component, config, {});
                }
            }
        });
    }

    function pasteClipboardImageIntoActiveGallery(component, config) {
        if (!global.AppClipboard || !global.AppClipboard.readImageBlobFromClipboard) {
            notifyMessage("Clipboard image access is not available.", "error");
            return;
        }

        global.AppClipboard.readImageBlobFromClipboard().then(function(blob) {
            var extension;
            var file;

            if (!blob) {
                notifyMessage("The clipboard does not contain an image.", "error");
                return;
            }

            extension = String(blob.type || "image/png").replace(/^image\//, "").replace("jpeg", "jpg");
            file = new File([blob], "clipboard-image." + extension, {
                type: blob.type || "image/png"
            });
            addDroppedImageToActiveTab(component, config, file, {
                onAdded: function() {
                    notifyMessage("Image pasted into the active gallery.");
                }
            });
        }).catch(function(error) {
            console.error("Could not paste gallery image", error);
            notifyMessage("Unable to paste an image from the clipboard.", "error");
        });
    }

    function copySelectedImageToClipboard(component) {
        var canvas = buildSelectedImageCanvas(component);

        if (!canvas || !global.AppClipboard || !global.AppClipboard.copyCanvasToClipboard) {
            notifyMessage("Unable to copy the selected image.", "error");
            return;
        }

        global.AppClipboard.copyCanvasToClipboard(canvas).then(function(copied) {
            notifyMessage(copied ? "Image copied." : "Image added to clipboard history.");
        }).catch(function(error) {
            console.error("Could not copy gallery image", error);
            notifyMessage("Unable to copy the selected image.", "error");
        });
    }

    function storeTabLibraryData(component, tabId, parsed, slug) {
        if (!component || !tabId) {
            return;
        }

        component.libraryTabData[tabId] = {
            parsed: parsed,
            slug: slug || DEFAULT_LIBRARY_ID
        };
    }

    function notifyMessage(message, type) {
        if (typeof global.ajsrnotify === "function") {
            global.ajsrnotify({
                title: "Images Picker",
                body: String(message || ""),
                type: type || "info"
            });
            return;
        }

        if (type === "error") {
            global.alert(String(message || ""));
        }
    }

    function drawThumb(canvas, spriteImage, rect) {
        var ctx = canvas.getContext("2d");
        var w = Number(rect.w || 0);
        var h = Number(rect.h || 0);
        var top = Number(rect.top || 0);
        var scale;
        var targetW;
        var targetH;
        var x;
        var y;

        if (!ctx || !spriteImage || !w || !h) {
            return null;
        }

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        scale = Math.min(canvas.width / w, canvas.height / h);
        targetW = Math.max(1, Math.round(w * scale));
        targetH = Math.max(1, Math.round(h * scale));
        x = Math.floor((canvas.width - targetW) / 2);
        y = Math.floor((canvas.height - targetH) / 2);

        ctx.drawImage(spriteImage, 0, top, w, h, x, y, targetW, targetH);

        return {
            top: top,
            w: w,
            h: h,
            drawW: targetW,
            drawH: targetH
        };
    }

    function selectThumb(component, list, li, spriteImage, rect, meta, slug) {
        var selected = list.querySelectorAll(".images-picker-output-selected");
        var i;

        for (i = 0; i < selected.length; i += 1) {
            selected[i].classList.remove("images-picker-output-selected");
        }

        li.classList.add("images-picker-output-selected");
        setSelectedImage(component, {
            spriteImage: spriteImage,
            rect: rect,
            meta: meta || null,
            slug: slug || DEFAULT_LIBRARY_ID
        });
    }

    function setSelectedImage(component, selection) {
        var canvas = component.previewCanvas;
        var placeholder = component.previewPlaceholder;
        var resolution = component.previewResolution;
        var ctx;
        var spriteImage;
        var rect;
        var scale;
        var targetW;
        var targetH;
        var x;
        var y;
        var angleDeg;
        var angleRad;
        var rotationDiameter;

        component.selectedImage = selection || null;
        syncPreviewDragState(component);
        ctx = canvas.getContext("2d");

        if (!selection || !ctx) {
            canvas.style.display = "block";
            placeholder.style.display = "block";
            placeholder.textContent = "No image selected";
            if (resolution) {
                resolution.textContent = "-";
            }
            updateRealSizeLabel(component);
            return;
        }

        spriteImage = selection.spriteImage;
        rect = selection.rect || {};

        if (!spriteImage || !rect.w || !rect.h) {
            canvas.style.display = "block";
            placeholder.style.display = "block";
            placeholder.textContent = "No image selected";
            if (resolution) {
                resolution.textContent = "-";
            }
            updateRealSizeLabel(component);
            return;
        }

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        angleDeg = normalizeImageAngle(component.imageAngle, DEFAULTS);
        angleRad = angleDeg * Math.PI / 180;
        rotationDiameter = Math.sqrt((rect.w * rect.w) + (rect.h * rect.h));
        scale = Math.min(1, canvas.width / rotationDiameter, canvas.height / rotationDiameter);
        targetW = Math.max(1, Math.round(rect.w * scale));
        targetH = Math.max(1, Math.round(rect.h * scale));
        x = Math.floor((canvas.width - targetW) / 2);
        y = Math.floor((canvas.height - targetH) / 2);

        if (angleDeg !== 0) {
            ctx.save();
            ctx.translate(canvas.width / 2, canvas.height / 2);
            ctx.rotate(angleRad);
            drawSelectionWithEffects(component, ctx, spriteImage, rect, -targetW / 2, -targetH / 2, targetW, targetH);
            ctx.restore();
        } else {
            drawSelectionWithEffects(component, ctx, spriteImage, rect, x, y, targetW, targetH);
        }

        placeholder.style.display = "none";
        canvas.style.display = "block";
        if (resolution) {
            resolution.textContent = rect.w + "x" + rect.h + " px";
        }
        updateRealSizeLabel(component);
    }

    function bindPreviewAssetDrag(component, config) {
        var preview = component && component.previewElement;

        if (!preview) {
            return;
        }

        preview.addEventListener("dragstart", function(event) {
            var payload = buildPreviewAssetPayload(component, config);

            if (!payload || !event.dataTransfer) {
                event.preventDefault();
                return;
            }

            event.dataTransfer.effectAllowed = "copy";
            event.dataTransfer.setData(PREVIEW_ASSET_MIME, JSON.stringify(payload));
            event.dataTransfer.setData("text/plain", "Images Picker Preview Asset");
            preview.classList.add("is-drag-source");

            if (component.previewCanvas) {
                event.dataTransfer.setDragImage(component.previewCanvas, 24, 24);
            }
        });

        preview.addEventListener("dragend", function() {
            preview.classList.remove("is-drag-source");
        });

        syncPreviewDragState(component);
    }

    function syncPreviewDragState(component) {
        var preview = component && component.previewElement;
        var selected = component && component.selectedImage;
        var rect = selected && selected.rect ? selected.rect : null;
        var canDrag = !!(preview && selected && selected.spriteImage && rect && rect.w && rect.h);

        if (!preview) {
            return;
        }

        preview.draggable = canDrag;
        preview.classList.toggle("is-draggable", canDrag);
    }

    function buildPreviewAssetPayload(component, config) {
        var canvas = buildSelectedImageCanvas(component);

        if (!canvas) {
            return null;
        }

        return {
            dataUrl: canvas.toDataURL("image/png"),
            width: canvas.width,
            height: canvas.height,
            name: "Preview " + canvas.width + "x" + canvas.height
        };
    }

    function buildSelectedImageCanvas(component) {
        var selection = component && component.selectedImage;
        var rect;
        var canvas;
        var context;
        var width;
        var height;

        if (!selection || !selection.spriteImage || !selection.rect) {
            return null;
        }

        rect = selection.rect;
        width = Math.max(1, parseInt(rect.w, 10) || 0);
        height = Math.max(1, parseInt(rect.h, 10) || 0);

        if (!width || !height) {
            return null;
        }

        canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        context = canvas.getContext("2d");

        if (!context) {
            return null;
        }

        context.clearRect(0, 0, width, height);
        drawSelectionWithEffects(component, context, selection.spriteImage, rect, 0, 0, width, height);
        return canvas;
    }

    function isPreviewAssetDrag(event) {
        var dataTransfer = event && event.dataTransfer;
        var types;
        var index;

        if (!dataTransfer) {
            return false;
        }

        types = dataTransfer.types || [];
        for (index = 0; index < types.length; index += 1) {
            if (types[index] === PREVIEW_ASSET_MIME) {
                return true;
            }
        }

        return false;
    }

    function readPreviewAssetPayload(event) {
        var dataTransfer = event && event.dataTransfer;
        var raw;

        if (!dataTransfer) {
            return null;
        }

        raw = dataTransfer.getData(PREVIEW_ASSET_MIME);
        if (!raw) {
            return null;
        }

        try {
            return JSON.parse(raw);
        } catch (error) {
            return null;
        }
    }

    function addPreviewAssetToLibrary(component, config, panel, parsed, slug, tabId, payload) {
        var image;
        var nextOrder;

        if (!parsed) {
            return;
        }

        if (!Array.isArray(parsed.images)) {
            parsed.images = [];
        }

        image = new Image();
        image.onload = function() {
            nextOrder = parsed.images.length + 1;

            parsed.images.push({
                order: nextOrder,
                w: image.naturalWidth || payload.width,
                h: image.naturalHeight || payload.height,
                top: 0,
                imageElement: image,
                name: payload.name || ("Image " + nextOrder)
            });

            renderParsedLibraryPanel(component, config, panel, parsed, slug || DEFAULT_LIBRARY_ID, tabId);
            notifyMessage("Preview added to library", "success");
        };
        image.onerror = function() {
            notifyMessage("Unable to add preview asset.", "error");
        };
        image.src = payload.dataUrl;
    }

    function toSlug(value) {
        return String(value || "")
            .normalize("NFKD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .replace(/[\s-]+/g, "_")
            .replace(/[^a-z0-9_]/g, "_")
            .replace(/_+/g, "_")
            .replace(/^_+|_+$/g, "") || "library";
    }

    function buildLibraryTxtUrlMap() {
        var modules = import.meta.glob("../../../imgLibs/data/*.txt", {
            eager: true,
            import: "default",
            query: "?url"
        });
        var map = {};

        Object.keys(modules).forEach(function(modulePath) {
            var fileName = modulePath.split("/").pop() || "";
            var slug = fileName.slice(0, -4);

            map[slug] = modules[modulePath];
        });

        return map;
    }

    function getContainer(containerId) {
        var container = document.getElementById(containerId);

        if (!container) {
            throw new Error("ImagesPicker container not found: " + containerId);
        }

        return container;
    }

    function setBrushSize(component, config, size, skipCallback) {
        var normalizedSize = normalizeBrushSize(size, config);

        component.brushSize = normalizedSize;
        component.sizeSlider.value = String(normalizedSize);
        component.sizeValue.textContent = normalizedSize + "px";

        if (!skipCallback && typeof config.onBrushSizeChange === "function") {
            config.onBrushSizeChange(normalizedSize, component);
        }
    }

    function setUseRealSize(component, config, value, skipCallback) {
        component.useRealSize = !!value;
        component.realSizeCheckbox.checked = component.useRealSize;
        component.sizeSlider.disabled = component.useRealSize;

        if (!skipCallback && typeof config.onUseRealSizeChange === "function") {
            config.onUseRealSizeChange(component.useRealSize, component);
        }
    }

    function setColorize(component, config, value, skipCallback) {
        var nextColorize = !!value;
        var nextTintKeepShading = nextColorize ? false : component.tintKeepShading;
        var nextCrazy = nextColorize ? false : component.crazy;
        var nextCrazy2 = nextColorize ? false : component.crazy2;

        setColorModes(component, config, nextColorize, nextTintKeepShading, nextCrazy, skipCallback, nextCrazy2);
    }

    function setTintKeepShading(component, config, value, skipCallback) {
        var nextTintKeepShading = !!value;
        var nextColorize = nextTintKeepShading ? false : component.colorize;
        var nextCrazy = nextTintKeepShading ? false : component.crazy;
        var nextCrazy2 = nextTintKeepShading ? false : component.crazy2;

        setColorModes(component, config, nextColorize, nextTintKeepShading, nextCrazy, skipCallback, nextCrazy2);
    }

    function setCrazy(component, config, value, skipCallback) {
        var nextCrazy = !!value;
        var nextColorize = nextCrazy ? false : component.colorize;
        var nextTintKeepShading = nextCrazy ? false : component.tintKeepShading;
        var nextCrazy2 = nextCrazy ? false : component.crazy2;

        setColorModes(component, config, nextColorize, nextTintKeepShading, nextCrazy, skipCallback, nextCrazy2);
    }

    function setCrazy2(component, config, value, skipCallback) {
        var nextCrazy2 = !!value;
        var nextColorize = nextCrazy2 ? false : component.colorize;
        var nextTintKeepShading = nextCrazy2 ? false : component.tintKeepShading;
        var nextCrazy = nextCrazy2 ? false : component.crazy;

        setColorModes(component, config, nextColorize, nextTintKeepShading, nextCrazy, skipCallback, nextCrazy2);
    }

    function setFlipVertical(component, config, value, skipCallback) {
        component.flipVertical = !!value;
        component.flipVerticalCheckbox.checked = component.flipVertical;
        refreshSelectedImageOutput(component, config, skipCallback);

        if (!skipCallback && typeof config.onFlipVerticalChange === "function") {
            config.onFlipVerticalChange(component.flipVertical, component);
        }
    }

    function setFlipHorizontal(component, config, value, skipCallback) {
        component.flipHorizontal = !!value;
        component.flipHorizontalCheckbox.checked = component.flipHorizontal;
        refreshSelectedImageOutput(component, config, skipCallback);

        if (!skipCallback && typeof config.onFlipHorizontalChange === "function") {
            config.onFlipHorizontalChange(component.flipHorizontal, component);
        }
    }

    function setGrayscale(component, config, value, skipCallback) {
        component.grayscale = !!value;
        component.grayscaleCheckbox.checked = component.grayscale;
        refreshSelectedImageOutput(component, config, skipCallback);

        if (!skipCallback && typeof config.onGrayscaleChange === "function") {
            config.onGrayscaleChange(component.grayscale, component);
        }
    }

    function refreshSelectedImageOutput(component, config, skipNotify) {
        var selection = component.selectedImage;

        if (!selection || !selection.spriteImage || !selection.rect) {
            return;
        }

        setSelectedImage(component, selection);

        if (skipNotify) {
            return;
        }

        notifyImageSelected(
            component,
            config,
            selection.spriteImage,
            selection.rect,
            selection.meta,
            selection.slug || DEFAULT_LIBRARY_ID
        );
    }

    function setColorModes(component, config, colorizeValue, tintKeepShadingValue, crazyValue, skipCallback, crazy2Value) {
        var nextColorize = !!colorizeValue;
        var nextTintKeepShading = !!tintKeepShadingValue;
        var nextCrazy = !!crazyValue;
        var nextCrazy2 = !!crazy2Value;
        var colorizeChanged = component.colorize !== nextColorize;
        var tintChanged = component.tintKeepShading !== nextTintKeepShading;
        var crazyChanged = component.crazy !== nextCrazy;
        var crazy2Changed = component.crazy2 !== nextCrazy2;
        var isNone = !nextColorize && !nextTintKeepShading && !nextCrazy && !nextCrazy2;

        component.colorize = nextColorize;
        component.tintKeepShading = nextTintKeepShading;
        component.crazy = nextCrazy;
        component.crazy2 = nextCrazy2;
        component.colorizeCheckbox.checked = component.colorize;
        component.tintCheckbox.checked = component.tintKeepShading;
        component.crazyCheckbox.checked = component.crazy;
        component.crazy2Checkbox.checked = component.crazy2;
        component.noneRadio.checked = isNone;
        component.crazyBrightnessControl.style.display = component.crazy || component.crazy2 ? "flex" : "none";

        if (!skipCallback && colorizeChanged && typeof config.onColorizeChange === "function") {
            config.onColorizeChange(component.colorize, component);
        }

        if (!skipCallback && tintChanged && typeof config.onTintKeepShadingChange === "function") {
            config.onTintKeepShadingChange(component.tintKeepShading, component);
        }

        if (!skipCallback && crazyChanged && typeof config.onCrazyChange === "function") {
            config.onCrazyChange(component.crazy, component);
        }

        if (!skipCallback && crazy2Changed && typeof config.onCrazy2Change === "function") {
            config.onCrazy2Change(component.crazy2, component);
        }
    }

    function setCrazyBrightness(component, config, value, skipCallback) {
        var normalizedBrightness = normalizeCrazyBrightness(value, config);

        component.crazyBrightness = normalizedBrightness;
        component.crazyBrightnessSlider.value = String(normalizedBrightness);
        component.crazyBrightnessValue.textContent = normalizedBrightness > 0 ?
            "+" + normalizedBrightness : String(normalizedBrightness);

        if (!skipCallback && typeof config.onCrazyBrightnessChange === "function") {
            config.onCrazyBrightnessChange(normalizedBrightness, component);
        }
    }

    function setOpacity(component, config, value, skipCallback) {
        var normalizedOpacity = normalizeOpacity(value, config);

        component.opacity = normalizedOpacity;
        component.opacitySlider.value = String(normalizedOpacity);
        component.opacityValue.textContent = normalizedOpacity + "%";

        if (component.selectedImage) {
            setSelectedImage(component, component.selectedImage);
        }

        if (!skipCallback && typeof config.onOpacityChange === "function") {
            config.onOpacityChange(normalizedOpacity, component);
        }
    }

    function setFrontColor(component, color) {
        component.frontColor = normalizeFrontColor(color);
        component.colorizeSwatch.style.backgroundColor = component.frontColor;
    }

    function setScaleSpeed(component, config, value, skipCallback) {
        var normalizedSpeed = normalizeScaleSpeed(value, config);

        component.scaleSpeed = normalizedSpeed;
        component.scaleSpeedSlider.value = String(normalizedSpeed);
        component.scaleSpeedValue.textContent = String(normalizedSpeed);

        if (!skipCallback && typeof config.onScaleSpeedChange === "function") {
            config.onScaleSpeedChange(normalizedSpeed, component);
        }
    }

    function setImageAngle(component, config, value, skipCallback) {
        var normalizedAngle = normalizeImageAngle(value, config);

        component.imageAngle = normalizedAngle;
        component.angleSlider.value = String(normalizedAngle);
        component.angleValue.textContent = String(normalizedAngle);

        if (component.selectedImage) {
            setSelectedImage(component, component.selectedImage);
        }

        if (!skipCallback && typeof config.onImageAngleChange === "function") {
            config.onImageAngleChange(normalizedAngle, component);
        }
    }

    function setAutoRotate(component, config, value, skipCallback) {
        component.autoRotate = !!value;
        component.angleAutoCheckbox.checked = component.autoRotate;

        if (component.autoRotate && isImagesToolActive()) {
            startAutoRotate(component, config);
        } else {
            stopAutoRotate(component);
        }

        if (!skipCallback && typeof config.onAutoRotateChange === "function") {
            config.onAutoRotateChange(component.autoRotate, component);
        }
    }

    function setAutoRotateSpeed(component, config, value, skipCallback) {
        var normalizedSpeed = normalizeAutoRotateSpeed(value, config);

        component.autoRotateSpeed = normalizedSpeed;
        component.rotateSpeedSlider.value = String(normalizedSpeed);
        component.rotateSpeedValue.textContent = String(normalizedSpeed);

        if (component.autoRotate && isImagesToolActive()) {
            startAutoRotate(component, config);
        }

        if (!skipCallback && typeof config.onAutoRotateSpeedChange === "function") {
            config.onAutoRotateSpeedChange(normalizedSpeed, component);
        }
    }

    function startAutoRotate(component, config) {
        var intervalMs = parseInt(config.autoRotateIntervalMs, 10);
        var minAngle = parseInt(config.minImageAngle, 10);
        var maxAngle = parseInt(config.maxImageAngle, 10);
        var speed = normalizeAutoRotateSpeed(component.autoRotateSpeed, config);
        var minSpeed = parseInt(config.minAutoRotateSpeed, 10);
        var maxSpeed = parseInt(config.maxAutoRotateSpeed, 10);
        var speedFactor;

        if (isNaN(intervalMs) || intervalMs < 16) {
            intervalMs = DEFAULTS.autoRotateIntervalMs;
        }

        if (isNaN(minSpeed)) {
            minSpeed = DEFAULTS.minAutoRotateSpeed;
        }

        if (isNaN(maxSpeed) || maxSpeed <= minSpeed) {
            maxSpeed = Math.max(minSpeed + 1, DEFAULTS.maxAutoRotateSpeed);
        }

        // Map slider speed to a factor in [1, 20], keeping speed 1 unchanged.
        speedFactor = 1 + (19 * ((speed - minSpeed) / (maxSpeed - minSpeed)));
        speedFactor = Math.max(1, Math.min(20, speedFactor));

        intervalMs = Math.max(16, Math.round(intervalMs / speedFactor));

        if (isNaN(minAngle)) {
            minAngle = DEFAULTS.minImageAngle;
        }

        if (isNaN(maxAngle)) {
            maxAngle = DEFAULTS.maxImageAngle;
        }

        stopAutoRotate(component);
        component.autoRotateTimerId = global.setInterval(function() {
            var nextAngle = component.imageAngle + 1;

            if (nextAngle > maxAngle) {
                nextAngle = minAngle;
            }

            setImageAngle(component, config, nextAngle);
        }, intervalMs);
    }

    function stopAutoRotate(component) {
        if (component.autoRotateTimerId) {
            global.clearInterval(component.autoRotateTimerId);
            component.autoRotateTimerId = null;
        }
    }

    function bindPaintToolRotationSync(component, config) {
        function syncWithMode(mode) {
            if (component.autoRotate && mode === "IMAGES") {
                startAutoRotate(component, config);
            } else {
                stopAutoRotate(component);
            }
        }

        component.paintToolChangeHandler = function(event) {
            syncWithMode(event && event.detail ? event.detail.mode : "");
        };

        if (typeof global.addEventListener === "function") {
            global.addEventListener("paint-tools-change", component.paintToolChangeHandler);
        }

        syncWithMode(getCurrentPaintToolMode());
    }

    function unbindPaintToolRotationSync(component) {
        if (!component || !component.paintToolChangeHandler) {
            return;
        }

        if (typeof global.removeEventListener === "function") {
            global.removeEventListener("paint-tools-change", component.paintToolChangeHandler);
        }

        component.paintToolChangeHandler = null;
    }

    function getCurrentPaintToolMode() {
        if (global.PaintTools && typeof global.PaintTools.getMode === "function") {
            return global.PaintTools.getMode();
        }

        return "";
    }

    function isImagesToolActive() {
        return getCurrentPaintToolMode() === "IMAGES";
    }

    function updateRealSizeLabel(component) {
        var selection = component.selectedImage;
        var rect = selection && selection.rect ? selection.rect : null;
        var width = rect && Number(rect.w || 0);
        var height = rect && Number(rect.h || 0);
        var text;

        if (width > 0 && height > 0) {
            text = "(" + width + "x" + height + "px)";
        } else {
            text = "(-)";
        }

        component.realSizeMetricText.textContent = text;
    }

    function notifyImageSelected(component, config, spriteImage, rect, meta, slug) {
        var canvas;
        var context;
        var w;
        var h;
        var onImageSelected;
        var originalDataUrl;
        var hasEffects;

        onImageSelected = component && component.onImageSelected;

        if (typeof onImageSelected !== "function" || !spriteImage || !rect) {
            return;
        }

        w = Math.max(1, parseInt(rect.w, 10) || 0);
        h = Math.max(1, parseInt(rect.h, 10) || 0);
        if (!w || !h) {
            return;
        }

        // A standalone dropped image (not cropped from a shared sprite sheet) keeps its
        // original dataUrl on meta. When no baked-in effect is needed, pass that source
        // through untouched instead of rasterizing it onto a canvas: for vector sources
        // (SVG) this is what lets paintBoard.js render crisply at any brush size, since
        // baking it down to a raster here would permanently cap its resolution.
        // Grayscale is deliberately NOT baked in here: it has to run *after* the color mode
        // (Solid / Tint / Crazy / Crazy 2), which paintBoard.js only resolves at paint time.
        // Baking it now would just be overwritten by the tint. Only the flips are baked.
        originalDataUrl = meta && typeof meta.dataUrl === "string" ? meta.dataUrl : "";
        hasEffects = !!(component.flipVertical || component.flipHorizontal);

        if (originalDataUrl && !hasEffects) {
            onImageSelected({
                dataUrl: originalDataUrl,
                fileType: String(meta.fileType || getImageFileType(null, originalDataUrl)).toLowerCase(),
                width: w,
                height: h,
                size: component.brushSize,
                angle: component.imageAngle,
                flipVertical: component.flipVertical,
                flipHorizontal: component.flipHorizontal,
                grayscale: component.grayscale,
                useRealSize: component.useRealSize,
                colorize: component.colorize,
                tintKeepShading: component.tintKeepShading,
                crazy: component.crazy,
                crazy2: component.crazy2,
                crazyBrightness: component.crazyBrightness,
                outline: readImageOutline(meta) || [],
                library: slug,
                order: meta && meta.order ? meta.order : 0
            }, component);
            return;
        }

        canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        context = canvas.getContext("2d");
        if (!context) {
            return;
        }

        context.clearRect(0, 0, w, h);
        drawSelectionWithEffects(component, context, spriteImage, rect, 0, 0, w, h, {
            skipGrayscale: true
        });

        onImageSelected({
            dataUrl: canvas.toDataURL("image/png"),
            fileType: "png",
            width: w,
            height: h,
            size: component.brushSize,
            angle: component.imageAngle,
            flipVertical: component.flipVertical,
            flipHorizontal: component.flipHorizontal,
            grayscale: component.grayscale,
            useRealSize: component.useRealSize,
            colorize: component.colorize,
            tintKeepShading: component.tintKeepShading,
            crazy: component.crazy,
            crazy2: component.crazy2,
            crazyBrightness: component.crazyBrightness,
            // The flips are baked into the canvas above, so the stored outline
            // (taken from the unflipped image) has to be mirrored to match.
            outline: mirrorOutline(
                readImageOutline(meta) || buildImageOutline(canvas),
                w,
                h,
                component.flipHorizontal,
                component.flipVertical
            ),
            library: slug,
            order: meta && meta.order ? meta.order : 0
        }, component);
    }

    function mirrorOutline(points, width, height, flipHorizontal, flipVertical) {
        if (!Array.isArray(points) || (!flipHorizontal && !flipVertical)) {
            return points || [];
        }

        return points.map(function(point) {
            return {
                x: flipHorizontal ? width - point.x : point.x,
                y: flipVertical ? height - point.y : point.y
            };
        });
    }

    function drawSelectionWithEffects(component, context, spriteImage, rect, x, y, width, height, options) {
        var sourceX = 0;
        var sourceY = Number(rect.top || 0);
        var sourceW = Number(rect.w || 0);
        var sourceH = Number(rect.h || 0);
        var drawX = x;
        var drawY = y;
        var drawW = width;
        var drawH = height;
        var skipGrayscale = !!(options && options.skipGrayscale);

        context.save();

        // The preview shows the brush as it will be stamped, opacity included.
        context.globalAlpha = normalizeOpacity(component.opacity, DEFAULTS) / 100;

        // Callers that bake the brush source pass skipGrayscale: the gray pass belongs at
        // paint time, on top of the color mode. Preview and drag asset do want it here.
        if (component.grayscale && !skipGrayscale) {
            context.filter = "grayscale(1)";
        }

        if (component.flipHorizontal) {
            context.translate(drawX + drawW / 2, 0);
            context.scale(-1, 1);
            context.translate(-(drawX + drawW / 2), 0);
        }

        if (component.flipVertical) {
            context.translate(0, drawY + drawH / 2);
            context.scale(1, -1);
            context.translate(0, -(drawY + drawH / 2));
        }

        context.drawImage(spriteImage, sourceX, sourceY, sourceW, sourceH, drawX, drawY, drawW, drawH);
        context.restore();
    }

    function normalizeOpacity(value, config) {
        var numericOpacity = parseInt(value, 10);
        var min = parseInt(config.minOpacity, 10);
        var max = parseInt(config.maxOpacity, 10);

        if (isNaN(min)) {
            min = DEFAULTS.minOpacity;
        }

        if (isNaN(max)) {
            max = DEFAULTS.maxOpacity;
        }

        if (isNaN(numericOpacity)) {
            numericOpacity = DEFAULTS.opacity;
        }

        return Math.max(min, Math.min(max, numericOpacity));
    }

    function normalizeBrushSize(size, config) {
        var numericSize = parseInt(size, 10);
        var min = parseInt(config.minBrushSize, 10) || DEFAULTS.minBrushSize;
        var max = parseInt(config.maxBrushSize, 10) || DEFAULTS.maxBrushSize;

        if (isNaN(numericSize)) {
            numericSize = DEFAULTS.brushSize;
        }

        return Math.max(min, Math.min(max, numericSize));
    }

    function normalizeScaleSpeed(speed, config) {
        var numericSpeed = parseInt(speed, 10);
        var min = parseInt(config.minScaleSpeed, 10) || DEFAULTS.minScaleSpeed;
        var max = parseInt(config.maxScaleSpeed, 10) || DEFAULTS.maxScaleSpeed;

        if (isNaN(numericSpeed)) {
            numericSpeed = DEFAULTS.scaleSpeed;
        }

        return Math.max(min, Math.min(max, numericSpeed));
    }

    function normalizeCrazyBrightness(value, config) {
        var brightness = parseInt(value, 10);

        if (isNaN(brightness)) {
            brightness = DEFAULTS.crazyBrightness;
        }

        return Math.max(config.minCrazyBrightness, Math.min(config.maxCrazyBrightness, brightness));
    }

    function normalizeImageAngle(angle, config) {
        var numericAngle = parseInt(angle, 10);
        var min = parseInt(config.minImageAngle, 10);
        var max = parseInt(config.maxImageAngle, 10);

        if (isNaN(min)) {
            min = DEFAULTS.minImageAngle;
        }

        if (isNaN(max)) {
            max = DEFAULTS.maxImageAngle;
        }

        if (isNaN(numericAngle)) {
            numericAngle = DEFAULTS.imageAngle;
        }

        return Math.max(min, Math.min(max, numericAngle));
    }

    function normalizeAutoRotateSpeed(speed, config) {
        var numericSpeed = parseInt(speed, 10);
        var min = parseInt(config.minAutoRotateSpeed, 10);
        var max = parseInt(config.maxAutoRotateSpeed, 10);

        if (isNaN(min)) {
            min = DEFAULTS.minAutoRotateSpeed;
        }

        if (isNaN(max)) {
            max = DEFAULTS.maxAutoRotateSpeed;
        }

        if (isNaN(numericSpeed)) {
            numericSpeed = DEFAULTS.autoRotateSpeed;
        }

        return Math.max(min, Math.min(max, numericSpeed));
    }

    function normalizeFrontColor(color) {
        var value = String(color || "").trim();

        if (!value) {
            return "#000000";
        }

        return value;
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

    global.ImagesPicker = ImagesPicker;
    global.imagesPicker = ImagesPicker;

}(window));
