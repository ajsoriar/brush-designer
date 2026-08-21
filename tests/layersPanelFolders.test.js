import assert from "node:assert/strict";
import test from "node:test";
import { createFakeDocument, createContainer } from "./helpers/fakeDom.js";

globalThis.window = globalThis;
await import("../src/components/layersPanel/layersPanel.js");

var LayersPanel = globalThis.LayersPanel;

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

// Every test gets its own fake document/container so panels never leak
// state (ids, activeLayerId ...) into one another between tests.
function makePanel(layers, options) {
    var doc = createFakeDocument();
    var container = createContainer(doc, "test-container");

    doc.byId[container.id] = container;
    globalThis.document = doc;
    return LayersPanel(Object.assign({
        containerId: "test-container",
        layers: layers
    }, options || {}));
}

test("renders a nested folder as <li> containing a nested <ul> of children", function() {
    var panel = makePanel([
        paint("bg", 0, { background: true, blocked: true }),
        folder("group-1", 2),
        paint("child", 1, { parentId: "group-1" })
    ]);
    var rootList = panel.element.querySelector(".layers-panel-list");
    var folderNode = panel.element.querySelector('.layers-panel-node[data-layer-id="group-1"]');
    var childList = folderNode && folderNode.querySelector(".layers-panel-level");
    var childNode = childList && childList.querySelector('[data-layer-id="child"]');

    assert.equal(rootList.getAttribute("data-level"), "1");
    assert.equal(rootList.getAttribute("data-name"), "Layers");
    assert.ok(rootList.getAttribute("data-id"));
    assert.ok(folderNode, "folder node should exist");
    assert.equal(folderNode.getAttribute("data-layer-type"), "folder");
    assert.equal(folderNode.getAttribute("role"), "treeitem");
    assert.equal(folderNode.getAttribute("aria-level"), "1");
    assert.equal(folderNode.getAttribute("aria-expanded"), "true");
    assert.ok(childList, "expanded folder should render a nested level");
    assert.equal(childList.getAttribute("data-level"), "2");
    assert.equal(childList.getAttribute("data-name"), "group-1");
    assert.equal(childList.getAttribute("data-id"), "group-1-children");
    assert.equal(childList.getAttribute("data-parent-id"), "group-1");
    assert.ok(childNode, "child paint node should be inside the nested level");
    assert.equal(childNode.getAttribute("aria-level"), "2");
});

test("folder rows are thumbnail-less and keep visibility before the folder sprite cells", function() {
    var panel = makePanel([
        paint("bg", 0, { background: true, blocked: true }),
        folder("group-1", 1)
    ]);
    var folderNode = panel.element.querySelector('.layers-panel-node[data-layer-id="group-1"]');
    var row = folderNode.querySelector(".layers-panel-folder-row");

    assert.equal(folderNode.querySelector(".layers-panel-thumbnail"), null);
    assert.equal(folderNode.querySelector(".layers-panel-thumbnail-canvas"), null);
    assert.equal(row.children.length, 5);
    assert.ok(row.children[0].classList.contains("layers-panel-visibility"));
    assert.ok(row.children[1].classList.contains("layers-panel-disclosure"));
    assert.ok(row.children[2].classList.contains("layers-panel-folder-icon"));
    assert.ok(row.children[3].classList.contains("layers-panel-label"));
    assert.ok(row.children[4].classList.contains("layers-panel-lock"));
});

test("a collapsed folder renders its own row but no nested level", function() {
    var panel = makePanel([
        paint("bg", 0, { background: true, blocked: true }),
        folder("group-1", 2, { expanded: false }),
        paint("child", 1, { parentId: "group-1" })
    ]);
    var folderNode = panel.element.querySelector('.layers-panel-node[data-layer-id="group-1"]');

    assert.ok(folderNode);
    assert.equal(folderNode.getAttribute("aria-expanded"), "false");
    assert.equal(folderNode.querySelector(".layers-panel-level"), null);
});

test("toggleFolderExpanded flips expanded and re-renders the nested level", function() {
    var panel = makePanel([
        paint("bg", 0, { background: true, blocked: true }),
        folder("group-1", 2),
        paint("child", 1, { parentId: "group-1" })
    ]);

    panel.toggleFolderExpanded("group-1");
    assert.equal(
        panel.element.querySelector('.layers-panel-node[data-layer-id="group-1"]').getAttribute("aria-expanded"),
        "false"
    );
    assert.equal(
        panel.element.querySelector('.layers-panel-node[data-layer-id="group-1"]').querySelector(".layers-panel-level"),
        null
    );

    panel.toggleFolderExpanded("group-1");
    assert.equal(
        panel.element.querySelector('.layers-panel-node[data-layer-id="group-1"]').getAttribute("aria-expanded"),
        "true"
    );
    assert.ok(
        panel.element.querySelector('.layers-panel-node[data-layer-id="group-1"]').querySelector(".layers-panel-level")
    );
});

test("selecting a folder updates the active node but not the active paint layer", function() {
    var panel = makePanel([
        paint("bg", 0, { background: true, blocked: true, active: true, selected: true }),
        folder("group-1", 1)
    ]);

    assert.equal(panel.getActiveLayerId(), "bg");

    panel.setActiveNode("group-1");

    assert.equal(panel.getActiveNodeId(), "group-1");
    assert.equal(panel.getActiveNode().layerType, "folder");
    assert.equal(panel.getActiveLayerId(), "bg", "activeLayerId must stay on the last paint layer");
    assert.equal(panel.getActiveLayer().id, "bg");
});

test("selecting a paint layer updates both the active node and the active layer", function() {
    var panel = makePanel([
        paint("bg", 0, { background: true, blocked: true, active: true, selected: true }),
        folder("group-1", 2),
        paint("child", 1, { parentId: "group-1" })
    ]);

    panel.setActiveNode("group-1");
    panel.setActiveLayer("child");

    assert.equal(panel.getActiveNodeId(), "child");
    assert.equal(panel.getActiveLayerId(), "child");
});

test("onActiveNodeChange fires for a folder, onActiveLayerChange does not", function() {
    var activeNodeChanges = [];
    var activeLayerChanges = [];
    var panel = makePanel([
        paint("bg", 0, { background: true, blocked: true, active: true, selected: true }),
        folder("group-1", 1)
    ], {
        onActiveNodeChange: function(node) {
            activeNodeChanges.push(node.id);
        },
        onActiveLayerChange: function(layer) {
            activeLayerChanges.push(layer.id);
        }
    });

    panel.setActiveNode("group-1");

    assert.deepEqual(activeNodeChanges, ["group-1"]);
    assert.deepEqual(activeLayerChanges, []);
});

test("getLayers() round-trips layerType, parentId, and expanded", function() {
    var panel = makePanel([
        paint("bg", 0, { background: true, blocked: true }),
        folder("group-1", 2, { expanded: false }),
        paint("child", 1, { parentId: "group-1" })
    ]);
    var layers = panel.getLayers();
    var group = layers.filter(function(l) { return l.id === "group-1"; })[0];
    var child = layers.filter(function(l) { return l.id === "child"; })[0];

    assert.equal(group.layerType, "folder");
    assert.equal(group.expanded, false);
    assert.equal(child.layerType, "paint");
    assert.equal(child.parentId, "group-1");
});

test("legacy layers with no layerType/parentId render as root paint nodes", function() {
    var panel = makePanel([
        { id: "legacy", label: "Legacy", visible: true, blocked: false, "order-from-the-bottom": 0, selected: true }
    ]);
    var node = panel.element.querySelector('[data-layer-id="legacy"]');

    assert.ok(node);
    assert.equal(node.getAttribute("data-layer-type"), "paint");
    assert.equal(panel.getLayers()[0].parentId, null);
});

test("a single selected folder becomes the derived active node after setLayers()", function() {
    var panel = makePanel([
        paint("bg", 0, { background: true, blocked: true, active: true }),
        folder("group-1", 1)
    ]);

    // Simulates the board round-trip after activePaintBoard.addFolder(): the
    // new folder comes back as the only `selected` node, with `active`
    // still (correctly) pointing at the last real paint layer.
    panel.setLayers([
        paint("bg", 0, { background: true, blocked: true, active: true }),
        folder("group-1", 1, { selected: true })
    ]);

    assert.equal(panel.getActiveNodeId(), "group-1");
    assert.equal(panel.getActiveLayerId(), "bg");
});

test("setLayers preserves an explicit focused folder in a multi-selection", function() {
    var panel = makePanel([
        paint("bg", 0, { background: true, blocked: true, active: true }),
        folder("group-1", 2, { selected: true }),
        paint("child", 1, { parentId: "group-1", selected: true })
    ]);

    panel.setLayers([
        paint("bg", 0, { background: true, blocked: true, active: true }),
        folder("group-1", 2, { selected: true }),
        paint("child", 1, { parentId: "group-1", selected: true })
    ], "group-1");

    assert.equal(panel.getActiveNodeId(), "group-1");
    assert.equal(panel.getActiveLayerId(), "bg");
    assert.deepEqual(panel.getSelectedLayerIds(), ["group-1", "child"]);
});
