// Browser stand-in for Node built-ins (fs/path/crypto) that third-party emscripten
// builds reference only on their Node code path. See next.config.ts.
const empty = {};
export default empty;
