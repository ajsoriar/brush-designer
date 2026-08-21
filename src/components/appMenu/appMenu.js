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
                    { label: "Crazy Color Picker", action: "openColorPicker" },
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

    var openVerticalMenus = [];

    function closeOtherVerticalMenus(exceptInstance) {
        openVerticalMenus.slice().forEach(function(instance) {
            if (instance !== exceptInstance) {
                instance.close();
            }
        });
    }

    function AppMenu(options) {
        var config = options || {};
        var definition = config.definition || defaultMenuConfig;
        var actions = config.actions || {};
        var container = getContainer(config.containerId);
        var menuVariant = config.variant === "context" ? "context" : "menubar";
        var itemButtons = {};

        return menuVariant === "context" ? buildContextMenu() : buildMenuBar();

        function applyItemColorTheme(element) {
            if (config.itemHoverBackground) {
                element.style.setProperty("--app-menu-hover-bg", config.itemHoverBackground);
            }
            if (config.itemHoverTextColor) {
                element.style.setProperty("--app-menu-hover-color", config.itemHoverTextColor);
            }
            if (config.itemSelectedBackground) {
                element.style.setProperty("--app-menu-selected-bg", config.itemSelectedBackground);
            }
            if (config.itemSelectedTextColor) {
                element.style.setProperty("--app-menu-selected-color", config.itemSelectedTextColor);
            }
        }

        function createItem(item, onSelect) {
            var separator;
            var button;
            var labelSpan;
            var shortcutSpan;

            if (item.type === "separator") {
                separator = document.createElement("div");
                separator.className = "app-menu-separator";
                separator.setAttribute("role", "separator");
                return separator;
            }

            button = document.createElement("button");
            button.type = "button";
            button.className = "app-menu-item";
            button.setAttribute("role", "menuitem");
            button.disabled = item.enabled === false;
            button.setAttribute("aria-disabled", button.disabled ? "true" : "false");

            labelSpan = document.createElement("span");
            labelSpan.className = "app-menu-item-label";
            labelSpan.textContent = item.label;
            button.appendChild(labelSpan);

            if (item.shortcutLabel) {
                shortcutSpan = document.createElement("span");
                shortcutSpan.className = "app-menu-item-shortcut";
                shortcutSpan.textContent = item.shortcutLabel;
                button.appendChild(shortcutSpan);
            }
            if (item.ariaKeyShortcut) {
                button.setAttribute("aria-keyshortcuts", item.ariaKeyShortcut);
            }

            if (item.action) {
                itemButtons[item.action] = itemButtons[item.action] || [];
                itemButtons[item.action].push(button);
            }
            button.addEventListener("click", function() {
                var action = actions[item.action];

                if (button.disabled) {
                    return;
                }
                onSelect();
                if (typeof action === "function") {
                    action(item);
                }
            });
            return button;
        }

        function setItemEnabled(action, enabled) {
            (itemButtons[action] || []).forEach(function(button) {
                button.disabled = !enabled;
                button.setAttribute("aria-disabled", enabled ? "false" : "true");
            });
        }

        function executeAction(action) {
            if (typeof actions[action] === "function") {
                return actions[action]();
            }

            return undefined;
        }

        function flattenMenuGroups(def) {
            var flatItems = [];

            if (Array.isArray(def.items)) {
                return def.items;
            }

            (def.menus || []).forEach(function(menu) {
                var menuItems = menu.items || [];

                if (menuItems.length && flatItems.length) {
                    flatItems.push({ type: "separator" });
                }
                menuItems.forEach(function(item) {
                    flatItems.push(item);
                });
            });
            return flatItems;
        }

        function buildMenuBar() {
            var element = document.createElement("nav");
            var menuButtons = [];
            var openMenuIndex = -1;
            var documentPointerDown;
            var component;

            element.id = config.id || ("app-menu-" + Date.now());
            element.className = "app-menu";
            element.setAttribute("aria-label", config.ariaLabel || "Application menu");
            applyItemColorTheme(element);

            (definition.menus || []).forEach(function(menu, menuIndex) {
                element.appendChild(createMenu(menu, menuIndex));
            });
            container.appendChild(element);

            component = {
                id: element.id,
                element: element,
                close: closeMenus,
                setItemEnabled: setItemEnabled,
                executeAction: executeAction,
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
                    popup.appendChild(createItem(item, closeMenus));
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
                    event.preventDefault();
                    event.stopPropagation();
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

        function buildContextMenu() {
            var element = document.createElement("div");
            var items = flattenMenuGroups(definition);
            var contextMenuTarget = config.contextMenuTarget ? document.getElementById(config.contextMenuTarget) : null;
            var isOpen = false;
            var previouslyFocusedElement = null;
            var documentPointerDown;
            var handleViewportChange;
            var handleContextMenu;
            var component;

            element.id = config.id || ("app-menu-" + Date.now());
            element.className = "app-menu-popup app-menu-vertical";
            element.setAttribute("role", "menu");
            element.setAttribute("aria-label", config.ariaLabel || "Context menu");
            applyItemColorTheme(element);

            items.forEach(function(item) {
                element.appendChild(createItem(item, close));
            });
            // Appended to <body> (not containerId) so position:fixed keeps working
            // even if containerId sits under an ancestor with transform/filter.
            document.body.appendChild(element);

            documentPointerDown = function(event) {
                if (isOpen && !element.contains(event.target)) {
                    close();
                }
            };
            document.addEventListener("pointerdown", documentPointerDown, true);
            handleViewportChange = function() {
                if (isOpen) {
                    close(false);
                }
            };
            document.addEventListener("wheel", handleViewportChange, true);
            document.addEventListener("scroll", handleViewportChange, true);
            element.addEventListener("keydown", handleKeyDown);

            if (contextMenuTarget) {
                handleContextMenu = function(event) {
                    event.preventDefault();
                    open(event.clientX, event.clientY);
                };
                contextMenuTarget.addEventListener("contextmenu", handleContextMenu);
            }

            component = {
                id: element.id,
                element: element,
                open: open,
                close: close,
                setItemEnabled: setItemEnabled,
                executeAction: executeAction,
                destroy: function() {
                    close();
                    document.removeEventListener("pointerdown", documentPointerDown, true);
                    document.removeEventListener("wheel", handleViewportChange, true);
                    document.removeEventListener("scroll", handleViewportChange, true);
                    if (contextMenuTarget && handleContextMenu) {
                        contextMenuTarget.removeEventListener("contextmenu", handleContextMenu);
                    }
                    if (element.parentNode) {
                        element.parentNode.removeChild(element);
                    }
                }
            };
            return component;

            function open(x, y) {
                var rect;
                var left = x;
                var top = y;

                closeOtherVerticalMenus(component);

                previouslyFocusedElement = document.activeElement;
                isOpen = true;
                element.classList.add("is-open");
                if (openVerticalMenus.indexOf(component) < 0) {
                    openVerticalMenus.push(component);
                }
                element.style.left = left + "px";
                element.style.top = top + "px";

                rect = element.getBoundingClientRect();
                left = Math.max(0, Math.min(left, window.innerWidth - rect.width));
                top = Math.max(0, Math.min(top, window.innerHeight - rect.height));
                element.style.left = left + "px";
                element.style.top = top + "px";

                if (config.focusOnOpen !== false) {
                    focusFirstEnabledItem();
                }
            }

            function close(restoreFocus) {
                var openIndex = openVerticalMenus.indexOf(component);

                if (!isOpen) {
                    return;
                }

                isOpen = false;
                element.classList.remove("is-open");
                if (openIndex >= 0) {
                    openVerticalMenus.splice(openIndex, 1);
                }

                if (restoreFocus !== false && previouslyFocusedElement &&
                    typeof previouslyFocusedElement.focus === "function") {
                    previouslyFocusedElement.focus();
                }
                previouslyFocusedElement = null;
            }

            function focusFirstEnabledItem() {
                var enabledItems = getEnabledItems(element);

                if (enabledItems.length) {
                    enabledItems[0].focus();
                }
            }

            function handleKeyDown(event) {
                var items;
                var currentItemIndex;
                var direction;

                if (event.key === "Escape") {
                    event.preventDefault();
                    event.stopPropagation();
                    close();
                    return;
                }
                if ((event.key === "ArrowDown" || event.key === "ArrowUp") &&
                    event.target.classList.contains("app-menu-item")) {
                    items = getEnabledItems(element);
                    currentItemIndex = items.indexOf(event.target);
                    direction = event.key === "ArrowDown" ? 1 : -1;
                    event.preventDefault();
                    items[(currentItemIndex + direction + items.length) % items.length].focus();
                }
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
