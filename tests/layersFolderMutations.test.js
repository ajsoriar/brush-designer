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

test("setLayerSelection keeps activeNodeId aligned with the active paint layer", function() {
    var board = makeBoard([
        background("bg", 0),
        folder("group-1", 2),
        paint("layer-1", 1)
    ]);

    board.activeNodeId = "group-1";

    assert.equal(manager.setLayerSelection(board, ["layer-1"], "layer-1"), true);
    assert.equal(board.activeNodeId, "layer-1");
    assert.equal(board.activeLayerId, "layer-1");
});

test("folder visibility synchronizes descendant paint elements without overwriting child flags", function() {
    var layers = [
        background("bg", 0),
        folder("group-1", 3),
        paint("visible-child", 2, { parentId: "group-1" }),
        paint("hidden-child", 1, { parentId: "group-1", visible: false })
    ];
    var board = makeBoard(layers);
    var visibleElement = board.layersElement.querySelector('[data-layer="visible-child"]');
    var hiddenElement = board.layersElement.querySelector('[data-layer="hidden-child"]');

    assert.equal(manager.setLayerVisibility(board, "group-1", false), true);
    assert.equal(visibleElement.style.display, "none");
    assert.equal(hiddenElement.style.display, "none");

    assert.equal(manager.setLayerVisibility(board, "group-1", true), true);
    assert.equal(visibleElement.style.display, "");
    assert.equal(hiddenElement.style.display, "none");
    assert.equal(manager.findLayerNodeById(board.layers, "hidden-child").visible, false);
});

test("setFolderExpanded persists only on folder nodes", function() {
    var board = makeBoard([
        background("bg", 0),
        folder("group-1", 1, { expanded: true })
    ]);

    assert.equal(manager.setFolderExpanded(board, "group-1", false), true);
    assert.equal(board.layers[1].expanded, false);
    assert.equal(manager.setFolderExpanded(board, "bg", false), false);
});

test("moving a paint layer into and out of a hidden folder synchronizes its display", function() {
    var board = makeBoard([
        background("bg", 0),
        paint("loose", 1),
        folder("hidden-group", 2, { visible: false })
    ]);
    var element = board.layersElement.querySelector('[data-layer="loose"]');

    assert.equal(manager.moveLayerNode(board, "loose", "hidden-group", null), true);
    assert.equal(element.style.display, "none");

    assert.equal(manager.moveLayerNode(board, "loose", null, "bg"), true);
    assert.equal(element.style.display, "");
});

test("effective blocking is inherited from ancestor folders", function() {
    var layers = [
        folder("locked-group", 1, { blocked: true }),
        paint("child", 0, { parentId: "locked-group" })
    ];

    assert.equal(manager.isEffectivelyBlocked(layers, layers[1]), true);
    layers[0].blocked = false;
    assert.equal(manager.isEffectivelyBlocked(layers, layers[1]), false);
});

test("Background's structural lock does not block painting its canvas", function() {
    var layer = background("bg", 0);

    assert.equal(layer.blocked, true);
    assert.equal(manager.isEffectivelyBlocked([layer], layer), false);
});

test("mergeSelectedLayers rejects a folder plus two valid paint layers", function() {
    var board = makeBoard([
        background("bg", 0),
        folder("group-1", 3),
        paint("a", 1, { parentId: "group-1" }),
        paint("b", 2, { parentId: "group-1" })
    ]);

    board.selectedLayerIds = ["group-1", "a", "b"];

    assert.equal(manager.mergeSelectedLayers(board), false);
    assert.ok(manager.findLayerNodeById(board.layers, "a"));
    assert.ok(manager.findLayerNodeById(board.layers, "b"));
});

test("moveLayerNode rejects an invalid or self targetBeforeId", function() {
    var board = makeBoard([
        background("bg", 0),
        paint("a", 1),
        paint("b", 2)
    ]);
    var before = ids(board.layers);

    assert.equal(manager.moveLayerNode(board, "a", null, "missing"), false);
    assert.equal(manager.moveLayerNode(board, "a", null, "a"), false);
    assert.deepEqual(ids(board.layers), before);
});

test("flattenImage resets activeNodeId to the surviving paint layer", function() {
    var board = makeBoard([
        background("bg", 0),
        folder("group-1", 2),
        paint("child", 1, { parentId: "group-1" })
    ]);

    board.activeLayerId = "child";
    board.activeNodeId = "group-1";

    assert.equal(manager.flattenImage(board), true);
    assert.equal(board.layers.length, 1);
    assert.equal(board.activeLayerId, "bg");
    assert.equal(board.activeNodeId, "bg");
});

test("moveLayerNode with insertAfter places the node immediately below the reference", function() {
    // Top-first before: c, b, a, bg. Moving "c" after "a" should slot it
    // between a and bg, leaving b's position untouched.
    var board = makeBoard([
        background("bg", 0),
        paint("a", 1),
        paint("b", 2),
        paint("c", 3)
    ]);

    var moved = manager.moveLayerNode(board, "c", null, "a", true);

    assert.equal(moved, true);
    var rootOrder = manager.getChildLayers(board.layers, null).map(function(l) { return l.id; });

    assert.deepEqual(rootOrder, ["b", "a", "c", "bg"]);
});

test("getTopLevelNodeIds drops a selected descendant whose ancestor is also selected", function() {
    var board = makeBoard([
        background("bg", 0),
        folder("group", 2),
        paint("child", 1, { parentId: "group" })
    ]);

    assert.deepEqual(manager.getTopLevelNodeIds(board.layers, ["group", "child"]), ["group"]);
    assert.deepEqual(manager.getTopLevelNodeIds(board.layers, ["child"]), ["child"]);
});

test("moveLayerNodes preserves relative order when inserting before a fixed reference", function() {
    // Top-first before: d, c, b, a, bg. Moving {a, b} (b currently above a)
    // to just before "d" must keep b above a at the new position.
    var board = makeBoard([
        background("bg", 0),
        paint("a", 1),
        paint("b", 2),
        paint("c", 3),
        paint("d", 4)
    ]);

    var moved = manager.moveLayerNodes(board, ["a", "b"], null, "d", false);

    assert.equal(moved, true);
    var rootOrder = manager.getChildLayers(board.layers, null).map(function(l) { return l.id; });

    assert.deepEqual(rootOrder, ["b", "a", "d", "c", "bg"]);
});

test("moveLayerNodes preserves relative order when dropped at the top of a folder", function() {
    // Top-first before: y, x, bg (y above x). Moving both into an empty
    // folder "at the top" must keep y above x inside the folder too.
    var board = makeBoard([
        background("bg", 0),
        paint("x", 1),
        paint("y", 2),
        folder("group", 3)
    ]);

    var moved = manager.moveLayerNodes(board, ["x", "y"], "group", null, false);

    assert.equal(moved, true);
    var groupChildren = manager.getChildLayers(board.layers, "group").map(function(l) { return l.id; });

    assert.deepEqual(groupChildren, ["y", "x"]);
});

test("moveLayerNodes preserves relative order when inserting after a fixed reference", function() {
    // Top-first before: z, y, x, bg (y above x). Moving both after "z" must
    // keep y above x at the new position.
    var board = makeBoard([
        background("bg", 0),
        paint("x", 1),
        paint("y", 2),
        paint("z", 3)
    ]);

    var moved = manager.moveLayerNodes(board, ["x", "y"], null, "z", true);

    assert.equal(moved, true);
    var rootOrder = manager.getChildLayers(board.layers, null).map(function(l) { return l.id; });

    assert.deepEqual(rootOrder, ["z", "y", "x", "bg"]);
});

test("moveLayerNodes moves only the top-level node when a folder and its own child are both requested", function() {
    var board = makeBoard([
        background("bg", 0),
        paint("other", 3),
        folder("outer", 2),
        paint("innerChild", 1, { parentId: "outer" })
    ]);

    var moved = manager.moveLayerNodes(board, ["outer", "innerChild"], null, "other", true);

    assert.equal(moved, true);
    var rootOrder = manager.getChildLayers(board.layers, null).map(function(l) { return l.id; });

    assert.deepEqual(rootOrder, ["other", "outer", "bg"]);
    assert.equal(manager.findLayerNodeById(board.layers, "innerChild").parentId, "outer");
    assert.equal(manager.validateHierarchyInvariants(board), true);
});

test("expandToSubtreeIds expands a folder to itself plus every descendant, de-duplicated", function() {
    var board = makeBoard([
        background("bg", 0),
        folder("outer", 3),
        paint("outer-child", 2, { parentId: "outer" }),
        folder("inner", 1, { parentId: "outer" }),
        paint("loose", 4)
    ]);

    var expanded = manager.expandToSubtreeIds(board.layers, ["outer", "loose", "outer-child"]);

    assert.deepEqual(expanded.slice().sort(), ["inner", "loose", "outer", "outer-child"].sort());
});

test("countPaintLayersInSelection counts descendant paint layers of a selected folder, not just the direct selection", function() {
    var board = makeBoard([
        background("bg", 0),
        folder("group-1", 3),
        paint("child-a", 1, { parentId: "group-1" }),
        paint("child-b", 2, { parentId: "group-1" })
    ]);

    assert.equal(manager.countPaintLayersInSelection(board.layers, ["group-1"]), 2);
    assert.equal(manager.countPaintLayersInSelection(board.layers, ["child-a"]), 1);
});

test("selectionIncludesFolder is true only when a folder id is present in the selection", function() {
    var board = makeBoard([
        background("bg", 0),
        folder("group-1", 2),
        paint("layer-1", 1)
    ]);

    assert.equal(manager.selectionIncludesFolder(board.layers, ["group-1"]), true);
    assert.equal(manager.selectionIncludesFolder(board.layers, ["layer-1"]), false);
    assert.equal(manager.selectionIncludesFolder(board.layers, []), false);
});

test("canDeleteSelection rejects when nothing is selected, the only root is blocked, or it's the last surviving paint layer", function() {
    var board = makeBoard([
        background("bg", 0),
        paint("locked", 1, { blocked: true })
    ]);

    assert.equal(manager.canDeleteSelection(board.layers, []), false);
    assert.equal(manager.canDeleteSelection(board.layers, ["locked"]), false, "an explicitly blocked non-background node cannot be deleted");
    assert.equal(manager.canDeleteSelection(board.layers, ["bg"]), true, "Background's own lock is bypassed, and 'locked' survives as the last paint layer");

    var lastLayerBoard = makeBoard([background("bg", 0)]);

    assert.equal(manager.canDeleteSelection(lastLayerBoard.layers, ["bg"]), false, "deleting the very last paint layer must be rejected");
});

test("canDeleteSelection rejects deleting a folder whose subtree holds the last paint layer", function() {
    var board = makeBoard([
        folder("group-1", 1),
        paint("only-child", 0, { parentId: "group-1" })
    ]);

    assert.equal(manager.canDeleteSelection(board.layers, ["group-1"]), false);
});

test("canDeleteSelection allows deleting a folder when a paint layer survives outside its subtree", function() {
    var board = makeBoard([
        background("bg", 0),
        folder("group-1", 2),
        paint("in-group", 1, { parentId: "group-1" })
    ]);

    assert.equal(manager.canDeleteSelection(board.layers, ["group-1"]), true);
});

test("canMergeSelection requires at least two paint layers sharing the same parent", function() {
    var board = makeBoard([
        background("bg", 0),
        folder("group-1", 3),
        paint("a", 1, { parentId: "group-1" }),
        paint("b", 2, { parentId: "group-1" }),
        paint("at-root", 4)
    ]);

    assert.equal(manager.canMergeSelection(board.layers, ["a"]), false, "a single selected layer cannot be merged");
    assert.equal(manager.canMergeSelection(board.layers, ["a", "b"]), true);
    assert.equal(manager.canMergeSelection(board.layers, ["a", "at-root"]), false, "different parents cannot be merged");
    assert.equal(manager.canMergeSelection(board.layers, ["group-1", "a", "b"]), false, "a folder in the selection blocks merge");
});

test("canDuplicateNode is true only for a paint layer, never a folder or unknown id", function() {
    var board = makeBoard([
        background("bg", 0),
        folder("group-1", 2),
        paint("layer-1", 1)
    ]);

    assert.equal(manager.canDuplicateNode(board.layers, "layer-1"), true);
    assert.equal(manager.canDuplicateNode(board.layers, "group-1"), false);
    assert.equal(manager.canDuplicateNode(board.layers, "missing"), false);
});
