import assert from "node:assert/strict";
import test from "node:test";
import { buildLayersElement, createFakeDocument } from "./helpers/fakeDom.js";

globalThis.window = globalThis;
globalThis.dispatchEvent = function() { return true; };
globalThis.CustomEvent = function(type, options) {
    this.type = type;
    this.detail = options && options.detail;
};

await import("../src/components/paintBoard/layersManager.js");
await import("../src/io/projectIo.js");

var manager = globalThis.PaintBoardLayersManager;
var projectIo = globalThis.ProjectIo;

function paint(id, order, extra) {
    return Object.assign({
        id: id,
        layerType: "paint",
        parentId: null,
        label: id,
        visible: true,
        opacity: 100,
        blocked: false,
        "order-from-the-bottom": order,
        selected: false,
        active: false,
        createdAt: order + 1
    }, extra || {});
}

function folder(id, order, extra) {
    return Object.assign({
        id: id,
        layerType: "folder",
        parentId: null,
        label: id,
        visible: true,
        blocked: false,
        "order-from-the-bottom": order,
        selected: false,
        active: false,
        expanded: true,
        createdAt: order + 1
    }, extra || {});
}

function makeBoard(layers, activeLayerId, activeNodeId) {
    var doc = createFakeDocument();
    var layersElement = buildLayersElement(doc, layers, 10, 10);
    var activeElement = doc.getElementById(activeLayerId);
    var canvas = activeElement && activeElement.querySelector('[data-paint-target="board"]');
    var board;

    globalThis.document = doc;
    board = {
        id: "board-1",
        width: 10,
        height: 10,
        element: doc.createElement("div"),
        layersElement: layersElement,
        layers: layers,
        activeLayerId: activeLayerId,
        activeNodeId: activeNodeId || activeLayerId,
        activeLayerElement: activeElement,
        inputCanvas: canvas,
        canvas: canvas,
        context: canvas && canvas.getContext("2d"),
        activePaintTarget: "board",
        selectedLayerIds: layers.filter(function(layer) {
            return layer.selected;
        }).map(function(layer) {
            return layer.id;
        })
    };
    board.setLayerSelection = function(selectedIds, nextActiveLayerId, target) {
        return manager.setLayerSelection(board, selectedIds, nextActiveLayerId, target);
    };
    return board;
}

test("version 2 serialization keeps mask link state and gives folders no canvas fields", function() {
    var layers = [
        paint("bg", 0, { background: true, blocked: true }),
        paint("child", 1, { mask: { id: "child-mask", linked: false } }),
        folder("group-1", 2, { expanded: false })
    ];
    var board = makeBoard(layers, "child", "group-1");
    var project = projectIo.buildProjectData(board);
    var savedChild = project.layers.filter(function(layer) { return layer.id === "child"; })[0];
    var savedFolder = project.layers.filter(function(layer) { return layer.id === "group-1"; })[0];

    assert.equal(project.version, 2);
    assert.equal(project.activeLayerId, "child");
    assert.equal(project.activeNodeId, "group-1");
    assert.deepEqual(savedChild.mask, { id: "child-mask", linked: false });
    assert.equal(savedFolder.expanded, false);
    assert.equal("canvasData" in savedFolder, false);
    assert.equal("mask" in savedFolder, false);
    assert.equal("opacity" in savedFolder, false);
});

test("restore preserves exact multi-selection, focused folder, and unlinked mask", async function() {
    var board = makeBoard([
        paint("initial-bg", 0, { background: true, blocked: true, active: true, selected: true })
    ], "initial-bg", "initial-bg");
    var savedLayers = [
        paint("bg", 0, { background: true, blocked: true }),
        paint("child", 1, {
            parentId: "group-1",
            active: true,
            selected: true,
            mask: { id: "child-mask", linked: false }
        }),
        folder("group-1", 2, { selected: true })
    ];
    var restored;
    var child;

    restored = await projectIo.restoreLayersFromProject(
        board,
        savedLayers,
        "child",
        "group-1"
    );
    child = manager.findLayerNodeById(board.layers, "child");

    assert.equal(restored, true);
    assert.equal(board.activeLayerId, "child");
    assert.equal(board.activeNodeId, "group-1");
    assert.deepEqual(board.selectedLayerIds.slice().sort(), ["child", "group-1"]);
    assert.equal(child.mask.linked, false);
});

test("restore repairs invalid active ids to an existing paint layer", async function() {
    var board = makeBoard([
        paint("initial-bg", 0, { background: true, blocked: true, active: true, selected: true })
    ], "initial-bg", "initial-bg");
    var savedLayers = [
        paint("bg", 0, { background: true, blocked: true }),
        folder("group-1", 1, { selected: true })
    ];
    var warnings = [];
    var originalWarn = console.warn;

    console.warn = function(message) {
        warnings.push(message);
    };
    try {
        assert.equal(await projectIo.restoreLayersFromProject(
            board,
            savedLayers,
            "group-1",
            "missing-node"
        ), true);
    } finally {
        console.warn = originalWarn;
    }

    assert.equal(board.activeLayerId, "bg");
    assert.equal(board.activeNodeId, "group-1");
    assert.ok(board.canvas);
    assert.ok(warnings.some(function(message) {
        return message.indexOf("invalid activeLayerId") >= 0;
    }));
    assert.ok(warnings.some(function(message) {
        return message.indexOf("invalid activeNodeId") >= 0;
    }));
});

test("restore keeps version 1 layers compatible through the same normalization path", async function() {
    var board = makeBoard([
        paint("initial-bg", 0, { background: true, blocked: true, active: true, selected: true })
    ], "initial-bg", "initial-bg");
    var legacyLayers = [{
        id: "legacy-bg",
        label: "Background",
        visible: true,
        opacity: 100,
        blocked: true,
        background: true,
        "order-from-the-bottom": 0,
        active: true,
        selected: true
    }];

    assert.equal(await projectIo.restoreLayersFromProject(board, legacyLayers), true);
    assert.equal(board.layers[0].layerType, "paint");
    assert.equal(board.layers[0].parentId, null);
    assert.equal(board.activeLayerId, "legacy-bg");
    assert.equal(board.activeNodeId, "legacy-bg");
});

test("restore rejects a project with no paint layer without destroying the new board", async function() {
    var initialLayer = paint("initial-bg", 0, {
        background: true,
        blocked: true,
        active: true,
        selected: true
    });
    var board = makeBoard([initialLayer], "initial-bg", "initial-bg");
    var originalWarn = console.warn;

    console.warn = function() {};
    try {
        assert.equal(await projectIo.restoreLayersFromProject(
            board,
            [folder("group-only", 0)],
            null,
            "group-only"
        ), false);
    } finally {
        console.warn = originalWarn;
    }

    assert.equal(board.layers.length, 1);
    assert.equal(board.layers[0].id, "initial-bg");
    assert.equal(board.activeLayerId, "initial-bg");
    assert.ok(board.canvas);
});
