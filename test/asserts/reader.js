"use strict";

var ArrayReader = require("../../lib/reader/ArrayReader");
var Uint8ArrayReader = require("../../lib/reader/Uint8ArrayReader");
var NodeBufferReader = require("../../lib/reader/NodeBufferReader");

QUnit.module("reader");

QUnit.test("Typed byte readers do not scan the input on construction", function (assert) {
    function checkReader(Reader, bytes) {
        var reads = 0;
        var reader = new Reader(new Proxy(bytes, {
            get: function (target, key) {
                if (key === "0") {
                    reads++;
                }
                return target[key];
            }
        }));
        assert.strictEqual(reads, 0);
        assert.strictEqual(reader.byteAt(0), 42);
        assert.strictEqual(reads, 1);
    }

    checkReader(Uint8ArrayReader, new Uint8Array([42]));
    checkReader(NodeBufferReader, Buffer.from([42]));
});

QUnit.test("ArrayReader still masks plain array values to bytes", function (assert) {
    var reader = new ArrayReader([0x123, -1]);
    assert.deepEqual(reader.readData(2), [0x23, 0xff]);
});
