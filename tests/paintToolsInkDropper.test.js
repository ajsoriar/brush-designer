import assert from "node:assert/strict";
import test from "node:test";
import { createFakeDocument } from "./helpers/fakeDom.js";

var doc = createFakeDocument();
var container = doc.createElement("div");

doc.body = doc.createElement("body");
container.id = "ink-dropper-board-container";
doc.addEventListener = function() {};
doc.removeEventListener = function() {};
globalThis.window = globalThis;
globalThis.document = doc;
globalThis.addEventListener = function() {};
globalThis.removeEventListener = function() {};
globalThis.getComputedStyle = function() {
    return { color: "rgb(0, 0, 0)" };
};

await import("../src/components/paintBoard/paintBoard.js");

var PaintTools = globalThis.PaintTools;
var PaintBoard = globalThis.PaintBoard;

// Records what drawSampleRegion draws, standing in for the magnifier lens.
function createTargetContext(width, height) {
    var calls = [];

    return {
        canvas: { width: width, height: height },
        imageSmoothingEnabled: true,
        calls: calls,
        clearRect: function() {
            calls.push(["clearRect"].concat(Array.prototype.slice.call(arguments)));
        },
        drawImage: function() {
            calls.push(["drawImage"].concat(Array.prototype.slice.call(arguments)));
        }
    };
}

function createBoard() {
    return PaintBoard({
        containerId: "ink-dropper-board-container",
        width: 20,
        height: 10
    });
}

function getDrawCall(targetContext) {
    return targetContext.calls.filter(function(call) {
        return call[0] === "drawImage";
    })[0];
}

test("the ink dropper samples every layer by default", function() {
    assert.equal(PaintTools.getInkDropperSampleAllLayers(), true);
});

test("ink dropper sampling can be limited to the active layer", function() {
    assert.equal(PaintTools.setInkDropperSampleAllLayers(false), false);
    assert.equal(PaintTools.getInkDropperSampleAllLayers(), false);
    assert.equal(PaintTools.setInkDropperSampleAllLayers(true), true);
    assert.equal(PaintTools.getInkDropperSampleAllLayers(), true);
});

// The magnifier reaches the board through these two, so a board that does not
// expose them leaves its lens empty.
test("a board exposes the sampling API the magnifier needs", function() {
    var board = createBoard();

    assert.equal(typeof board.samplePixelAt, "function");
    assert.equal(typeof board.drawSampleRegion, "function");
    board.destroy();
});

test("live boards can be resolved from their element", function() {
    var board = createBoard();

    assert.equal(PaintBoard.getByElement(board.element), board);
    board.destroy();
    assert.equal(PaintBoard.getByElement(board.element), null);
});

test("samplePixelAt reads a pixel and rejects positions outside the board", function() {
    var board = createBoard();

    assert.deepEqual(board.samplePixelAt(0, 0), {
        r: 0,
        g: 0,
        b: 0,
        a: 0,
        hex: "#000000"
    });
    assert.equal(board.samplePixelAt(-1, 0), null);
    assert.equal(board.samplePixelAt(20, 0), null);
    assert.equal(board.samplePixelAt(0, 10), null);
    board.destroy();
});

test("drawSampleRegion centers an odd region on the sampled pixel", function() {
    var board = createBoard();
    var target = createTargetContext(180, 180);
    var region = board.drawSampleRegion(target, { x: 8, y: 6, size: 5 });
    var draw = getDrawCall(target);

    assert.deepEqual(region.center, { r: 0, g: 0, b: 0, a: 0, hex: "#000000" });
    assert.equal(region.x, 8);
    assert.equal(region.y, 6);
    assert.equal(region.size, 5);
    assert.equal(target.imageSmoothingEnabled, false);
    // Source rect starts two pixels up and left of 8,6; destination fills the lens.
    assert.deepEqual(draw.slice(2), [6, 4, 5, 5, 0, 0, 180, 180]);
    board.destroy();
});

test("drawSampleRegion forces even sizes to odd so the center stays exact", function() {
    var board = createBoard();
    var target = createTargetContext(180, 180);
    var region = board.drawSampleRegion(target, { x: 8, y: 6, size: 4 });

    assert.equal(region.size, 5);
    assert.deepEqual(getDrawCall(target).slice(2), [6, 4, 5, 5, 0, 0, 180, 180]);
    board.destroy();
});

test("drawSampleRegion refuses a center outside the board or a missing target", function() {
    var board = createBoard();
    var target = createTargetContext(180, 180);

    assert.equal(board.drawSampleRegion(target, { x: -1, y: 0, size: 5 }), null);
    assert.equal(board.drawSampleRegion(target, { x: 20, y: 0, size: 5 }), null);
    assert.equal(board.drawSampleRegion(null, { x: 8, y: 6, size: 5 }), null);
    assert.equal(board.drawSampleRegion(createTargetContext(0, 0), { x: 8, y: 6, size: 5 }), null);
    assert.equal(target.calls.length, 0);
    board.destroy();
});
