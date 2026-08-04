// Minimal, dependency-free DOM stand-in. Supports what layersManager.js and
// layersPanel.js actually touch: createElement, getElementById,
// appendChild/removeChild, class + [attr="value"] selectors (querySelector,
// querySelectorAll, closest), a real classList, innerHTML = "" to clear
// children, a no-op 2D canvas context, and toDataURL. Not a general DOM -
// just enough to construct and drive these two components in tests without
// pulling in a full DOM library like jsdom.

function parseSelector(selector) {
    var segments = [];
    var pattern = /\.[\w-]+|\[[\w-]+(?:="[^"]*")?\]/g;
    var match;
    var attrMatch;

    while ((match = pattern.exec(selector))) {
        if (match[0].charAt(0) === ".") {
            segments.push({ type: "class", value: match[0].slice(1) });
        } else {
            attrMatch = /^\[([\w-]+)(?:="([^"]*)")?\]$/.exec(match[0]);
            segments.push({ type: "attr", name: attrMatch[1], value: attrMatch[2] });
        }
    }

    return segments;
}

function elementMatchesSegments(node, segments) {
    return segments.length > 0 && segments.every(function(segment) {
        if (segment.type === "class") {
            return (node.className || "").split(/\s+/).indexOf(segment.value) >= 0;
        }

        return segment.value === undefined ?
            node.getAttribute(segment.name) !== null :
            node.getAttribute(segment.name) === segment.value;
    });
}

function createClassList(element) {
    function classes() {
        return element.className ? element.className.split(/\s+/) : [];
    }

    return {
        add: function(cls) {
            var list = classes();

            if (list.indexOf(cls) < 0) {
                list.push(cls);
                element.className = list.join(" ");
            }
        },
        remove: function(cls) {
            var list = classes();
            var index = list.indexOf(cls);

            if (index >= 0) {
                list.splice(index, 1);
                element.className = list.join(" ");
            }
        },
        contains: function(cls) {
            return classes().indexOf(cls) >= 0;
        },
        toggle: function(cls, force) {
            var has = this.contains(cls);
            var shouldHave = force === undefined ? !has : !!force;

            if (shouldHave && !has) {
                this.add(cls);
            } else if (!shouldHave && has) {
                this.remove(cls);
            }

            return shouldHave;
        }
    };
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
    this.classList = createClassList(this);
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

// Only supports being cleared (list.innerHTML = ""), which is the one way
// layersManager's and layersPanel's own re-render passes use it.
Object.defineProperty(FakeElement.prototype, "innerHTML", {
    get: function() {
        return "";
    },
    set: function(value) {
        if (value === "") {
            this.children.forEach(function(child) {
                child.parentNode = null;
            });
            this.children = [];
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

FakeElement.prototype.matches = function(selector) {
    return elementMatchesSegments(this, parseSelector(selector));
};

FakeElement.prototype.closest = function(selector) {
    var node = this;

    while (node) {
        if (node.matches && node.matches(selector)) {
            return node;
        }
        node = node.parentNode;
    }

    return null;
};

FakeElement.prototype.querySelector = function(selector) {
    var segments = parseSelector(selector);
    var stack = this.children.slice();
    var node;

    while (stack.length) {
        node = stack.shift();
        if (elementMatchesSegments(node, segments)) {
            return node;
        }
        stack = node.children.concat(stack);
    }

    return null;
};

FakeElement.prototype.querySelectorAll = function(selector) {
    var segments = parseSelector(selector);
    var results = [];
    var stack = this.children.slice();
    var node;

    while (stack.length) {
        node = stack.shift();
        if (elementMatchesSegments(node, segments)) {
            results.push(node);
        }
        stack = node.children.concat(stack);
    }

    return results;
};

FakeElement.prototype.addEventListener = function() {};
FakeElement.prototype.removeEventListener = function() {};
FakeElement.prototype.focus = function() {};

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

// Registers a container <div id="containerId"> in doc, as LayersPanel's
// getContainer(containerId) expects to already exist before construction.
export function createContainer(doc, containerId) {
    var container = doc.createElement("div");

    container.id = containerId;
    return container;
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
