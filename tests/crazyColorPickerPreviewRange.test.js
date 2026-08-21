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

// 5 columns x 3 rows of 10x10 cells, no gap, no padding:
//   c0  c1  c2  c3  c4
//   c5  c6  c7  c8  c9
//   c10 c11 c12 c13 c14
function createPicker(activeColor) {
    var picker = globalThis.CrazyColorPicker({
        columns: 5,
        rows: 3,
        colorGap: 0,
        colors: COLORS.slice(),
        activeColor: activeColor,
        padding: 0,
        color: {
            defaultWidth: 10,
            defaultHeight: 10
        }
    });

    picker.setActiveColor(activeColor, true);
    return picker;
}

function boxes(picker) {
    return picker.gridElement.querySelectorAll(".crazy-color-picker-range");
}

function box(picker) {
    var found = boxes(picker);

    assert.equal(found.length, 1, "expected exactly one preview box");
    return found[0].style;
}

test("horizontal preview outlines the current color and its side neighbours", function() {
    var picker = createPicker("c7");

    assert.deepEqual(picker.previewRange(3, "horizontal"), ["c6", "c7", "c8"]);
    // cells c6..c8 cover x 10..40, y 10..20, grown by the 1px border outset
    assert.deepEqual(box(picker), {
        pointerEvents: "none",
        left: "9px",
        top: "9px",
        width: "32px",
        height: "12px"
    });
});

test("vertical preview outlines the column above and below", function() {
    var picker = createPicker("c7");

    assert.deepEqual(picker.previewRange(3, "vertical"), ["c2", "c7", "c12"]);
    assert.deepEqual(box(picker), {
        pointerEvents: "none",
        left: "19px",
        top: "-1px",
        width: "12px",
        height: "32px"
    });
});

test("preview of 5 and 7 grows the outline along the axis", function() {
    var picker = createPicker("c7");

    assert.deepEqual(picker.previewRange(5, "horizontal"), ["c5", "c6", "c7", "c8", "c9"]);
    assert.equal(box(picker).width, "52px");
    assert.equal(box(picker).left, "-1px");

    // Only 3 rows available, so a vertical 7 clamps to the whole column.
    assert.deepEqual(picker.previewRange(7, "vertical"), ["c2", "c7", "c12"]);
    assert.equal(box(picker).height, "32px");
});

test("preview near an edge keeps a full range, like getAroundRange", function() {
    var picker = createPicker("c5");

    assert.deepEqual(picker.previewRange(3, "horizontal"), picker.getAroundColors({ aroundSize: 3 }));
    assert.deepEqual(picker.previewRange(3, "horizontal"), ["c5", "c6", "c7"]);
    assert.equal(box(picker).left, "-1px");

    picker.setActiveColor("c2", true);
    assert.deepEqual(
        picker.previewRange(3, "vertical"),
        picker.getAroundColors({ aroundSize: 3, axis: "vertical" })
    );
    assert.deepEqual(picker.previewRange(3, "vertical"), ["c2", "c7", "c12"]);
    assert.equal(box(picker).top, "-1px");
});

test("a new preview replaces the previous one", function() {
    var picker = createPicker("c7");

    picker.previewRange(3, "horizontal");
    picker.previewRange(5, "horizontal");
    picker.previewRange(3, "vertical");

    assert.equal(boxes(picker).length, 1);
    assert.equal(box(picker).height, "32px");
    assert.equal(box(picker).width, "12px");
});

test("clearPreviewRange removes the outline", function() {
    var picker = createPicker("c7");

    picker.previewRange(3, "horizontal");
    picker.clearPreviewRange();
    assert.equal(boxes(picker).length, 0);
});

test("only 3, 5 and 7 are accepted as preview sizes", function() {
    var picker = createPicker("c7");

    assert.equal(picker.previewRange(4, "horizontal"), null);
    assert.equal(picker.previewRange(0, "horizontal"), null);
    assert.equal(picker.previewRange(undefined, "horizontal"), null);
    assert.equal(boxes(picker).length, 0);
});

test("the preview never selects a cell nor changes the active color", function() {
    var picker = createPicker("c7");
    var activeCells;

    picker.previewRange(5, "horizontal");
    activeCells = picker.gridElement.querySelectorAll(".crazy-color-picker-cell-active");

    assert.equal(picker.getActiveColor(), "c7");
    assert.equal(activeCells.length, 1);
    assert.equal(activeCells[0].getAttribute("data-color"), "c7");
});

test("the preview follows a newly selected anchor color", function() {
    var picker = createPicker("c7");

    picker.previewRange(3, "horizontal");
    picker.setActiveColor("c11", true);

    assert.equal(box(picker).left, "-1px");
    assert.equal(box(picker).top, "19px");
    assert.deepEqual(picker.getAroundColors({ aroundSize: 3 }), ["c10", "c11", "c12"]);
});

test("the preview is re-laid out after the picker is resized", function() {
    var picker = createPicker("c7");

    picker.previewRange(3, "horizontal");
    // 100px wide over 5 columns and 60px of grid height over 3 rows -> 20x20 cells
    picker.resizeTo(100, 100);

    assert.deepEqual(box(picker), {
        pointerEvents: "none",
        left: "19px",
        top: "19px",
        width: "62px",
        height: "22px"
    });
});

test("resizing after clearPreviewRange does not bring the outline back", function() {
    var picker = createPicker("c7");

    picker.previewRange(3, "horizontal");
    picker.clearPreviewRange();
    picker.resizeTo(100, 100);

    assert.equal(boxes(picker).length, 0);
});
