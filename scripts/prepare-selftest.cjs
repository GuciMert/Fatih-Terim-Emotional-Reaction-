// The root package.json is an ES module, but the self-test is compiled to
// CommonJS so plain `node` can run it without a loader. This marker file tells
// node to treat the compiled output as CommonJS.
const fs = require('node:fs');
fs.mkdirSync('.selftest', { recursive: true });
fs.writeFileSync('.selftest/package.json', JSON.stringify({ type: 'commonjs' }));
