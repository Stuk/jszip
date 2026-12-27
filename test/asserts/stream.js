"use strict";

QUnit.module("stream", function () {

    QUnit.module("internal");

    QUnit.test("A stream is pausable", function (assert) {
        // let's get a stream that generates a lot of chunks (~40)
        var zip = new JSZip();
        var txt = "a text";
        for(var i = 0; i < 10; i++) {
            zip.file(i + ".txt", txt);
        }

        var allowChunks = true;
        var chunkCount = 0;
        var done = assert.async();

        var helper = zip.generateInternalStream({streamFiles:true, type:"binarystring"});
        helper
            .on("data", function () {
                chunkCount++;
                assert.equal(allowChunks, true, "be sure to get chunks only when allowed");

                /*
             * We stop at ~ half of chunks.
             * A setTimeout aside this stream is not reliable and can be
             * triggered *after* the completion of the stream.
             */
                if (chunkCount === 20) {

                    allowChunks = false;
                    helper.pause();
                    setTimeout(function () {
                        allowChunks = true;
                        helper.resume();
                    }, 50);
                }
            })
            .on("error", function (e) {
                done();
                assert.ok(false, e.message);
            })
            .on("end", function () {
                done();
            });
        helper.resume();
    });

    QUnit.module("nodejs");
    if (JSZip.support.nodestream) {
        var fs = require("fs");
    }

    function generateStreamTest(name, ref, createFunction, generateOptions) {
        JSZipTestUtils.testZipFile(name,ref, function(assert, expected) {
            var done = assert.async();

            var tempFile = require("tmp").tmpNameSync({postfix:".zip"});

            var zip = createFunction();

            zip.generateNodeStream(generateOptions)
                .pipe(fs.createWriteStream(tempFile))
                .on("close", function () {
                    fs.readFile(tempFile, function (e, data) {
                        var actual = JSZipTestUtils.toString(data);
                        assert.ok(JSZipTestUtils.similar(actual, expected, 3 * JSZipTestUtils.MAX_BYTES_DIFFERENCE_PER_ZIP_ENTRY) , "generated ZIP matches reference ZIP");
                        fs.unlink(tempFile, function (err) {
                            if (err) {
                                assert.ok(false, err);
                            }
                            done();
                        });
                    });
                })
                .on("error", function (e) {
                    assert.ok(false, e.message);
                    fs.unlink(tempFile, function (err) {
                        if (err) {
                            assert.ok(false, err);
                        }
                        done();
                    });
                });
        });
    }
    function zipObjectStreamTest(name, createFunction) {
        QUnit.test(name, function(assert) {
            var tempFile = require("tmp").tmpNameSync({postfix:".txt"});
            var done = assert.async();
            createFunction().pipe(fs.createWriteStream(tempFile))
                .on("close", function () {
                    fs.readFile(tempFile, function (e, data) {
                        var actual = JSZipTestUtils.toString(data);
                        assert.equal(actual, "Hello World\n", "the generated content is ok");
                        fs.unlink(tempFile, function (err) {
                            if (err) {
                                assert.ok(false, err);
                            }
                            done();
                        });
                    });
                })
                .on("error", function (e) {
                    assert.ok(false, e.message);
                    fs.unlink(tempFile, function (err) {
                        if (err) {
                            assert.ok(false, err);
                        }
                        done();
                    });
                });
        });
    }

    if (JSZip.support.nodestream) {

        // Use the iterator protocol directly so older Node versions can parse the tests.
        if (typeof Symbol !== "undefined" && Symbol.asyncIterator && require("stream").Readable.prototype[Symbol.asyncIterator]) {
            var readChunks = function (stream) {
                var iterator = stream[Symbol.asyncIterator]();
                var chunks = [];
                function next() {
                    return iterator.next().then(function (step) {
                        if (step.done) {
                            return Buffer.concat(chunks);
                        }
                        chunks.push(step.value);
                        return next();
                    });
                }
                return next();
            };

            QUnit.test("async iteration round-trips an archive and its entries", function (assert) {
                var content = new Array(16385).join("abcdef");
                var zip = new JSZip().file("file.txt", content).file("empty", "");
                return readChunks(zip.generateNodeStream({streamFiles: true}))
                    .then(function (data) {
                        return JSZip.loadAsync(data, {checkCRC32: true});
                    })
                    .then(function (loaded) {
                        return Promise.all([
                            readChunks(loaded.file("file.txt").nodeStream()),
                            readChunks(loaded.file("empty").nodeStream())
                        ]);
                    })
                    .then(function (files) {
                        assert.strictEqual(files[0].toString(), content);
                        assert.strictEqual(files[1].length, 0);
                    });
            });

            QUnit.test("async iteration rejects on generation errors", function (assert) {
                var zip = new JSZip().file("file.txt", "data");
                var stream = zip.generateNodeStream({compression: "UNKNOWN"});
                return assert.rejects(readChunks(stream), /not a valid compression/);
            });

            QUnit.test("returning early keeps a streaming input paused", function (assert) {
                var PassThrough = require("stream").PassThrough;
                var input = new PassThrough();
                var zip = new JSZip().file("file.txt", input);
                var stream = zip.generateNodeStream({streamFiles: true});
                var iterator = stream[Symbol.asyncIterator]();
                return iterator.next().then(function (step) {
                    assert.notOk(step.done, "received the local file header");
                    return iterator.return();
                }).then(function () {
                    // Let any resume queued by _read run before checking the input.
                    return new Promise(function (resolve) {
                        setImmediate(resolve);
                    });
                }).then(function () {
                    assert.ok(stream.destroyed);
                    assert.ok(input.isPaused(), "the input was not resumed after cancellation");
                    input.end();
                });
            });
        }

        generateStreamTest(
            "generateNodeStream(type:nodebuffer / !streamFiles) generates a working stream", "ref/all.zip",
            JSZipTestUtils.createZipAll,
            {type:"nodebuffer",streamFiles:false}
        );
        generateStreamTest(
            "generateNodeStream(type:<default> / !streamFiles) generates a working stream", "ref/all.zip",
            JSZipTestUtils.createZipAll,
            {streamFiles:false}
        );
        generateStreamTest(
            "generateNodeStream(<no options>) generates a working stream", "ref/all.zip",
            JSZipTestUtils.createZipAll
        );
        generateStreamTest(
            "generateNodeStream(type:nodebuffer / streamFiles) generates a working stream", "ref/all-stream.zip",
            JSZipTestUtils.createZipAll,
            {type:"nodebuffer",streamFiles:true}
        );
        generateStreamTest(
            "generateNodeStream(type:<default> / streamFiles) generates a working stream", "ref/all-stream.zip",
            JSZipTestUtils.createZipAll,
            {streamFiles:true}
        );

        generateStreamTest(
            "generateNodeStream(type:nodebuffer / !streamFiles) generates a working stream from other streams", "ref/all.zip",
            function () {
                var helloStream = JSZipTestUtils.createZipAll().file("Hello.txt").nodeStream();
                var imgStream = JSZipTestUtils.createZipAll().file("images/smile.gif").nodeStream();
                var zip = new JSZip();
                zip.file("Hello.txt", helloStream);
                zip.folder("images").file("smile.gif", imgStream);

                return zip;
            },
            {type:"nodebuffer",streamFiles:false}
        );
        generateStreamTest(
            "generateNodeStream(type:nodebuffer / streamFiles) generates a working stream from other streams", "ref/all-stream.zip",
            function () {
                var helloStream = JSZipTestUtils.createZipAll().file("Hello.txt").nodeStream();
                var imgStream = JSZipTestUtils.createZipAll().file("images/smile.gif").nodeStream();
                var zip = new JSZip();
                zip.file("Hello.txt", helloStream);
                zip.folder("images").file("smile.gif", imgStream);

                return zip;
            },
            {type:"nodebuffer",streamFiles:true}
        );


        zipObjectStreamTest("ZipObject#nodeStream generates a working stream[nodebuffer]", function() {
            var zip = JSZipTestUtils.createZipAll();
            return zip.file("Hello.txt").nodeStream("nodebuffer");
        });
        zipObjectStreamTest("ZipObject#nodeStream generates a working stream[default]", function() {
            var zip = JSZipTestUtils.createZipAll();
            return zip.file("Hello.txt").nodeStream();
        });

        QUnit.test("a ZipObject containing a stream can be read with async", function(assert) {
            var done = assert.async();
            var stream = JSZipTestUtils.createZipAll().file("Hello.txt").nodeStream();
            var zip = new JSZip();
            zip.file("Hello.txt", stream);
            zip.file("Hello.txt").async("text").then(function(actual) {
                assert.equal(actual, "Hello World\n", "the stream has been read correctly");
                done();
            })["catch"](JSZipTestUtils.assertNoError);
        });

        QUnit.test("a ZipObject containing a stream can't be read with async 2 times", function(assert) {
            var done = assert.async();

            var stream = JSZipTestUtils.createZipAll().file("Hello.txt").nodeStream();
            var zip = new JSZip();
            zip.file("Hello.txt", stream);

            // first time, consume the node stream
            zip.file("Hello.txt").async("text");
            // second time, it shouldn't work
            zip.file("Hello.txt").async("text")
                .then(function () {
                    assert.ok(false, "calling 2 times a stream should generate an error");
                    done();
                }, function ko(e) {
                    assert.ok(e.message.match("has already been used"), "the error message is useful");
                    done();
                });
        });

        QUnit.test("a ZipObject containing a stream can't be read with nodeStream 2 times", function(assert) {
            var done = assert.async();

            var stream = JSZipTestUtils.createZipAll().file("Hello.txt").nodeStream();
            var zip = new JSZip();
            zip.file("Hello.txt", stream);

            // first time, consume the node stream
            zip.file("Hello.txt").nodeStream().resume();
            // second time, it shouldn't work
            zip.file("Hello.txt").nodeStream()
                .on("error", function (e) {
                    assert.ok(e.message.match("has already been used"), "the error message is useful");
                    done();
                })
                .on ("end", function () {
                    assert.ok(false, "calling 2 times a stream should generate an error");
                    done();
                })
                .resume();
        });

        QUnit.test("generateAsync with a stream can't be read 2 times", function(assert) {
            var done = assert.async();

            var stream = JSZipTestUtils.createZipAll().file("Hello.txt").nodeStream();
            var zip = new JSZip();
            zip.file("Hello.txt", stream);

            // first time, consume the node stream
            zip.generateAsync({type:"string"});
            // second time, it shouldn't work
            zip.generateAsync({type:"string"})
                .then(function () {
                    assert.ok(false, "calling 2 times a stream should generate an error");
                    done();
                }, function ko(e) {
                    assert.ok(e.message.match("has already been used"), "the error message is useful");
                    done();
                });
        });

        QUnit.test("generateNodeStream with a stream can't be read 2 times", function(assert) {
            var done = assert.async();

            var stream = JSZipTestUtils.createZipAll().file("Hello.txt").nodeStream();
            var zip = new JSZip();
            zip.file("Hello.txt", stream);

            // first time, consume the node stream
            zip.generateNodeStream().resume();
            // second time, it shouldn't work
            zip.generateNodeStream()
                .on("error", function (e) {
                    assert.ok(e.message.match("has already been used"), "the error message is useful");
                    done();
                })
                .on ("end", function () {
                    assert.ok(false, "calling 2 times a stream should generate an error");
                    done();
                })
                .resume();
        });

        QUnit.test("loadAsync ends with an error when called with a stream", function(assert) {
            var done = assert.async();
            var stream = JSZipTestUtils.createZipAll().generateNodeStream({"type":"nodebuffer"});
            JSZip.loadAsync(stream).then(function () {
                assert.ok(false, "loading a zip file from a stream is impossible");
                done();
            }, function (e) {
                assert.ok(e.message.match("can't accept a stream when loading"), "the error message is useful");
                done();
            });

        });

    } else {
        QUnit.test("generateNodeStream generates an error", function(assert) {
            try {
                var zip = new JSZip();
                zip.generateNodeStream({type:"nodebuffer",streamFiles:true});
                assert.ok(false, "generateNodeStream should generate an error");
            } catch(err) {
                assert.ok(err.message.match("not supported by this platform"), "the error message is useful");
            }
        });

        QUnit.test("ZipObject#nodeStream generates an error", function(assert) {
            try {
                var zip = JSZipTestUtils.createZipAll();
                zip.file("Hello.txt").nodeStream("nodebuffer");
                assert.ok(false, "nodeStream should generate an error");
            } catch(err) {
                assert.ok(err.message.match("not supported by this platform"), "the error message is useful");
            }
        });
    }
});
