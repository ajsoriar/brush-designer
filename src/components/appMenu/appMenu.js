(function(global) {

    "use strict";

    var defaultMenuConfig = {
        menus: [
            {
                label: "File",
                items: [
                    { label: "New...", action: "newDocument" },
                    { label: "New Document...", action: "newDocument2" },
                    { label: "Quick New (800x600)", action: "createPaintBoard" },
                    { label: "Open", action: "openImage" },
                    { label: "Open Project", action: "openProject" },
                    { type: "separator" },
                    { label: "Save", action: "saveImage" },
                    { label: "Download Flatten Image", action: "downloadFlattenImage" },
                    { label: "Save As...", action: "saveImageAs" },
                    { label: "Save as PDF", action: "saveAsPdf" },
                    { label: "Save as a project", action: "saveAsProject" }
                ]
            },
            {
                label: "Edit",
                items: [
                    { label: "Copy", action: "copyToClipboard" },
                    { label: "Copy Merged", action: "copyMergedToClipboard" },
                    { label: "Paste", action: "pasteFromClipboard" },
                    { label: "Paste as New Layer", action: "pasteAsNewLayer" },
                    { label: "Multi Paste", action: "openMultiPaste" },
                    { label: "Fill", action: "openFillBigColorPicker" },
                    { label: "Transform", action: "transformLayer" },
                    { type: "separator" },
                    { label: "Clear", action: "clearSelectionContent", enabled: false },
                    { label: "Clear Board", action: "clearBoard" }
                ]
            },
            {
                label: "Image",
                items: [
                    { label: "Image Size", action: "openResizeImage" },
                    { label: "Brightness/Contrast...", action: "openBrightnessContrast" },
                    { label: "Crop", action: "cropToSelection", enabled: false }
                ]
            },
            {
                label: "Layer",
                items: [
                    { label: "Add", action: "addLayer" },
                    { label: "Duplicate", action: "duplicateLayer" },
                    { label: "Delete", action: "deleteLayer" },
                    { type: "separator" },
                    { label: "Merge Selected Layers", action: "mergeSelectedLayers" },
                    { label: "Merge Visible", action: "mergeVisibleLayers" },
                    { label: "Flatten Image", action: "flattenImage" }
                ]
            },
            {
                label: "Select",
                items: [
                    { label: "All", action: "selectAll" },
                    { label: "Unselect", action: "unselect", enabled: false },
                    { type: "separator" },
                    { label: "Fill Selection", action: "fillSelectionWithFrontColor", enabled: false },
                    { label: "Reverse Selection", action: "reverseSelection", enabled: false },
                    { label: "Add Selection as a New Asset in Images Picker", action: "useSelectionAsNewImagePickerAsset", enabled: false }
                ]
            },
            {
                label: "Filters",
                items: [
                    { label: "Desaturate", action: "filterDesaturate" },
                    { label: "Invert Colors", action: "filterInvertColors" },
                    { label: "Blur", action: "filterBlur" },
                    { type: "separator" },
                    { label: "Sepia", action: "filterSepia" },
                    { label: "Solarize", action: "filterSolarize" },
                    { label: "Posterize", action: "filterPosterize" },
                    { label: "Emboss", action: "filterEmboss" },
                    { label: "Edge Detect", action: "filterEdgeDetect" },
                    { label: "Sharpen", action: "filterSharpen" },
                    { label: "Grayscale (Avg)", action: "filterGrayscaleAvg" },
                    { label: "Auto Contrast", action: "filterAutoContrast" },
                    { label: "Remove Alpha", action: "filterRemoveAlpha" }
                ]
            },
            {
                label: "Design",
                items: [
                    { label: "Brush Designer", action: "openBrushDesigner" },
                    { label: "Brush Designer 2", action: "openBrushDesigner2" },
                    { label: "Lines Designer", action: "openLinesDesigner" },
                    { label: "Star Generator", action: "openStarGenerator" },
                    { label: "Eyes", action: "openEyes", eyeBackground: "red" }
                ]
            },
            {
                label: "Window",
                items: [
                    { label: "Paint Tools", action: "openPaintTools" },
                    { label: "Layers", action: "openLayers" },
                    { type: "separator" },
                    { label: "Color Picker", action: "openColorPicker" },
                    { label: "Big Color Picker", action: "openBigColorPicker" },
                    { label: "The Global Goals", action: "openGlobalGoalsPicker" },
                    { label: "Random Lines", action: "openRandomLinesDesigner" },
                    { label: "Eyes", action: "openEyes" },
                    { label: "Images Picker", action: "openImagesPicker" },
                    { label: "Harmonograph", action: "openHarmonograph" },
                    { type: "separator" },
                    { label: "Line Width", action: "openLineWidthPicker" },
                    { label: "Brush Width", action: "openBrushWidthPicker" }
                ]
            },
            {
                label: "Layouts",
                align: "right",
                items: [
                    { label: "Download Layout", action: "downloadLayout" },
                    { label: "Open Layout", action: "openLayout" },
                    { type: "separator" }
                ]
            },
            {
                label: "Help",
                align: "right",
                items: [
                    { label: "About", action: "showAbout" }
                ]
            }
        ]
    };

    function AppMenu(options) {
        var config = options || {};
        var definition = config.definition || defaultMenuConfig;
        var actions = config.actions || {};
        var container = getContainer(config.containerId);
        var element = document.createElement("nav");
        var itemButtons = {};
        var menuButtons = [];
        var openMenuIndex = -1;
        var documentPointerDown;
        var component;

        element.id = config.id || ("app-menu-" + Date.now());
        element.className = "app-menu";
        element.setAttribute("aria-label", config.ariaLabel || "Application menu");

        (definition.menus || []).forEach(function(menu, menuIndex) {
            element.appendChild(createMenu(menu, menuIndex));
        });
        container.appendChild(element);

        component = {
            id: element.id,
            element: element,
            close: closeMenus,
            setItemEnabled: function(action, enabled) {
                (itemButtons[action] || []).forEach(function(button) {
                    button.disabled = !enabled;
                    button.setAttribute("aria-disabled", enabled ? "false" : "true");
                });
            },
            destroy: function() {
                document.removeEventListener("pointerdown", documentPointerDown, true);
                if (element.parentNode) {
                    element.parentNode.removeChild(element);
                }
            }
        };

        documentPointerDown = function(event) {
            if (!element.contains(event.target)) {
                closeMenus();
            }
        };
        document.addEventListener("pointerdown", documentPointerDown, true);
        element.addEventListener("keydown", handleKeyDown);
        return component;

        function createMenu(menu, menuIndex) {
            var wrapper = document.createElement("div");
            var trigger = document.createElement("button");
            var popup = document.createElement("div");

            wrapper.className = "app-menu-group";
            if (menu.align === "right") {
                wrapper.classList.add("app-menu-group-right");
            }
            trigger.type = "button";
            trigger.className = "app-menu-trigger";
            trigger.textContent = menu.label;
            trigger.setAttribute("aria-haspopup", "menu");
            trigger.setAttribute("aria-expanded", "false");
            popup.className = "app-menu-popup";
            popup.setAttribute("role", "menu");

            (menu.items || []).forEach(function(item) {
                popup.appendChild(createItem(item));
            });

            trigger.addEventListener("click", function() {
                toggleMenu(menuIndex);
            });
            trigger.addEventListener("pointerenter", function() {
                if (openMenuIndex >= 0 && openMenuIndex !== menuIndex) {
                    openMenu(menuIndex);
                }
            });
            wrapper.appendChild(trigger);
            wrapper.appendChild(popup);
            menuButtons.push({
                wrapper: wrapper,
                trigger: trigger,
                popup: popup
            });
            return wrapper;
        }

        function createItem(item) {
            var separator;
            var button;

            if (item.type === "separator") {
                separator = document.createElement("div");
                separator.className = "app-menu-separator";
                separator.setAttribute("role", "separator");
                return separator;
            }

            button = document.createElement("button");
            button.type = "button";
            button.className = "app-menu-item";
            button.textContent = item.label;
            button.setAttribute("role", "menuitem");
            button.disabled = item.enabled === false;
            button.setAttribute("aria-disabled", button.disabled ? "true" : "false");
            if (item.action) {
                itemButtons[item.action] = itemButtons[item.action] || [];
                itemButtons[item.action].push(button);
            }
            button.addEventListener("click", function() {
                var action = actions[item.action];

                if (button.disabled) {
                    return;
                }
                closeMenus();
                if (typeof action === "function") {
                    action(item);
                }
            });
            return button;
        }

        function toggleMenu(menuIndex) {
            if (openMenuIndex === menuIndex) {
                closeMenus();
                return;
            }
            openMenu(menuIndex);
        }

        function openMenu(menuIndex) {
            closeMenus();
            openMenuIndex = menuIndex;
            menuButtons[menuIndex].wrapper.classList.add("app-menu-group-open");
            menuButtons[menuIndex].trigger.setAttribute("aria-expanded", "true");
        }

        function closeMenus() {
            menuButtons.forEach(function(menu) {
                menu.wrapper.classList.remove("app-menu-group-open");
                menu.trigger.setAttribute("aria-expanded", "false");
            });
            openMenuIndex = -1;
        }

        function handleKeyDown(event) {
            var direction;
            var nextIndex;
            var items;
            var currentItemIndex;

            if (event.key === "Escape") {
                closeMenus();
                return;
            }
            if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                direction = event.key === "ArrowRight" ? 1 : -1;
                nextIndex = openMenuIndex < 0 ? 0 :
                    (openMenuIndex + direction + menuButtons.length) % menuButtons.length;
                event.preventDefault();
                openMenu(nextIndex);
                menuButtons[nextIndex].trigger.focus();
                return;
            }
            if (event.key === "ArrowDown" && openMenuIndex >= 0) {
                items = getEnabledItems(menuButtons[openMenuIndex].popup);
                if (items.length) {
                    event.preventDefault();
                    items[0].focus();
                }
                return;
            }
            if ((event.key === "ArrowDown" || event.key === "ArrowUp") &&
                event.target.classList.contains("app-menu-item")) {
                items = getEnabledItems(event.target.parentNode);
                currentItemIndex = items.indexOf(event.target);
                direction = event.key === "ArrowDown" ? 1 : -1;
                event.preventDefault();
                items[(currentItemIndex + direction + items.length) % items.length].focus();
            }
        }
    }

    function getEnabledItems(popup) {
        return Array.prototype.filter.call(
            popup.querySelectorAll(".app-menu-item"),
            function(button) {
                return !button.disabled;
            }
        );
    }

    function getContainer(containerId) {
        var container = document.getElementById(containerId);

        if (!container) {
            throw new Error("AppMenu container not found: " + containerId);
        }
        return container;
    }

    global.AppMenu = AppMenu;
    global.appMenu = AppMenu;
    global.AppMenuDefaultConfig = defaultMenuConfig;

}(window));
