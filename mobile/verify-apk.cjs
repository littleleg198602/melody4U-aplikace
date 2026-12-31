// Run after assembleRelease. Validate the central directory without extracting code.
const { readFileSync } = require("node:fs");
const assert = require("node:assert/strict");
const data = readFileSync(process.argv[2]);
const end = data.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6]));
assert(
  end >= 0 && end + 22 + data.readUInt16LE(end + 20) === data.length,
  "Neplatný ZIP",
);
const count = data.readUInt16LE(end + 10);
let offset = data.readUInt32LE(end + 16);
const libs = new Map();
for (let i = 0; i < count; i++) {
  assert.equal(data.readUInt32LE(offset), 0x02014b50);
  const length = data.readUInt16LE(offset + 28);
  const path = data.toString("utf8", offset + 46, offset + 46 + length);
  const match = /^lib\/([^/]+)\/([^/]+\.so)$/.exec(path);
  if (match) {
    const [, abi, name] = match;
    assert(data.readUInt32LE(offset + 24) > 0, "Prázdná knihovna " + path);
    if (!libs.has(abi)) libs.set(abi, new Set());
    assert(!libs.get(abi).has(name), "Duplicitní knihovna " + path);
    libs.get(abi).add(name);
  }
  offset +=
    46 +
    length +
    data.readUInt16LE(offset + 30) +
    data.readUInt16LE(offset + 32);
}
for (const abi of ["arm64-v8a", "armeabi-v7a", "x86", "x86_64"]) {
  assert(libs.has(abi), "Chybí " + abi);
  for (const name of [
    "expo-modules-core",
    "rnscreens",
    "expo-av",
    "reactnative",
    "hermes",
    "mp3lame", "m4uaudio",
    "fbjni",
    "jsi",
    "c++_shared",
  ]) {
    assert(
      libs.get(abi).has("lib" + name + ".so"),
      abi + " – chybí lib" + name + ".so",
    );
  }
  console.log(abi, libs.get(abi).size, "knihoven");
}
