import assert from "node:assert/strict";
import test from "node:test";
import { createFakeDocument } from "./helpers/fakeDom.js";

var doc = createFakeDocument();
var documentListeners = {};
var windowListeners = {};
var currentMode = "PENCIL-TOOL";

doc.body = doc.createElement("body");
doc.documentElement = doc.createElement("html");
doc.addEventListener = function(type, handler) {
    documentListeners[type] = handler;
};
doc.removeEventListener = function() {};

globalThis.window = globalThis;
globalThis.document = doc;
globalThis.PointerEvent = function() {};
globalThis.addEventListener = function(type, handler) {
    windowListeners[type] = handler;
};
globalThis.removeEventListener = function() {};
globalThis.PaintTools = {
    getMode: function() {
        return currentMode;
    }
};

// A 200x150 board rendered at 400x300 (zoom 2) with its top left corner at
// client 50,20 - so board pixel x maps to client 50 + (x + 0.5) * 2.
var boardElement = doc.createElement("div");
var boardCanvas = doc.createElement("canvas");
var outsideElement = doc.createElement("div");

boardElement.className = "paint-board";
boardElement.getBoundingClientRect = function() {
    return { left: 50, top: 20, width: 400, height: 300 };
};
boardCanvas.width = 200;
boardCanvas.height = 150;
boardCanvas.setAttribute("data-paint-target", "board");
boardElement.appendChild(boardCanvas);

var sampleCalls = [];
var samplePixel = { r: 18, g: 52, b: 86, a: 255, hex: "#123456" };
var paintBoardApi = {
    element: boardElement,
    canvas: boardCanvas,
    drawSampleRegion: function(context, options) {
        sampleCalls.push([options.x, options.y, options.size]);
        return {
            x: options.x,
            y: options.y,
            size: options.size,
            center: samplePixel
        };
    }
};

globalThis.AppOpenWindows = {
    getActivePaintBoard: function() {
        return paintBoardApi;
    }
};
globalThis.PaintBoard = {
    getByElement: function(element) {
        return element === boardElement ? paintBoardApi : null;
    }
};

await import("../src/components/inkDropper/inkDropper.js");

var inkDropper = globalThis.inkDropper;

function movePointerTo(target, x, y) {
    documentListeners.pointermove({
        target: target,
        clientX: x,
        clientY: y
    });
}

function useTool(mode) {
    currentMode = mode;
    windowListeners["paint-tools-change"]({ detail: { mode: mode } });
}

function captureLogs(run) {
    var logs = [];
    var originalLog = console.log;

    console.log = function(message) {
        logs.push(message);
    };

    try {
        run();
    } finally {
        console.log = originalLog;
    }

    return logs;
}

function pressKey(key, extra) {
    var event = {
        key: key,
        target: doc.body,
        preventDefault: function() {}
    };

    Object.keys(extra || {}).forEach(function(name) {
        event[name] = extra[name];
    });
    documentListeners.keydown(event);
}

function transform() {
    return inkDropper.getElement().style.transform;
}

function reset() {
    inkDropper.linkToPointer();
    inkDropper.hide();
}

test("the magnifier stays hidden while another tool is selected", function() {
    movePointerTo(boardCanvas, 100, 200);
    assert.equal(inkDropper.isVisible(), false);
});

test("the magnifier hangs from the pointer by its bottom left corner", function() {
    useTool("INK-DROPPER");
    movePointerTo(boardCanvas, 100, 200);

    assert.equal(inkDropper.isVisible(), true);
    assert.equal(transform(), "translate3d(110px, 190px, 0) translateY(-100%)");
    assert.ok(inkDropper.getElement().classList.contains("ink-dropper-magnifier-visible"));
});

test("the magnifier holds the selected color and preview circles", function() {
    var children = inkDropper.getElement().children;

    assert.equal(children.length, 2);
    assert.equal(children[0], inkDropper.getSelectedColorElement());
    assert.equal(children[1], inkDropper.getBigPreviewElement());
    assert.equal(children[0].className, "ink-dropper-selected-color");
    assert.equal(children[1].className, "ink-dropper-big-preview");
});

test("the lens holds a canvas of its own size", function() {
    var canvas = inkDropper.getPreviewCanvas();

    assert.equal(inkDropper.getBigPreviewElement().children[0], canvas);
    assert.equal(canvas.className, "ink-dropper-preview-canvas");
    assert.equal(canvas.tagName, "canvas");
    assert.equal(canvas.width, 180);
    assert.equal(canvas.height, 180);
});

test("the lens magnifies a 5x5 region and the small circle takes its center", function() {
    var swatch = inkDropper.getSelectedColorElement();

    reset();
    sampleCalls = [];

    // Client 70,40 is board pixel 10,10 on this board.
    movePointerTo(boardCanvas, 70, 40);
    assert.deepEqual(sampleCalls, [[10, 10, 5]]);
    assert.equal(swatch.style.backgroundColor, "#123456");

    // Still inside board pixel 10,10, so nothing is drawn again.
    movePointerTo(boardCanvas, 71, 41);
    assert.deepEqual(sampleCalls, [[10, 10, 5]]);

    movePointerTo(boardCanvas, 100, 200);
    assert.deepEqual(sampleCalls, [[10, 10, 5], [25, 90, 5]]);
});

test("+ and - walk the odd region sizes through setRegionSize()", function() {
    reset();
    inkDropper.setRegionSize(5);
    movePointerTo(boardCanvas, 70, 40);
    sampleCalls = [];

    assert.deepEqual(inkDropper.getRegionSizes(), [3, 5, 7, 9, 11]);

    captureLogs(function() {
        // + magnifies more, which is a smaller region.
        pressKey("+");
        assert.equal(inkDropper.getRegionSize(), 3);
        assert.deepEqual(sampleCalls, [[10, 10, 3]]);

        pressKey("-");
        pressKey("-");
        assert.equal(inkDropper.getRegionSize(), 7);
        assert.deepEqual(sampleCalls, [[10, 10, 3], [10, 10, 5], [10, 10, 7]]);

        // Both ends hold instead of wrapping around.
        pressKey("+");
        pressKey("+");
        pressKey("+");
        assert.equal(inkDropper.getRegionSize(), 3);
        pressKey("-");
        pressKey("-");
        pressKey("-");
        pressKey("-");
        pressKey("-");
        assert.equal(inkDropper.getRegionSize(), 11);
    });
});

test("digit keys jump straight to a size, with 1 standing for 11", function() {
    var logs;

    reset();
    inkDropper.setRegionSize(5);

    logs = captureLogs(function() {
        pressKey("9");
        assert.equal(inkDropper.getRegionSize(), 9);
        pressKey("1");
        assert.equal(inkDropper.getRegionSize(), 11);
        pressKey("3");
        assert.equal(inkDropper.getRegionSize(), 3);
        pressKey("-");
        assert.equal(inkDropper.getRegionSize(), 5);
        // Digits without a size of their own are left alone.
        pressKey("4");
        assert.equal(inkDropper.getRegionSize(), 5);
    });

    assert.deepEqual(logs, [
        "[inkDropper] key \"9\" -> region 9x9",
        "[inkDropper] key \"1\" -> region 11x11",
        "[inkDropper] key \"3\" -> region 3x3",
        "[inkDropper] key \"-\" -> region 5x5"
    ]);
});

test("the region keys are ignored outside the ink dropper and while typing", function() {
    reset();
    inkDropper.setRegionSize(5);

    captureLogs(function() {
        useTool("PAINT-BUCKET");
        pressKey("+");
        pressKey("3");
        assert.equal(inkDropper.getRegionSize(), 5);

        useTool("INK-DROPPER");
        pressKey("+", { target: { tagName: "INPUT" } });
        pressKey("3", { target: { tagName: "INPUT" } });
        assert.equal(inkDropper.getRegionSize(), 5);
        pressKey("+", { ctrlKey: true });
        assert.equal(inkDropper.getRegionSize(), 5);

        pressKey("+");
        assert.equal(inkDropper.getRegionSize(), 3);
    });

    inkDropper.setRegionSize(5);
});

test("only odd sizes from the list are accepted", function() {
    assert.throws(function() {
        inkDropper.setRegionSize(4);
    }, /use one of 3, 5, 7, 9, 11/);
    assert.throws(function() {
        inkDropper.setRegionSize(13);
    }, /use one of 3, 5, 7, 9, 11/);
    assert.equal(inkDropper.getRegionSize(), 5);
});

test("a translucent pixel reaches the small circle as rgba", function() {
    var swatch = inkDropper.getSelectedColorElement();

    reset();
    samplePixel = { r: 18, g: 52, b: 86, a: 128, hex: "#123456" };
    movePointerTo(boardCanvas, 70, 40);

    assert.equal(swatch.style.backgroundColor, "rgba(18, 52, 86, 0.502)");

    samplePixel = { r: 18, g: 52, b: 86, a: 255, hex: "#123456" };
});

test("the magnifier follows further pointer moves over the board", function() {
    movePointerTo(boardCanvas, 40, 60);

    assert.equal(transform(), "translate3d(50px, 50px, 0) translateY(-100%)");
});

test("the magnifier reports the board pixel under the pointer", function() {
    movePointerTo(boardCanvas, 71, 41);

    assert.deepEqual(inkDropper.getPosition(), { x: 10, y: 10 });
});

test("the magnifier hides outside the board and when the pointer leaves the page", function() {
    movePointerTo(outsideElement, 10, 10);
    assert.equal(inkDropper.isVisible(), false);

    movePointerTo(boardCanvas, 10, 10);
    assert.equal(inkDropper.isVisible(), true);

    windowListeners.blur();
    assert.equal(inkDropper.isVisible(), false);
});

test("switching away from the ink dropper hides the magnifier", function() {
    movePointerTo(boardCanvas, 30, 30);
    assert.equal(inkDropper.isVisible(), true);

    useTool("PAINT-BUCKET");
    assert.equal(inkDropper.isVisible(), false);

    useTool("INK-DROPPER");
});

// Runs before any manual position has been set, which is when show() falls
// back to the center of the active board.
test("show() with no arguments starts at the center of the active board", function() {
    reset();

    assert.deepEqual(inkDropper.show(), { x: 100, y: 75 });
    assert.equal(inkDropper.isVisible(), true);
    assert.equal(transform(), "translate3d(261px, 161px, 0) translateY(-100%)");
});

test("show(x, y) places the magnifier on a board pixel without any pointer", function() {
    reset();

    assert.deepEqual(inkDropper.show(10, 10), { x: 10, y: 10 });
    assert.equal(inkDropper.isVisible(), true);
    // Board pixel 10,10 sits at client 71,41 with this board rect.
    assert.equal(transform(), "translate3d(81px, 31px, 0) translateY(-100%)");
    assert.deepEqual(inkDropper.getPosition(), { x: 10, y: 10 });
});

test("show() with no arguments reuses the last manual position", function() {
    reset();

    assert.deepEqual(inkDropper.show(10, 10), { x: 10, y: 10 });
    inkDropper.hide();
    assert.deepEqual(inkDropper.show(), { x: 10, y: 10 });
    assert.equal(transform(), "translate3d(81px, 31px, 0) translateY(-100%)");

    assert.deepEqual(inkDropper.moveTo(100, 100), { x: 100, y: 100 });
    assert.equal(transform(), "translate3d(261px, 211px, 0) translateY(-100%)");
});

test("positions outside the board and missing coordinates are rejected", function() {
    reset();

    assert.throws(function() {
        inkDropper.show(-10, -10);
    }, /outside the board \(200x150\)/);
    assert.throws(function() {
        inkDropper.show(200, 0);
    }, /outside the board/);
    assert.throws(function() {
        inkDropper.moveTo();
    }, /needs board coordinates/);
    assert.throws(function() {
        inkDropper.moveTo(10);
    }, /needs board coordinates/);
    assert.equal(inkDropper.isVisible(), false);
});

test("a manual position gives way as soon as the pointer moves over a board", function() {
    reset();
    inkDropper.show(10, 10);

    movePointerTo(boardCanvas, 100, 200);
    assert.equal(transform(), "translate3d(110px, 190px, 0) translateY(-100%)");

    // Off the board the manual position takes over again instead of hiding.
    movePointerTo(outsideElement, 0, 0);
    assert.equal(inkDropper.isVisible(), true);
    assert.equal(transform(), "translate3d(81px, 31px, 0) translateY(-100%)");
});

test("unlinkFromPointer() freezes the magnifier where the pointer left it", function() {
    reset();
    movePointerTo(boardCanvas, 71, 41);

    assert.equal(inkDropper.unlinkFromPointer(), false);
    assert.equal(inkDropper.isLinkedToPointer(), false);
    assert.equal(inkDropper.isVisible(), true);
    assert.deepEqual(inkDropper.getPosition(), { x: 10, y: 10 });

    movePointerTo(boardCanvas, 300, 300);
    assert.equal(transform(), "translate3d(81px, 31px, 0) translateY(-100%)");

    assert.equal(inkDropper.linkToPointer(), true);
    movePointerTo(boardCanvas, 100, 200);
    assert.equal(transform(), "translate3d(110px, 190px, 0) translateY(-100%)");
});

test("hide() wins over the resting pointer until it moves again", function() {
    reset();
    movePointerTo(boardCanvas, 100, 200);
    assert.equal(inkDropper.isVisible(), true);

    inkDropper.hide();
    assert.equal(inkDropper.isVisible(), false);
    assert.equal(inkDropper.getPosition(), null);

    movePointerTo(boardCanvas, 100, 200);
    assert.equal(inkDropper.isVisible(), true);
});
