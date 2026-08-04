(function(global) {

    "use strict";

    var EXTENSION = ".brushproj";
    var PROJECT_VERSION = 2;

    function saveAsProject() {
        var board = getActiveBoard();
        var project;
        var json;

        if (!board) {
            return;
        }

        project = buildProject(board);
        json = JSON.stringify(project, null, 2);
        download(json, project.name + EXTENSION);
    }

    function buildProject(board) {
        return {
            name: getTimestamp(),
            version: PROJECT_VERSION,
            board: {
                id: board.id,
                width: board.width,
                height: board.height
            },
            layers: serializeLayers(board),
            activeLayerId: board.activeLayerId || null,
            activeNodeId: board.activeNodeId || (board.activeLayerId || null)
        };
    }

    function serializeLayers(board) {
        var layers = board.layers;
        var result = [];

        if (!layers || layers.length === 0) {
            result.push(serializeSingleCanvas(board));
            return result;
        }

        layers.forEach(function(layer) {
            result.push(serializeLayer(board, layer));
        });

        return result;
    }

    function serializeSingleCanvas(board) {
        return {
            id: board.id + "-canvas",
            layerType: "paint",
            parentId: null,
            label: "Canvas",
            visible: true,
            opacity: 100,
            blocked: false,
            "order-from-the-bottom": 0,
            selected: true,
            active: true,
            createdAt: Date.now(),
            canvasData: board.canvas.toDataURL()
        };
    }

    function serializeLayer(board, layer) {
        var isFolder = layer.layerType === "folder";
        var data = {
            id: layer.id,
            layerType: isFolder ? "folder" : "paint",
            parentId: layer.parentId == null ? null : layer.parentId,
            label: layer.label,
            visible: layer.visible,
            blocked: layer.blocked,
            "order-from-the-bottom": layer["order-from-the-bottom"],
            selected: layer.selected,
            active: layer.active,
            createdAt: layer.createdAt
        };

        if (layer.background) {
            data.background = true;
            data.layerType = data.layerType || "paint";
            data.parentId = null;
        }

        if (isFolder) {
            if (typeof layer.expanded !== "undefined") {
                data.expanded = !!layer.expanded;
            }
            return data;
        }

        data.opacity = layer.opacity;
        if (layer.blendMode) {
            data.blendMode = layer.blendMode;
        }

        captureCanvasData(board, layer.id, data);

        if (layer.mask && layer.mask.id) {
            data.mask = {
                id: layer.mask.id,
                linked: layer.mask.linked !== false
            };
            captureMaskData(board, layer.id, data);
        }

        return data;
    }

    function captureCanvasData(board, layerId, data) {
        var canvas = findLayerCanvas(board, layerId, "board");

        if (canvas) {
            data.canvasData = canvas.toDataURL();
        }
    }

    function captureMaskData(board, layerId, data) {
        var canvas = findLayerCanvas(board, layerId, "mask");

        if (canvas) {
            data.maskData = canvas.toDataURL();
        }
    }

    function findLayerCanvas(board, layerId, target) {
        var layerElement;

        if (!board.layersElement) {
            return null;
        }

        layerElement = board.layersElement.querySelector('[data-layer="' + layerId + '"]');
        if (!layerElement) {
            return null;
        }

        return layerElement.querySelector('[data-paint-target="' + target + '"]');
    }

    function getTimestamp() {
        var now = new Date();
        var pad = function(n) { return String(n).padStart(2, "0"); };

        return "project-" + now.getFullYear() + "-" +
            pad(now.getMonth() + 1) + "-" +
            pad(now.getDate()) + "-" +
            pad(now.getHours()) + "-" +
            pad(now.getMinutes()) + "-" +
            pad(now.getSeconds());
    }

    function download(content, fileName) {
        var link = document.createElement("a");

        link.href = "data:application/json;charset=utf-8," + encodeURIComponent(content);
        link.download = fileName;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    function getActiveBoard() {
        if (global.AppOpenWindows && typeof global.AppOpenWindows.getActivePaintBoard === "function") {
            return global.AppOpenWindows.getActivePaintBoard();
        }

        return null;
    }

    function openProject() {
        var input = document.createElement("input");

        input.type = "file";
        input.accept = EXTENSION;
        input.addEventListener("change", function() {
            var file = input.files && input.files[0];

            if (file) {
                readProjectFile(file);
            }
        });
        input.click();
    }

    function readProjectFile(file) {
        var reader = new FileReader();

        reader.addEventListener("load", function() {
            var project;

            try {
                project = JSON.parse(reader.result);
            } catch (e) {
                return;
            }

            if (!project || !project.board || !project.layers) {
                return;
            }

            restoreProject(project);
        });
        reader.readAsText(file);
    }

    function restoreProject(project) {
        var boardWindow = openNewBoard(project.board);
        var board;

        if (!boardWindow) {
            return;
        }

        board = getActiveBoard();
        if (!board) {
            return;
        }

        rebuildLayers(board, project.layers, project.activeLayerId, project.activeNodeId);
    }

    function openNewBoard(boardData) {
        if (global.AppOpenWindows && typeof global.AppOpenWindows.openPaintBoardWindow === "function") {
            return global.AppOpenWindows.openPaintBoardWindow({
                width: boardData.width,
                height: boardData.height,
                backgroundColor: "#ffffff"
            });
        }

        return null;
    }

    // version is deliberately not read here: normalizeLayerHierarchy()
    // repairs whatever is missing (a version 1 file just normalizes every
    // node to layerType "paint" / parentId null), so there is exactly one
    // restoration path for every saved version rather than one branch per
    // version number.
    function rebuildLayers(board, savedLayers, savedActiveLayerId, savedActiveNodeId) {
        var lm = global.PaintBoardLayersManager;
        var selectedLayerIds = [];
        var paintLayers;
        var loadTasks = [];
        var normalizedResult;
        var normalized;
        var finalActiveLayerId;
        var finalActiveNodeId;
        var selectionRestored;
        var loadPromise;

        if (!lm || !savedLayers || !savedLayers.length) {
            return;
        }

        // normalizeLayerHierarchy() is also the boundary's only invariant
        // check: duplicate ids, cyclical/unknown/non-folder parentId, and
        // extra background nodes are repaired here, never silently - every
        // correction it makes is reported below instead of being dropped.
        normalizedResult = lm.normalizeLayerHierarchy(savedLayers.slice());
        normalized = normalizedResult.layers || [];
        (normalizedResult.warnings || []).forEach(function(warning) {
            console.warn("[projectIo] repaired while loading project: " + warning);
        });

        paintLayers = normalized.filter(function(layer) {
            return lm.isPaintLayer(layer);
        });
        if (!paintLayers.length) {
            console.warn("[projectIo] project contains no paint layer; keeping the new board unchanged");
            return Promise.resolve(false);
        }

        lm.restoreLayersFromNormalized(board, normalized);

        // Restore canvases and masks by matching saved node ids to the
        // newly-restored board layers (blendMode/visible/blocked/opacity
        // already came across as plain fields on the normalized objects).
        normalized.forEach(function(saved) {
            var id = saved.id;

            if (!id) {
                return;
            }

            if (saved.canvasData) {
                loadTasks.push(restoreCanvasFromData(board, id, saved.canvasData));
            }
            if (saved.mask && saved.mask.id) {
                if (saved.maskData) {
                    loadTasks.push(
                        restoreCanvasFromData(board, id, saved.maskData, "mask").then(function() {
                            lm.applyLayerMaskToElement(board, id);
                        })
                    );
                }
            }
        });

        // Active/selection restore: prefer the explicit saved ids (version 2),
        // otherwise fall back to the old per-node active/selected booleans
        // (version 1).
        finalActiveLayerId = getValidNodeId(normalized, savedActiveLayerId, true, lm);
        finalActiveNodeId = getValidNodeId(normalized, savedActiveNodeId, false, lm);
        if (savedActiveLayerId && !finalActiveLayerId) {
            console.warn("[projectIo] invalid activeLayerId repaired while loading project: " + savedActiveLayerId);
        }
        if (savedActiveNodeId && !finalActiveNodeId) {
            console.warn("[projectIo] invalid activeNodeId repaired while loading project: " + savedActiveNodeId);
        }
        // The multi-select list only ever lived in each node's own `selected`
        // flag (in both versions), so it is restored unconditionally; the
        // active-layer boolean scan is only a version 1 fallback for when
        // the top-level activeLayerId field is missing.
        normalized.forEach(function(n) {
            if (n.selected) {
                selectedLayerIds.push(n.id);
            }
        });
        if (!finalActiveLayerId) {
            normalized.forEach(function(n) {
                if (n.active && lm.isPaintLayer(n) && !finalActiveLayerId) {
                    finalActiveLayerId = n.id;
                }
            });
        }

        if (!finalActiveLayerId && selectedLayerIds.length) {
            finalActiveLayerId = getLastSelectedPaintId(normalized, selectedLayerIds, lm);
        }
        if (!finalActiveLayerId) {
            finalActiveLayerId = paintLayers[paintLayers.length - 1].id;
        }
        if (!finalActiveNodeId) {
            finalActiveNodeId = getValidNodeId(normalized, selectedLayerIds[selectedLayerIds.length - 1], false, lm) ||
                finalActiveLayerId;
        }
        if (selectedLayerIds.indexOf(finalActiveNodeId) < 0) {
            selectedLayerIds.push(finalActiveNodeId);
        }

        if (finalActiveLayerId) {
            if (board.setLayerSelection) {
                selectionRestored = board.setLayerSelection(selectedLayerIds, finalActiveLayerId, "board");
            } else {
                selectionRestored = lm.setLayerSelection(board, selectedLayerIds, finalActiveLayerId, "board");
            }
        }
        if (!selectionRestored) {
            console.warn("[projectIo] could not restore the active paint layer");
            return Promise.resolve(false);
        }
        // activeNodeId (the focused paint-or-folder row) is restored
        // separately from the paint-only selection above - it must be
        // applied after, not through, setLayerSelection/setActiveNode, so a
        // saved folder focus doesn't clobber the multi-select list that was
        // just restored.
        board.selectedLayerIds = selectedLayerIds.slice();
        board.activeNodeId = finalActiveNodeId;
        board.layers.forEach(function(layer) {
            layer.selected = selectedLayerIds.indexOf(layer.id) >= 0;
        });

        loadPromise = Promise.all(loadTasks).then(function() {
            refreshProjectBoard(board);
            return true;
        }).catch(function(error) {
            console.log("Open project layer restore failed:", error);
            refreshProjectBoard(board);
            return false;
        });
        refreshProjectBoard(board);
        return loadPromise;
    }

    function getValidNodeId(layers, nodeId, paintOnly, layersManager) {
        var node;

        if (!nodeId) {
            return null;
        }
        node = layersManager.findLayerNodeById(layers, nodeId);
        if (!node || (paintOnly && !layersManager.isPaintLayer(node))) {
            return null;
        }
        return node.id;
    }

    function getLastSelectedPaintId(layers, selectedLayerIds, layersManager) {
        var index;
        var node;

        for (index = selectedLayerIds.length - 1; index >= 0; index -= 1) {
            node = layersManager.findLayerNodeById(layers, selectedLayerIds[index]);
            if (node && layersManager.isPaintLayer(node)) {
                return node.id;
            }
        }
        return null;
    }

    function restoreCanvasFromData(board, layerId, dataURL, target) {
        var canvas = findLayerCanvas(board, layerId, target || "board");

        if (!canvas || !dataURL) {
            return Promise.resolve(false);
        }

        return loadImageOntoCanvas(dataURL, canvas);
    }

    function loadImageOntoCanvas(dataURL, canvas) {
        return new Promise(function(resolve, reject) {
            var img = new Image();

            img.onload = function() {
                var ctx;

                canvas.width = img.width;
                canvas.height = img.height;
                canvas.style.width = img.width + "px";
                canvas.style.height = img.height + "px";
                ctx = canvas.getContext("2d");
                ctx.clearRect(0, 0, canvas.width, canvas.height);
                ctx.drawImage(img, 0, 0);
                resolve(true);
            };
            img.onerror = function() {
                reject(new Error("Could not load project layer image."));
            };
            img.src = dataURL;
        });
    }

    function refreshProjectBoard(board) {
        if (global.AppOpenWindows &&
                typeof global.AppOpenWindows.refreshLayersPanel === "function") {
            global.AppOpenWindows.refreshLayersPanel(board);
        }

        notifyProjectBoardContentChange(board);
    }

    function notifyProjectBoardContentChange(board) {
        var event;
        var detail;

        if (!board) {
            return;
        }

        detail = {
            board: board.element,
            paintBoard: board,
            layerId: board.activeLayerId,
            paintTarget: board.activePaintTarget || "board",
            canvas: board.canvas,
            refreshLayersPanel: true
        };

        if (typeof global.CustomEvent === "function") {
            event = new global.CustomEvent("paint-board-content-change", {
                detail: detail
            });
        } else {
            event = document.createEvent("CustomEvent");
            event.initCustomEvent("paint-board-content-change", false, false, detail);
        }

        global.dispatchEvent(event);
    }

    global.ProjectIo = {
        saveAsProject: saveAsProject,
        openProject: openProject,
        buildProjectData: buildProject,
        restoreLayersFromProject: rebuildLayers
    };

}(window));
