/**
 * build.js
 * Simple build script — concatenates source files in dependency order
 * and outputs a single voicekit.bundle.js with no import/export statements.
 * 
 * Run: node build.js
 * Output: dist/voicekit.bundle.js
 */

const fs = require('fs');
const path = require('path');

const SRC = path.join(__dirname, 'src');
const DIST = path.join(__dirname, 'dist');

if (!fs.existsSync(DIST)) fs.mkdirSync(DIST);

// Order matters — dependencies first
const FILES = [
    'entities.js',
    'verbmap.js',
    'matcher.js',
    'scanner.js',
    'conversational.js',
    'widget.js',
    'voicekit.js',
];

function stripModuleSyntax(code) {
    return code
        // Remove import statements
        .replace(/^import\s+.*?from\s+['"].*?['"];?\s*$/gm, '')
        // Remove export keywords but keep the declarations
        .replace(/^export\s+(const|class|function|let|var)\s+/gm, '$1 ')
        // Remove bare export {} blocks
        .replace(/^export\s*\{[^}]*\};?\s*$/gm, '');
}

const banner = `/**
 * VoiceKit v0.1.0
 * Zero-Config Chat SDK for any Web App
 * https://github.com/yourname/voicekit
 * 
 * Built: ${new Date().toISOString()}
 */
`;

const bundle = FILES.map(file => {
    const filePath = path.join(SRC, file);
    const code = fs.readFileSync(filePath, 'utf8');
    const stripped = stripModuleSyntax(code);
    return `\n/* ── ${file} ───────────────────────────────────────────── */\n${stripped}`;
}).join('\n');

const wrapped = `${banner}
(function(window) {
    'use strict';
${bundle}
})(typeof window !== 'undefined' ? window : globalThis);
`;

const outPath = path.join(DIST, 'voicekit.bundle.js');
fs.writeFileSync(outPath, wrapped, 'utf8');

const size = (fs.statSync(outPath).size / 1024).toFixed(1);
console.log(`✅ Built: dist/voicekit.bundle.js (${size} KB)`);
console.log('   Drop this into any HTML page with: <script src="voicekit.bundle.js"></script>');
