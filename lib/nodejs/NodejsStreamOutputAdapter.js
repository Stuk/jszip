"use strict";

// Use Node's async iterator when available, keeping the Streams3 fallback for older runtimes.
var Readable = require("stream").Readable;
if (!Readable || typeof Symbol === "undefined" || !Symbol.asyncIterator || !Readable.prototype[Symbol.asyncIterator]) {
    Readable = require("readable-stream").Readable;
}

var utils = require("../utils");
utils.inherits(NodejsStreamOutputAdapter, Readable);

/**
* A nodejs stream using a worker as source.
* @see the SourceWrapper in http://nodejs.org/api/stream.html
* @constructor
* @param {StreamHelper} helper the helper wrapping the worker
* @param {Object} options the nodejs stream options
* @param {Function} updateCb the update callback.
*/
function NodejsStreamOutputAdapter(helper, options, updateCb) {
    Readable.call(this, options);
    this._helper = helper;

    var self = this;
    helper.on("data", function (data, meta) {
        if (self.destroyed || !self.push(data)) {
            self._helper.pause();
        }
        if (updateCb && !self.destroyed) {
            updateCb(meta);
        }
    })
        .on("error", function(e) {
            self.destroy(e);
        })
        .on("end", function () {
            self.push(null);
        });
}


NodejsStreamOutputAdapter.prototype._read = function() {
    this._helper.resume();
};

NodejsStreamOutputAdapter.prototype._destroy = function (err, callback) {
    // An async consumer can stop before the worker has finished producing data.
    this._helper.pause();
    callback(err);
};

module.exports = NodejsStreamOutputAdapter;
