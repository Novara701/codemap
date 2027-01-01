import { analyze } from "./analysis.js";
import { unpack } from "./imports.js";
self.onmessage = ({ data }) => {
  try {
    const files = data.bytes ? unpack(data.bytes) : data.files;
    self.postMessage({ files, graph: analyze(files) });
  } catch (e) {
    self.postMessage({ error: e.message || "Could not analyze this project." });
  }
};
