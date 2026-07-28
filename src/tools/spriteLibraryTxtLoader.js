(function(global) {

    "use strict";

    var HEADER_PREFIX = "SPRITE_LIBRARY_TXT|";
    var IMAGES_START = "[[IMAGES_JSON]]";
    var IMAGES_END = "[[/IMAGES_JSON]]";
    var SPRITE_START = "[[SPRITE_BASE64]]";
    var SPRITE_END = "[[/SPRITE_BASE64]]";
    var BASE85_ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!#$%&()*+-;<=>?@^_`{|}~";
    var BASE85_INDEX = createBase85Index();

    function createBase85Index() {
        var index = {};
        var i;

        for (i = 0; i < BASE85_ALPHABET.length; i += 1) {
            index[BASE85_ALPHABET.charAt(i)] = i;
        }

        return index;
    }

    function parseHeaderBlock(headerText) {
        var lines = headerText.split(/\r?\n/);
        var versionLine = lines[0] || "";
        var version = 0;
        var data = {
            id: "",
            library: "",
            name: "",
            spriteFile: "",
            spriteMime: "",
            spriteEncoding: "base64",
            numImages: 0
        };
        var index;

        if (versionLine.indexOf(HEADER_PREFIX) !== 0) {
            throw new Error("Invalid TXT header");
        }

        version = parseInt(versionLine.slice(HEADER_PREFIX.length), 10) || 0;

        for (index = 1; index < lines.length; index += 1) {
            var line = lines[index];
            var separatorIndex;
            var key;
            var value;

            if (!line || !line.trim()) {
                continue;
            }

            separatorIndex = line.indexOf("=");
            if (separatorIndex <= 0) {
                continue;
            }

            key = line.slice(0, separatorIndex).trim();
            value = line.slice(separatorIndex + 1).trim();

            if (key === "id") {
                data.id = value;
            } else if (key === "library") {
                data.library = value;
            } else if (key === "name") {
                data.name = value;
            } else if (key === "spriteFile") {
                data.spriteFile = value;
            } else if (key === "spriteMime") {
                data.spriteMime = value;
            } else if (key === "spriteEncoding") {
                data.spriteEncoding = value || "base64";
            } else if (key === "numImages") {
                data.numImages = parseInt(value, 10) || 0;
            }
        }

        data.version = version;
        return data;
    }

    function extractSection(content, startTag, endTag) {
        var startIndex = content.indexOf(startTag);
        var endIndex;

        if (startIndex < 0) {
            throw new Error("Missing section start tag: " + startTag);
        }

        endIndex = content.indexOf(endTag, startIndex + startTag.length);
        if (endIndex < 0) {
            throw new Error("Missing section end tag: " + endTag);
        }

        return content.slice(startIndex + startTag.length, endIndex).trim();
    }

    function sanitizeImages(images) {
        if (!Array.isArray(images)) {
            return [];
        }

        return images
            .map(function(item) {
                return {
                    order: parseInt(item.order, 10) || 0,
                    w: parseInt(item.w, 10) || 0,
                    h: parseInt(item.h, 10) || 0,
                    filename: String(item.filename || "")
                };
            })
            .filter(function(item) {
                return item.order > 0 && item.w > 0 && item.h > 0;
            });
    }

    function base64ToBytes(base64) {
        var clean = String(base64 || "").replace(/\s+/g, "");
        var binary;
        var length;
        var bytes;
        var index;

        if (!clean) {
            return new Uint8Array(0);
        }

        binary = global.atob(clean);
        length = binary.length;
        bytes = new Uint8Array(length);

        for (index = 0; index < length; index += 1) {
            bytes[index] = binary.charCodeAt(index);
        }

        return bytes;
    }

    function base85ToBytes(base85) {
        var clean = String(base85 || "").replace(/\s+/g, "");
        var output = [];
        var cursor = 0;
        var lastValue = BASE85_ALPHABET.charAt(84);

        if (!clean) {
            return new Uint8Array(0);
        }

        while (cursor < clean.length) {
            var remaining = clean.length - cursor;
            var groupLength = remaining >= 5 ? 5 : remaining;
            var groupText = clean.slice(cursor, cursor + groupLength);
            var value = 0;
            var fullGroup;
            var i;

            if (groupLength === 1) {
                throw new Error("Invalid Base85 tail length");
            }

            if (groupLength < 5) {
                groupText += new Array((5 - groupLength) + 1).join(lastValue);
            }

            for (i = 0; i < 5; i += 1) {
                var char = groupText.charAt(i);
                var digit = BASE85_INDEX[char];

                if (typeof digit !== "number") {
                    throw new Error("Invalid Base85 character: " + char);
                }

                value = (value * 85) + digit;
            }

            fullGroup = [
                (value >>> 24) & 0xff,
                (value >>> 16) & 0xff,
                (value >>> 8) & 0xff,
                value & 0xff
            ];

            if (groupLength < 5) {
                fullGroup = fullGroup.slice(0, groupLength - 1);
            }

            Array.prototype.push.apply(output, fullGroup);
            cursor += groupLength;
        }

        return new Uint8Array(output);
    }

    function bytesToBlob(bytes, mimeType) {
        return new Blob([bytes], { type: mimeType || "application/octet-stream" });
    }

    function decodeSpriteBytes(spriteData, spriteEncoding) {
        var encoding = String(spriteEncoding || "base64").toLowerCase();

        if (!spriteData) {
            return new Uint8Array(0);
        }

        if (encoding === "base85") {
            return base85ToBytes(spriteData);
        }

        return base64ToBytes(spriteData);
    }

    function base64ToBlob(base64, mimeType) {
        return bytesToBlob(base64ToBytes(base64), mimeType);
    }

    function spriteDataToBlob(spriteData, spriteEncoding, mimeType) {
        return bytesToBlob(decodeSpriteBytes(spriteData, spriteEncoding), mimeType);
    }

    function extractSpriteData(content, header) {
        var parsed;

        try {
            parsed = extractSection(content, SPRITE_START, SPRITE_END);
        } catch (error) {
            return "";
        }

        return parsed.replace(/\s+/g, "");
    }

    function blobToImage(blob) {
        return new Promise(function(resolve, reject) {
            var image = new Image();
            var objectUrl = URL.createObjectURL(blob);

            image.onload = function() {
                URL.revokeObjectURL(objectUrl);
                resolve(image);
            };

            image.onerror = function(error) {
                URL.revokeObjectURL(objectUrl);
                reject(error || new Error("Cannot load sprite image"));
            };

            image.src = objectUrl;
        });
    }

    function parseSpriteLibraryTxt(content) {
        var imagesStartIndex = content.indexOf(IMAGES_START);
        var headerBlock;
        var header;
        var imagesRaw;
        var spriteData;
        var images;

        if (imagesStartIndex < 0) {
            throw new Error("Invalid TXT content: missing images section");
        }

        headerBlock = content.slice(0, imagesStartIndex).trim();
        header = parseHeaderBlock(headerBlock);
        imagesRaw = extractSection(content, IMAGES_START, IMAGES_END);
        spriteData = extractSpriteData(content, header);
        images = sanitizeImages(JSON.parse(imagesRaw || "[]"));

        return {
            version: header.version,
            id: header.id,
            library: header.library,
            name: header.name,
            spriteFile: header.spriteFile,
            spriteMime: header.spriteMime,
            spriteEncoding: header.spriteEncoding,
            numImages: header.numImages,
            images: images,
            spriteData: spriteData,
            spriteBase64: header.spriteEncoding === "base64" ? spriteData : ""
        };
    }

    function loadSpriteFromTxtContent(content, options) {
        var config = options || {};
        var parsed = parseSpriteLibraryTxt(content);

        if (!parsed.spriteData) {
            return Promise.resolve(parsed);
        }

        return blobToImage(spriteDataToBlob(parsed.spriteData, parsed.spriteEncoding, parsed.spriteMime || "image/png"))
            .then(function(imageElement) {
                parsed.imageElement = imageElement;
                if (config.includeImageBitmap && typeof global.createImageBitmap === "function") {
                    return global.createImageBitmap(imageElement).then(function(bitmap) {
                        parsed.imageBitmap = bitmap;
                        return parsed;
                    });
                }
                return parsed;
            });
    }

    function loadSpriteFromTxtUrl(url, options) {
        return global.fetch(url)
            .then(function(response) {
                if (!response.ok) {
                    throw new Error("Failed to load TXT: " + response.status);
                }
                return response.text();
            })
            .then(function(content) {
                return loadSpriteFromTxtContent(content, options);
            });
    }

    var api = {
        parseSpriteLibraryTxt: parseSpriteLibraryTxt,
        loadSpriteFromTxtContent: loadSpriteFromTxtContent,
        loadSpriteFromTxtUrl: loadSpriteFromTxtUrl,
        base64ToBlob: base64ToBlob,
        spriteDataToBlob: spriteDataToBlob
    };

    global.SpriteLibraryTxtLoader = api;

}(window));
