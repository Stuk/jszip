---
title: "internalStream(type)"
layout: default
section: api
---

Return a [StreamHelper]({{site.baseurl}}/documentation/api_streamhelper.html)
of the content in the asked type.

__Returns__ : a [StreamHelper]({{site.baseurl}}/documentation/api_streamhelper.html)
of the content in the asked type.

## Arguments

name     | type     | description
---------|----------|------------
type     | String or Object | the output type or [read options]({{site.baseurl}}/documentation/api_zipobject/async.html#read-options).

Use `file.internalStream({type: "uint8array", chunkSize: 65536})` to read
binary data in 64 KiB chunks. The last chunk can be shorter, and text
conversion can change the size of individual chunks.

## Example

```js
zip
.file("my_text.txt")
.internalStream("string")
.on("data", function (data) {...})
.on("error", function (e) {...})
.on("end", function () {...});
```

