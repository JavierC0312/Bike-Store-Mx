// store-mx-frontend/tests/audit.stage2.mjs
// Auditoría estática de Etapa 2: reglas AGENT_RULES.md, sintaxis JS, guardas de ruta, XSS y accesibilidad.

import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendDir = path.resolve(__dirname, '..');
const viewsDir = path.join(frontendDir, 'views');
const jsDir = path.join(frontendDir, 'js');
const cssPath = path.join(frontendDir, 'css', 'theme.css');

const views = fs.readdirSync(viewsDir).filter((f) => f.endsWith('.html')).sort();
const scripts = fs.readdirSync(jsDir).filter((f) => f.endsWith('.js')).sort();

let syntaxOk = 0;
const prohibitedHits = [];
const innerHtmlHits = [];

for (const script of scripts) {
    const fullPath = path.join(jsDir, script);
    execFileSync('node', ['--check', fullPath]);
    syntaxOk += 1;

    const content = fs.readFileSync(fullPath, 'utf8');
    if (/\b(alert|confirm|prompt)\s*\(/.test(content)) {
        prohibitedHits.push(`js/${script}`);
    }
    content.split(/\r?\n/).forEach((line, idx) => {
        if (line.includes('innerHTML')) {
            innerHtmlHits.push(`js/${script}:${idx + 1} -> ${line.trim()}`);
        }
    });
}

const viewIssues = [];
for (const view of views) {
    const fullPath = path.join(viewsDir, view);
    const content = fs.readFileSync(fullPath, 'utf8');

    if (/<style\b|\sstyle\s*=/i.test(content)) {
        prohibitedHits.push(`views/${view}`);
    }
    if (!content.includes('lang="es"')) {
        viewIssues.push(`${view}: falta lang="es"`);
    }
    if (!content.includes('name="viewport"')) {
        viewIssues.push(`${view}: falta meta viewport`);
    }
    if (!content.includes('id="app-navbar"') || !content.includes('id="app-footer"')) {
        viewIssues.push(`${view}: falta #app-navbar o #app-footer`);
    }
    if (!content.includes('theme.css')) {
        viewIssues.push(`${view}: falta enlace a theme.css`);
    }
    if (!content.includes('skip-link') && view !== 'login.html') {
        viewIssues.push(`${view}: sin skip-link`);
    }
}

const privateScripts = [
    'checkout.js',
    'orders.js',
    'favorites.js',
    'support.js',
    'profile.js',
    'seller.js',
    'admin.js',
    'maintenance.js'
];

const guardMissing = privateScripts.filter((script) => {
    const content = fs.readFileSync(path.join(jsDir, script), 'utf8');
    return !(content.includes('estaAutenticado') && content.includes('window.location.replace'));
});

const cssContent = fs.readFileSync(cssPath, 'utf8');
const mediaQueries = (cssContent.match(/@media\s*\(/g) || []).length;
const hasReducedMotion = cssContent.includes('prefers-reduced-motion');

const report = {
    viewsCount: views.length,
    scriptsCount: scripts.length,
    syntaxOk,
    prohibitedHits,
    innerHtmlHits,
    viewIssues,
    privateGuardsVerified: `${privateScripts.length - guardMissing.length}/${privateScripts.length}`,
    guardMissing,
    cssMediaQueries: mediaQueries,
    hasReducedMotion
};

console.log(JSON.stringify(report, null, 2));

if (prohibitedHits.length > 0 || viewIssues.length > 0 || guardMissing.length > 0) {
    process.exitCode = 1;
}
