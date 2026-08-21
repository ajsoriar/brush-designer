import assert from "node:assert/strict";
import test from "node:test";
import { createContainer, createFakeDocument } from "./helpers/fakeDom.js";

var doc = createFakeDocument();

doc.body = doc.createElement("body");
doc.createTextNode = function(text) {
    var node = doc.createElement("span");

    node.textContent = text;
    return node;
};
globalThis.window = globalThis;
globalThis.document = doc;
globalThis.dispatchEvent = function() {};
globalThis.CustomEvent = function(type, options) {
    this.type = type;
    this.detail = options && options.detail;
};

await import("../src/components/toolsCrazyOptions/toolsCrazyOptions.js");

test("Crazy preset clears Jump and Crazy Around while preserving Loop", function() {
    var container = createContainer(doc, "crazy-options-test");
    var component;
    var options;

    doc.body.appendChild(container);
    component = globalThis.ToolsCrazyOptionsComponent({
        containerId: "crazy-options-test",
        algorithm: "picker-vertical",
        jump: true,
        loop: false,
        around: true,
        aroundSize: 7
    });

    options = component.selectCrazyPreset();

    assert.equal(options.active, true);
    assert.equal(options.algorithm, "picker-vertical");
    assert.equal(options.jump, false);
    assert.equal(options.loop, false);
    assert.equal(options.around, false);
    assert.equal(options.aroundSize, 7);
});
