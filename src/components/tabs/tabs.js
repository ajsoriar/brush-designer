import arrowIconUrl from "./arrow.svg";

(function(global) {

    "use strict";

    var DEFAULTS = {
        id: null,
        containerId: null,
        tabs: [],
        activeTabId: null,
        onTabChange: null
    };

    function Tabs(options) {
        var config = extend(extend({}, DEFAULTS), options || {});
        var container = getContainer(config.containerId);
        var element = document.createElement("div");
        var headerRow = document.createElement("div");
        var leftArrow = createScrollArrow("left");
        var rightArrow = createScrollArrow("right");
        var header = document.createElement("div");
        var body = document.createElement("div");
        var componentId = config.id || ("tabs-" + Date.now());
        var tabButtons = {};
        var tabPanels = {};
        var component;
        var resizeObserver;
        var handleWindowResize;
        var handleHeaderScroll;

        element.id = componentId;
        element.className = "tabs";
        headerRow.className = "tabs-header-row";
        header.className = "tabs-header";
        body.className = "tabs-body";

        function addTabElements(tab) {
            var button = document.createElement("button");
            var panel = document.createElement("div");

            if (!tab || !tab.id || tabButtons[tab.id]) {
                return null;
            }

            button.type = "button";
            button.className = "tabs-tab";
            button.textContent = tab.label || tab.id || "";
            button.addEventListener("click", function() {
                component.setActiveTab(tab.id);
                centerTabInHeader(header, button);
            });

            panel.className = "tabs-panel";
            renderTabContent(panel, tab);

            header.appendChild(button);
            body.appendChild(panel);

            tabButtons[tab.id] = button;
            tabPanels[tab.id] = panel;

            return panel;
        }

        config.tabs.forEach(addTabElements);

        handleHeaderScroll = function() {
            updateScrollArrows(header, leftArrow, rightArrow);
        };

        leftArrow.addEventListener("click", function() {
            scrollHeaderBy(header, -1);
        });
        rightArrow.addEventListener("click", function() {
            scrollHeaderBy(header, 1);
        });
        header.addEventListener("scroll", handleHeaderScroll);

        headerRow.appendChild(leftArrow);
        headerRow.appendChild(header);
        headerRow.appendChild(rightArrow);

        element.appendChild(headerRow);
        element.appendChild(body);

        component = {
            id: componentId,
            element: element,
            headerElement: header,
            bodyElement: body,
            activeTabId: null,
            getActiveTab: function() {
                return component.activeTabId;
            },
            setActiveTab: function(tabId) {
                setActiveTab(component, config, tabButtons, tabPanels, tabId);
            },
            addTab: function(tab, activate) {
                var panel = addTabElements(tab);

                if (!panel) {
                    return null;
                }

                config.tabs.push(tab);
                updateScrollArrows(header, leftArrow, rightArrow);
                if (activate !== false) {
                    component.setActiveTab(tab.id);
                    centerTabInHeader(header, tabButtons[tab.id]);
                }

                return panel;
            },
            removeTab: function(tabId) {
                var tabIndex = config.tabs.findIndex(function(tab) {
                    return tab.id === tabId;
                });
                var nextTab;

                if (tabIndex < 0 || !tabButtons[tabId]) {
                    return component.activeTabId;
                }

                tabButtons[tabId].parentNode.removeChild(tabButtons[tabId]);
                tabPanels[tabId].parentNode.removeChild(tabPanels[tabId]);
                delete tabButtons[tabId];
                delete tabPanels[tabId];
                config.tabs.splice(tabIndex, 1);

                if (component.activeTabId === tabId) {
                    nextTab = config.tabs[tabIndex] || config.tabs[tabIndex - 1] || null;
                    component.activeTabId = null;
                    if (nextTab) {
                        component.setActiveTab(nextTab.id);
                    }
                }

                updateScrollArrows(header, leftArrow, rightArrow);
                return component.activeTabId;
            },
            getTabCount: function() {
                return config.tabs.length;
            },
            destroy: function() {
                header.removeEventListener("scroll", handleHeaderScroll);
                if (resizeObserver) {
                    resizeObserver.disconnect();
                } else if (handleWindowResize) {
                    global.removeEventListener("resize", handleWindowResize);
                }
                if (element.parentNode) {
                    element.parentNode.removeChild(element);
                }
            }
        };

        setActiveTab(
            component,
            config,
            tabButtons,
            tabPanels,
            config.activeTabId || (config.tabs[0] && config.tabs[0].id),
            true
        );

        container.innerHTML = "";
        container.appendChild(element);

        if (global.ResizeObserver) {
            resizeObserver = new global.ResizeObserver(function() {
                updateScrollArrows(header, leftArrow, rightArrow);
            });
            resizeObserver.observe(headerRow);
        } else {
            handleWindowResize = function() {
                updateScrollArrows(header, leftArrow, rightArrow);
            };
            global.addEventListener("resize", handleWindowResize);
        }

        updateScrollArrows(header, leftArrow, rightArrow);

        return component;
    }

    function createScrollArrow(direction) {
        var button = document.createElement("button");
        var icon = document.createElement("img");

        button.type = "button";
        button.className = "tabs-scroll-arrow tabs-scroll-arrow-" + direction;
        button.setAttribute("aria-label", direction === "left" ? "Scroll tabs left" : "Scroll tabs right");

        icon.className = "tabs-scroll-arrow-icon";
        icon.src = arrowIconUrl;
        icon.alt = "";

        button.appendChild(icon);
        return button;
    }

    function scrollHeaderBy(header, direction) {
        var step = Math.max(80, Math.round(header.clientWidth * 0.7));
        var maxScrollLeft = header.scrollWidth - header.clientWidth;
        var targetLeft = Math.max(0, Math.min(maxScrollLeft, header.scrollLeft + step * direction));

        animateHeaderScroll(header, targetLeft);
    }

    function animateHeaderScroll(header, targetLeft) {
        var startLeft = header.scrollLeft;
        var distance = targetLeft - startLeft;
        var duration = 220;
        var startTime = null;

        if (header._tabsScrollAnimationId) {
            global.cancelAnimationFrame(header._tabsScrollAnimationId);
        }

        function step(timestamp) {
            var progress;

            if (startTime === null) {
                startTime = timestamp;
            }

            progress = Math.min(1, (timestamp - startTime) / duration);
            header.scrollLeft = startLeft + distance * easeOutQuad(progress);

            if (progress < 1) {
                header._tabsScrollAnimationId = global.requestAnimationFrame(step);
            } else {
                header._tabsScrollAnimationId = null;
            }
        }

        header._tabsScrollAnimationId = global.requestAnimationFrame(step);
    }

    function easeOutQuad(progress) {
        return progress * (2 - progress);
    }

    function centerTabInHeader(header, button) {
        var maxScrollLeft = header.scrollWidth - header.clientWidth;
        var buttonCenter;
        var targetLeft;

        if (maxScrollLeft <= 0) {
            return;
        }

        buttonCenter = button.offsetLeft + button.offsetWidth / 2;
        targetLeft = Math.max(0, Math.min(maxScrollLeft, buttonCenter - header.clientWidth / 2));

        animateHeaderScroll(header, targetLeft);
    }

    function updateScrollArrows(header, leftArrow, rightArrow) {
        var hasOverflow = header.scrollWidth > header.clientWidth + 1;

        leftArrow.hidden = !hasOverflow;
        rightArrow.hidden = !hasOverflow;

        if (!hasOverflow) {
            return;
        }

        leftArrow.disabled = header.scrollLeft <= 0;
        rightArrow.disabled = header.scrollLeft + header.clientWidth >= header.scrollWidth - 1;
    }

    function renderTabContent(panel, tab) {
        if (typeof tab.render === "function") {
            tab.render(panel, tab);
            return;
        }

        if (tab.content instanceof Node) {
            panel.appendChild(tab.content);
            return;
        }

        panel.textContent = tab.content || "";
    }

    function setActiveTab(component, config, tabButtons, tabPanels, tabId, skipCallback) {
        if (!tabButtons[tabId]) {
            return;
        }

        Object.keys(tabButtons).forEach(function(id) {
            var isActive = id === tabId;

            tabButtons[id].classList.toggle("is-active", isActive);
            tabPanels[id].classList.toggle("is-active", isActive);
        });

        component.activeTabId = tabId;

        if (!skipCallback && typeof config.onTabChange === "function") {
            config.onTabChange(tabId, component);
        }
    }

    function getContainer(containerId) {
        var container = document.getElementById(containerId);

        if (!container) {
            throw new Error("Tabs container not found: " + containerId);
        }

        return container;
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

    global.Tabs = Tabs;
    global.tabs = Tabs;

}(window));
