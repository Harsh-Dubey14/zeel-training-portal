const fs = require('node:fs');
fs.cpSync('site/assets', 'dist/assets', { recursive: true });
