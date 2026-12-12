// store-mx-frontend/tests/run-all.mjs
// Ejecutor maestro de toda la suite automatizada de QA (Unitarias, Integración, Caja Negra/Blanca/Gris y Auditoría).

import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..', '..');

function ejecutar(titulo, comando, args) {
    console.log(`\n=== ${titulo} ===`);
    const res = spawnSync(comando, args, {
        cwd: rootDir,
        stdio: 'inherit'
    });
    if (res.status !== 0) {
        process.exit(res.status || 1);
    }
}

ejecutar('1/2 Suite Node Test (Unitarias + Integración + Caja Negra/Blanca/Gris)', 'node', [
    '--test',
    'store-mx-frontend/tests/unit.test.js',
    'store-mx-frontend/tests/integration.api.test.mjs',
    'store-mx-frontend/tests/black-white-grey.test.mjs'
]);

ejecutar('2/2 Auditoría Estática, Seguridad y Accesibilidad (Etapa 2)', 'node', [
    'store-mx-frontend/tests/audit.stage2.mjs'
]);

console.log('\n✔ Toda la suite automatizada QA finalizó sin errores.');
