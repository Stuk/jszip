---
title: "generateNodeStream(options[, onUpdate])"
layout: default
section: api
---

Generates the complete zip file as a nodejs stream.

__Returns__ : a [Readable](https://nodejs.org/api/stream.html#class-streamreadable).

__Since__: v3.0.0

## Arguments

name                | type     | default | description
--------------------|----------|---------|------------
options             | object   |         | the options to generate the zip file, see [the options of `generateAsync()`]({{site.baseurl}}/documentation/api_jszip/generate_async.html)
onUpdate            | function |         | The optional function called on each internal update with the metadata.

The `type` parameter has here the default value of `nodebuffer`.
Only `nodebuffer` is currently supported.

__Metadata__ : see [the metadata of `generateAsync()`]({{site.baseurl}}/documentation/api_jszip/generate_async.html#onupdate-callback).

## Examples

```js
zip
.generateNodeStream({streamFiles:true})
.pipe(fs.createWriteStream('out.zip'))
.on('finish', function () {
    // JSZip generates a readable stream with a "end" event,
    // but is piped here in a writable stream which emits a "finish" event.
    console.log("out.zip written.");
});
```

You can also consume the archive one chunk at a time with `for await...of`
on Node.js 10 and later. Leaving the loop early destroys the stream.

```js
async function archiveSize(zip) {
    var size = 0;
    for await (const chunk of zip.generateNodeStream({streamFiles: true})) {
        size += chunk.length;
    }
    return size;
}
```
