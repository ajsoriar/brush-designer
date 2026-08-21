import assert from "node:assert/strict";
import test from "node:test";

globalThis.window = globalThis;
await import("../src/components/paintBoard/layersManager.js");

var manager = globalThis.PaintBoardLayersManager;

function paint(id, order, parentId) {
    return {
        id: id,
        label: id,
        visible: true,
        blocked: false,
        parentId: parentId || null,
        "order-from-the-bottom": order
    };
}

function folder(id, order, parentId) {
    return {
        id: id,
        layerType: "folder",
        parentId: parentId || null,
        label: id,
        visible: true,
        blocked: false,
        "order-from-the-bottom": order
    };
}

test("normalizes legacy paint layers", function() {
    var result = manager.normalizeLayerHierarchy([paint("layer-1", 0)]);

    assert.equal(result.layers[0].layerType, "paint");
    assert.equal(result.layers[0].parentId, null);
    assert.equal(typeof result.layers[0].createdAt, "number");
    assert.deepEqual(result.warnings, []);
});

test("cuts cycles without recursing forever", function() {
    var layers = [
        folder("folder-a", 2, "folder-b"),
        folder("folder-b", 1, "folder-a"),
        paint("layer-1", 0, "folder-a")
    ];
    var result = manager.normalizeLayerHierarchy(layers);

    assert.ok(result.warnings.some(function(warning) {
        return warning.indexOf("cyclical parentId") >= 0;
    }));
    assert.equal(manager.validateHierarchyInvariants({ layers: result.layers }), true);
    assert.equal(new Set(manager.getSubtreeIds(result.layers, "folder-a")).size <= 3, true);
});

test("reports duplicate IDs and keeps the first node", function() {
    var first = paint("duplicate", 0);
    var result = manager.normalizeLayerHierarchy([
        first,
        folder("duplicate", 1)
    ]);

    assert.equal(result.layers.length, 1);
    assert.equal(result.layers[0], first);
    assert.ok(result.warnings.some(function(warning) {
        return warning.indexOf("duplicate layer id") >= 0;
    }));
});

test("repairs invalid parents", function() {
    var result = manager.normalizeLayerHierarchy([
        paint("paint-parent", 2),
        paint("unknown-child", 1, "missing"),
        paint("paint-child", 0, "paint-parent")
    ]);

    assert.equal(manager.findLayerNodeById(result.layers, "unknown-child").parentId, null);
    assert.equal(manager.findLayerNodeById(result.layers, "paint-child").parentId, null);
    assert.equal(result.warnings.length, 2);
});

test("keeps one root paint Background at the bottom", function() {
    var result = manager.normalizeLayerHierarchy([
        {
            ...folder("background-high", 4, "folder-a"),
            background: true
        },
        folder("folder-a", 3),
        {
            ...paint("background-low", 2),
            background: true
        },
        paint("layer-1", 1)
    ]);
    var backgrounds = result.layers.filter(function(layer) {
        return layer.background === true;
    });

    assert.equal(backgrounds.length, 1);
    assert.equal(backgrounds[0].id, "background-low");
    assert.equal(backgrounds[0].layerType, "paint");
    assert.equal(backgrounds[0].parentId, null);
    assert.equal(backgrounds[0]["order-from-the-bottom"], 0);
    assert.equal(manager.findLayerNodeById(result.layers, "background-high").background, false);
    assert.ok(result.warnings.some(function(warning) {
        return warning.indexOf("extra background layer") >= 0;
    }));
    assert.equal(manager.validateHierarchyInvariants({ layers: result.layers }), true);
});

test("validateHierarchyInvariants survives a raw, un-normalized cycle", function() {
    // Unlike the other cycle test, this feeds validateHierarchyInvariants a
    // board.layers array that never went through normalizeLayerHierarchy -
    // the situation a future live mutation bug (e.g. a buggy moveLayerNode)
    // could produce directly. getSubtreeIds/validateContiguousBlocks must not
    // recurse forever just because nothing has repaired the cycle yet.
    var board = {
        layers: [
            paint("bg", 0, null),
            folder("folder-a", 2, "folder-b"),
            folder("folder-b", 1, "folder-a")
        ]
    };

    board.layers[0].background = true;

    assert.equal(manager.validateHierarchyInvariants(board), false);
});

test("makes every folder subtree a contiguous global order block", function() {
    var result = manager.normalizeLayerHierarchy([
        folder("group", 5),
        paint("unrelated", 4),
        folder("nested", 3, "group"),
        paint("nested-child", 1, "nested"),
        paint("group-child", 0, "group")
    ]);
    var subtreeOrders = manager.getSubtreeIds(result.layers, "group").map(function(id) {
        return manager.findLayerNodeById(result.layers, id)["order-from-the-bottom"];
    }).sort(function(a, b) {
        return a - b;
    });

    assert.deepEqual(subtreeOrders, [1, 2, 3, 4]);
    assert.ok(result.warnings.some(function(warning) {
        return warning.indexOf("not a contiguous order block") >= 0;
    }));
    assert.equal(manager.validateHierarchyInvariants({ layers: result.layers }), true);
});
