"use strict";

// These tests only run in Node
var fs = require("fs");
var path = require("path");
var vm = require("vm");
var utils = require("../../lib/utils");

QUnit.module("utils");

QUnit.test("Paths are resolved correctly", function (assert) {
    // Backslashes can be part of filenames
    assert.strictEqual(utils.resolve("root\\a\\b"), "root\\a\\b");
    assert.strictEqual(utils.resolve("root/a/b"), "root/a/b");
    assert.strictEqual(utils.resolve("root/a/.."), "root");
    assert.strictEqual(utils.resolve("root/a/../b"), "root/b");
    assert.strictEqual(utils.resolve("root/a/./b"), "root/a/b");
    assert.strictEqual(utils.resolve("root/../../../"), "");
    assert.strictEqual(utils.resolve("////"), "/");
    assert.strictEqual(utils.resolve("/a/b/c"), "/a/b/c");
    assert.strictEqual(utils.resolve("a/b/c/"), "a/b/c/");
    assert.strictEqual(utils.resolve("../../../../../a"), "a");
    assert.strictEqual(utils.resolve("../app.js"), "app.js");
});

QUnit.module("utils - cross-realm type detection");

QUnit.test("getTypeOf recognizes ArrayBuffer from another realm", function (assert) {
    var foreignArrayBuffer = vm.runInNewContext("new ArrayBuffer(8)");
    assert.strictEqual(utils.getTypeOf(foreignArrayBuffer), "arraybuffer");
});

QUnit.test("getTypeOf recognizes Uint8Array from another realm", function (assert) {
    var foreignUint8Array = vm.runInNewContext("new Uint8Array(8)");
    assert.strictEqual(utils.getTypeOf(foreignUint8Array), "uint8array");
});

QUnit.test("delay works in a sandboxed browser environment", function (assert) {
    var done = assert.async();
    var handlers = [];
    var foreignSource = {};
    var sandbox = {
        console: console,
        setTimeout: setTimeout,
        clearTimeout: clearTimeout,
        onmessage: null,
        postMessage: function (data) {
            setTimeout(function () {
                handlers.slice().forEach(function (handler) {
                    handler({ source: foreignSource, data: data });
                });
            }, 0);
        },
        addEventListener: function (type, handler) {
            if (type === "message") {
                handlers.push(handler);
            }
        }
    };
    var context = vm.createContext(sandbox);
    var fullPath = require.resolve("../../lib/utils");
    var wrapper = vm.runInContext(
        "(function(exports, require, module, __filename, __dirname) {\n" +
        fs.readFileSync(fullPath, "utf8") + "\n})",
        context,
        { filename: fullPath }
    );
    var moduleObj = { exports: {} };
    wrapper(
        moduleObj.exports,
        function (name) {
            if (name === "setimmediate") {
                var setImmediatePath = require.resolve("setimmediate/setImmediate");
                vm.runInContext(
                    fs.readFileSync(setImmediatePath, "utf8"),
                    context,
                    { filename: setImmediatePath }
                );
                return {};
            }
            return require(path.resolve(__dirname, "../../lib", name));
        },
        moduleObj,
        fullPath,
        path.dirname(fullPath)
    );

    var called = false;
    moduleObj.exports.delay(function () {
        called = true;
    }, [], null);
    setTimeout(function () {
        assert.ok(called, "delay callback runs without relying on a global setImmediate");
        done();
    }, 200);
});
