import assert from "node:assert/strict";
import test from "node:test";
import { createFakeDocument } from "./helpers/fakeDom.js";

var doc = createFakeDocument();

doc.body = doc.createElement("body");
doc.addEventListener = function() {};
globalThis.window = globalThis;
globalThis.document = doc;
globalThis.addEventListener = function() {};

await import("../src/components/paintBoard/paintBoard.js");

var PaintTools = globalThis.PaintTools;

test("the ink dropper samples every layer by default", function() {
    assert.equal(PaintTools.getInkDropperSampleAllLayers(), true);
});

test("ink dropper sampling can be limited to the active layer", function() {
    assert.equal(PaintTools.setInkDropperSampleAllLayers(false), false);
    assert.equal(PaintTools.getInkDropperSampleAllLayers(), false);
    assert.equal(PaintTools.setInkDropperSampleAllLayers(true), true);
    assert.equal(PaintTools.getInkDropperSampleAllLayers(), true);
});
