(function(global) {

    "use strict";

    var DEFAULTS = {
        id: null,
        containerId: null,
        visible: true,
        active: false,
        algorithm: "random",
        jump: false,
        loop: false,
        around: false,
        aroundSize: 3,
        onPreset: null,
        onChange: null
    };
    var ALGORITHMS = [
        { value: "random", label: "Random" },
        { value: "picker-vertical", label: "Vertical" },
        { value: "picker-horizontal", label: "Horizontal" }
    ];
    var AROUND_SIZES = [
        { value: "3", label: "3" },
        { value: "5", label: "5" },
        { value: "7", label: "7" }
    ];
    var SETUPS = {
        "random-lines-crazy": {
            active: true,
            algorithm: "picker-horizontal",
            jump: false,
            loop: true
        }
    };

    function ToolsCrazyOptionsComponent(options) {
        var config = extend(extend({}, DEFAULTS), options || {});
        var container = getContainer(config.containerId);
        var element = document.createElement("fieldset");
        var legend = document.createElement("legend");
        var grid = document.createElement("div");
        var toggleButton = document.createElement("button");
        var presetButton = document.createElement("button");
        var algorithmStack = document.createElement("div");
        var optionStack = document.createElement("div");
        var aroundStack = document.createElement("div");
        var aroundSizeRow = document.createElement("div");
        var algorithmInputs = {};
        var aroundSizeInputs = {};
        var jumpInput = createCheckbox(optionStack, "Jump");
        var loopInput = createCheckbox(optionStack, "Loop");
        var aroundInput = createCheckbox(aroundStack, "Crazy Arroud");
        var componentId = config.id || ("tools-crazy-options-" + Date.now());
        var setupResetOptions = null;
        var activeSetup = null;
        var component;

        container.classList.add("tools-crazy-options-container");
        element.id = componentId;
        element.className = "tools-crazy-options";
        legend.textContent = "Crazy";
        grid.className = "tools-crazy-options-grid";
        toggleButton.type = "button";
        toggleButton.className = "tools-crazy-options-toggle";
        toggleButton.textContent = "Rainbow Crazy Mode";
        presetButton.type = "button";
        presetButton.className = "tools-crazy-options-preset";
        presetButton.textContent = "Preset";
        algorithmStack.className = "tools-crazy-options-stack";
        optionStack.className = "tools-crazy-options-stack";
        aroundStack.className = "tools-crazy-options-stack";
        aroundSizeRow.className = "tools-crazy-options-row";
        buildRadios(algorithmStack, algorithmInputs, componentId + "-algorithm", ALGORITHMS);
        buildRadios(aroundSizeRow, aroundSizeInputs, componentId + "-around-size", AROUND_SIZES);

        grid.appendChild(toggleButton);
        grid.appendChild(algorithmStack);
        grid.appendChild(optionStack);
        grid.appendChild(aroundStack);
        optionStack.appendChild(presetButton);
        aroundStack.appendChild(aroundSizeRow);
        element.appendChild(legend);
        element.appendChild(grid);
        container.appendChild(element);

        component = {
            id: componentId,
            element: element,
            show: function() {
                setVisible(element, true);
            },
            hide: function() {
                setVisible(element, false);
            },
            setVisible: function(visible) {
                setVisible(element, visible);
            },
            isVisible: function() {
                return element.style.display !== "none";
            },
            setOptions: function(nextOptions) {
                setOptions(nextOptions);
            },
            selectCrazyPreset: function() {
                return selectCrazyPreset();
            },
            applySetup: function(setup) {
                return applySetup(setup);
            },
            resetSetup: function() {
                return resetSetup();
            },
            getActiveSetup: function() {
                return activeSetup;
            },
            getOptions: function() {
                return readOptions();
            }
        };

        setOptions(config);
        component.setVisible(!!config.visible);

        toggleButton.addEventListener("click", function() {
            setOptions({
                active: !readOptions().active
            });
            notifyChange();
        });
        presetButton.addEventListener("click", function() {
            selectCrazyPreset();
        });
        bindRadios(algorithmInputs, function() {
            syncDependentInputs();
            notifyChange();
        });
        bindRadios(aroundSizeInputs, notifyChange);
        jumpInput.addEventListener("change", notifyChange);
        loopInput.addEventListener("change", notifyChange);
        aroundInput.addEventListener("change", function() {
            syncDependentInputs();
            notifyChange();
        });

        return component;

        function setOptions(nextOptions) {
            var current = readOptions();
            var safe = nextOptions || {};
            var algorithm = normalizeValue(
                Object.prototype.hasOwnProperty.call(safe, "algorithm") ? safe.algorithm : current.algorithm,
                ALGORITHMS,
                DEFAULTS.algorithm
            );
            var aroundSize = normalizeValue(
                String(
                    Object.prototype.hasOwnProperty.call(safe, "aroundSize") ? safe.aroundSize : current.aroundSize
                ),
                AROUND_SIZES,
                String(DEFAULTS.aroundSize)
            );

            toggleButton.classList.toggle(
                "tools-crazy-options-toggle-on",
                Object.prototype.hasOwnProperty.call(safe, "active") ? !!safe.active : current.active
            );
            toggleButton.setAttribute(
                "aria-pressed",
                toggleButton.classList.contains("tools-crazy-options-toggle-on") ? "true" : "false"
            );
            toggleButton.title = "Rainbow Crazy Mode: " +
                (toggleButton.classList.contains("tools-crazy-options-toggle-on") ? "ON" : "OFF");
            algorithmInputs[algorithm].checked = true;
            aroundSizeInputs[aroundSize].checked = true;
            jumpInput.checked = Object.prototype.hasOwnProperty.call(safe, "jump") ? !!safe.jump : current.jump;
            loopInput.checked = Object.prototype.hasOwnProperty.call(safe, "loop") ? !!safe.loop : current.loop;
            aroundInput.checked = Object.prototype.hasOwnProperty.call(safe, "around") ? !!safe.around : current.around;
            syncDependentInputs();
        }

        function readOptions() {
            return {
                active: toggleButton.classList.contains("tools-crazy-options-toggle-on"),
                algorithm: readRadioValue(algorithmInputs, DEFAULTS.algorithm),
                jump: !!jumpInput.checked,
                loop: !!loopInput.checked,
                around: !!aroundInput.checked,
                aroundSize: parseInt(readRadioValue(aroundSizeInputs, String(DEFAULTS.aroundSize)), 10)
            };
        }

        function syncDependentInputs() {
            var disabled = readRadioValue(algorithmInputs, DEFAULTS.algorithm) === "random";

            jumpInput.disabled = disabled;
            loopInput.disabled = disabled;
            Object.keys(aroundSizeInputs).forEach(function(key) {
                aroundSizeInputs[key].disabled = !aroundInput.checked;
            });
        }

        function notifyChange() {
            var value = readOptions();
            var event;

            if (typeof config.onChange === "function") {
                config.onChange(value, component);
            }

            if (typeof global.CustomEvent === "function") {
                event = new global.CustomEvent("tools-crazy-options-change", {
                    detail: value
                });
            } else {
                event = document.createEvent("CustomEvent");
                event.initCustomEvent("tools-crazy-options-change", false, false, value);
            }
            global.dispatchEvent(event);
        }

        function selectCrazyPreset() {
            applySetup("random-lines-crazy");

            if (typeof config.onPreset === "function") {
                config.onPreset(readOptions(), component);
            }

            return readOptions();
        }

        function applySetup(setup) {
            var resolved = resolveSetup(setup);
            var current;

            if (!resolved) {
                return readOptions();
            }

            current = readOptions();
            resolved = extend({}, resolved);

            if (setup === "random-lines-crazy" &&
                    (current.algorithm === "picker-vertical" || current.algorithm === "picker-horizontal")) {
                resolved.algorithm = current.algorithm;
                resolved.jump = current.jump;
                resolved.loop = current.loop;
            }

            if (!setupResetOptions) {
                setupResetOptions = current;
            }

            activeSetup = typeof setup === "string" ? setup : null;
            setOptions(resolved);
            notifyChange();
            return readOptions();
        }

        function resetSetup() {
            if (!setupResetOptions) {
                return readOptions();
            }

            setOptions(setupResetOptions);
            setupResetOptions = null;
            activeSetup = null;
            notifyChange();
            return readOptions();
        }
    }

    function resolveSetup(setup) {
        if (typeof setup === "string") {
            return SETUPS[setup] || null;
        }

        if (setup && typeof setup === "object") {
            return setup;
        }

        return null;
    }

    function buildRadios(container, inputs, groupName, items) {
        items.forEach(function(item) {
            var label = document.createElement("label");
            var input = document.createElement("input");

            input.type = "radio";
            input.name = groupName;
            input.value = item.value;
            label.appendChild(input);
            label.appendChild(document.createTextNode(item.label));
            container.appendChild(label);
            inputs[item.value] = input;
        });
    }

    function createCheckbox(container, text) {
        var label = document.createElement("label");
        var input = document.createElement("input");

        input.type = "checkbox";
        label.appendChild(input);
        label.appendChild(document.createTextNode(text));
        container.appendChild(label);
        return input;
    }

    function bindRadios(inputs, onChange) {
        Object.keys(inputs).forEach(function(key) {
            inputs[key].addEventListener("change", function() {
                if (inputs[key].checked) {
                    onChange();
                }
            });
        });
    }

    function readRadioValue(inputs, fallback) {
        var selected = fallback;

        Object.keys(inputs).some(function(key) {
            if (inputs[key].checked) {
                selected = key;
                return true;
            }
            return false;
        });
        return selected;
    }

    function normalizeValue(value, items, fallback) {
        var valid = items.some(function(item) {
            return item.value === value;
        });

        return valid ? value : fallback;
    }

    function setVisible(element, visible) {
        element.style.display = visible ? "flex" : "none";
    }

    function getContainer(containerId) {
        var container = document.getElementById(containerId);

        if (!container) {
            throw new Error("ToolsCrazyOptions container not found: " + containerId);
        }
        return container;
    }

    function extend(target, source) {
        Object.keys(source).forEach(function(key) {
            target[key] = source[key];
        });
        return target;
    }

    global.ToolsCrazyOptionsComponent = ToolsCrazyOptionsComponent;
    global.toolsCrazyOptions = ToolsCrazyOptionsComponent;

}(window));
