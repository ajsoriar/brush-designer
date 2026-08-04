import assert from "node:assert/strict";
import test from "node:test";
import { buildLayersElement, createFakeDocument } from "./helpers/fakeDom.js";

globalThis.window = globalThis;
await import("../src/components/paintBoard/layersManager.js");

var manager = globalThis.PaintBoardLayersManager;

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
        active: false,
        selected: false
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
        expanded: true
    }, extra || {});
}

function background(id, order) {
    return paint(id, order, { blocked: true, background: true, active: true, selected: true });
}

// Builds a board object shaped like the ones paintBoard.js's createPaintBoard
// produces, with a real (fake) layersElement so addLayer/removeLayer/merge
// can create and query canvases exactly like in the running app.
function makeBoard(layers) {
    var board = {
        id: "board-1",
        width: 10,
        height: 10,
        layers: layers,
        layerSequence: 1,
        folderSequence: 0,
        selectedLayerIds: [],
        activeLayerId: null,
        activeNodeId: null
    };

    board.layersElement = buildLayersElement(createFakeDocument(), layers, board.width, board.height);
    return board;
}

function ids(layers) {
    return layers.map(function(layer) {
        return layer.id;
    });
}

test("addFolder creates a sibling above the focused node, inheriting its parent", function() {
    var board = makeBoard([
        background("bg", 0),
        folder("group-1", 2, { parentId: null }),
        paint("layer-in-group", 1, { parentId: "group-1" })
    ]);

    board.activeNodeId = "layer-in-group";
    board.activeLayerId = "layer-in-group";

    var created = manager.addFolder(board, {});

    assert.equal(created.layerType, "folder");
    assert.equal(created.parentId, "group-1");
    assert.equal(board.activeNodeId, created.id);
    assert.equal(board.activeLayerId, "layer-in-group", "activeLayerId must stay on the last paint layer");
    assert.equal(manager.validateHierarchyInvariants(board), true);
});

test("addFolder with nothing focused lands at root, above Background", function() {
    var board = makeBoard([background("bg", 0)]);

    var created = manager.addFolder(board, {});

    assert.equal(created.parentId, null);
    assert.equal(created["order-from-the-bottom"], 1);
    assert.equal(created.label, "Group 1");
});

test("addFolder labels are independent from paint layer labels", function() {
    var board = makeBoard([background("bg", 0)]);

    manager.addLayer(board, {});
    var firstFolder = manager.addFolder(board, {});
    var secondFolder = manager.addFolder(board, {});

    assert.equal(firstFolder.label, "Group 1");
    assert.equal(secondFolder.label, "Group 2");
});

test("moveLayerNode moves a paint layer into a folder, at the top by default", function() {
    var board = makeBoard([
        background("bg", 0),
        paint("loose", 1),
        folder("group-1", 2)
    ]);

    var moved = manager.moveLayerNode(board, "loose", "group-1", null);

    assert.equal(moved, true);
    assert.equal(manager.findLayerNodeById(board.layers, "loose").parentId, "group-1");
    assert.equal(manager.validateHierarchyInvariants(board), true);
});

test("moveLayerNode moves an entire folder subtree as one contiguous block", function() {
    var board = makeBoard([
        background("bg", 0),
        folder("outer", 4),
        paint("outer-child", 1, { parentId: "outer" }),
        folder("inner", 2, { parentId: "outer" }),
        paint("inner-child", 3, { parentId: "inner" })
    ]);

    var moved = manager.moveLayerNode(board, "outer", null, null);

    assert.equal(moved, true);
    assert.equal(manager.findLayerNodeById(board.layers, "outer").parentId, null);
    assert.equal(manager.findLayerNodeById(board.layers, "outer-child").parentId, "outer");
    assert.equal(manager.findLayerNodeById(board.layers, "inner").parentId, "outer");
    assert.equal(manager.findLayerNodeById(board.layers, "inner-child").parentId, "inner");

    var subtreeOrders = manager.getSubtreeIds(board.layers, "outer").map(function(id) {
        return manager.findLayerNodeById(board.layers, id)["order-from-the-bottom"];
    }).sort(function(a, b) { return a - b; });

    assert.equal(subtreeOrders.length, 4);
    assert.deepEqual(subtreeOrders, [
        Math.min.apply(null, subtreeOrders),
        Math.min.apply(null, subtreeOrders) + 1,
        Math.min.apply(null, subtreeOrders) + 2,
        Math.min.apply(null, subtreeOrders) + 3
    ]);
    assert.equal(manager.validateHierarchyInvariants(board), true);
});

test("moveLayerNode rejects moving Background", function() {
    var board = makeBoard([background("bg", 0), folder("group-1", 1)]);

    assert.equal(manager.moveLayerNode(board, "bg", "group-1", null), false);
    assert.equal(manager.findLayerNodeById(board.layers, "bg").parentId, null);
});

test("moveLayerNode rejects parenting a folder under itself or its own descendant", function() {
    var board = makeBoard([
        background("bg", 0),
        folder("outer", 2),
        folder("inner", 1, { parentId: "outer" })
    ]);

    assert.equal(manager.moveLayerNode(board, "outer", "outer", null), false);
    assert.equal(manager.moveLayerNode(board, "outer", "inner", null), false);
});

test("moveLayerNode rejects a target that is not a folder", function() {
    var board = makeBoard([background("bg", 0), paint("layer-1", 1)]);

    assert.equal(manager.moveLayerNode(board, "layer-1", "bg", null), false);
});

test("moveLayerNode positions before a given sibling", function() {
    // Top-first before the move: c, b, a, bg. Moving "a" to just above "b"
    // should slot it between c and b, leaving c and b's own relative order
    // untouched.
    var board = makeBoard([
        background("bg", 0),
        paint("a", 1),
        paint("b", 2),
        paint("c", 3)
    ]);

    manager.moveLayerNode(board, "a", null, "b");

    var rootOrder = manager.getChildLayers(board.layers, null).map(function(l) { return l.id; });

    assert.deepEqual(rootOrder, ["c", "a", "b", "bg"]);
});

test("ungroupFolder reparents children to the folder's parent, preserving their relative order", function() {
    var board = makeBoard([
        background("bg", 0),
        paint("root-sibling", 1),
        folder("group-1", 4),
        paint("child-b", 2, { parentId: "group-1" }),
        paint("child-a", 3, { parentId: "group-1" })
    ]);

    var result = manager.ungroupFolder(board, "group-1");

    assert.equal(result, true);
    assert.equal(manager.findLayerNodeById(board.layers, "group-1"), null);
    assert.equal(manager.findLayerNodeById(board.layers, "child-a").parentId, null);
    assert.equal(manager.findLayerNodeById(board.layers, "child-b").parentId, null);

    var rootOrder = manager.getChildLayers(board.layers, null).map(function(l) { return l.id; });

    assert.deepEqual(rootOrder, ["child-a", "child-b", "root-sibling", "bg"]);
    assert.equal(manager.validateHierarchyInvariants(board), true);
});

test("ungroupFolder returns false for a non-folder or unknown id", function() {
    var board = makeBoard([background("bg", 0), paint("layer-1", 1)]);

    assert.equal(manager.ungroupFolder(board, "layer-1"), false);
    assert.equal(manager.ungroupFolder(board, "missing"), false);
});

test("addLayer adds inside the focused folder, at the top, and expands it", function() {
    var board = makeBoard([
        background("bg", 0),
        folder("group-1", 1, { expanded: false })
    ]);

    board.activeNodeId = "group-1";

    var created = manager.addLayer(board, {});
    var groupAfter = manager.findLayerNodeById(board.layers, "group-1");

    assert.equal(created.parentId, "group-1");
    assert.equal(groupAfter.expanded, true);
    assert.equal(board.activeLayerId, created.id);
    assert.ok(
        groupAfter["order-from-the-bottom"] > created["order-from-the-bottom"],
        "the folder must stay above the layer just added inside it, even when it started empty"
    );
    assert.equal(manager.validateHierarchyInvariants(board), true);
});

test("addLayer above a paint layer uses that layer's own parent", function() {
    var board = makeBoard([
        background("bg", 0),
        folder("group-1", 2),
        paint("in-group", 1, { parentId: "group-1" })
    ]);

    board.activeNodeId = "in-group";

    var created = manager.addLayer(board, {});

    assert.equal(created.parentId, "group-1");
});

test("duplicateActiveLayer places the copy above the source, ignoring an unrelated focused folder", function() {
    var board = makeBoard([
        background("bg", 0),
        paint("root-layer", 1),
        folder("group-1", 2)
    ]);

    board.activeLayerId = "root-layer";
    board.activeNodeId = "group-1";

    var duplicated = manager.duplicateActiveLayer(board);

    assert.ok(duplicated);
    assert.equal(duplicated.parentId, null, "duplicate must follow the source's parent, not the focused folder");
});

test("removeLayer rejects deleting the last paint layer even when an empty folder also exists", function() {
    var board = makeBoard([
        background("bg", 0),
        folder("empty-group", 1)
    ]);

    assert.equal(manager.removeLayer(board, "bg"), false);
    assert.equal(board.layers.length, 2);
});

test("removeLayer deletes a folder's whole subtree in one call", function() {
    var board = makeBoard([
        background("bg", 0),
        paint("kept", 1),
        folder("group-1", 3),
        paint("child", 2, { parentId: "group-1" })
    ]);

    var result = manager.removeLayer(board, "group-1");

    assert.equal(result, true);
    assert.equal(ids(board.layers).sort().join(","), "bg,kept");
    assert.equal(manager.validateHierarchyInvariants(board), true);
});

test("removeLayers keeps at least one paint layer during a select-all delete", function() {
    var board = makeBoard([
        background("bg", 0),
        paint("layer-1", 1)
    ]);

    manager.removeLayers(board, ["bg", "layer-1"]);

    assert.ok(manager.countPaintLayers(board.layers) >= 1);
});

test("mergeSelectedLayers rejects a selection spanning different parents", function() {
    var board = makeBoard([
        background("bg", 0),
        folder("group-1", 3),
        paint("in-group", 2, { parentId: "group-1", selected: true }),
        paint("at-root", 1, { selected: true })
    ]);

    board.selectedLayerIds = ["in-group", "at-root"];

    assert.equal(manager.mergeSelectedLayers(board), false);
});

test("mergeSelectedLayers rejects a selection that includes a folder", function() {
    var board = makeBoard([
        background("bg", 0),
        folder("group-1", 2),
        paint("layer-1", 1)
    ]);

    board.selectedLayerIds = ["group-1", "layer-1"];

    assert.equal(manager.mergeSelectedLayers(board), false);
});

test("mergeSelectedLayers merges same-parent paint layers and keeps that parentId", function() {
    var board = makeBoard([
        background("bg", 0),
        folder("group-1", 3),
        paint("a", 1, { parentId: "group-1" }),
        paint("b", 2, { parentId: "group-1" })
    ]);

    board.selectedLayerIds = ["a", "b"];

    var merged = manager.mergeSelectedLayers(board);

    assert.ok(merged);
    assert.equal(merged.parentId, "group-1");
    assert.equal(manager.findLayerNodeById(board.layers, "a"), null);
    assert.equal(manager.findLayerNodeById(board.layers, "b"), null);
    assert.equal(manager.validateHierarchyInvariants(board), true);
});
