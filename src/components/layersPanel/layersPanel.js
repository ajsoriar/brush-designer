(function(global) {

    "use strict";

    // Mirrors PaintBoardLayersManager's constants (src/components/paintBoard/layersManager.js).
    // The panel is a self-contained UI view (see the module comment in
    // layersManager.js) so it keeps its own copy of this tiny vocabulary and
    // its own tree helpers below instead of importing the board module.
    var LAYER_TYPE_PAINT = "paint";
    var LAYER_TYPE_FOLDER = "folder";

    function isFolderNode(layer) {
        return !!layer && layer.layerType === LAYER_TYPE_FOLDER;
    }

    function getNodeParentId(layer) {
        return (layer && layer.parentId) || null;
    }

    // Direct children of parentId (null for root), top-first - the same
    // order renderLayers has always used for the flat list.
    function getChildNodes(layers, parentId) {
        var normalizedParentId = parentId || null;

        return layers.filter(function(layer) {
            return getNodeParentId(layer) === normalizedParentId;
        }).sort(function(a, b) {
            return getOrderFromBottom(b) - getOrderFromBottom(a);
        });
    }

    // True when reparenting nodeId under candidateParentId would create a
    // cycle: candidateParentId is nodeId itself, or already lives inside
    // nodeId's own subtree. Mirrors layersManager.js's isSelfOrDescendant -
    // duplicated rather than imported, per this module's existing pattern of
    // keeping its own copy of the tiny hierarchy vocabulary it needs.
    function isSelfOrDescendantLocal(layers, nodeId, candidateParentId) {
        var current;
        var parentId;
        var seen = {};

        if (!candidateParentId) {
            return false;
        }
        if (candidateParentId === nodeId) {
            return true;
        }

        current = getLayerById(layers, candidateParentId);
        while (current && !seen[current.id]) {
            seen[current.id] = true;
            parentId = getNodeParentId(current);
            if (parentId === nodeId) {
                return true;
            }
            current = parentId ? getLayerById(layers, parentId) : null;
        }

        return false;
    }

    // Layers arriving from the board only carry per-node `active`/`selected`
    // booleans, not a separate "focused node" id (only paint layers ever get
    // `active`). When the whole selection is exactly one folder, that folder
    // is unambiguously the focused row; otherwise fall back to whichever
    // paint layer the existing active/selected inference already found.
    function deriveActiveNodeId(layers, fallbackActiveLayerId) {
        var selected = layers.filter(function(layer) {
            return layer.selected;
        });

        if (selected.length === 1 && isFolderNode(selected[0])) {
            return selected[0].id;
        }

        return fallbackActiveLayerId;
    }

    var DEFAULTS = {
        id: null,
        containerId: null,
        width: 320,
        height: 420,
        boardWidth: 800,
        boardHeight: 600,
        thumbnailMaxSize: 75,
        activeLayerId: null,
        activeNodeId: null,
        onActiveLayerChange: null,
        onActiveNodeChange: null,
        onFolderExpandedChange: null,
        onSelectionChange: null,
        onLayerBlockedChange: null,
        onLayerLabelChange: null,
        onLayerMaskChange: null,
        onLayerMaskLinkChange: null,
        onLayerVisibilityChange: null,
        onLayerOpacityChange: null,
        onLayersReorder: null,
        onLayerHierarchyChange: null,
        // The panel no longer owns any default layers stack. Layers are data that
        // belong to each board (document): a board creates its own layers and feeds
        // them to this panel through the setLayers() API. The structure below is kept
        // here only as a reference of the expected shape of each layer object.
        //
        // layers: [
        //     {
        //         id: "layer-3",
        //         label: "Layer 3",
        //         visible: true,
        //         blocked: false,
        //         "order-from-the-bottom": 3,
        //         selected: true,
        //         mask: { id: "layer-3-mask" }
        //     },
        //     { id: "layer-2", label: "Layer 2", visible: true, blocked: false, "order-from-the-bottom": 2, selected: false },
        //     { id: "layer-1", label: "Layer 1", visible: true, blocked: false, "order-from-the-bottom": 1, selected: false },
        //     { id: "background", label: "Background", visible: true, blocked: true, "order-from-the-bottom": 0, selected: false, background: true }
        // ]
        layers: []
    };

    function LayersPanel(options) {
        var config = extend(extend({}, DEFAULTS), options || {});
        var container = getContainer(config.containerId);
        var element = document.createElement("div");
        var list = document.createElement("ul");
        var component;
        var activeLayerId;
        var activeNodeId;
        var selectedLayerIds;
        var activePreview = "board";
        var thumbnailSources = {};
        var visibleNodeOrder = [];

        config.layers = (options && options.layers ? options.layers : DEFAULTS.layers).map(function(layer) {
            var copy = cloneLayer(layer);

            if (copy.background) {
                copy.blocked = true;
            }

            return copy;
        });
        activeLayerId = config.activeLayerId ||
            ((config.layers.filter(function(layer) {
                return layer.active;
            })[0] || {}).id || null) ||
            ((config.layers.filter(function(layer) {
                return layer.selected;
            })[0] || config.layers[0] || {}).id || null);
        activeNodeId = getLayerById(config.layers, config.activeNodeId) ?
            config.activeNodeId :
            deriveActiveNodeId(config.layers, activeLayerId);
        selectedLayerIds = config.layers.filter(function(layer) {
            return layer.selected;
        }).map(function(layer) {
            return layer.id;
        });
        if (activeNodeId && selectedLayerIds.indexOf(activeNodeId) < 0) {
            selectedLayerIds.push(activeNodeId);
        }
        activePreview = getInitialActivePreview();

        element.id = config.id || ("layers-panel-" + Date.now());
        element.className = "layers-panel";
        element.style.width = config.width + "px";
        element.style.height = config.height + "px";
        list.className = "layers-panel-list layers-panel-level";
        list.setAttribute("role", "tree");
        list.setAttribute("aria-label", "Layers");
        list.setAttribute("data-level", "1");
        list.setAttribute("data-name", "Layers");
        list.setAttribute("data-id", element.id + "-root");

        element.appendChild(list);
        container.appendChild(element);

        setupDragAndDrop();

        component = {
            id: element.id,
            element: element,
            listElement: list,
            getWidth: function() {
                return config.width;
            },
            getHeight: function() {
                return config.height;
            },
            getLayers: function() {
                return config.layers.map(function(layer) {
                    return cloneLayer(layer);
                });
            },
            setLayers: function(layers, focusedNodeId) {
                if (!layers || typeof layers.length !== "number") {
                    return false;
                }

                config.layers = layers.map(function(layer) {
                    var copy = cloneLayer(layer);

                    if (copy.background) {
                        copy.blocked = true;
                    }

                    return copy;
                });
                activeLayerId = (config.layers.filter(function(layer) {
                    return layer.active;
                })[0] || config.layers.filter(function(layer) {
                    return layer.selected;
                })[0] || config.layers[0] || {}).id || null;
                activeNodeId = getLayerById(config.layers, focusedNodeId) ?
                    focusedNodeId :
                    deriveActiveNodeId(config.layers, activeLayerId);
                selectedLayerIds = config.layers.filter(function(layer) {
                    return layer.selected;
                }).map(function(layer) {
                    return layer.id;
                });
                if (activeNodeId && selectedLayerIds.indexOf(activeNodeId) < 0) {
                    selectedLayerIds.push(activeNodeId);
                }
                activePreview = getInitialActivePreview();
                renderLayers();
                return true;
            },
            getActiveLayerId: function() {
                return activeLayerId;
            },
            getActiveLayer: function() {
                return getLayerById(config.layers, activeLayerId);
            },
            getActiveNodeId: function() {
                return activeNodeId;
            },
            getActiveNode: function() {
                return getLayerById(config.layers, activeNodeId);
            },
            getSelectedLayerIds: function() {
                return selectedLayerIds.slice();
            },
            getSelectedLayers: function() {
                return selectedLayerIds.map(function(layerId) {
                    return getLayerById(config.layers, layerId);
                }).filter(function(layer) {
                    return !!layer;
                });
            },
            getActivePreview: function() {
                return activePreview;
            },
            setActiveLayer: function(layerId, additive) {
                return setActiveNode(layerId, "board", additive === true);
            },
            setActiveNode: function(nodeId, additive) {
                return setActiveNode(nodeId, "board", additive === true);
            },
            toggleFolderExpanded: function(folderId) {
                return toggleFolderExpanded(folderId);
            },
            getActiveLayerOpacity: function() {
                var activeLayer = getLayerById(config.layers, activeLayerId);

                return normalizeLayerOpacity(activeLayer && activeLayer.opacity);
            },
            setLayerOpacity: function(layerId, opacity) {
                return setLayerOpacity(layerId, opacity);
            },
            setActiveLayerOpacity: function(opacity) {
                return setLayerOpacity(activeLayerId, opacity);
            },
            updateThumbnail: function(layerId, sourceCanvas, previewType) {
                var type = previewType === "mask" ? "mask" : "board";
                var sourceKey = getThumbnailSourceKey(layerId, type);
                var thumbnailCanvas = getThumbnailCanvas(layerId, type);

                if (!layerId || !sourceCanvas || typeof sourceCanvas.getContext !== "function") {
                    return false;
                }

                // Keep thumbnail proportions in sync with the actual board/mask
                // canvas size, even if caller order misses an explicit size sync.
                if (sourceCanvas.width > 0 && sourceCanvas.height > 0 &&
                    (config.boardWidth !== sourceCanvas.width ||
                        config.boardHeight !== sourceCanvas.height)) {
                    config.boardWidth = sourceCanvas.width;
                    config.boardHeight = sourceCanvas.height;
                    syncThumbnailSizes();
                    thumbnailCanvas = getThumbnailCanvas(layerId, type);
                }

                thumbnailSources[sourceKey] = sourceCanvas;
                if (thumbnailCanvas) {
                    drawThumbnailCanvas(thumbnailCanvas, sourceCanvas);
                }
                return !!thumbnailCanvas;
            },
            addLayer: function(layerOptions) {
                return addLayer(layerOptions);
            },
            addMaskToActiveLayer: function() {
                return addMaskToActiveLayer();
            },
            removeMaskFromActiveLayer: function() {
                return removeMaskFromActiveLayer();
            },
            toggleActiveLayerBlocked: function() {
                return toggleActiveLayerBlocked();
            },
            toggleActiveNodeBlocked: function() {
                return toggleActiveNodeBlocked();
            },
            removeActiveLayer: function() {
                return removeActiveLayer();
            },
            setThumbnailSourceSize: function(width, height) {
                if (width <= 0 || height <= 0) {
                    return false;
                }

                config.boardWidth = width;
                config.boardHeight = height;
                syncThumbnailSizes();
                return true;
            },
            // Backward-compatible alias. Use setThumbnailSourceSize for clarity.
            setBoardSize: function(width, height) {
                return component.setThumbnailSourceSize(width, height);
            },
            resizeThumbnailsTo: function(maxSize) {
                var size = Math.floor(Number(maxSize));

                if (!size || size < 1) {
                    return false;
                }

                config.thumbnailMaxSize = size;
                syncThumbnailSizes();
                return true;
            },
            destroy: function() {
                if (element.parentNode) {
                    element.parentNode.removeChild(element);
                }
            }
        };

        renderLayers();
        return component;

        function getInitialActivePreview() {
            var activeLayer = getLayerById(config.layers, activeLayerId);

            if (activeLayer &&
                activeLayer.activePaintTarget === "mask" &&
                activeLayer.mask) {
                return "mask";
            }

            return "board";
        }

        // Renders config.layers as a tree instead of a flat list: a folder's
        // children live in a nested <ul class="layers-panel-level"> inside its
        // own <li>, present only while the folder is expanded. visibleNodeOrder
        // is rebuilt top-first in the same pass, in exactly the order a
        // sighted user sees rows on screen (collapsed folders contribute their
        // own row but not their hidden children), so arrow-key navigation can
        // walk it directly without re-deriving visibility.
        function renderLayers() {
            visibleNodeOrder = [];
            list.innerHTML = "";
            renderLevel(list, null, 1, false);
            syncActiveLayer();
            syncActivePreview();
            syncThumbnailSizes();
        }

        function renderLevel(containerElement, parentId, level, ancestorHidden) {
            var isAncestorHidden = ancestorHidden === true;

            getChildNodes(config.layers, parentId).forEach(function(layer) {
                var node = isFolderNode(layer) ?
                    createFolderNode(layer, level, isAncestorHidden) :
                    createPaintNode(layer, level, isAncestorHidden);
                var childList;

                containerElement.appendChild(node);
                visibleNodeOrder.push(layer.id);

                if (isFolderNode(layer) && layer.expanded !== false) {
                    childList = document.createElement("ul");
                    childList.className = "layers-panel-level";
                    childList.setAttribute("role", "group");
                    childList.setAttribute("data-level", String(level + 1));
                    childList.setAttribute("data-name", layer.label || "Group");
                    childList.setAttribute("data-id", (layer.id || "") + "-children");
                    childList.setAttribute("data-parent-id", layer.id);
                    node.appendChild(childList);
                    renderLevel(childList, layer.id, level + 1, isAncestorHidden || layer.visible === false);
                }
            });
        }

        // Only the visibility button is dimmed when parent folder is hidden.
        function applyAncestorHiddenDimming(row, ancestorHidden) {
            var visButton = row.querySelector(".layers-panel-visibility");
            if (visButton) {
                visButton.style.opacity = ancestorHidden ? "0.3" : "1";
            }
        }

        // Wraps the existing paint row (unchanged look/behavior) in the
        // tree-item <li> that carries ARIA/tree state, per the derived-DOM
        // contract: row styling stays on the inner <div>, never the <li>, so
        // a folder's nested child list never inherits row grid/selection.
        function createPaintNode(layer, level, ancestorHidden) {
            var node = document.createElement("li");
            var row = createLayerRow(
                layer,
                setActiveNode,
                setActivePreview,
                toggleLayerVisibility,
                toggleLayerMaskLink,
                updateLayerLabel,
                level
            );

            node.className = "layers-panel-node layers-panel-paint-node";
            node.setAttribute("data-layer-id", layer.id || "");
            node.setAttribute("data-layer-type", "paint");
            configureTreeItem(node, layer, level);
            applyAncestorHiddenDimming(row, ancestorHidden);
            node.appendChild(row);
            return node;
        }

        function createFolderNode(layer, level, ancestorHidden) {
            var node = document.createElement("li");
            var row = createFolderRow(
                layer,
                setActiveNode,
                toggleLayerVisibility,
                toggleFolderExpanded,
                updateLayerLabel,
                level
            );

            node.className = "layers-panel-node layers-panel-folder-node";
            node.setAttribute("data-layer-id", layer.id || "");
            node.setAttribute("data-layer-type", "folder");
            node.setAttribute("aria-expanded", layer.expanded !== false ? "true" : "false");
            configureTreeItem(node, layer, level);
            applyAncestorHiddenDimming(row, ancestorHidden);
            node.appendChild(row);
            return node;
        }

        // Shared treeitem wiring for both node types: level/selection ARIA,
        // roving tabindex (fixed up again in syncActiveLayer once the whole
        // tree is in the DOM), and keyboard navigation. Click-to-select stays
        // on the inner row (unchanged for paint rows); this only adds the
        // keys a mouse can't reach.
        function configureTreeItem(node, layer, level) {
            node.setAttribute("role", "treeitem");
            node.setAttribute("aria-level", String(level));
            node.addEventListener("keydown", function(event) {
                handleTreeItemKeydown(event, layer);
            });
        }

        function handleTreeItemKeydown(event, layer) {
            var currentIndex = visibleNodeOrder.indexOf(layer.id);
            var parentId;

            if (event.target && event.target.tagName === "INPUT") {
                return;
            }

            switch (event.key) {
                case "Enter":
                case " ":
                    event.preventDefault();
                    setActiveNode(layer.id, "board", event.shiftKey);
                    return;
                case "ArrowDown":
                    event.preventDefault();
                    focusVisibleNodeAt(currentIndex + 1);
                    return;
                case "ArrowUp":
                    event.preventDefault();
                    focusVisibleNodeAt(currentIndex - 1);
                    return;
                case "ArrowRight":
                    event.preventDefault();
                    if (isFolderNode(layer)) {
                        if (layer.expanded === false) {
                            toggleFolderExpanded(layer.id);
                        } else {
                            focusVisibleNodeAt(currentIndex + 1);
                        }
                    }
                    return;
                case "ArrowLeft":
                    event.preventDefault();
                    if (isFolderNode(layer) && layer.expanded !== false) {
                        toggleFolderExpanded(layer.id);
                        return;
                    }
                    parentId = getNodeParentId(layer);
                    if (parentId) {
                        focusNodeById(parentId);
                    }
                    return;
                default:
            }
        }

        function focusVisibleNodeAt(index) {
            if (index < 0 || index >= visibleNodeOrder.length) {
                return;
            }
            focusNodeById(visibleNodeOrder[index]);
        }

        function focusNodeById(nodeId) {
            var target = list.querySelector('.layers-panel-node[data-layer-id="' + nodeId + '"]');

            if (target) {
                target.tabIndex = 0;
                target.focus();
            }
        }

        // Folders start expanded (per the folders data contract) unless
        // explicitly collapsed; toggling only changes this one flag, never
        // selection or descendant visibility flags.
        function toggleFolderExpanded(folderId) {
            var layer = getLayerById(config.layers, folderId);
            var wasExpanded;

            if (!layer || !isFolderNode(layer)) {
                return false;
            }

            wasExpanded = layer.expanded !== false;
            layer.expanded = !wasExpanded;
            renderLayers();
            if (typeof config.onFolderExpandedChange === "function") {
                config.onFolderExpandedChange(layer, layer.expanded, component);
            }
            return true;
        }

        // Type-agnostic sibling of the old setActiveLayer: nodeId may be a
        // paint layer or a folder. activeNodeId (the focused row) always
        // follows nodeId; activeLayerId (the paint target, used by
        // getActiveLayer()/onActiveLayerChange for backward compatibility)
        // only follows it when nodeId resolves to a paint layer, exactly
        // like board.activeLayerId never redirecting to a folder.
        function setActiveNode(nodeId, preview, additive) {
            var node = getLayerById(config.layers, nodeId);
            var previousActiveNodeId = activeNodeId;
            var previousActiveLayerId = activeLayerId;
            var previousActivePreview = activePreview;
            var nodeChanged;
            var layerChanged;
            var selectionChanged = false;
            var selectedIndex;

            if (!node) {
                return false;
            }

            if (additive) {
                selectedIndex = selectedLayerIds.indexOf(nodeId);
                if (selectedIndex >= 0 && selectedLayerIds.length > 1) {
                    selectedLayerIds.splice(selectedIndex, 1);
                    selectionChanged = true;
                    if (activeNodeId === nodeId) {
                        activeNodeId = selectedLayerIds[selectedLayerIds.length - 1];
                    }
                } else if (selectedIndex < 0) {
                    selectedLayerIds.push(nodeId);
                    activeNodeId = nodeId;
                    selectionChanged = true;
                }
            } else {
                selectionChanged = selectedLayerIds.length !== 1 ||
                    selectedLayerIds[0] !== nodeId;
                selectedLayerIds = [nodeId];
                activeNodeId = nodeId;
            }

            nodeChanged = previousActiveNodeId !== activeNodeId;
            node = getLayerById(config.layers, activeNodeId);
            if (!isFolderNode(node)) {
                activeLayerId = activeNodeId;
                activePreview = preview === "mask" && node.mask ? "mask" : "board";
            }
            layerChanged = previousActiveLayerId !== activeLayerId;

            syncActiveLayer();
            syncActivePreview();
            if (nodeChanged && typeof config.onActiveNodeChange === "function") {
                config.onActiveNodeChange(node, component);
            }
            if (!isFolderNode(node) &&
                (layerChanged || previousActivePreview !== activePreview) &&
                typeof config.onActiveLayerChange === "function") {
                config.onActiveLayerChange(node, activePreview, component);
            }
            if ((selectionChanged || nodeChanged) &&
                typeof config.onSelectionChange === "function") {
                config.onSelectionChange(
                    component.getSelectedLayers(),
                    node,
                    component
                );
            }
            return true;
        }

        function setActivePreview(nodeId, preview, additive) {
            return setActiveNode(nodeId, preview, additive);
        }

        function toggleLayerVisibility(layerId) {
            var layer = getLayerById(config.layers, layerId);
            var visible;

            if (!layer) {
                return false;
            }

            visible = layer.visible === false;
            layer.visible = visible;

            if (typeof config.onLayerVisibilityChange === "function") {
                config.onLayerVisibilityChange(layer, visible, component);
            }

            renderLayers();
            return true;
        }

        function updateLayerLabel(layerId, newLabel) {
            var layer = getLayerById(config.layers, layerId);

            if (!layer) {
                return false;
            }

            layer.label = newLabel;

            if (typeof config.onLayerLabelChange === "function") {
                config.onLayerLabelChange(layer, newLabel, component);
            }

            renderLayers();
            return true;
        }

        function addLayer(layerOptions) {
            var activeLayer = getLayerById(config.layers, activeLayerId);
            var activeOrder;
            var layer;

            if (activeLayer) {
                activeOrder = getOrderFromBottom(activeLayer);
            } else {
                activeOrder = -1;
                config.layers.forEach(function(existing) {
                    activeOrder = Math.max(activeOrder, getOrderFromBottom(existing));
                });
            }

            config.layers.forEach(function(existing) {
                if (getOrderFromBottom(existing) > activeOrder) {
                    existing["order-from-the-bottom"] = getOrderFromBottom(existing) + 1;
                }
            });

            layer = extend({
                id: createLayerId(),
                layerType: LAYER_TYPE_PAINT,
                parentId: null,
                label: createLayerLabel(),
                visible: true,
                opacity: 100,
                blocked: false,
                selected: false,
                background: false
            }, layerOptions || {});
            layer["order-from-the-bottom"] = activeOrder + 1;
            layer.opacity = normalizeLayerOpacity(layer.opacity);

            config.layers.push(layer);
            renderLayers();
            setActiveNode(layer.id, "board", false);
            return extend({}, layer);
        }

        function removeActiveLayer() {
            var activeLayer = getLayerById(config.layers, activeLayerId);            var activeOrder;
            var nextLayer;

            if (!activeLayer ||
                config.layers.length <= 1 ||
                (activeLayer.blocked && !activeLayer.background)) {
                return false;
            }

            activeOrder = getOrderFromBottom(activeLayer);
            config.layers = config.layers.filter(function(layer) {
                return layer.id !== activeLayerId;
            });
            normalizeOrders();

            nextLayer = findLayerByOrder(activeOrder - 1) ||
                findLayerByOrder(activeOrder) ||
                config.layers[0] || null;
            activeLayerId = nextLayer ? nextLayer.id : null;
            activeNodeId = activeLayerId;
            selectedLayerIds = nextLayer ? [nextLayer.id] : [];
            activePreview = "board";
            renderLayers();
            if (nextLayer && typeof config.onActiveLayerChange === "function") {
                config.onActiveLayerChange(nextLayer, activePreview, component);
            }
            return true;
        }

        function addMaskToActiveLayer() {
            var activeLayer = getLayerById(config.layers, activeLayerId);

            if (!activeLayer || activeLayer.background || activeLayer.mask) {
                return false;
            }

            activeLayer.mask = {
                id: activeLayer.id + "-mask",
                linked: true
            };
            renderLayers();
            if (typeof config.onLayerMaskChange === "function") {
                config.onLayerMaskChange(activeLayer, activeLayer.mask, component);
            }
            return true;
        }

        function toggleLayerMaskLink(layerId) {
            var layer = getLayerById(config.layers, layerId);

            if (!layer || !layer.mask) {
                return false;
            }

            layer.mask.linked = layer.mask.linked === false;
            renderLayers();
            if (typeof config.onLayerMaskLinkChange === "function") {
                config.onLayerMaskLinkChange(layer, layer.mask.linked, component);
            }
            return true;
        }

        function removeMaskFromActiveLayer() {
            var activeLayer = getLayerById(config.layers, activeLayerId);

            if (!activeLayer || !activeLayer.mask) {
                return false;
            }

            delete activeLayer.mask;
            activePreview = "board";
            renderLayers();
            if (typeof config.onLayerMaskChange === "function") {
                config.onLayerMaskChange(activeLayer, null, component);
            }
            return true;
        }

        function toggleActiveLayerBlocked() {
            var activeLayer = getLayerById(config.layers, activeLayerId);

            if (!activeLayer || activeLayer.background) {
                return false;
            }

            activeLayer.blocked = !activeLayer.blocked;
            renderLayers();
            if (typeof config.onLayerBlockedChange === "function") {
                config.onLayerBlockedChange(activeLayer, activeLayer.blocked, component);
            }
            return true;
        }

        // Type-agnostic sibling of toggleActiveLayerBlocked: the focused row
        // may be a folder. Locking a folder is purely structural (inherited
        // by its descendants at read time, per isEffectivelyBlocked) - it
        // never touches any descendant's own blocked flag.
        function toggleActiveNodeBlocked() {
            var node = getLayerById(config.layers, activeNodeId);

            if (!node || node.background) {
                return false;
            }

            node.blocked = !node.blocked;
            renderLayers();
            if (typeof config.onLayerBlockedChange === "function") {
                config.onLayerBlockedChange(node, node.blocked, component);
            }
            return true;
        }

        function setLayerOpacity(layerId, opacity) {
            var layer = getLayerById(config.layers, layerId);
            var normalized;

            if (!layer) {
                return false;
            }

            normalized = normalizeLayerOpacity(opacity);
            if (layer.opacity === normalized) {
                return true;
            }

            layer.opacity = normalized;
            if (typeof config.onLayerOpacityChange === "function") {
                config.onLayerOpacityChange(layer, normalized, component);
            }

            return true;
        }

        function createLayerId() {
            var timestamp = Date.now();

            while (getLayerById(config.layers, String(timestamp))) {
                timestamp += 1;
            }
            return String(timestamp);
        }

        function createLayerLabel() {
            var maxNumber = 0;

            config.layers.forEach(function(layer) {
                var match = /^Layer\s+(\d+)$/.exec(layer.label || "");

                if (match) {
                    maxNumber = Math.max(maxNumber, parseInt(match[1], 10));
                }
            });
            return "Layer " + (maxNumber + 1);
        }

        function normalizeOrders() {
            config.layers
                .slice()
                .sort(function(a, b) {
                    return getOrderFromBottom(a) - getOrderFromBottom(b);
                })
                .forEach(function(layer, index) {
                    layer["order-from-the-bottom"] = index;
                });
        }

        function findLayerByOrder(order) {
            var index;

            for (index = 0; index < config.layers.length; index += 1) {
                if (getOrderFromBottom(config.layers[index]) === order) {
                    return config.layers[index];
                }
            }
            return null;
        }

        // Hierarchy-aware drag and drop: dropping before/after a row reorders
        // within that row's own parent; dropping on the middle 50% of a
        // folder row moves the dragged node(s) inside it, at the top. The DOM
        // is never read back as the model - a single descriptor
        // {targetParentId, targetBeforeId, insertAfter} is computed from
        // pointer position and handed to onLayerHierarchyChange; the board
        // (moveLayerNode/moveLayerNodes) is the only thing that actually
        // mutates order/parentId, and the panel re-renders from its next
        // setLayers() call.
        function setupDragAndDrop() {
            var dropIndicator = document.createElement("li");
            var draggedNodeIds = null;
            var currentDescriptor = null;
            var dropAccepted = false;

            dropIndicator.className = "layers-panel-drop-indicator";
            dropIndicator.setAttribute("aria-hidden", "true");
            list.appendChild(dropIndicator);

            list.addEventListener("dragstart", function(event) {
                var row = getRowFromEvent(event);
                var layer;

                if (event.target && event.target.closest && (
                    event.target.closest(".layers-panel-mask-connector") ||
                    event.target.closest(".layers-panel-disclosure")
                )) {
                    event.preventDefault();
                    return;
                }
                if (!row) {
                    return;
                }
                layer = getLayerById(config.layers, row.getAttribute("data-layer-id"));
                if (!layer || layer.background) {
                    event.preventDefault();
                    return;
                }
                if (!dropIndicator.parentNode) {
                    list.appendChild(dropIndicator);
                }

                // Dragging a row that's part of a multi-selection moves the
                // whole selection together; dragging any other row starts a
                // fresh single-node drag regardless of what else is selected.
                draggedNodeIds = (selectedLayerIds.indexOf(layer.id) >= 0 && selectedLayerIds.length > 1) ?
                    selectedLayerIds.slice() :
                    [layer.id];
                currentDescriptor = null;
                dropAccepted = false;
                draggedNodeIds.forEach(function(id) {
                    var draggedRow = list.querySelector('.layers-panel-row[data-layer-id="' + id + '"]');

                    if (draggedRow) {
                        draggedRow.classList.add("layers-panel-row-dragging");
                    }
                });
                if (event.dataTransfer) {
                    event.dataTransfer.effectAllowed = "move";
                    event.dataTransfer.setData("text/plain", layer.id);
                }
            });

            list.addEventListener("dragover", function(event) {
                if (!draggedNodeIds) {
                    return;
                }
                event.preventDefault();
                if (event.dataTransfer) {
                    event.dataTransfer.dropEffect = "move";
                }
                currentDescriptor = computeDropDescriptor(event.clientY);
                showDropFeedback(currentDescriptor);
            });

            list.addEventListener("drop", function(event) {
                if (!draggedNodeIds || !currentDescriptor || !currentDescriptor.valid) {
                    return;
                }
                event.preventDefault();
                dropAccepted = true;
            });

            list.addEventListener("dragleave", function(event) {
                if (!list.contains(event.relatedTarget)) {
                    hideDropFeedback();
                }
            });

            list.addEventListener("dragend", function() {
                var draggingRows = list.querySelectorAll(".layers-panel-row-dragging");
                var descriptor = currentDescriptor;
                var movedIds = draggedNodeIds;

                Array.prototype.forEach.call(draggingRows, function(row) {
                    row.classList.remove("layers-panel-row-dragging");
                });
                hideDropFeedback();

                if (dropAccepted && descriptor && descriptor.valid &&
                    typeof config.onLayerHierarchyChange === "function") {
                    config.onLayerHierarchyChange({
                        nodeIds: movedIds,
                        targetParentId: descriptor.targetParentId,
                        targetBeforeId: descriptor.targetBeforeId,
                        insertAfter: !!descriptor.insertAfter
                    }, component);
                }

                draggedNodeIds = null;
                currentDescriptor = null;
                dropAccepted = false;
            });

            // Resolves pointer Y to one of three target descriptors: before/
            // after a row (reorder within that row's own parent) or, for the
            // middle band of a folder row, inside that folder at the top.
            // Hovering past the last row targets root, just above Background
            // (root's own "bottom", since Background can never be a sibling
            // reference for an after-drop and always occupies that slot).
            function computeDropDescriptor(clientY) {
                var row = findRowElementAt(clientY);
                var backgroundLayer;
                var backgroundRow;
                var layer;
                var rect;
                var relativeY;
                var level;

                if (!row) {
                    backgroundLayer = config.layers.filter(function(l) {
                        return l.background;
                    })[0] || null;
                    backgroundRow = backgroundLayer ?
                        list.querySelector('.layers-panel-row[data-layer-id="' + backgroundLayer.id + '"]') :
                        null;
                    return finalizeDescriptor({
                        targetParentId: null,
                        targetBeforeId: backgroundLayer ? backgroundLayer.id : null,
                        insertAfter: false,
                        mode: "before",
                        indicatorRow: backgroundRow,
                        level: 1
                    });
                }

                layer = getLayerById(config.layers, row.getAttribute("data-layer-id"));
                if (!layer) {
                    return { valid: false };
                }

                rect = row.getBoundingClientRect();
                relativeY = rect.height ? (clientY - rect.top) / rect.height : 0.5;
                level = Number(
                    row.closest(".layers-panel-node") && row.closest(".layers-panel-node").getAttribute("aria-level")
                ) || 1;

                if (isFolderNode(layer) && relativeY >= 0.25 && relativeY <= 0.75) {
                    return finalizeDescriptor({
                        targetParentId: layer.id,
                        targetBeforeId: null,
                        insertAfter: false,
                        mode: "inside",
                        indicatorRow: row,
                        level: level + 1
                    });
                }

                if (relativeY < 0.5) {
                    return finalizeDescriptor({
                        targetParentId: getNodeParentId(layer),
                        targetBeforeId: layer.id,
                        insertAfter: false,
                        mode: "before",
                        indicatorRow: row,
                        level: level
                    });
                }

                return finalizeDescriptor({
                    targetParentId: getNodeParentId(layer),
                    targetBeforeId: layer.id,
                    insertAfter: true,
                    mode: "after",
                    indicatorRow: row,
                    level: level
                });
            }

            function finalizeDescriptor(descriptor) {
                descriptor.valid = isDropDescriptorValid(descriptor);
                return descriptor;
            }

            // Board-side moveLayerNode/moveLayerNodes is the final authority
            // (it re-validates everything), but showing a "valid" indicator
            // over a target that is certain to be rejected is confusing, so
            // the same core rules (no self/descendant parenting, nothing
            // after Background) are checked here too.
            function isDropDescriptorValid(descriptor) {
                var referenceLayer;

                if (!draggedNodeIds || !draggedNodeIds.length) {
                    return false;
                }
                if (draggedNodeIds.indexOf(descriptor.targetParentId) >= 0) {
                    return false;
                }
                if (descriptor.targetBeforeId && draggedNodeIds.indexOf(descriptor.targetBeforeId) >= 0) {
                    return false;
                }
                if (descriptor.targetBeforeId) {
                    referenceLayer = getLayerById(config.layers, descriptor.targetBeforeId);
                    if (referenceLayer && referenceLayer.background && descriptor.insertAfter) {
                        return false;
                    }
                }

                return draggedNodeIds.every(function(id) {
                    return !isSelfOrDescendantLocal(config.layers, id, descriptor.targetParentId);
                });
            }

            function findRowElementAt(clientY) {
                var rows = Array.prototype.slice.call(list.querySelectorAll(".layers-panel-row"));
                var index;
                var rect;

                for (index = 0; index < rows.length; index += 1) {
                    rect = rows[index].getBoundingClientRect();
                    if (clientY >= rect.top && clientY <= rect.bottom) {
                        return rows[index];
                    }
                }
                return null;
            }

            function showDropFeedback(descriptor) {
                clearFolderDropHighlight();
                if (!descriptor.valid) {
                    hideDropIndicator();
                    return;
                }
                if (descriptor.mode === "inside") {
                    hideDropIndicator();
                    if (descriptor.indicatorRow) {
                        descriptor.indicatorRow.classList.add("layers-panel-folder-row-drop-target");
                    }
                    return;
                }
                showDropIndicator(descriptor);
            }

            function hideDropFeedback() {
                hideDropIndicator();
                clearFolderDropHighlight();
            }

            function clearFolderDropHighlight() {
                var highlighted = list.querySelectorAll(".layers-panel-folder-row-drop-target");

                Array.prototype.forEach.call(highlighted, function(row) {
                    row.classList.remove("layers-panel-folder-row-drop-target");
                });
            }

            function showDropIndicator(descriptor) {
                var top;

                if (!descriptor.indicatorRow) {
                    hideDropIndicator();
                    return;
                }
                top = descriptor.indicatorRow.offsetTop +
                    (descriptor.mode === "after" ? descriptor.indicatorRow.offsetHeight : 0);
                dropIndicator.style.top = top + "px";
                dropIndicator.style.left = (4 + Math.max(0, descriptor.level - 1) * 16) + "px";
                dropIndicator.classList.add("layers-panel-drop-indicator-visible");
            }

            function hideDropIndicator() {
                dropIndicator.classList.remove("layers-panel-drop-indicator-visible");
            }
        }

        function getRowFromEvent(event) {
            var target = event.target;

            if (target && target.closest) {
                return target.closest(".layers-panel-row");
            }
            while (target && target !== list) {
                if (target.classList && target.classList.contains("layers-panel-row")) {
                    return target;
                }
                target = target.parentNode;
            }
            return null;
        }

        function syncActiveLayer() {
            var rows = list.querySelectorAll(".layers-panel-row");
            var nodes = list.querySelectorAll(".layers-panel-node");

            config.layers.forEach(function(layer) {
                layer.active = layer.id === activeLayerId;
                layer.selected = selectedLayerIds.indexOf(layer.id) >= 0;
            });

            // Visual selection/active styling stays on the row div (unchanged
            // CSS tokens); ARIA selected state and roving tabindex belong on
            // the treeitem <li> instead, per the derived-DOM contract.
            Array.prototype.forEach.call(rows, function(row) {
                var layerId = row.getAttribute("data-layer-id");
                var selected = selectedLayerIds.indexOf(layerId) >= 0;

                row.classList.toggle("layers-panel-row-selected", selected);
                row.classList.toggle("layers-panel-row-active", layerId === activeNodeId);
            });
            Array.prototype.forEach.call(nodes, function(node) {
                var layerId = node.getAttribute("data-layer-id");
                var selected = selectedLayerIds.indexOf(layerId) >= 0;
                var active = layerId === activeNodeId;

                node.setAttribute("aria-selected", selected ? "true" : "false");
                node.tabIndex = active ? 0 : -1;
            });
        }

        function syncActivePreview() {
            var previews = list.querySelectorAll(".layers-panel-thumbnail");

            Array.prototype.forEach.call(previews, function(preview) {
                var selected = preview.getAttribute("data-layer-id") === activeLayerId &&
                    preview.getAttribute("data-preview-type") === activePreview;

                preview.classList.toggle("layers-panel-thumbnail-selected", selected);
                preview.setAttribute("aria-selected", selected ? "true" : "false");
            });
        }

        function syncThumbnailSizes() {
            var thumbnails = list.querySelectorAll(".layers-panel-thumbnail");
            var maxSize = config.thumbnailMaxSize;
            var thumbnailWidth = maxSize;
            var thumbnailHeight = maxSize;

            if (config.boardWidth >= config.boardHeight) {
                thumbnailHeight = Math.max(
                    1,
                    Math.round(maxSize * config.boardHeight / config.boardWidth)
                );
            } else {
                thumbnailWidth = Math.max(
                    1,
                    Math.round(maxSize * config.boardWidth / config.boardHeight)
                );
            }

            Array.prototype.forEach.call(thumbnails, function(thumbnail) {
                var canvas = thumbnail.querySelector(".layers-panel-thumbnail-canvas");

                thumbnail.style.width = thumbnailWidth + "px";
                thumbnail.style.height = thumbnailHeight + "px";
                if (canvas) {
                    canvas.width = thumbnailWidth;
                    canvas.height = thumbnailHeight;
                    drawThumbnailCanvas(
                        canvas,
                        thumbnailSources[getThumbnailSourceKey(
                            thumbnail.getAttribute("data-layer-id"),
                            thumbnail.getAttribute("data-preview-type")
                        )]
                    );
                }
            });
        }

        function getThumbnailCanvas(layerId, previewType) {
            var thumbnails = list.querySelectorAll(".layers-panel-thumbnail");
            var index;

            for (index = 0; index < thumbnails.length; index += 1) {
                if (thumbnails[index].getAttribute("data-layer-id") === layerId &&
                    thumbnails[index].getAttribute("data-preview-type") === previewType) {
                    return thumbnails[index].querySelector(".layers-panel-thumbnail-canvas");
                }
            }
            return null;
        }
    }

    // Returns the inner row <div> only - the caller (createPaintNode) wraps it
    // in the <li role="treeitem"> that carries tree/ARIA state, per the
    // derived-DOM contract.
    function createLayerRow(layer, onSelect, onPreviewSelect, onVisibilityToggle, onMaskLinkToggle, onLabelChange, level) {
        var item = document.createElement("div");
        var visibility = document.createElement("button");
        var previews = document.createElement("span");
        var thumbnail = document.createElement("span");
        var maskConnector;
        var maskThumbnail;
        var labelContainer = document.createElement("div");
        var lock = document.createElement("span");

        item.className = "layers-panel-row";
        item.setAttribute("draggable", layer.background ? "false" : "true");
        item.setAttribute("data-layer-id", layer.id || "");
        if (layer.background) {
            item.className += " layers-panel-row-fixed";
        }
        item.addEventListener("click", function(event) {
            if (!event.target.closest(".layers-panel-thumbnail")) {
                onSelect(layer.id, "board", event.shiftKey);
            }
        });

        visibility.type = "button";
        visibility.className = "layers-panel-visibility";
        visibility.setAttribute("aria-label", layer.visible === false ? "Hidden" : "Visible");
        if (layer.visible !== false) {
            visibility.className += " layers-panel-visibility-on";
        } else {
            visibility.className += " layers-panel-visibility-off";
        }
        visibility.addEventListener("click", function(event) {
            event.stopPropagation();
            onVisibilityToggle(layer.id);
        });

        previews.className = "layers-panel-previews";
        previews.style.marginLeft = (Math.max(1, level || 1) - 1) * 16 + "px";

        thumbnail.className = "layers-panel-thumbnail";
        thumbnail.setAttribute("aria-label", "Edit Layer");
        thumbnail.setAttribute("title", "Edit Layer");
        thumbnail.setAttribute("data-layer-id", layer.id || "");
        thumbnail.setAttribute("data-preview-type", "board");
        thumbnail.addEventListener("click", function(event) {
            event.stopPropagation();
            onPreviewSelect(layer.id, "board", event.shiftKey);
        });
        thumbnail.appendChild(createThumbnailCanvas());
        if (layer.background) {
            thumbnail.className += " layers-panel-thumbnail-background";
        }
        previews.appendChild(thumbnail);

        if (layer.mask) {
            maskConnector = document.createElement("button");
            maskConnector.type = "button";
            maskConnector.className = "layers-panel-mask-connector";
            if (layer.mask.linked === false) {
                maskConnector.className += " layers-panel-mask-connector-unlinked";
                maskConnector.textContent = "0";
                maskConnector.setAttribute("aria-label", "Link layer and mask");
                maskConnector.setAttribute("title", "Layer and mask are unlinked");
                maskConnector.setAttribute("aria-pressed", "false");
            } else {
                maskConnector.className += " layers-panel-mask-connector-linked";
                maskConnector.textContent = "&";
                maskConnector.setAttribute("aria-label", "Unlink layer and mask");
                maskConnector.setAttribute("title", "Layer and mask are linked");
                maskConnector.setAttribute("aria-pressed", "true");
            }
            maskConnector.addEventListener("click", function(event) {
                event.stopPropagation();
                onMaskLinkToggle(layer.id);
            });

            maskThumbnail = document.createElement("span");
            maskThumbnail.className = "layers-panel-thumbnail layers-panel-mask-thumbnail";
            maskThumbnail.setAttribute("aria-label", "Edit Mask");
            maskThumbnail.setAttribute("title", "Edit Mask");
            maskThumbnail.setAttribute("data-layer-id", layer.id || "");
            maskThumbnail.setAttribute("data-preview-type", "mask");
            maskThumbnail.setAttribute("data-mask-id", layer.mask.id || "");
            maskThumbnail.addEventListener("click", function(event) {
                event.stopPropagation();
                onPreviewSelect(layer.id, "mask", event.shiftKey);
            });
            maskThumbnail.appendChild(createThumbnailCanvas());

            previews.appendChild(maskConnector);
            previews.appendChild(maskThumbnail);
        }

        labelContainer.className = "layers-panel-label-container";
        if (typeof onLabelChange === "function" && typeof global.EditableLabel === "function") {
            try {
                new global.EditableLabel(labelContainer, {
                    value: layer.label || "Layer",
                    allowEmpty: false,
                    minCharacters: 1,
                    maxCharacters: 100,
                    autoSize: true,
                    styleVariant: "minimal",
                    onSuccess: function(newLabel) {
                        onLabelChange(layer.id, newLabel);
                    }
                });
            } catch (e) {
                var label = document.createElement("span");
                label.className = "layers-panel-label";
                label.textContent = layer.label || "Layer";
                if (layer.background) {
                    label.className += " layers-panel-label-background";
                }
                labelContainer.appendChild(label);
            }
        } else {
            var label = document.createElement("span");
            label.className = "layers-panel-label";
            label.textContent = layer.label || "Layer";
            if (layer.background) {
                label.className += " layers-panel-label-background";
            }
            labelContainer.appendChild(label);
        }

        lock.className = "layers-panel-lock";
        if (layer.blocked) {
            lock.className += " layers-panel-lock-on";
            lock.setAttribute("aria-label", "Blocked");
        }

        item.appendChild(visibility);
        item.appendChild(previews);
        item.appendChild(labelContainer);
        item.appendChild(lock);
        return item;
    }

    // Folder rows are a deliberately slimmer, thumbnail-less 32px design (the
    // three folders-sprite.png cells are each 32x32) - explicitly out of scope
    // is reusing the paint row's thumbnail/mask/opacity layout, which stays
    // untouched. Visibility and lock reuse the same classes/icons as paint
    // rows so their look and the shared .layers-panel-row selection/active
    // styling stay consistent.
    function createFolderRow(layer, onSelect, onVisibilityToggle, onToggleExpanded, onLabelChange, level) {
        var row = document.createElement("div");
        var disclosure = document.createElement("button");
        var folderIcon = document.createElement("span");
        var labelContainer = document.createElement("div");
        var visibility = document.createElement("button");
        var lock = document.createElement("span");
        var expanded = layer.expanded !== false;

        row.className = "layers-panel-row layers-panel-folder-row";
        row.setAttribute("draggable", "true");
        row.setAttribute("data-layer-id", layer.id || "");
        row.addEventListener("click", function(event) {
            if (!event.target.closest(".layers-panel-disclosure")) {
                onSelect(layer.id, "board", event.shiftKey);
            }
        });

        disclosure.type = "button";
        disclosure.className = "layers-panel-disclosure " +
            (expanded ? "layers-panel-disclosure-expanded" : "layers-panel-disclosure-collapsed");
        disclosure.style.marginLeft = (Math.max(1, level || 1) - 1) * 16 + "px";
        disclosure.setAttribute("draggable", "false");
        disclosure.setAttribute("aria-label", expanded ? "Collapse group" : "Expand group");
        disclosure.addEventListener("click", function(event) {
            event.stopPropagation();
            onToggleExpanded(layer.id);
        });

        folderIcon.className = "layers-panel-folder-icon";
        folderIcon.setAttribute("aria-hidden", "true");

        labelContainer.className = "layers-panel-label-container";
        if (typeof onLabelChange === "function" && typeof global.EditableLabel === "function") {
            try {
                new global.EditableLabel(labelContainer, {
                    value: layer.label || "Group",
                    allowEmpty: false,
                    minCharacters: 1,
                    maxCharacters: 100,
                    autoSize: true,
                    styleVariant: "minimal",
                    onSuccess: function(newLabel) {
                        onLabelChange(layer.id, newLabel);
                    }
                });
            } catch (e) {
                var label = document.createElement("span");
                label.className = "layers-panel-label";
                label.textContent = layer.label || "Group";
                labelContainer.appendChild(label);
            }
        } else {
            var label = document.createElement("span");
            label.className = "layers-panel-label";
            label.textContent = layer.label || "Group";
            labelContainer.appendChild(label);
        }

        visibility.type = "button";
        visibility.className = "layers-panel-visibility";
        visibility.setAttribute("aria-label", layer.visible === false ? "Hidden" : "Visible");
        visibility.className += layer.visible !== false ?
            " layers-panel-visibility-on" :
            " layers-panel-visibility-off";
        visibility.addEventListener("click", function(event) {
            event.stopPropagation();
            onVisibilityToggle(layer.id);
        });

        lock.className = "layers-panel-lock";
        if (layer.blocked) {
            lock.className += " layers-panel-lock-on";
            lock.setAttribute("aria-label", "Blocked");
        }

        row.appendChild(visibility);
        row.appendChild(disclosure);
        row.appendChild(folderIcon);
        row.appendChild(labelContainer);
        row.appendChild(lock);
        return row;
    }

    function createThumbnailCanvas() {
        var canvas = document.createElement("canvas");

        canvas.className = "layers-panel-thumbnail-canvas";
        canvas.setAttribute("aria-hidden", "true");
        return canvas;
    }

    function getThumbnailSourceKey(layerId, previewType) {
        return String(layerId || "") + ":" + (previewType === "mask" ? "mask" : "board");
    }

    function drawThumbnailCanvas(thumbnailCanvas, sourceCanvas) {
        var context;

        if (!thumbnailCanvas || !sourceCanvas || !thumbnailCanvas.width || !thumbnailCanvas.height) {
            return false;
        }

        context = thumbnailCanvas.getContext("2d");
        context.clearRect(0, 0, thumbnailCanvas.width, thumbnailCanvas.height);
        context.drawImage(
            sourceCanvas,
            0,
            0,
            sourceCanvas.width,
            sourceCanvas.height,
            0,
            0,
            thumbnailCanvas.width,
            thumbnailCanvas.height
        );
        return true;
    }

    function getOrderFromBottom(layer) {
        return typeof layer["order-from-the-bottom"] === "number" ? layer["order-from-the-bottom"] : 0;
    }

    function normalizeLayerOpacity(opacity) {
        var value = Number(opacity);

        if (!isFinite(value)) {
            return 100;
        }

        value = Math.round(value);
        if (value < 0) {
            return 0;
        }
        if (value > 100) {
            return 100;
        }

        return value;
    }

    function getLayerById(layers, layerId) {
        var index;

        for (index = 0; index < layers.length; index += 1) {
            if (layers[index].id === layerId) {
                return layers[index];
            }
        }
        return null;
    }

    function getContainer(containerId) {
        var container = document.getElementById(containerId);

        if (!container) {
            throw new Error("LayersPanel container not found: " + containerId);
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

    // Normalizes incoming legacy data: a layer with no layerType is a paint
    // layer, a missing parentId means root. The board is expected to have
    // already repaired anything worse (cycles, unknown parents, duplicate
    // ids) before calling setLayers(); this only fills in defaults so old
    // saved layers (and the panel's own tests) don't need every field.
    function cloneLayer(layer) {
        var clone = extend({}, layer);

        if (layer.mask && typeof layer.mask === "object") {
            clone.mask = extend({}, layer.mask);
        }
        clone.layerType = layer.layerType === LAYER_TYPE_FOLDER ?
            LAYER_TYPE_FOLDER :
            LAYER_TYPE_PAINT;
        clone.parentId = layer.parentId || null;
        if (clone.layerType === LAYER_TYPE_FOLDER) {
            clone.expanded = layer.expanded !== false;
        } else {
            clone.opacity = normalizeLayerOpacity(clone.opacity);
        }
        return clone;
    }

    global.LayersPanel = LayersPanel;
    global.layersPanel = LayersPanel;

}(window));
