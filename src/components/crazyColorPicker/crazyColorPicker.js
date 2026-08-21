(function(global) {

    "use strict";

    var DEFAULTS = {
        id: null,
        containerId: null,
        columns: 10,
        rows: 4,
        colorGap: 0,
        bgColor: "#f2f2f2",
        textColor: "#000000",
        color: {
            defaultWidth: 26,
            defaultHeight: 26
        },
        padding: {
            top: 10,
            right: 0,
            bottom: 0,
            left: 0
        },
        colors: null,
        activeColor: null,
        resizePolicy: "SCALE",
        onChange: null,
        onColorSelected: null
    };
    var DEFAULT_HUES = [0, 15, 30, 45, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330, 345];
    var RESIZE_POLICIES = {
        SCALE: "SCALE",
        EXPAND: "EXPAND"
    };
    var ACTIVE_HEIGHT = 32;
    var COMPONENT_GAP = 8;
    var DEFAULT_AROUND_SIZE = 3;
    var PREVIEW_RANGE_SIZES = [3, 5, 7];
    var PREVIEW_RANGE_OUTSET = 1;

    function extend(target, source) {
        var key;

        for (key in source) {
            if (Object.prototype.hasOwnProperty.call(source, key)) {
                target[key] = source[key];
            }
        }

        return target;
    }

    function CrazyColorPicker(options) {
        var config = extend(extend({}, DEFAULTS), options || {});
        config.color = extend(extend({}, DEFAULTS.color), config.color || {});
        config.padding = normalizePadding(config.padding);
        config.resizePolicy = normalizeResizePolicy(config.resizePolicy);
        config.hasCustomColors = !!config.colors;
        config.baseColor = extend({}, config.color);
        var pickerId = config.id || ("crazy-color-picker-" + Date.now());
        var container = getContainer(config.containerId);
        var element = document.createElement("div");
        var active = document.createElement("div");
        var preview = document.createElement("span");
        var value = document.createElement("span");
        var grid = document.createElement("div");
        var colors = config.colors || createPalette(config.columns, config.rows);
        var picker;

        element.id = pickerId;
        element.className = "crazy-color-picker";
        element.style.backgroundColor = config.bgColor;
        element.style.color = config.textColor;
        element.style.padding = getPaddingCss(config);

        active.className = "crazy-color-picker-active";
        preview.className = "crazy-color-picker-preview";
        value.className = "crazy-color-picker-value";

        grid.className = "crazy-color-picker-grid";
        grid.style.gridTemplateColumns = "repeat(" + config.columns + ", " + config.color.defaultWidth + "px)";
        grid.style.gap = config.colorGap + "px";

        active.appendChild(preview);
        active.appendChild(value);
        element.appendChild(active);
        element.appendChild(grid);
        container.appendChild(element);

        picker = {
            id: pickerId,
            element: element,
            gridElement: grid,
            colors: colors,
            activeColor: config.activeColor || colors[0],
            getActiveColor: function() {
                return picker.activeColor;
            },
            getNextColorRight: function(options) {
                return getNextColorRight(picker, config, options);
            },
            getNextColorDown: function(options) {
                return getNextColorDown(picker, config, options);
            },
            getRandomAroundColor: function(options) {
                return getRandomAroundColor(picker, config, options);
            },
            getAroundColors: function(options) {
                return getAroundColors(picker, config, options);
            },
            previewRange: function(size, axis) {
                return previewRange(picker, config, size, axis);
            },
            clearPreviewRange: function() {
                clearPreviewRange(picker);
            },
            selectFirstColumnCenterColor: function(silent) {
                return selectFirstColumnCenterColor(picker, config, !!silent);
            },
            getWidth: function() {
                return getWidth(config);
            },
            getHeight: function() {
                return getHeight(config);
            },
            getSize: function() {
                return {
                    width: getWidth(config),
                    height: getHeight(config)
                };
            },
            setActiveColor: function(color, silent) {
                setActiveColor(picker, color, config, !!silent);
            },
            resizeTo: function(width, height, resizePolicy) {
                resizeTo(picker, config, width, height, resizePolicy);
            },
            destroy: function() {
                destroy(picker);
            }
        };

        renderColors(picker, config);
        setActiveColor(picker, picker.activeColor, config);

        return picker;
    }

    function getNextColorRight(picker, config, options) {
        var settings = options || {};
        var index = getActiveColorIndex(picker);
        var columns = Math.max(1, config.columns);
        var rowStart;
        var rowEnd;
        var nextRowStart;
        var direction;

        if (!picker.colors.length) {
            return null;
        }

        if (settings.around) {
            return getNextAroundColor(picker, config, settings, "horizontal");
        }

        if (index < 0) {
            return picker.colors[0];
        }

        rowStart = Math.floor(index / columns) * columns;
        rowEnd = Math.min(rowStart + columns - 1, picker.colors.length - 1);

        if (settings.loop) {
            direction = picker.nextColorRightDirection || 1;

            if (direction > 0) {
                if (index < rowEnd) {
                    return picker.colors[index + 1];
                }

                picker.nextColorRightDirection = -1;
                return picker.colors[Math.max(rowStart, index - 1)];
            }

            if (index > rowStart) {
                return picker.colors[index - 1];
            }

            picker.nextColorRightDirection = 1;

            if (settings.jump) {
                nextRowStart = rowStart + columns;
                return picker.colors[nextRowStart < picker.colors.length ? nextRowStart : 0];
            }

            return picker.colors[Math.min(rowEnd, index + 1)];
        }

        if (index < rowEnd) {
            return picker.colors[index + 1];
        }

        if (settings.jump === false) {
            return picker.colors[rowStart];
        }

        nextRowStart = rowStart + columns;

        if (nextRowStart < picker.colors.length) {
            return picker.colors[nextRowStart];
        }

        return picker.colors[0];
    }

    function getNextColorDown(picker, config, options) {
        var settings = options || {};
        var index = getActiveColorIndex(picker);
        var columns = Math.max(1, config.columns);
        var column;
        var columnTop;
        var columnBottom;
        var direction;
        var nextIndex;
        var nextColumn;

        if (!picker.colors.length) {
            return null;
        }

        if (settings.around) {
            return getNextAroundColor(picker, config, settings, "vertical");
        }

        if (index < 0) {
            return picker.colors[0];
        }

        column = index % columns;
        columnTop = column;
        columnBottom = getColumnBottomIndex(picker, columns, column);
        nextIndex = index + columns;

        if (settings.loop) {
            direction = picker.nextColorDownDirection || 1;

            if (direction > 0) {
                if (nextIndex <= columnBottom) {
                    return picker.colors[nextIndex];
                }

                picker.nextColorDownDirection = -1;
                return picker.colors[Math.max(columnTop, index - columns)];
            }

            if (index - columns >= columnTop) {
                return picker.colors[index - columns];
            }

            picker.nextColorDownDirection = 1;

            if (settings.jump) {
                nextColumn = (column + 1) % columns;
                return picker.colors[nextColumn < picker.colors.length ? nextColumn : 0];
            }

            return picker.colors[Math.min(columnBottom, index + columns)];
        }

        if (nextIndex < picker.colors.length) {
            return picker.colors[nextIndex];
        }

        if (settings.jump) {
            nextColumn = (column + 1) % columns;
            return picker.colors[Math.min(nextColumn, picker.colors.length - 1)];
        }

        return picker.colors[Math.min(column, picker.colors.length - 1)];
    }

    function getColumnBottomIndex(picker, columns, column) {
        var bottom = column;

        while (bottom + columns < picker.colors.length) {
            bottom += columns;
        }

        return bottom;
    }

    function getAroundRange(picker, config, size, axis) {
        var columns = Math.max(1, config.columns);
        var vertical = axis === "vertical";
        var step = vertical ? columns : 1;
        var anchorIndex = getAroundAnchorIndex(picker);
        var axisStart;
        var axisCount;
        var span;
        var anchorPosition;
        var startPosition;

        if (!picker.colors.length) {
            return null;
        }

        if (anchorIndex < 0) {
            anchorIndex = 0;
        }

        if (vertical) {
            axisStart = anchorIndex % columns;
            axisCount = Math.floor((getColumnBottomIndex(picker, columns, axisStart) - axisStart) / columns) + 1;
        } else {
            axisStart = Math.floor(anchorIndex / columns) * columns;
            axisCount = Math.min(columns, picker.colors.length - axisStart);
        }

        span = Math.min(normalizeAroundSize(size), axisCount);
        anchorPosition = (anchorIndex - axisStart) / step;
        startPosition = Math.max(0, Math.min(anchorPosition - Math.floor(span / 2), axisCount - span));

        return {
            axis: vertical ? "vertical" : "horizontal",
            step: step,
            span: span,
            anchor: anchorIndex,
            start: axisStart + (startPosition * step),
            end: axisStart + ((startPosition + span - 1) * step)
        };
    }

    function getNextAroundColor(picker, config, settings, axis) {
        var range = getAroundRange(picker, config, settings.aroundSize, axis);
        var directionKey = axis === "vertical" ? "nextColorDownDirection" : "nextColorRightDirection";
        var index;
        var direction;

        if (!range) {
            return null;
        }

        index = getActiveColorIndex(picker);

        if (index < range.start || index > range.end || ((index - range.start) % range.step) !== 0) {
            return trackAroundStep(picker, picker.colors[range.anchor]);
        }

        if (settings.loop) {
            direction = picker[directionKey] || 1;

            if (direction > 0) {
                if (index + range.step <= range.end) {
                    return trackAroundStep(picker, picker.colors[index + range.step]);
                }

                picker[directionKey] = -1;
                return trackAroundStep(picker, picker.colors[Math.max(range.start, index - range.step)]);
            }

            if (index - range.step >= range.start) {
                return trackAroundStep(picker, picker.colors[index - range.step]);
            }

            picker[directionKey] = 1;
            return trackAroundStep(picker, picker.colors[Math.min(range.end, index + range.step)]);
        }

        if (index + range.step <= range.end) {
            return trackAroundStep(picker, picker.colors[index + range.step]);
        }

        return trackAroundStep(picker, picker.colors[range.start]);
    }

    function getRandomAroundColor(picker, config, options) {
        var settings = options || {};
        var colors = getAroundColors(picker, config, settings);

        if (!colors || !colors.length) {
            return null;
        }

        return colors[Math.floor(Math.random() * colors.length)];
    }

    function getAroundColors(picker, config, options) {
        var settings = options || {};
        var range = getAroundRange(picker, config, settings.aroundSize, normalizeAxis(settings.axis));

        return range ? getRangeColors(picker, range) : [];
    }

    function getRangeColors(picker, range) {
        var colors = [];
        var index;

        for (index = range.start; index <= range.end; index += range.step) {
            colors.push(picker.colors[index]);
        }

        return colors;
    }

    // Preview only: a single outlined box around the colors Crazy Around would
    // walk. It never selects a cell nor swallows clicks, and it is rebuilt from
    // the stored size/axis whenever the grid is laid out again.
    function previewRange(picker, config, size, axis) {
        var normalizedSize = normalizePreviewRangeSize(size);

        if (!normalizedSize) {
            return null;
        }

        picker.previewRangeState = {
            size: normalizedSize,
            axis: normalizeAxis(axis)
        };

        return renderPreviewRange(picker, config);
    }

    function renderPreviewRange(picker, config) {
        var state = picker.previewRangeState;
        var range;
        var box;
        var element;

        removePreviewRangeElement(picker);

        if (!state) {
            return null;
        }

        range = getAroundRange(picker, config, state.size, state.axis);

        if (!range) {
            return null;
        }

        box = getRangeBox(config, range);
        element = document.createElement("div");
        element.className = "crazy-color-picker-range";
        element.style.pointerEvents = "none";
        element.style.left = box.left + "px";
        element.style.top = box.top + "px";
        element.style.width = box.width + "px";
        element.style.height = box.height + "px";
        picker.gridElement.appendChild(element);
        picker.previewRangeElement = element;

        return getRangeColors(picker, range);
    }

    function clearPreviewRange(picker) {
        picker.previewRangeState = null;
        removePreviewRangeElement(picker);
    }

    function removePreviewRangeElement(picker) {
        if (picker.previewRangeElement && picker.previewRangeElement.parentNode) {
            picker.previewRangeElement.parentNode.removeChild(picker.previewRangeElement);
        }

        picker.previewRangeElement = null;
    }

    function getRangeBox(config, range) {
        var columns = Math.max(1, config.columns);
        var cellWidth = config.color.defaultWidth;
        var cellHeight = config.color.defaultHeight;
        var gap = config.colorGap;
        var vertical = range.axis === "vertical";
        var columnsSpan = vertical ? 1 : range.span;
        var rowsSpan = vertical ? range.span : 1;

        return {
            left: ((range.start % columns) * (cellWidth + gap)) - PREVIEW_RANGE_OUTSET,
            top: (Math.floor(range.start / columns) * (cellHeight + gap)) - PREVIEW_RANGE_OUTSET,
            width: (columnsSpan * cellWidth) + ((columnsSpan - 1) * gap) + (PREVIEW_RANGE_OUTSET * 2),
            height: (rowsSpan * cellHeight) + ((rowsSpan - 1) * gap) + (PREVIEW_RANGE_OUTSET * 2)
        };
    }

    function normalizePreviewRangeSize(size) {
        var value = Math.floor(Number(size));

        return PREVIEW_RANGE_SIZES.indexOf(value) >= 0 ? value : null;
    }

    function normalizeAxis(axis) {
        return axis === "vertical" ? "vertical" : "horizontal";
    }

    function trackAroundStep(picker, color) {
        picker.aroundStepColor = color;
        return color;
    }

    function getAroundAnchorIndex(picker) {
        var index = getColorIndex(picker, picker.aroundAnchorColor);

        return index >= 0 ? index : getActiveColorIndex(picker);
    }

    function normalizeAroundSize(size) {
        var value = Math.floor(Number(size));

        return value > 0 ? value : DEFAULT_AROUND_SIZE;
    }

    function selectFirstColumnCenterColor(picker, config, silent) {
        var color = getFirstColumnCenterColor(picker, config);

        if (!color) {
            return null;
        }

        setActiveColor(picker, color, config, silent);
        picker.nextColorRightDirection = 1;
        picker.nextColorDownDirection = 1;
        return color;
    }

    function getFirstColumnCenterColor(picker, config) {
        var columns = Math.max(1, config.columns);
        var rows = Math.max(1, Math.ceil(picker.colors.length / columns));
        var centerRow = (rows - 1) / 2;
        var bestIndex = -1;
        var bestDistance = Infinity;
        var index;
        var row;
        var distance;

        for (index = 0; index < picker.colors.length; index += columns) {
            row = Math.floor(index / columns);
            distance = Math.abs(row - centerRow);

            if (distance < bestDistance) {
                bestDistance = distance;
                bestIndex = index;
            }
        }

        return bestIndex >= 0 ? picker.colors[bestIndex] : null;
    }

    function getActiveColorIndex(picker) {
        return getColorIndex(picker, picker.activeColor);
    }

    function getColorIndex(picker, color) {
        var i;

        if (!color) {
            return -1;
        }

        for (i = 0; i < picker.colors.length; i++) {
            if (picker.colors[i] === color) {
                return i;
            }
        }

        return -1;
    }

    function getContainer(containerId) {
        var container;

        if (!containerId) {
            container = document.createElement("div");
            container.id = "crazy-color-picker-container-" + Date.now();
            document.body.appendChild(container);
            return container;
        }

        container = document.getElementById(containerId);

        if (!container) {
            throw new Error("CrazyColorPicker container not found: " + containerId);
        }

        return container;
    }

    function renderColors(picker, config) {
        picker.gridElement.innerHTML = "";
        picker.gridElement.style.gridTemplateColumns = "repeat(" + config.columns + ", " + config.color.defaultWidth + "px)";

        picker.colors.forEach(function(color) {
            var button = document.createElement("button");

            button.type = "button";
            button.className = "crazy-color-picker-cell";
            button.style.backgroundColor = color;
            button.style.width = config.color.defaultWidth + "px";
            button.style.height = config.color.defaultHeight + "px";
            button.setAttribute("data-color", color);
            button.setAttribute("draggable", "true");
            button.title = color;
            button.addEventListener("click", function() {
                setActiveColor(picker, color, config);
            });
            button.addEventListener("dragstart", function(event) {
                event.dataTransfer.setData("text/plain", color);
                event.dataTransfer.setData("application/x-brush-designer-color", color);
                event.dataTransfer.effectAllowed = "copy";
            });

            picker.gridElement.appendChild(button);
        });
    }

    function setActiveColor(picker, color, config, silent) {
        var cells = picker.gridElement.querySelectorAll(".crazy-color-picker-cell");
        var preview = picker.element.querySelector(".crazy-color-picker-preview");
        var value = picker.element.querySelector(".crazy-color-picker-value");
        var normalizedColor = String(color || "").toLowerCase();
        var aroundAnchorChanged = color !== picker.aroundStepColor;

        picker.activeColor = color;

        if (aroundAnchorChanged) {
            picker.aroundAnchorColor = color;
        }

        preview.style.backgroundColor = color;
        value.innerHTML = color + "<br>" + getRgbText(color);

        Array.prototype.forEach.call(cells, function(cell) {
            if (String(cell.getAttribute("data-color") || "").toLowerCase() === normalizedColor) {
                cell.className = "crazy-color-picker-cell crazy-color-picker-cell-active";
            } else {
                cell.className = "crazy-color-picker-cell";
            }
        });

        if (aroundAnchorChanged && picker.previewRangeState) {
            renderPreviewRange(picker, config);
        }

        if (silent) {
            return;
        }

        if (typeof config.onChange === "function") {
            config.onChange(color, picker);
        }

        if (typeof config.onColorSelected === "function") {
            config.onColorSelected(color, picker);
        }
    }

    function resizeTo(picker, config, width, height, resizePolicy) {
        var policy = normalizeResizePolicy(resizePolicy || config.resizePolicy);

        if (policy === RESIZE_POLICIES.EXPAND && !config.hasCustomColors) {
            expandTo(picker, config, width, height);
        } else {
            scaleTo(picker, config, width, height);
        }

        setActiveColor(picker, picker.activeColor, config, true);
        renderPreviewRange(picker, config);
    }

    function expandTo(picker, config, width, height) {
        var columns = getColumnsForWidth(config, width);
        var rows = getRowsForHeight(config, height);

        if (columns === config.columns && rows === config.rows) {
            return;
        }

        config.columns = columns;
        config.rows = rows;
        config.color.defaultWidth = config.baseColor.defaultWidth;
        config.color.defaultHeight = config.baseColor.defaultHeight;
        picker.colors = createPalette(config.columns, config.rows);
        renderColors(picker, config);
    }

    function scaleTo(picker, config, width, height) {
        var gridWidth = Math.max(1, width - getHorizontalPadding(config));
        var gridHeight = Math.max(1, height - ACTIVE_HEIGHT - COMPONENT_GAP - getVerticalPadding(config));
        var horizontalGap = Math.max(0, (config.columns - 1) * config.colorGap);
        var verticalGap = Math.max(0, (config.rows - 1) * config.colorGap);
        var cellWidth = Math.max(5, Math.floor((gridWidth - horizontalGap) / Math.max(1, config.columns)));
        var cellHeight = Math.max(5, Math.floor((gridHeight - verticalGap) / Math.max(1, config.rows)));

        config.color.defaultWidth = cellWidth;
        config.color.defaultHeight = cellHeight;
        renderColors(picker, config);
    }

    function getColumnsForWidth(config, width) {
        var availableWidth = Math.max(1, width - getHorizontalPadding(config));
        var cellWidth = Math.max(1, config.baseColor.defaultWidth + config.colorGap);

        return Math.max(1, Math.floor((availableWidth + config.colorGap) / cellWidth));
    }

    function getRowsForHeight(config, height) {
        var availableHeight = Math.max(1, height - ACTIVE_HEIGHT - COMPONENT_GAP - getVerticalPadding(config));
        var cellHeight = Math.max(1, config.baseColor.defaultHeight + config.colorGap);

        return Math.max(1, Math.floor((availableHeight + config.colorGap) / cellHeight));
    }

    function getWidth(config) {
        var gridWidth = (config.columns * config.color.defaultWidth) + ((config.columns - 1) * config.colorGap);
        var activeWidth = 140;

        return Math.max(gridWidth, activeWidth) + getHorizontalPadding(config);
    }

    function getHeight(config) {
        var gridHeight = (config.rows * config.color.defaultHeight) + ((config.rows - 1) * config.colorGap);

        return ACTIVE_HEIGHT + COMPONENT_GAP + gridHeight + getVerticalPadding(config);
    }

    function normalizePadding(padding) {
        var normalized = extend({}, DEFAULTS.padding);

        if (typeof padding === "number") {
            normalized.top = padding;
            normalized.right = padding;
            normalized.bottom = padding;
            normalized.left = padding;
            return normalized;
        }

        return extend(normalized, padding || {});
    }

    function getHorizontalPadding(config) {
        return Number(config.padding.left) + Number(config.padding.right);
    }

    function getVerticalPadding(config) {
        return Number(config.padding.top) + Number(config.padding.bottom);
    }

    function getPaddingCss(config) {
        return config.padding.top + "px " + config.padding.right + "px " + config.padding.bottom + "px " + config.padding.left + "px";
    }

    function normalizeResizePolicy(resizePolicy) {
        var policy = String(resizePolicy || RESIZE_POLICIES.SCALE).toUpperCase();

        if (policy === RESIZE_POLICIES.EXPAND) {
            return RESIZE_POLICIES.EXPAND;
        }

        return RESIZE_POLICIES.SCALE;
    }

    function createPalette(columns, rows) {
        var count = columns * rows;
        var colors = [];
        var i;
        var hue;
        var row;
        var column;
        var lightness;

        if (count > 0) {
            colors.push("#000000");
        }

        if (count > 1) {
            colors.push("#ffffff");
        }

        if (count > 2) {
            colors.push("#808080");
        }

        for (i = colors.length; i < count; i++) {
            column = i % columns;
            hue = getPaletteHue(column, columns);
            row = Math.floor(i / columns);
            lightness = Math.round((30 + (row * 40) / Math.max(1, rows - 1)) * 10) / 10;
            if (row === Math.floor(rows / 2)) {
                lightness = 50;
            }
            colors.push("hsl(" + hue + ", 100%, " + lightness + "%)");
        }

        return colors;
    }

    function getPaletteHue(column, columns) {
        if (columns === DEFAULT_HUES.length) {
            return DEFAULT_HUES[column];
        }

        return Math.round((column * 360) / Math.max(1, columns));
    }

    function getRgbText(color) {
        var parser = document.createElement("span");
        var value;

        parser.style.color = color;
        document.body.appendChild(parser);
        value = global.getComputedStyle(parser).color;
        document.body.removeChild(parser);

        return value;
    }

    function destroy(picker) {
        if (picker.element.parentNode) {
            picker.element.parentNode.removeChild(picker.element);
        }
    }

    global.CrazyColorPicker = CrazyColorPicker;
    global.crazyColorPicker = CrazyColorPicker;

}(window));
