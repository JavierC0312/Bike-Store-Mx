// src/services/adminService.js
const adminRepository = require('../repositories/adminRepository');
const supabase = require('../config/database');

const fetchUsers = async () => {
    return await adminRepository.getAllUsers();
};

const updateUserRole = async (adminId, targetUserId, newRoleId) => {
    // Evitamos que un Admin se quite el rol a sí mismo por accidente
    if (adminId === targetUserId) {
        throw new Error('No puedes cambiar tu propio rol por medidas de seguridad.');
    }
    
    const updatedUser = await adminRepository.changeUserRole(targetUserId, newRoleId);
    
    // Guardamos un log de seguridad de esta acción sensible
    await adminRepository.insertLog(adminId, 'CAMBIO_DE_ROL', { target: targetUserId, new_role: newRoleId }, 'Interno');
    
    return updatedUser;
};

const fetchLogs = async () => {
    return await adminRepository.getSystemLogs();
};

const runSystemDiagnostics = async () => {
    // 1. Revisamos la memoria de Node.js
    const memory = process.memoryUsage();
    
    // 2. Revisamos el tiempo que lleva encendido el servidor
    const uptimeSeconds = process.uptime();

    // 3. Hacamos un "Ping" a la base de datos para medir respuesta
    const start = Date.now();
    const { error } = await supabase.from('roles').select('id').limit(1);
    const latency = Date.now() - start;

    const dbStatus = error ? 'Desconectada/Error' : 'Conectada y Saludable';

    // 4. Guardamos este diagnóstico en los logs
    await adminRepository.insertLog(null, 'DIAGNOSTICO_SISTEMA', { latency_ms: latency }, 'Sistema');

    return {
        servidor: 'Activo',
        tiempo_encendido_segundos: Math.floor(uptimeSeconds),
        memoria_ram_usada_mb: Math.round(memory.heapUsed / 1024 / 1024),
        estado_base_de_datos: dbStatus,
        latencia_bd_ms: latency
    };
};

module.exports = { fetchUsers, updateUserRole, fetchLogs, runSystemDiagnostics };