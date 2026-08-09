import assert from "node:assert/strict";
import test from "node:test";
import { createFakeDocument } from "./helpers/fakeDom.js";

var doc = createFakeDocument();

doc.body = doc.createElement("body");
globalThis.window = globalThis;
globalThis.document = doc;
globalThis.getComputedStyle = function() {
    return { color: "rgb(0, 0, 0)" };
};

await import("../src/components/crazyColorPicker/crazyColorPicker.js");

var COLORS = ["c0", "c1", "c2", "c3", "c4", "c5", "c6", "c7", "c8", "c9", "c10", "c11", "c12", "c13", "c14"];

// 5 columns x 3 rows:
//   c0  c1  c2  c3  c4
//   c5  c6  c7  c8  c9
//   c10 c11 c12 c13 c14
function createPicker(activeColor) {
    var picker = globalThis.CrazyColorPicker({
        columns: 5,
        rows: 3,
        colors: COLORS.slice(),
        activeColor: activeColor
    });

    picker.setActiveColor(activeColor, true);
    return picker;
}

// Mirrors the app loop: paintBoard asks for the next color, then pushes it back
// into the picker through AppOpenWindows.setActiveColor(color) -> silent set.
function walk(picker, options, steps) {
    var vertical = options.axis === "vertical";
    var result = [];
    var color;
    var i;

    for (i = 0; i < steps; i++) {
        color = vertical ? picker.getNextColorDown(options) : picker.getNextColorRight(options);
        picker.setActiveColor(color, true);
        result.push(color);
    }

    return result;
}

test("around limits horizontal cycling to size colors centred on the current one", function() {
    var picker = createPicker("c7");

    assert.deepEqual(picker.getAroundColors({ aroundSize: 3 }), ["c6", "c7", "c8"]);
    assert.deepEqual(walk(picker, { around: true, aroundSize: 3 }, 5), ["c8", "c6", "c7", "c8", "c6"]);
});

test("around with loop bounces inside the window", function() {
    var picker = createPicker("c7");

    assert.deepEqual(
        walk(picker, { around: true, aroundSize: 3, loop: true }, 6),
        ["c8", "c7", "c6", "c7", "c8", "c7"]
    );
});

test("around 5 widens the horizontal window", function() {
    var picker = createPicker("c7");

    assert.deepEqual(picker.getAroundColors({ aroundSize: 5 }), ["c5", "c6", "c7", "c8", "c9"]);
    assert.deepEqual(walk(picker, { around: true, aroundSize: 5 }, 4), ["c8", "c9", "c5", "c6"]);
});

test("around keeps the window anchored while the active color moves", function() {
    var picker = createPicker("c7");
    var walked = walk(picker, { around: true, aroundSize: 3 }, 12);

    walked.forEach(function(color) {
        assert.ok(["c6", "c7", "c8"].indexOf(color) >= 0, color + " outside the window");
    });
    assert.deepEqual(picker.getAroundColors({ aroundSize: 3 }), ["c6", "c7", "c8"]);
});

test("around walks the column when the algorithm is vertical", function() {
    var picker = createPicker("c7");

    assert.deepEqual(picker.getAroundColors({ aroundSize: 3, axis: "vertical" }), ["c2", "c7", "c12"]);
    assert.deepEqual(
        walk(picker, { around: true, aroundSize: 3, axis: "vertical" }, 4),
        ["c12", "c2", "c7", "c12"]
    );
});

test("around clamps to a full window at the edges of the row", function() {
    var picker = createPicker("c5");

    assert.deepEqual(picker.getAroundColors({ aroundSize: 3 }), ["c5", "c6", "c7"]);
});

test("around shrinks to the available colors when the window is larger than the axis", function() {
    var picker = createPicker("c7");

    assert.deepEqual(picker.getAroundColors({ aroundSize: 7, axis: "vertical" }), ["c2", "c7", "c12"]);
});

test("selecting a color re-centres the window", function() {
    var picker = createPicker("c7");

    walk(picker, { around: true, aroundSize: 3 }, 3);
    picker.setActiveColor("c12");
    assert.deepEqual(picker.getAroundColors({ aroundSize: 3 }), ["c11", "c12", "c13"]);
});

test("random around only returns colors from the window", function() {
    var picker = createPicker("c7");
    var seen = {};
    var i;
    var color;

    for (i = 0; i < 200; i++) {
        color = picker.getRandomAroundColor({ aroundSize: 3 });
        assert.ok(["c6", "c7", "c8"].indexOf(color) >= 0, color + " outside the window");
        seen[color] = true;
    }

    assert.deepEqual(Object.keys(seen).sort(), ["c6", "c7", "c8"]);
});

test("cycling without around still walks the whole grid", function() {
    var picker = createPicker("c7");

    assert.deepEqual(walk(picker, {}, 3), ["c8", "c9", "c10"]);
});
