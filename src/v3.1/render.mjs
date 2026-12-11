// Install the shared dependencies in ../v3, or pass --three-dir <three/build>.
// Example: node render.mjs --start 92 --end 112
process.argv.splice(2, 0, '--version', '3.1');
await import('../v3/render.mjs');
