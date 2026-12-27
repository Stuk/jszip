---
title: "nodeStream(type[, onUpdate])"
layout: default
section: api
---

Returns the file contents as a Node.js readable stream.

__Returns__ : a [Readable](https://nodejs.org/api/stream.html#class-streamreadable).
On Node.js 10 and later you can read the chunks using `for await...of`,
as in the [archive stream example]({{site.baseurl}}/documentation/api_jszip/generate_node_stream.html#examples).

## Arguments

name     | type     | default      | description
---------|----------|--------------|------------
type     | String   | `nodebuffer` | only `nodebuffer` is currently supported.
onUpdate | Function |              | an optional function called on each internal update with the metadata.

__Metadata__ : see [the metadata of `async()`]({{site.baseurl}}/documentation/api_zipobject/async.html#onupdate-callback).

## Example

```js
zip
.file("my_text.txt")
.nodeStream()
.pipe(fs.createWriteStream('/tmp/my_text.txt'))
.on('finish', function () {
    // JSZip generates a readable stream with a "end" event,
    // but is piped here in a writable stream which emits a "finish" event.
    console.log("text file written.");
});
```
