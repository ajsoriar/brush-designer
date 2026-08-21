(function(global) {

    "use strict";

    // Layers are data owned by each board (document), not by the Layers UI.
    // This module is the home for every function that manages a board's layers
    // stack. The board creates its layers here and feeds them to the LayersPanel
    // component (src/components/layersPanel) through that panel's setLayers() API.
    //
    // IMPORTANT: the shape of each layer object is shared with the LayersPanel
    // component. Any change to this structure must be reviewed against
    // src/components/layersPanel (see its example*.json files).

    var LAYER_TYPE_PAINT = "paint";
    var LAYER_TYPE_FOLDER = "folder";

    function cloneLayer(layer) {
        var copy = {};
        var key;

        for (key in layer) {
            if (Object.prototype.hasOwnProperty.call(layer, key)) {
                copy[key] = layer[key];
            }
        }

        if (layer.mask) {
            copy.mask = cloneLayer(layer.mask);
        }

        return copy;
    }

    // Initial layers stack for a new board. Returns a fresh, deep-cloned copy on
    // every call so boards never share layer references. The base layer id is
    // aligned with the board's base DOM layer (<boardId>-layer-1).
    function createInitialLayers(boardId) {
        var baseId = boardId ? (boardId + "-layer-1") : "layer-1";
        var template = [
            {
                id: baseId,
                layerType: LAYER_TYPE_PAINT,
                parentId: null,
                label: "Background",
                visible: true,
                opacity: 100,
                blocked: true,
                "order-from-the-bottom": 0,
                active: true,
                selected: true,
                background: true,
                createdAt: Date.now()
            }
        ];

        return template.map(cloneLayer);
    }

    function getTopOrder(layers) {
        var top = -1;

        layers.forEach(function(layer) {
            var order = typeof layer["order-from-the-bottom"] === "number" ?
                layer["order-from-the-bottom"] : 0;

            if (order > top) {
                top = order;
            }
        });

        return top;
    }

    function getOrderFromBottom(layer) {
        return typeof layer["order-from-the-bottom"] === "number" ?
            layer["order-from-the-bottom"] : 0;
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

    function getLayerOpacity(layer) {
        var opacity = normalizeLayerOpacity(layer && layer.opacity);

        if (layer && layer.opacity !== opacity) {
            layer.opacity = opacity;
        }

        return opacity;
    }

    function getReadableCanvasContext(canvas) {
        return canvas.getContext("2d", {
            willReadFrequently: true
        });
    }

    function applyLayerOpacityToElement(listItem, opacity) {
        if (!listItem) {
            return;
        }

        listItem.style.opacity = String(normalizeLayerOpacity(opacity) / 100);
    }

    function createLuminanceMaskCanvas(maskCanvas) {
        var alphaCanvas;
        var alphaContext;
        var sourceContext;
        var imageData;
        var data;
        var luminance;
        var i;

        if (!maskCanvas) {
            return null;
        }

        alphaCanvas = maskCanvas.ownerDocument.createElement("canvas");
        alphaCanvas.width = maskCanvas.width;
        alphaCanvas.height = maskCanvas.height;
        alphaContext = getReadableCanvasContext(alphaCanvas);
        sourceContext = getReadableCanvasContext(maskCanvas);
        imageData = sourceContext.getImageData(0, 0, maskCanvas.width, maskCanvas.height);
        data = imageData.data;

        for (i = 0; i < data.length; i += 4) {
            luminance = Math.round(
                (data[i] * 0.2126) +
                (data[i + 1] * 0.7152) +
                (data[i + 2] * 0.0722)
            );
            data[i] = 255;
            data[i + 1] = 255;
            data[i + 2] = 255;
            data[i + 3] = Math.round(luminance * (data[i + 3] / 255));
        }

        alphaContext.putImageData(imageData, 0, 0);
        return alphaCanvas;
    }

    function drawLayerWithOpacity(context, layerCanvas, layer, maskCanvas) {
        var opacity = getLayerOpacity(layer);
        var maskedCanvas;
        var maskedContext;
        var alphaMask;
        var blendMode;

        if (!context || !layerCanvas || opacity <= 0) {
            return;
        }

        if (maskCanvas) {
            maskedCanvas = layerCanvas.ownerDocument.createElement("canvas");
            maskedCanvas.width = layerCanvas.width;
            maskedCanvas.height = layerCanvas.height;
            maskedContext = maskedCanvas.getContext("2d");
            maskedContext.drawImage(layerCanvas, 0, 0);
            alphaMask = createLuminanceMaskCanvas(maskCanvas);
            if (alphaMask) {
                maskedContext.globalCompositeOperation = "destination-in";
                maskedContext.drawImage(alphaMask, 0, 0);
            }
            layerCanvas = maskedCanvas;
        }

        blendMode = layer.blendMode || layer["blend-mode"] || "source-over";
        context.save();
        context.globalCompositeOperation = blendMode;
        context.globalAlpha = opacity / 100;
        context.drawImage(layerCanvas, 0, 0);
        context.restore();
    }

    function normalizeOrders(layers) {
        layers.slice().sort(function(a, b) {
            return getOrderFromBottom(a) - getOrderFromBottom(b);
        }).forEach(function(layer, index) {
            layer["order-from-the-bottom"] = index;
        });
    }

    function findLayerByOrder(layers, order) {
        var found = null;

        layers.forEach(function(layer) {
            if (getOrderFromBottom(layer) === order) {
                found = layer;
            }
        });

        return found;
    }

    // --- Layer hierarchy helpers -------------------------------------------
    // Folders are organizational nodes mixed into the same flat board.layers
    // array as paint layers, related to each other through parentId. These
    // helpers are the single place that understands that relationship; every
    // consumer (mutations, DOM rendering, persistence) should go through them
    // instead of re-deriving parent/child/visibility logic on its own.

    function getLayerType(layer) {
        return (layer && layer.layerType === LAYER_TYPE_FOLDER) ?
            LAYER_TYPE_FOLDER :
            LAYER_TYPE_PAINT;
    }

    function isFolderLayer(layer) {
        return getLayerType(layer) === LAYER_TYPE_FOLDER;
    }

    function isPaintLayer(layer) {
        return getLayerType(layer) === LAYER_TYPE_PAINT;
    }

    function countPaintLayers(layers) {
        var count = 0;

        (layers || []).forEach(function(layer) {
            if (isPaintLayer(layer)) {
                count += 1;
            }
        });

        return count;
    }

    function getParentId(layer) {
        return (layer && layer.parentId) || null;
    }

    function findLayerNodeById(layers, layerId) {
        var found = null;

        (layers || []).forEach(function(layer) {
            if (layer.id === layerId) {
                found = layer;
            }
        });

        return found;
    }

    function getLayerParent(layers, layer) {
        var parentId = getParentId(layer);

        return parentId ? findLayerNodeById(layers, parentId) : null;
    }

    // Walks parentId links from layer up to the root, nearest ancestor first.
    // A cycle (which should never be reachable through normalizeLayerHierarchy)
    // stops the walk instead of looping forever.
    function getLayerAncestors(layers, layer) {
        var ancestors = [];
        var seen = {};
        var current = getLayerParent(layers, layer);

        while (current && !seen[current.id]) {
            ancestors.push(current);
            seen[current.id] = true;
            current = getLayerParent(layers, current);
        }

        return ancestors;
    }

    // True when reparenting nodeId under candidateParentId would create a
    // cycle: candidateParentId is nodeId itself, or candidateParentId already
    // lives inside nodeId's own subtree.
    function isSelfOrDescendant(layers, nodeId, candidateParentId) {
        var current;
        var parentId;
        var seen = {};

        if (!candidateParentId) {
            return false;
        }
        if (candidateParentId === nodeId) {
            return true;
        }

        current = findLayerNodeById(layers, candidateParentId);
        while (current && !seen[current.id]) {
            seen[current.id] = true;
            parentId = getParentId(current);
            if (parentId === nodeId) {
                return true;
            }
            current = parentId ? findLayerNodeById(layers, parentId) : null;
        }

        return false;
    }

    // Direct children of parentId (null/undefined for root), top-first (the
    // same order renderLayers uses today).
    function getChildLayers(layers, parentId) {
        var normalizedParentId = parentId || null;

        return (layers || []).filter(function(layer) {
            return getParentId(layer) === normalizedParentId;
        }).sort(function(a, b) {
            return getOrderFromBottom(b) - getOrderFromBottom(a);
        });
    }

    // IDs of rootId plus every descendant, i.e. the contiguous block that
    // must move together when rootId is a folder being moved or deleted.
    // Returns [rootId] for a paint layer, since it has no children. `visited`
    // guards against a cyclical parentId (which normalizeLayerHierarchy should
    // already have cut) turning this into infinite recursion; a node already
    // seen is dropped rather than walked again.
    function getSubtreeIds(layers, rootId, visited) {
        var seen = visited || {};
        var ids;

        if (seen[rootId]) {
            return [];
        }
        seen[rootId] = true;
        ids = [rootId];

        getChildLayers(layers, rootId).forEach(function(child) {
            ids = ids.concat(getSubtreeIds(layers, child.id, seen));
        });

        return ids;
    }

    // Produces the top-first order used by the Layers panel while keeping every
    // folder immediately followed by its descendants. Background is always the
    // last root node, which maps to order-from-the-bottom 0 below.
    function flattenLayerHierarchy(layers) {
        var ordered = [];
        var visited = {};
        var roots = getChildLayers(layers, null);

        roots.sort(function(a, b) {
            if (!!a.background !== !!b.background) {
                return a.background ? 1 : -1;
            }
            return getOrderFromBottom(b) - getOrderFromBottom(a);
        });

        function appendNode(layer) {
            if (!layer || visited[layer.id]) {
                return;
            }

            visited[layer.id] = true;
            ordered.push(layer);
            getChildLayers(layers, layer.id).forEach(appendNode);
        }

        roots.forEach(appendNode);

        // Invalid relationships should already be repaired, but retaining any
        // unvisited node is safer than losing user data if a future schema adds
        // another relationship rule.
        layers.forEach(appendNode);
        return ordered;
    }

    // A node is effectively visible only when it and every ancestor folder
    // are individually visible. Toggling a folder's own `visible` flag never
    // rewrites descendant flags, so this must be checked at read time rather
    // than assumed from the node's own flag.
    function isEffectivelyVisible(layers, layer) {
        if (!layer || layer.visible === false) {
            return false;
        }

        return getLayerAncestors(layers, layer).every(function(ancestor) {
            return ancestor.visible !== false;
        });
    }

    // A node is effectively blocked when it or any ancestor folder is blocked.
    // Background's permanent `blocked` flag is structural only: it keeps that
    // layer fixed at the bottom of the stack, but must not lock its paint canvas.
    function isEffectivelyBlocked(layers, layer) {
        if (!layer) {
            return false;
        }
        if (layer.blocked === true && !layer.background) {
            return true;
        }

        return getLayerAncestors(layers, layer).some(function(ancestor) {
            return ancestor.blocked === true && !ancestor.background;
        });
    }

    // Repairs a raw layers array so the hierarchy invariants hold before it is
    // used: every node gets an explicit layerType/parentId, duplicate ids are
    // dropped (first occurrence wins), any parentId that is unknown, not a
    // folder, or would create a cycle is cleared to root, and a `background`
    // node is forced back to paint/root regardless of what it was loaded as.
    // Nothing here is silent: every correction pushes a human-readable message
    // onto the returned `warnings` array so a caller (e.g. the project loader)
    // can surface it instead of the drop/fix going unnoticed. Returns
    // { layers, warnings } - the surviving node objects are mutated in place,
    // but a new array is returned with the normalized order applied.
    function normalizeLayerHierarchy(layers) {
        var seenIds = {};
        var deduped = [];
        var warnings = [];
        var backgroundLayers;
        var primaryBackground;
        var contiguousProblems = [];
        var createdAtSeed = Date.now();

        (layers || []).forEach(function(layer) {
            if (!layer || !layer.id) {
                return;
            }
            if (seenIds[layer.id]) {
                warnings.push("dropped duplicate layer id: " + layer.id);
                return;
            }

            seenIds[layer.id] = true;
            layer.layerType = getLayerType(layer);
            layer.parentId = getParentId(layer);
            if (typeof layer.createdAt !== "number" || !isFinite(layer.createdAt)) {
                layer.createdAt = createdAtSeed + deduped.length;
            }
            deduped.push(layer);
        });

        backgroundLayers = deduped.filter(function(layer) {
            return layer.background === true;
        }).sort(function(a, b) {
            return getOrderFromBottom(a) - getOrderFromBottom(b);
        });
        primaryBackground = backgroundLayers[0] || null;
        backgroundLayers.slice(1).forEach(function(layer) {
            layer.background = false;
            warnings.push(
                "extra background layer " + layer.id + " was converted to a normal paint layer"
            );
        });

        deduped.forEach(function(layer) {
            var parentId;
            var parent;

            if (layer === primaryBackground) {
                if (layer.layerType !== LAYER_TYPE_PAINT) {
                    warnings.push(
                        "background layer " + layer.id + " was not a paint layer, corrected to paint"
                    );
                    layer.layerType = LAYER_TYPE_PAINT;
                }
                if (layer.parentId) {
                    warnings.push(
                        "background layer " + layer.id + " had a parentId, moved to root"
                    );
                    layer.parentId = null;
                }
                return;
            }

            parentId = getParentId(layer);
            if (!parentId) {
                return;
            }

            parent = findLayerNodeById(deduped, parentId);
            if (!parent) {
                warnings.push(
                    "layer " + layer.id + " had an unknown parentId, moved to root: " + parentId
                );
                layer.parentId = null;
            } else if (!isFolderLayer(parent)) {
                warnings.push(
                    "layer " + layer.id + " had a non-folder parentId, moved to root: " + parentId
                );
                layer.parentId = null;
            } else if (isSelfOrDescendant(deduped, layer.id, parentId)) {
                warnings.push(
                    "layer " + layer.id + " had a cyclical parentId, moved to root: " + parentId
                );
                layer.parentId = null;
            }
        });

        validateContiguousBlocks(deduped, contiguousProblems);
        contiguousProblems.forEach(function(problem) {
            warnings.push("normalized " + problem);
        });

        // Flatten the validated tree rather than merely sorting numeric order.
        // This repairs interleaved folder descendants and preserves the single
        // global order contract used by the canvas stack.
        deduped = flattenLayerHierarchy(deduped);
        deduped.forEach(function(layer, index) {
            layer["order-from-the-bottom"] = deduped.length - 1 - index;
        });

        return { layers: deduped, warnings: warnings };
    }

    // Confirms each folder's subtree (itself plus every descendant) occupies a
    // contiguous run of order-from-the-bottom values, appending a message to
    // problems for each folder that does not.
    function validateContiguousBlocks(layers, problems) {
        layers.forEach(function(layer) {
            var orders;
            var min;
            var max;

            if (!isFolderLayer(layer)) {
                return;
            }

            orders = getSubtreeIds(layers, layer.id).map(function(id) {
                return getOrderFromBottom(findLayerNodeById(layers, id));
            }).sort(function(a, b) {
                return a - b;
            });
            min = orders[0];
            max = orders[orders.length - 1];

            if (max - min + 1 !== orders.length) {
                problems.push(
                    "folder " + layer.id + " subtree is not a contiguous order block"
                );
            }
        });
    }

    // Confirms every `background` node is a paint layer, sits at root
    // (parentId null), is alone (at most one per board), and stays at the
    // very bottom of the stack (the lowest order-from-the-bottom value).
    function validateBackgroundInvariants(layers, problems) {
        var backgroundLayers = layers.filter(function(layer) {
            return layer.background === true;
        });
        var bottomOrder;

        if (backgroundLayers.length > 1) {
            problems.push("more than one layer is flagged as background");
        }

        backgroundLayers.forEach(function(layer) {
            if (!isPaintLayer(layer)) {
                problems.push("background layer " + layer.id + " must be a paint layer");
            }
            if (getParentId(layer) !== null) {
                problems.push("background layer " + layer.id + " must stay at root (parentId null)");
            }
        });

        if (layers.length && backgroundLayers.length) {
            bottomOrder = Math.min.apply(null, layers.map(getOrderFromBottom));
            backgroundLayers.forEach(function(layer) {
                if (getOrderFromBottom(layer) !== bottomOrder) {
                    problems.push(
                        "background layer " + layer.id + " must stay at the bottom of the stack"
                    );
                }
            });
        }
    }

    // Dev-only runtime safety net (this project has no automated test
    // harness): logs every hierarchy invariant violation it finds and returns
    // whether the board's layers passed. Intended to be called after every
    // hierarchy mutation while that logic is being built out.
    function validateHierarchyInvariants(board) {
        var layers = (board && board.layers) || [];
        var seenIds = {};
        var problems = [];

        layers.forEach(function(layer) {
            if (seenIds[layer.id]) {
                problems.push("duplicate layer id: " + layer.id);
            }
            seenIds[layer.id] = true;
        });

        layers.forEach(function(layer) {
            var parentId = getParentId(layer);
            var parent;

            if (!parentId) {
                return;
            }

            parent = findLayerNodeById(layers, parentId);
            if (!parent) {
                problems.push(
                    "layer " + layer.id + " has an unknown parentId: " + parentId
                );
            } else if (!isFolderLayer(parent)) {
                problems.push(
                    "layer " + layer.id + " has a non-folder parent: " + parentId
                );
            } else if (isSelfOrDescendant(layers, layer.id, parentId)) {
                problems.push(
                    "layer " + layer.id + " has a cyclical parentId: " + parentId
                );
            }
        });

        validateContiguousBlocks(layers, problems);
        validateBackgroundInvariants(layers, problems);

        problems.forEach(function(problem) {
            console.error("[layersManager] hierarchy invariant violated: " + problem);
        });

        return !problems.length;
    }

    // --- End layer hierarchy helpers ----------------------------------------

    function getNextLayerNumber(board) {
        board.layerSequence = (board.layerSequence || 1) + 1;
        return board.layerSequence;
    }

    function getLayerElement(board, layerId) {
        if (!board || !board.layersElement) {
            return null;
        }

        return board.layersElement.querySelector('[data-layer="' + layerId + '"]');
    }

    function getLayerCanvas(board, layerId) {
        var layerElement = getLayerElement(board, layerId);

        return layerElement &&
            layerElement.querySelector('[data-paint-target="board"]');
    }

    function getLayerById(board, layerId) {
        var found = null;

        if (!board || !board.layers) {
            return null;
        }

        board.layers.forEach(function(layer) {
            if (layer.id === layerId) {
                found = layer;
            }
        });

        return found;
    }

    function getLayerMaskCanvas(board, layerId) {
        var layerElement = getLayerElement(board, layerId);

        return layerElement &&
            layerElement.querySelector('[data-paint-target="mask"]');
    }

    var maskAntialiasingEnabled = false;
    var maskFeatherPixels = 0;

    function setMaskAntialiasing(enabled) {
        maskAntialiasingEnabled = !!enabled;
    }

    function getMaskAntialiasing() {
        return maskAntialiasingEnabled;
    }

    // Feathering is a wider, explicit blur radius (in pixels) applied on top
    // of a hard selection edge - distinct from plain antialiasing, which is
    // just the ~1px softness Canvas2D's own rasterizer produces. 0 disables
    // it.
    function setMaskFeather(pixels) {
        var value = Number(pixels);

        maskFeatherPixels = isFinite(value) && value > 0 ? value : 0;
    }

    function getMaskFeather() {
        return maskFeatherPixels;
    }

    // Selections are stored as antialiased white shapes on a transparent
    // canvas (plain canvas fill(), soft edges). When mask antialiasing is
    // off, edge pixels are snapped to fully opaque/transparent so the
    // resulting layer mask has a hard black/white boundary instead of a
    // partial-alpha gradient.
    function createBinarizedSelectionMask(maskCanvas) {
        var binarized = maskCanvas.ownerDocument.createElement("canvas");
        var context;
        var sourceContext;
        var imageData;
        var data;
        var i;
        var visible;

        binarized.width = maskCanvas.width;
        binarized.height = maskCanvas.height;
        context = getReadableCanvasContext(binarized);
        sourceContext = getReadableCanvasContext(maskCanvas);
        imageData = sourceContext.getImageData(0, 0, maskCanvas.width, maskCanvas.height);
        data = imageData.data;

        for (i = 0; i < data.length; i += 4) {
            visible = data[i + 3] >= 128;
            data[i] = visible ? 255 : 0;
            data[i + 1] = visible ? 255 : 0;
            data[i + 2] = visible ? 255 : 0;
            data[i + 3] = visible ? 255 : 0;
        }

        context.putImageData(imageData, 0, 0);
        return binarized;
    }

    // Blurs a hard-edged copy of the selection over featherPixels, producing
    // a graduated black-to-white transition band of roughly that width.
    function createFeatheredSelectionMask(maskCanvas, featherPixels) {
        var hardMask = createBinarizedSelectionMask(maskCanvas);
        var feathered = maskCanvas.ownerDocument.createElement("canvas");
        var context;

        feathered.width = maskCanvas.width;
        feathered.height = maskCanvas.height;
        context = feathered.getContext("2d");
        context.filter = "blur(" + featherPixels + "px)";
        context.drawImage(hardMask, 0, 0);
        context.filter = "none";

        return feathered;
    }

    // Generic entry point shared by every consumer that needs to turn a B/W
    // mask-like canvas (selection mask, layer mask, ...) into a version that
    // matches an explicit {feather, antiAlias} pair. Feather (a blur radius
    // in pixels) takes priority over antiAlias when greater than 0. This is
    // the single implementation of the binarize/feather logic - callers pass
    // their own settings instead of reading module-level state, so it works
    // equally well for paintBoard.js's per-selection options and for this
    // module's own mask-level defaults.
    function applyMaskFeatherOptions(maskCanvas, options) {
        var settings = options || {};
        var feather = Number(settings.feather) || 0;

        if (feather > 0) {
            return createFeatheredSelectionMask(maskCanvas, feather);
        }

        if (!settings.antiAlias) {
            return createBinarizedSelectionMask(maskCanvas);
        }

        return maskCanvas;
    }

    function selectionMaskMatchesCurrentMaskOptions(maskCanvas) {
        var options = maskCanvas && maskCanvas.selectionFeatherOptions;

        return !!options &&
            Number(options.feather) === maskFeatherPixels &&
            !!options.antiAlias === maskAntialiasingEnabled;
    }

    function createLayerMaskCanvas(board, layerId) {
        var layerElement = getLayerElement(board, layerId);
        var layerCanvas = getLayerCanvas(board, layerId);
        var maskCanvas;
        var maskContext;
        var selectionSource;

        if (!layerElement || !layerCanvas) {
            return null;
        }

        maskCanvas = getLayerMaskCanvas(board, layerId);
        if (maskCanvas) {
            return maskCanvas;
        }

        maskCanvas = layerCanvas.ownerDocument.createElement("canvas");
        maskCanvas.className = "paint-board-canvas paint-board-mask-canvas";
        maskCanvas.setAttribute("data-paint-target", "mask");
        maskCanvas.width = layerCanvas.width;
        maskCanvas.height = layerCanvas.height;
        maskCanvas.style.display = "none";
        maskCanvas.style.width = layerCanvas.style.width;
        maskCanvas.style.height = layerCanvas.style.height;

        maskContext = getReadableCanvasContext(maskCanvas);
        if (board && board.selection && board.selection.maskCanvas) {
            selectionSource = selectionMaskMatchesCurrentMaskOptions(board.selection.maskCanvas) ?
                board.selection.maskCanvas :
                applyMaskFeatherOptions(board.selection.maskCanvas, {
                    feather: maskFeatherPixels,
                    antiAlias: maskAntialiasingEnabled
                });
            maskContext.fillStyle = "#000000";
            maskContext.fillRect(0, 0, maskCanvas.width, maskCanvas.height);
            maskContext.drawImage(selectionSource, 0, 0);
        } else {
            maskContext.fillStyle = "#ffffff";
            maskContext.fillRect(0, 0, maskCanvas.width, maskCanvas.height);
        }

        layerElement.appendChild(maskCanvas);
        applyLayerMaskToElement(board, layerId);
        return maskCanvas;
    }

    function applyLayerMaskToElement(board, layerId) {
        var layer = getLayerById(board, layerId);
        var layerElement = getLayerElement(board, layerId);
        var maskCanvas = getLayerMaskCanvas(board, layerId);
        var alphaMask;
        var maskUrl;

        if (!layerElement) {
            return false;
        }

        if (!layer || !layer.mask || !maskCanvas) {
            layerElement.style.maskImage = "";
            layerElement.style.maskMode = "";
            layerElement.style.maskRepeat = "";
            layerElement.style.maskSize = "";
            layerElement.style.webkitMaskImage = "";
            layerElement.style.webkitMaskRepeat = "";
            layerElement.style.webkitMaskSize = "";
            return true;
        }

        alphaMask = createLuminanceMaskCanvas(maskCanvas);
        maskUrl = "url(" + (alphaMask || maskCanvas).toDataURL() + ")";
        layerElement.style.maskImage = maskUrl;
        layerElement.style.maskMode = "alpha";
        layerElement.style.maskRepeat = "no-repeat";
        layerElement.style.maskSize = "100% 100%";
        layerElement.style.webkitMaskImage = maskUrl;
        layerElement.style.webkitMaskRepeat = "no-repeat";
        layerElement.style.webkitMaskSize = "100% 100%";
        return true;
    }

    function applyLayerMasksToElements(board) {
        if (!board || !board.layers) {
            return false;
        }

        board.layers.forEach(function(layer) {
            if (layer && layer.mask) {
                applyLayerMaskToElement(board, layer.id);
            }
        });
        return true;
    }

    function syncLayerOrderInDom(board) {
        board.layers.forEach(function(layer) {
            var listItem = getLayerElement(board, layer.id);

            if (listItem) {
                listItem.style.zIndex = String(getOrderFromBottom(layer));
                applyLayerOpacityToElement(listItem, getLayerOpacity(layer));
            }
        });
    }

    // Creates the DOM <li> (with its own canvas) for a new layer and appends it
    // on top of the board's <ol> layers stack (board.layersElement).
    function createLayerElement(board, layerId, orderFromBottom) {
        var doc = (board.layersElement && board.layersElement.ownerDocument) || document;
        var listItem = doc.createElement("li");
        var canvas = doc.createElement("canvas");

        listItem.id = layerId;
        listItem.className = "paint-board-layer";
        listItem.setAttribute("data-layer", layerId);
        listItem.setAttribute("data-type", "CANVAS");
        listItem.style.zIndex = String(typeof orderFromBottom === "number" ? orderFromBottom : 0);
        listItem.style.width = board.width + "px";
        listItem.style.height = board.height + "px";

        canvas.id = layerId + "-canvas";
        canvas.className = "paint-board-canvas";
        canvas.setAttribute("data-paint-target", "board");
        canvas.width = board.width;
        canvas.height = board.height;
        canvas.style.width = board.width + "px";
        canvas.style.height = board.height + "px";

        listItem.appendChild(canvas);
        board.layersElement.appendChild(listItem);

        return listItem;
    }

    // Removes the DOM <li> of a layer from the board's <ol> layers stack.
    function removeLayerElement(board, layerId) {
        var doc = (board.layersElement && board.layersElement.ownerDocument) || document;
        var listItem = doc.getElementById(layerId);

        if (listItem && listItem.parentNode) {
            listItem.parentNode.removeChild(listItem);
        }
    }

    // Switches the board's active paint target to the given layer. The board's
    // canvas/context are redirected to that layer's own canvas, so painting goes
    // to the selected layer even when other layers are stacked on top of it
    // (Photoshop-style layers). Returns true when the layer was activated.
    function setLayerSelection(board, selectedLayerIds, activeLayerId, paintTarget) {
        var listItem = null;
        var canvas;
        var validSelectedIds = [];
        var target = paintTarget === "mask" ? "mask" : "board";
        var activeLayer;

        selectedLayerIds = selectedLayerIds || [];
        board.layers.forEach(function(layer) {
            if (selectedLayerIds.indexOf(layer.id) >= 0) {
                validSelectedIds.push(layer.id);
            }
        });

        if (!activeLayerId || !getLayerElement(board, activeLayerId)) {
            activeLayerId = validSelectedIds[validSelectedIds.length - 1] ||
                (board.layers[0] && board.layers[0].id);
        }
        if (!activeLayerId) {
            return false;
        }
        if (validSelectedIds.indexOf(activeLayerId) < 0) {
            validSelectedIds.push(activeLayerId);
        }

        listItem = getLayerElement(board, activeLayerId);

        if (!listItem) {
            listItem = document.getElementById(activeLayerId);
        }

        activeLayer = getLayerById(board, activeLayerId);
        if (target === "mask" && activeLayer && activeLayer.mask) {
            canvas = createLayerMaskCanvas(board, activeLayerId);
        } else {
            target = "board";
            canvas = getLayerCanvas(board, activeLayerId);
        }

        if (!listItem || !canvas) {
            return false;
        }

        board.activeLayerElement = listItem;
        board.activeLayerId = activeLayerId;
        board.activeNodeId = activeLayerId;
        board.activePaintTarget = target;
        board.inputCanvas = getLayerCanvas(board, activeLayerId);
        board.selectedLayerIds = validSelectedIds.slice();
        board.canvas = canvas;
        board.context = getReadableCanvasContext(canvas);

        board.layers.forEach(function(layer) {
            layer.active = layer.id === activeLayerId;
            layer.selected = validSelectedIds.indexOf(layer.id) >= 0;
            if (layer.active) {
                layer.activePaintTarget = target;
            } else {
                delete layer.activePaintTarget;
            }
        });

        // Debug-only marker: tag the active layer element with the ACTIVE-LAYER
        // class so it can be visually spotted (the class itself is empty).
        if (board.layersElement) {
            var previousActive = board.layersElement.querySelectorAll(".ACTIVE-LAYER");
            for (var i = 0; i < previousActive.length; i++) {
                previousActive[i].classList.remove("ACTIVE-LAYER");
            }
        }
        listItem.classList.add("ACTIVE-LAYER");

        return true;
    }

    // Applies each paint layer's own visibility together with the visibility
    // inherited from all ancestor folders. Folder nodes have no board DOM
    // element, so their state is reflected through their paint descendants.
    function syncEffectiveLayerVisibility(board) {
        if (!board || !board.layers) {
            return;
        }

        board.layers.forEach(function(layer) {
            var listItem;

            if (!isPaintLayer(layer)) {
                return;
            }

            listItem = getLayerElement(board, layer.id);
            if (listItem) {
                listItem.style.display = isEffectivelyVisible(board.layers, layer) ?
                    "" :
                    "none";
            }
        });
    }

    // Updates a paint or folder node's own flag, then reapplies effective
    // visibility to every paint canvas. Returns true for folders too, even
    // though folders intentionally have no <li> in the board canvas stack.
    function setLayerVisibility(board, layerId, visible) {
        var isVisible = visible !== false;
        var layerFound = false;

        board.layers.forEach(function(layer) {
            if (layer.id === layerId) {
                layer.visible = isVisible;
                layerFound = true;
            }
        });

        if (layerFound) {
            syncEffectiveLayerVisibility(board);
        }

        return layerFound;
    }

    // Expanded is presentation metadata owned by the board's folder node, so
    // rebuilding/synchronizing the Layers panel preserves the user's choice.
    function setFolderExpanded(board, folderId, expanded) {
        var folder = findLayerNodeById(board.layers, folderId);

        if (!isFolderLayer(folder)) {
            return false;
        }

        folder.expanded = expanded !== false;
        return true;
    }

    // Synchronizes layer opacity in board data and DOM. Opacity is stored as an
    // integer percentage in the [0..100] range.
    function setLayerOpacity(board, layerId, opacity) {
        var listItem = getLayerElement(board, layerId);
        var layerFound = false;
        var normalized = normalizeLayerOpacity(opacity);

        board.layers.forEach(function(layer) {
            if (layer.id === layerId) {
                layer.opacity = normalized;
                layerFound = true;
            }
        });

        if (listItem) {
            applyLayerOpacityToElement(listItem, normalized);
        }

        return layerFound;
    }

    // Synchronizes the locked state in the board-owned layers data. Background
    // remains permanently locked and is not changed through this operation.
    function setLayerBlocked(board, layerId, blocked) {
        var layerFound = false;

        board.layers.forEach(function(layer) {
            if (layer.id === layerId && !layer.background) {
                layer.blocked = blocked === true;
                layerFound = true;
            }
        });

        return layerFound;
    }

    function setLayerLabel(board, layerId, label) {
        var layerFound = false;

        board.layers.forEach(function(layer) {
            if (layer.id === layerId) {
                layer.label = String(label || "");
                layerFound = true;
            }
        });

        return layerFound;
    }

    // Synchronizes mask metadata in the board-owned layers data. Passing null
    // removes the mask. Background layers never accept masks.
    function setLayerMask(board, layerId, mask) {
        var layerFound = false;

        board.layers.forEach(function(layer) {
            if (layer.id !== layerId || layer.background) {
                return;
            }

            if (mask && typeof mask === "object") {
                layer.mask = cloneLayer(mask);
                createLayerMaskCanvas(board, layerId);
            } else {
                delete layer.mask;
                if (board.activeLayerId === layerId &&
                    board.activePaintTarget === "mask") {
                    setLayerSelection(board, board.selectedLayerIds, layerId, "board");
                }
            }
            applyLayerMaskToElement(board, layerId);
            layerFound = true;
        });

        return layerFound;
    }

    // Applies the order emitted by LayersPanel to the board layers and updates
    // visual stacking using z-index. Canvases are not recreated, so drawing data
    // is preserved.
    function setLayersOrder(board, orderedLayers) {
        var orderById = {};
        var changed = false;

        if (!orderedLayers || typeof orderedLayers.length !== "number") {
            return false;
        }

        orderedLayers.forEach(function(layer) {
            if (!layer || !layer.id) {
                return;
            }

            orderById[layer.id] = typeof layer["order-from-the-bottom"] === "number" ?
                layer["order-from-the-bottom"] : 0;
        });

        board.layers.forEach(function(layer) {
            if (!Object.prototype.hasOwnProperty.call(orderById, layer.id)) {
                return;
            }

            if (getOrderFromBottom(layer) !== orderById[layer.id]) {
                layer["order-from-the-bottom"] = orderById[layer.id];
                changed = true;
            }
        });

        if (!changed) {
            return false;
        }

        normalizeOrders(board.layers);
        syncLayerOrderInDom(board);
        return true;
    }

    // Resolves where a new paint layer should land. `options.insertAboveId`
    // (used by duplicateActiveLayer) always wins and places the new layer
    // directly above that specific node, in its parent - regardless of
    // whatever board.activeNodeId currently is. Otherwise this follows the
    // generic "Add Layer" rule: above the focused node, using its parent: if
    // the focused node is a folder, the new layer goes inside it (at the top,
    // expanding it) instead of becoming its sibling.
    function resolveNewLayerPlacement(board, options) {
        var settings = options || {};
        var reference = settings.insertAboveId ?
            findLayerNodeById(board.layers, settings.insertAboveId) :
            findLayerNodeById(board.layers, board.activeNodeId || board.activeLayerId);
        var descendIntoFolder = !settings.insertAboveId && reference && isFolderLayer(reference);
        var folderChildren;

        if (descendIntoFolder) {
            folderChildren = getChildLayers(board.layers, reference.id);
            reference.expanded = true;

            return {
                parentId: reference.id,
                // A non-empty folder: insert above its current top child, so
                // the new layer becomes the new top child (the folder itself,
                // ordered above that child, shifts up along with it - see the
                // shift-by-1 loop in addLayer). An empty folder has no child
                // to reference, so insert one order below the folder itself;
                // shifting everything above that (the folder included) up by
                // 1 keeps the folder as the top of its own block instead of
                // ending up underneath the layer just added inside it.
                referenceOrder: folderChildren.length ?
                    getOrderFromBottom(folderChildren[0]) :
                    getOrderFromBottom(reference) - 1
            };
        }

        if (reference) {
            return {
                parentId: getParentId(reference),
                referenceOrder: getOrderFromBottom(reference)
            };
        }

        return { parentId: null, referenceOrder: getTopOrder(board.layers) };
    }

    // Adds a new layer immediately above the active layer (or inside the
    // active folder - see resolveNewLayerPlacement): updates the board's
    // layers data structure and creates the matching <li> (id
    // "<boardId>-layer-<n>") inside the board's <ol>. The new layer becomes
    // the active/selected layer. Returns a copy of the new layer.
    function addLayer(board, options) {
        var settings = options || {};
        var number = getNextLayerNumber(board);
        var layerId = board.id + "-layer-" + number;
        var placement = resolveNewLayerPlacement(board, settings);
        var layerData = {
            id: layerId,
            layerType: LAYER_TYPE_PAINT,
            parentId: placement.parentId,
            label: settings.label || ("Layer " + number),
            visible: true,
            opacity: normalizeLayerOpacity(settings.opacity),
            blocked: false,
            "order-from-the-bottom": 0,
            active: false,
            selected: false,
            createdAt: Date.now()
        };

        board.layers.forEach(function(layer) {
            if (getOrderFromBottom(layer) > placement.referenceOrder) {
                layer["order-from-the-bottom"] = getOrderFromBottom(layer) + 1;
            }
        });

        layerData["order-from-the-bottom"] = placement.referenceOrder + 1;
        board.layers.push(layerData);

        createLayerElement(board, layerId, layerData["order-from-the-bottom"]);
        syncLayerOrderInDom(board);
        syncEffectiveLayerVisibility(board);
        setLayerOpacity(board, layerId, layerData.opacity);
        setActiveNode(board, layerId);
        validateHierarchyInvariants(board);

        return cloneLayer(layerData);
    }

    // Duplicates the active layer immediately above itself. Pixel data and the
    // layer's editable metadata are copied, but a duplicated Background always
    // becomes a normal, unlocked layer.
    function duplicateActiveLayer(board) {
        var sourceLayer;
        var duplicatedLayer;
        var duplicatedLayerData;
        var sourceCanvas;
        var duplicatedCanvas;
        var sourceMaskCanvas;
        var duplicatedMaskCanvas;

        if (!board || !board.activeLayerId) {
            return null;
        }

        sourceLayer = board.layers.filter(function(layer) {
            return layer.id === board.activeLayerId;
        })[0] || null;
        if (!sourceLayer) {
            return null;
        }

        duplicatedLayer = addLayer(board, {
            label: (sourceLayer.label || "Layer") + " Copy",
            insertAboveId: sourceLayer.id
        });
        if (!duplicatedLayer) {
            return null;
        }

        duplicatedLayerData = board.layers.filter(function(layer) {
            return layer.id === duplicatedLayer.id;
        })[0] || null;
        if (!duplicatedLayerData) {
            return null;
        }

        duplicatedLayerData.visible = sourceLayer.visible !== false;
        duplicatedLayerData.opacity = getLayerOpacity(sourceLayer);
        duplicatedLayerData.blocked = sourceLayer.background ?
            false :
            sourceLayer.blocked === true;
        duplicatedLayerData.background = false;

        if (sourceLayer.mask) {
            duplicatedLayerData.mask = cloneLayer(sourceLayer.mask);
            duplicatedLayerData.mask.id = duplicatedLayerData.id + "-mask";
        }

        sourceCanvas = getLayerCanvas(board, sourceLayer.id);
        duplicatedCanvas = getLayerCanvas(board, duplicatedLayerData.id);

        if (sourceCanvas && duplicatedCanvas) {
            duplicatedCanvas.getContext("2d").drawImage(sourceCanvas, 0, 0);
        }
        if (sourceLayer.mask) {
            sourceMaskCanvas = getLayerMaskCanvas(board, sourceLayer.id);
            duplicatedMaskCanvas = createLayerMaskCanvas(board, duplicatedLayerData.id);
            if (sourceMaskCanvas && duplicatedMaskCanvas) {
                duplicatedMaskCanvas.getContext("2d").clearRect(
                    0,
                    0,
                    duplicatedMaskCanvas.width,
                    duplicatedMaskCanvas.height
                );
                duplicatedMaskCanvas.getContext("2d").drawImage(sourceMaskCanvas, 0, 0);
                applyLayerMaskToElement(board, duplicatedLayerData.id);
            }
        }
        syncEffectiveLayerVisibility(board);
        setLayerOpacity(board, duplicatedLayerData.id, duplicatedLayerData.opacity);

        setActiveLayer(board, duplicatedLayerData.id);
        return cloneLayer(duplicatedLayerData);
    }

    function getNextFolderNumber(board) {
        board.folderSequence = (board.folderSequence || 0) + 1;
        return board.folderSequence;
    }

    // board.id + Date.now() with a numeric suffix on collision, per the
    // folders data contract - IDs are never rewritten later, only guarded
    // against clashing with an existing one at creation time.
    function generateFolderId(board) {
        var base = board.id + "-folder-" + Date.now();
        var id = base;
        var suffix = 1;

        while (findLayerNodeById(board.layers, id)) {
            suffix += 1;
            id = base + "-" + suffix;
        }

        return id;
    }

    // Creates an empty, expanded folder as a sibling of the focused node (or
    // at root, directly above Background, when nothing is focused), using
    // that node's own parent. Unlike addLayer, a folder never nests inside
    // the focused node even when that node is itself a folder - the new
    // folder is always a sibling, per the folders interaction rules. Returns
    // a copy of the new folder.
    function addFolder(board, options) {
        var settings = options || {};
        var number = getNextFolderNumber(board);
        var folderId = generateFolderId(board);
        var backgroundLayer = board.layers.filter(function(layer) {
            return layer.background;
        })[0] || null;
        var reference = findLayerNodeById(board.layers, board.activeNodeId || board.activeLayerId) ||
            backgroundLayer;
        var parentId = reference ? getParentId(reference) : null;
        var referenceOrder = reference ? getOrderFromBottom(reference) : getTopOrder(board.layers);
        var folderData = {
            id: folderId,
            layerType: LAYER_TYPE_FOLDER,
            parentId: parentId,
            label: settings.label || ("Group " + number),
            visible: true,
            blocked: false,
            "order-from-the-bottom": 0,
            selected: false,
            expanded: true,
            createdAt: Date.now()
        };

        board.layers.forEach(function(layer) {
            if (getOrderFromBottom(layer) > referenceOrder) {
                layer["order-from-the-bottom"] = getOrderFromBottom(layer) + 1;
            }
        });

        folderData["order-from-the-bottom"] = referenceOrder + 1;
        board.layers.push(folderData);

        setActiveNode(board, folderId);
        validateHierarchyInvariants(board);

        return cloneLayer(folderData);
    }

    // Moves nodeId - a paint layer or an entire folder subtree, relocated as
    // one contiguous block - to be a child of targetParentId (null for root),
    // positioned immediately above targetBeforeId among its new siblings (or
    // immediately below it when insertAfter is true), or at the top of that
    // parent's children when targetBeforeId is omitted (the default for
    // dropping directly on a folder). Rejects Background, parenting under a
    // non-folder, and parenting under nodeId itself or one of its own
    // descendants. Returns true on success.
    function moveLayerNode(board, nodeId, targetParentId, targetBeforeId, insertAfter) {
        var node = findLayerNodeById(board.layers, nodeId);
        var newParentId = targetParentId || null;
        var newParent;
        var targetBefore;
        var movingIds;
        var siblings;
        var insertAt;

        if (!node || node.background) {
            return false;
        }

        if (newParentId) {
            newParent = findLayerNodeById(board.layers, newParentId);
            if (!newParent || !isFolderLayer(newParent)) {
                return false;
            }
        }
        if (isSelfOrDescendant(board.layers, nodeId, newParentId)) {
            return false;
        }

        if (targetBeforeId) {
            if (targetBeforeId === nodeId) {
                return false;
            }
            targetBefore = findLayerNodeById(board.layers, targetBeforeId);
            if (!targetBefore ||
                getParentId(targetBefore) !== newParentId ||
                getSubtreeIds(board.layers, nodeId).indexOf(targetBeforeId) >= 0) {
                return false;
            }
        }

        movingIds = getSubtreeIds(board.layers, nodeId);
        siblings = getChildLayers(board.layers, newParentId).filter(function(layer) {
            return movingIds.indexOf(layer.id) < 0;
        });

        insertAt = targetBeforeId ?
            siblings.map(function(layer) {
                return layer.id;
            }).indexOf(targetBeforeId) :
            0;
        if (insertAt < 0) {
            insertAt = 0;
        }
        if (insertAfter && targetBeforeId) {
            insertAt += 1;
        }

        siblings.splice(insertAt, 0, node);
        siblings.forEach(function(layer, index) {
            layer["order-from-the-bottom"] = siblings.length - index;
        });

        node.parentId = newParentId;

        board.layers = flattenLayerHierarchy(board.layers);
        board.layers.forEach(function(layer, index) {
            layer["order-from-the-bottom"] = board.layers.length - 1 - index;
        });

        syncLayerOrderInDom(board);
        syncEffectiveLayerVisibility(board);
        validateHierarchyInvariants(board);

        return true;
    }

    // Of the given nodeIds, keeps only those whose ancestor chain does not
    // already contain another id from the same list - moving an ancestor
    // already relocates its whole subtree, so a selected descendant is
    // redundant (and would otherwise fight the ancestor's own move).
    function getTopLevelNodeIds(layers, nodeIds) {
        return nodeIds.filter(function(id) {
            var node = findLayerNodeById(layers, id);

            if (!node) {
                return false;
            }

            return !getLayerAncestors(layers, node).some(function(ancestor) {
                return nodeIds.indexOf(ancestor.id) >= 0;
            });
        });
    }

    // Moves every top-level node among nodeIds to the same target position,
    // preserving their relative top-to-bottom order - the multi-selection
    // counterpart of moveLayerNode. Calls to moveLayerNode() for a fixed
    // "before an existing sibling" reference must run oldest-on-top-first
    // (forward) so each new node lands just above the reference and below
    // the previously placed ones; a "top of parent" or "after a reference"
    // target instead has every node compete for the same fixed slot, so
    // processing must run in reverse to end up in the original order. Returns
    // true if at least one node moved.
    function moveLayerNodes(board, nodeIds, targetParentId, targetBeforeId, insertAfter) {
        var topLevelIds = getTopLevelNodeIds(board.layers, nodeIds || []);
        var topFirstIds = topLevelIds.slice().sort(function(a, b) {
            return getOrderFromBottom(findLayerNodeById(board.layers, b)) -
                getOrderFromBottom(findLayerNodeById(board.layers, a));
        });
        var fixedSlotTarget = !targetBeforeId || insertAfter;
        var orderedIds = fixedSlotTarget ? topFirstIds.slice().reverse() : topFirstIds;
        var movedAny = false;

        orderedIds.forEach(function(id) {
            if (moveLayerNode(board, id, targetParentId, targetBeforeId, insertAfter)) {
                movedAny = true;
            }
        });

        return movedAny;
    }

    // Removes folderId but keeps its direct children, reparenting them to the
    // folder's own parent at the position the folder used to occupy (their
    // relative order among themselves, already contiguous inside the folder's
    // old block, carries over unchanged). Returns true on success.
    function ungroupFolder(board, folderId) {
        var folder = findLayerNodeById(board.layers, folderId);
        var parentId;
        var children;

        if (!folder || !isFolderLayer(folder)) {
            return false;
        }

        parentId = getParentId(folder);
        children = getChildLayers(board.layers, folderId);
        children.forEach(function(child) {
            child.parentId = parentId;
        });

        board.layers = board.layers.filter(function(layer) {
            return layer.id !== folderId;
        });
        board.layers = flattenLayerHierarchy(board.layers);
        board.layers.forEach(function(layer, index) {
            layer["order-from-the-bottom"] = board.layers.length - 1 - index;
        });

        syncLayerOrderInDom(board);
        syncEffectiveLayerVisibility(board);
        if (board.activeNodeId === folderId) {
            setActiveNode(
                board,
                (children[0] && children[0].id) ||
                    parentId ||
                    (board.layers[0] && board.layers[0].id)
            );
        }
        validateHierarchyInvariants(board);

        return true;
    }

    // A layer's own `blocked` flag (never the inherited/effective one) still
    // guards removal here, matching the pre-folders rule: an explicitly locked
    // node (other than Background) cannot be deleted.
    function isRemovableRoot(layer) {
        return !layer.blocked || layer.background;
    }

    // After removing every node in subtreeLayers, could at least one paint
    // layer still remain? Folders themselves never count.
    function paintLayerSurvivesRemoval(allLayers, subtreeLayers) {
        return countPaintLayers(allLayers) - countPaintLayers(subtreeLayers) >= 1;
    }

    // --- Shared command predicates -------------------------------------
    // The single place that answers "would Delete/Merge/Duplicate actually
    // do something right now" - the footer button, the layers panel context
    // menu, and the main "Layer" menu must all call these instead of each
    // computing their own (slightly different) version of the same rule.

    // Expands each id to its full subtree (a folder expands to itself plus
    // every descendant; a paint layer expands to just itself), de-duplicated.
    // Turns "these nodes are selected" into "these nodes would actually be
    // removed together" - a selected folder's own descendant paint layers
    // must count, or a delete-safety check silently misses them.
    function expandToSubtreeIds(layers, ids) {
        var expanded = [];

        (ids || []).forEach(function(id) {
            getSubtreeIds(layers, id).forEach(function(subtreeId) {
                if (expanded.indexOf(subtreeId) < 0) {
                    expanded.push(subtreeId);
                }
            });
        });

        return expanded;
    }

    // How many paint layers live inside the given selection once every
    // selected folder is expanded to its full subtree - the number a delete
    // confirmation should quote before removing a folder.
    function countPaintLayersInSelection(layers, selectedIds) {
        var expandedIds = expandToSubtreeIds(layers, selectedIds);
        var subtreeLayers = layers.filter(function(layer) {
            return expandedIds.indexOf(layer.id) >= 0;
        });

        return countPaintLayers(subtreeLayers);
    }

    // True when the selection contains at least one folder - deleting it
    // removes a whole subtree, which is exactly when a confirmation should
    // state how many paint layers are about to go with it.
    function selectionIncludesFolder(layers, selectedIds) {
        return (selectedIds || []).some(function(id) {
            var node = findLayerNodeById(layers, id);

            return !!node && isFolderLayer(node);
        });
    }

    // Resolves the exact deletion that removeLayers() will perform. When the
    // full selection would remove every paint layer, roots are dropped from
    // the end until one paint layer survives. Command enablement, confirmation
    // copy, and the mutation itself all consume this same result.
    function getLayerDeletionInfo(layers, selectedIds) {
        var removableRoots = (layers || []).filter(function(layer) {
            return (selectedIds || []).indexOf(layer.id) >= 0 && isRemovableRoot(layer);
        });
        var expandedIds = [];
        var subtreeLayers = [];
        var folderSubtreeIds;
        var folderSubtreeLayers;

        function resolveSubtree() {
            expandedIds = expandToSubtreeIds(layers, removableRoots.map(function(layer) {
                return layer.id;
            }));
            subtreeLayers = layers.filter(function(layer) {
                return expandedIds.indexOf(layer.id) >= 0;
            });
        }

        resolveSubtree();
        while (removableRoots.length &&
            !paintLayerSurvivesRemoval(layers, subtreeLayers)) {
            removableRoots.pop();
            resolveSubtree();
        }

        folderSubtreeIds = expandToSubtreeIds(layers, removableRoots.filter(isFolderLayer).map(function(layer) {
            return layer.id;
        }));
        folderSubtreeLayers = layers.filter(function(layer) {
            return folderSubtreeIds.indexOf(layer.id) >= 0;
        });

        return {
            rootIds: removableRoots.map(function(layer) {
                return layer.id;
            }),
            nodeIds: expandedIds,
            paintCount: countPaintLayers(subtreeLayers),
            containedPaintCount: countPaintLayers(folderSubtreeLayers),
            includesFolder: removableRoots.some(isFolderLayer)
        };
    }

    // True when Delete would actually remove something: at least one
    // selected node is itself removable, and removing every selected node's
    // full subtree would still leave at least one paint layer. Mirrors
    // removeLayer/removeLayers' own guard exactly - counting only the
    // directly selected layers (as opposed to their expanded subtrees)
    // misses a selected folder's own descendant paint layers.
    function canDeleteSelection(layers, selectedIds) {
        return getLayerDeletionInfo(layers, selectedIds).nodeIds.length > 0;
    }

    // Merge Selected Layers: only paint nodes, more than one, sharing a
    // parent - the same rule mergeSelectedLayers() itself enforces.
    function canMergeSelection(layers, selectedIds) {
        var selectedLayers = (selectedIds || []).map(function(id) {
            return findLayerNodeById(layers, id);
        }).filter(function(layer) {
            return !!layer;
        });

        if (selectedLayers.length < 2 || !selectedLayers.every(isPaintLayer)) {
            return false;
        }

        return selectedLayers.every(function(layer) {
            return getParentId(layer) === getParentId(selectedLayers[0]);
        });
    }

    // Duplicate: only meaningful when the focused node resolves to a paint
    // layer - a folder (or nothing) can never become board.activeLayerId.
    function canDuplicateNode(layers, nodeId) {
        var node = findLayerNodeById(layers, nodeId);

        return !!node && isPaintLayer(node);
    }

    // Ensures board.activeLayerId/board.canvas keep pointing at a real,
    // remaining paint layer. Only removeLayer/removeLayers can invalidate it
    // (a folder can never become active for painting), so this is the one
    // place that needs to repair it after a deletion.
    function ensureActivePaintLayer(board) {
        var stillValid = board.layers.some(function(layer) {
            return layer.id === board.activeLayerId && isPaintLayer(layer);
        });
        var fallback;

        if (stillValid) {
            return;
        }

        fallback = board.layers.filter(isPaintLayer)[0] || null;
        if (fallback) {
            setActiveLayer(board, fallback.id);
        } else {
            board.activeLayerId = null;
        }
    }

    // Removes a node from a board. A folder is removed together with its
    // whole subtree (one contiguous block); a paint layer removes just
    // itself. Rejects the removal if the node (or the folder itself, for a
    // subtree) is explicitly blocked, or if it would leave the document
    // without any paint layer. Returns true when something was removed.
    function removeLayer(board, layerId) {
        var target = findLayerNodeById(board.layers, layerId);
        var subtreeIds;
        var subtreeLayers;
        var activeOrder;
        var nextNode;

        if (!target || !isRemovableRoot(target)) {
            return false;
        }

        subtreeIds = getSubtreeIds(board.layers, layerId);
        subtreeLayers = board.layers.filter(function(layer) {
            return subtreeIds.indexOf(layer.id) >= 0;
        });
        if (!paintLayerSurvivesRemoval(board.layers, subtreeLayers)) {
            return false;
        }

        activeOrder = getOrderFromBottom(target);
        board.layers = board.layers.filter(function(layer) {
            return subtreeIds.indexOf(layer.id) < 0;
        });
        subtreeIds.forEach(function(id) {
            removeLayerElement(board, id);
        });
        normalizeOrders(board.layers);
        syncLayerOrderInDom(board);

        nextNode = findLayerByOrder(board.layers, activeOrder - 1) ||
            findLayerByOrder(board.layers, activeOrder) ||
            board.layers[0] || null;

        if (nextNode) {
            setActiveNode(board, nextNode.id);
        } else {
            board.activeNodeId = null;
        }
        ensureActivePaintLayer(board);
        validateHierarchyInvariants(board);

        return true;
    }

    function removeLayers(board, layerIds) {
        var selectedIds = layerIds || [];
        var deletionInfo;
        var allSubtreeIds;
        var subtreeLayers;
        var activeOrder;
        var nextNode;
        var remainingSelectedIds;

        if (!board || !board.layers || !board.layers.length) {
            return false;
        }

        deletionInfo = getLayerDeletionInfo(board.layers, selectedIds);
        allSubtreeIds = deletionInfo.nodeIds;
        if (!allSubtreeIds.length) {
            return false;
        }
        subtreeLayers = board.layers.filter(function(layer) {
            return allSubtreeIds.indexOf(layer.id) >= 0;
        });

        activeOrder = getOrderFromBottom(
            subtreeLayers.filter(function(layer) {
                return layer.id === board.activeLayerId;
            })[0] || findLayerNodeById(board.layers, deletionInfo.rootIds[0])
        );

        allSubtreeIds.forEach(function(id) {
            removeLayerElement(board, id);
        });
        board.layers = board.layers.filter(function(layer) {
            return allSubtreeIds.indexOf(layer.id) < 0;
        });
        normalizeOrders(board.layers);
        syncLayerOrderInDom(board);

        nextNode = findLayerByOrder(board.layers, activeOrder - 1) ||
            findLayerByOrder(board.layers, activeOrder) ||
            board.layers[0] || null;
        remainingSelectedIds = (board.selectedLayerIds || []).filter(function(id) {
            return board.layers.some(function(layer) {
                return layer.id === id;
            });
        });
        if (nextNode && remainingSelectedIds.indexOf(nextNode.id) < 0) {
            remainingSelectedIds.push(nextNode.id);
        }

        if (nextNode) {
            board.selectedLayerIds = remainingSelectedIds;
            setActiveNode(board, nextNode.id);
        } else {
            board.activeNodeId = null;
        }
        ensureActivePaintLayer(board);
        validateHierarchyInvariants(board);

        return !!nextNode;
    }

    function setActiveLayer(board, layerId, paintTarget) {
        return setLayerSelection(board, [layerId], layerId, paintTarget);
    }

    // Type-agnostic sibling of setActiveLayer: marks nodeId as the focused
    // paint-or-folder row (board.activeNodeId). A folder becomes the focused
    // node without redirecting the canvas - board.activeLayerId/board.canvas
    // only move when nodeId is a paint layer, via the existing setActiveLayer
    // path (unchanged, so paint-only callers keep working exactly as before).
    function setActiveNode(board, nodeId) {
        var node = findLayerNodeById(board.layers, nodeId);

        if (!node) {
            return false;
        }

        board.activeNodeId = nodeId;

        if (isPaintLayer(node)) {
            return setActiveLayer(board, nodeId);
        }

        board.layers.forEach(function(layer) {
            layer.selected = layer.id === nodeId;
        });
        board.selectedLayerIds = [nodeId];

        return true;
    }

    function mergeSelectedLayers(board) {
        var selectedIds = board && board.selectedLayerIds || [];
        var selectedNodes;
        var selectedLayers;
        var topSelectedOrder;
        var referenceCanvas;
        var compositeCanvas;
        var compositeContext;
        var number;
        var mergedLayerId;
        var mergedLayer;
        var mergedElement;
        var mergedCanvas;

        if (!board || !board.layersElement) {
            return false;
        }

        selectedNodes = board.layers.filter(function(layer) {
            return selectedIds.indexOf(layer.id) >= 0;
        });
        if (selectedNodes.length < 2 || selectedNodes.some(function(layer) {
            return !isPaintLayer(layer);
        })) {
            return false;
        }

        selectedLayers = selectedNodes.sort(function(a, b) {
            return getOrderFromBottom(a) - getOrderFromBottom(b);
        });
        if (!selectedLayers.every(function(layer) {
            return getParentId(layer) === getParentId(selectedLayers[0]);
        })) {
            return false;
        }

        topSelectedOrder = getOrderFromBottom(
            selectedLayers[selectedLayers.length - 1]
        );
        selectedLayers.some(function(layer) {
            var layerElement = getLayerElement(board, layer.id);

            referenceCanvas = layerElement && getLayerCanvas(board, layer.id);
            return !!referenceCanvas;
        });
        if (!referenceCanvas) {
            return false;
        }

        compositeCanvas = referenceCanvas.ownerDocument.createElement("canvas");
        compositeCanvas.width = referenceCanvas.width;
        compositeCanvas.height = referenceCanvas.height;
        compositeContext = compositeCanvas.getContext("2d");
        selectedLayers.forEach(function(layer) {
            var layerElement;
            var layerCanvas;

            if (!isEffectivelyVisible(board.layers, layer)) {
                return;
            }

            layerElement = getLayerElement(board, layer.id);
            layerCanvas = layerElement && getLayerCanvas(board, layer.id);
            if (layerCanvas) {
                drawLayerWithOpacity(
                    compositeContext,
                    layerCanvas,
                    layer,
                    layer.mask && getLayerMaskCanvas(board, layer.id)
                );
            }
        });

        number = getNextLayerNumber(board);
        mergedLayerId = board.id + "-layer-" + number;
        mergedLayer = {
            id: mergedLayerId,
            layerType: LAYER_TYPE_PAINT,
            parentId: getParentId(selectedLayers[0]),
            label: "Layer " + number,
            visible: true,
            opacity: 100,
            blocked: false,
            "order-from-the-bottom": topSelectedOrder,
            active: true,
            selected: true,
            createdAt: Date.now()
        };

        selectedLayers.forEach(function(layer) {
            removeLayerElement(board, layer.id);
        });
        board.layers = board.layers.filter(function(layer) {
            return selectedLayers.indexOf(layer) < 0;
        });
        board.layers.push(mergedLayer);
        board.layers = flattenLayerHierarchy(board.layers);
        board.layers.forEach(function(layer, index) {
            layer["order-from-the-bottom"] = board.layers.length - 1 - index;
        });

        mergedElement = createLayerElement(
            board,
            mergedLayerId,
            mergedLayer["order-from-the-bottom"]
        );
        mergedCanvas = getLayerCanvas(board, mergedLayerId);
        mergedCanvas.getContext("2d").drawImage(compositeCanvas, 0, 0);
        applyLayerOpacityToElement(mergedElement, mergedLayer.opacity);
        syncLayerOrderInDom(board);
        setActiveNode(board, mergedLayerId);
        validateHierarchyInvariants(board);
        return cloneLayer(mergedLayer);
    }

    // Creates a non-destructive composite of every visible layer from bottom to
    // top. The returned canvas is detached and does not change the board state.
    // The bottom-most existing layer canvas, which sets the composite size.
    function getReferenceLayerCanvas(board, orderedLayers) {
        var referenceCanvas;

        orderedLayers.some(function(layer) {
            var layerElement = getLayerElement(board, layer.id);

            referenceCanvas = layerElement && getLayerCanvas(board, layer.id);
            return !!referenceCanvas;
        });

        return referenceCanvas || null;
    }

    function getLayersOrderedFromBottom(board) {
        return board.layers.slice().sort(function(a, b) {
            return getOrderFromBottom(a) - getOrderFromBottom(b);
        });
    }

    // Draws every visible layer, bottom to top, into an existing context. Lets
    // callers that sample repeatedly (the ink dropper preview) reuse one canvas
    // instead of allocating a full board copy per call.
    function drawFlattenedLayers(context, board) {
        var orderedLayers;

        if (!context ||
            !board ||
            !board.layersElement ||
            !board.layers ||
            !board.layers.length) {
            return false;
        }

        orderedLayers = getLayersOrderedFromBottom(board);
        orderedLayers.forEach(function(layer) {
            var layerElement;
            var layerCanvas;

            if (!isEffectivelyVisible(board.layers, layer)) {
                return;
            }

            layerElement = getLayerElement(board, layer.id);
            layerCanvas = layerElement && getLayerCanvas(board, layer.id);
            if (layerCanvas) {
                drawLayerWithOpacity(
                    context,
                    layerCanvas,
                    layer,
                    layer.mask && getLayerMaskCanvas(board, layer.id)
                );
            }
        });

        return true;
    }

    function getFlattenedCanvasSize(board) {
        var referenceCanvas;

        if (!board ||
            !board.layersElement ||
            !board.layers ||
            !board.layers.length) {
            return null;
        }

        referenceCanvas = getReferenceLayerCanvas(board, getLayersOrderedFromBottom(board));

        return referenceCanvas ? {
            width: referenceCanvas.width,
            height: referenceCanvas.height
        } : null;
    }

    function createFlattenedCanvas(board) {
        var size = getFlattenedCanvasSize(board);
        var compositeCanvas;

        if (!size) {
            return null;
        }

        compositeCanvas = board.layersElement.ownerDocument.createElement("canvas");
        compositeCanvas.width = size.width;
        compositeCanvas.height = size.height;
        drawFlattenedLayers(compositeCanvas.getContext("2d"), board);

        return compositeCanvas;
    }

    function createRenderedLayerCanvas(board, layerId) {
        var layer = getLayerById(board, layerId);
        var layerCanvas = layer && getLayerCanvas(board, layerId);
        var outputCanvas;
        var outputContext;

        if (!layerCanvas) {
            return null;
        }

        outputCanvas = layerCanvas.ownerDocument.createElement("canvas");
        outputCanvas.width = layerCanvas.width;
        outputCanvas.height = layerCanvas.height;
        outputContext = outputCanvas.getContext("2d");
        drawLayerWithOpacity(
            outputContext,
            layerCanvas,
            layer,
            layer.mask && getLayerMaskCanvas(board, layerId)
        );
        return outputCanvas;
    }

    // Composites every visible layer from bottom to top and replaces the board's
    // stack with one locked Background layer. Hidden layers are discarded.
    function flattenImage(board) {
        var orderedLayers;
        var targetLayer;
        var targetElement;
        var targetCanvas;
        var compositeCanvas;
        var targetContext;

        if (!board ||
            !board.layersElement ||
            !board.layers ||
            board.layers.length <= 1) {
            return false;
        }

        orderedLayers = board.layers.slice().sort(function(a, b) {
            return getOrderFromBottom(a) - getOrderFromBottom(b);
        });
        targetLayer = orderedLayers.filter(function(layer) {
            return layer.background;
        })[0] || orderedLayers.filter(isPaintLayer)[0] || orderedLayers[0];
        targetElement = getLayerElement(board, targetLayer.id);
        targetCanvas = targetElement && getLayerCanvas(board, targetLayer.id);
        compositeCanvas = createFlattenedCanvas(board);

        if (!targetElement || !targetCanvas || !compositeCanvas) {
            return false;
        }

        targetContext = targetCanvas.getContext("2d");
        targetContext.clearRect(0, 0, targetCanvas.width, targetCanvas.height);
        targetContext.drawImage(compositeCanvas, 0, 0);

        orderedLayers.forEach(function(layer) {
            if (layer.id !== targetLayer.id) {
                removeLayerElement(board, layer.id);
            }
        });

        targetLayer.layerType = LAYER_TYPE_PAINT;
        targetLayer.parentId = null;
        targetLayer.label = "Background";
        targetLayer.visible = true;
        targetLayer.opacity = 100;
        targetLayer.blocked = true;
        targetLayer["order-from-the-bottom"] = 0;
        targetLayer.active = true;
        targetLayer.selected = true;
        targetLayer.background = true;
        delete targetLayer.mask;
        board.layers = [targetLayer];

        targetElement.style.display = "";
        targetElement.style.opacity = "1";
        targetElement.style.zIndex = "0";
        setActiveNode(board, targetLayer.id);
        return true;
    }

    // Restores the board.layers array from a normalized layers array (the
    // result of normalizeLayerHierarchy). This recreates DOM canvases for
    // paint nodes, reapplies basic per-node state, and validates invariants.
    function restoreLayersFromNormalized(board, normalizedLayers) {
        var layers = (normalizedLayers || []).map(cloneLayer);

        if (!board) { return false; }

        // Remove existing DOM elements for all current layers
        (board.layers || []).forEach(function(layer) {
            removeLayerElement(board, layer.id);
        });

        // Replace in-memory layers with the normalized set
        board.layers = layers;

        // Create DOM canvases for paint layers only
        board.layers.forEach(function(layer) {
            if (isPaintLayer(layer)) {
                createLayerElement(board, layer.id, layer["order-from-the-bottom"]);
            }
        });

        // Sync DOM state and per-node presentation
        syncLayerOrderInDom(board);
        syncEffectiveLayerVisibility(board);

        board.layers.forEach(function(layer) {
            if (isPaintLayer(layer)) {
                setLayerOpacity(board, layer.id, layer.opacity);
                if (layer.mask && layer.mask.id) {
                    setLayerMask(board, layer.id, layer.mask);
                }
            }
        });

        validateHierarchyInvariants(board);
        return true;
    }

    global.PaintBoardLayersManager = {
        LAYER_TYPE_PAINT: LAYER_TYPE_PAINT,
        LAYER_TYPE_FOLDER: LAYER_TYPE_FOLDER,
        getLayerType: getLayerType,
        isFolderLayer: isFolderLayer,
        isPaintLayer: isPaintLayer,
        getParentId: getParentId,
        findLayerNodeById: findLayerNodeById,
        getLayerParent: getLayerParent,
        getLayerAncestors: getLayerAncestors,
        isSelfOrDescendant: isSelfOrDescendant,
        getChildLayers: getChildLayers,
        getSubtreeIds: getSubtreeIds,
        flattenLayerHierarchy: flattenLayerHierarchy,
        isEffectivelyVisible: isEffectivelyVisible,
        isEffectivelyBlocked: isEffectivelyBlocked,
        syncEffectiveLayerVisibility: syncEffectiveLayerVisibility,
        countPaintLayers: countPaintLayers,
        expandToSubtreeIds: expandToSubtreeIds,
        countPaintLayersInSelection: countPaintLayersInSelection,
        selectionIncludesFolder: selectionIncludesFolder,
        getLayerDeletionInfo: getLayerDeletionInfo,
        canDeleteSelection: canDeleteSelection,
        canMergeSelection: canMergeSelection,
        canDuplicateNode: canDuplicateNode,
        normalizeLayerHierarchy: normalizeLayerHierarchy,
        validateHierarchyInvariants: validateHierarchyInvariants,
        restoreLayersFromNormalized: restoreLayersFromNormalized,
        cloneLayer: cloneLayer,
        createInitialLayers: createInitialLayers,
        createFlattenedCanvas: createFlattenedCanvas,
        drawFlattenedLayers: drawFlattenedLayers,
        getFlattenedCanvasSize: getFlattenedCanvasSize,
        createRenderedLayerCanvas: createRenderedLayerCanvas,
        getLayerMaskCanvas: getLayerMaskCanvas,
        applyLayerMaskToElement: applyLayerMaskToElement,
        applyLayerMasksToElements: applyLayerMasksToElements,
        setMaskAntialiasing: setMaskAntialiasing,
        getMaskAntialiasing: getMaskAntialiasing,
        setMaskFeather: setMaskFeather,
        getMaskFeather: getMaskFeather,
        applyMaskFeatherOptions: applyMaskFeatherOptions,
        addLayer: addLayer,
        addFolder: addFolder,
        moveLayerNode: moveLayerNode,
        moveLayerNodes: moveLayerNodes,
        getTopLevelNodeIds: getTopLevelNodeIds,
        ungroupFolder: ungroupFolder,
        duplicateActiveLayer: duplicateActiveLayer,
        flattenImage: flattenImage,
        mergeSelectedLayers: mergeSelectedLayers,
        removeLayer: removeLayer,
        removeLayers: removeLayers,
        setActiveLayer: setActiveLayer,
        setActiveNode: setActiveNode,
        setLayerSelection: setLayerSelection,
        setLayerBlocked: setLayerBlocked,
        setLayerLabel: setLayerLabel,
        setLayerOpacity: setLayerOpacity,
        setLayerMask: setLayerMask,
        setLayerVisibility: setLayerVisibility,
        setFolderExpanded: setFolderExpanded,
        setLayersOrder: setLayersOrder
    };

}(window));
