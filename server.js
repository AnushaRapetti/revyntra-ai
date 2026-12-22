'use strict';
// Revyntra AI product server — zero dependencies, Node 18+.
// Run: npm start  →  website http://localhost:3000  product app /app
if (!process.env.SESSION_SECRET) console.warn('WARNING: set SESSION_SECRET in production (.env.example).');
require('./src/app.js').start();
