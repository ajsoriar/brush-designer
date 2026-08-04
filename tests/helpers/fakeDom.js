// Minimal, dependency-free DOM stand-in for board.layersElement. Only
// supports what layersManager.js actually touches: createElement,
// getElementById, appendChild/removeChild, [attr="value"] querySelector(All),
// a no-op 2D canvas context, and toDataURL. Not a general DOM - just enough
// to let addLayer/removeLayer/mergeSelectedLayers run for real in tests
// without pulling in a full DOM library.

function parseAttrSelector(selector) {
    var match = /^\[([\w-]+)="([^"]*)"\]$/.exec(selector);

    return match ? { attr: match[1], value: match[2] } : null;
}

function FakeElement(doc, tagName) {
    this.ownerDocument = doc;
    this.tagName = tagName;
    this.children = [];
    this.parentNode = null;
    this.attributes = {};
    this.style = {};
    this._id = "";
    this.className = "";
    this.classList = {
        add: function() {},
        remove: function() {}
    };
}

Object.defineProperty(FakeElement.prototype, "id", {
    get: function() {
        return this._id;
    },
    set: function(value) {
        if (this._id && this.ownerDocument.byId[this._id] === this) {
            delete this.ownerDocument.byId[this._id];
        }
        this._id = value;
        if (value) {
            this.ownerDocument.byId[value] = this;
        }
    }
});

FakeElement.prototype.setAttribute = function(name, value) {
    this.attributes[name] = String(value);
};

FakeElement.prototype.getAttribute = function(name) {
    return Object.prototype.hasOwnProperty.call(this.attributes, name) ?
        this.attributes[name] :
        null;
};

FakeElement.prototype.appendChild = function(child) {
    child.parentNode = this;
    this.children.push(child);
    return child;
};

FakeElement.prototype.removeChild = function(child) {
    var index = this.children.indexOf(child);

    if (index >= 0) {
        this.children.splice(index, 1);
    }
    child.parentNode = null;
    return child;
};

FakeElement.prototype.matchesAttr = function(matcher) {
    return !!matcher && this.getAttribute(matcher.attr) === matcher.value;
};

FakeElement.prototype.querySelector = function(selector) {
    var matcher = parseAttrSelector(selector);
    var stack = this.children.slice();
    var node;

    while (stack.length) {
        node = stack.shift();
        if (node.matchesAttr(matcher)) {
            return node;
        }
        stack = node.children.concat(stack);
    }

    return null;
};

FakeElement.prototype.querySelectorAll = function(selector) {
    var matcher = parseAttrSelector(selector);
    var results = [];
    var stack = this.children.slice();
    var node;

    while (stack.length) {
        node = stack.shift();
        if (node.matchesAttr(matcher)) {
            results.push(node);
        }
        stack = node.children.concat(stack);
    }

    return results;
};

FakeElement.prototype.getContext = function() {
    return {
        save: function() {},
        restore: function() {},
        clearRect: function() {},
        drawImage: function() {},
        fillRect: function() {},
        fillStyle: "",
        globalAlpha: 1,
        globalCompositeOperation: "source-over",
        filter: "none",
        getImageData: function(x, y, w, h) {
            return { data: new Uint8ClampedArray(Math.max(w, 0) * Math.max(h, 0) * 4) };
        },
        putImageData: function() {}
    };
};

FakeElement.prototype.toDataURL = function() {
    return "data:,";
};

export function createFakeDocument() {
    var doc = { byId: {} };

    doc.createElement = function(tagName) {
        return new FakeElement(doc, tagName);
    };
    doc.getElementById = function(id) {
        return doc.byId[id] || null;
    };

    return doc;
}

// Builds a board.layersElement pre-populated with one <li data-layer><canvas
// data-paint-target="board"></li> per paint layer, mirroring what
// createLayerElement() produces - so addLayer/removeLayer/setLayerSelection
// find real elements for every layer the test starts with.
export function buildLayersElement(doc, layers, width, height) {
    var root = doc.createElement("ol");

    (layers || []).forEach(function(layer) {
        var listItem;
        var canvas;

        if (layer.layerType === "folder") {
            return;
        }

        listItem = doc.createElement("li");
        listItem.id = layer.id;
        listItem.setAttribute("data-layer", layer.id);
        listItem.style.zIndex = String(layer["order-from-the-bottom"] || 0);

        canvas = doc.createElement("canvas");
        canvas.width = width || 10;
        canvas.height = height || 10;
        canvas.setAttribute("data-paint-target", "board");

        listItem.appendChild(canvas);
        root.appendChild(listItem);
    });

    return root;
}
