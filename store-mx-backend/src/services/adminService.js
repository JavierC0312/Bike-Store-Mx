// src/services/adminService.js
const adminRepository = require('../repositories/adminRepository');
const supabase = require('../config/database');
const { hashPassword } = require('../utils/password');

const ROLES_VALIDOS = [2, 3, 4, 5];

const crearError = (mensaje, statusCode = 400) => {
    const error = new Error(mensaje);
    error.statusCode = statusCode;
    return error;
};

const fetchUsers = async () => {
    return await adminRepository.getAllUsers();
};

const fetchUserById = async (targetUserId) => {
    const user = await adminRepository.getUserById(targetUserId);
    if (!user) {
        throw crearError('Usuario no encontrado.', 404);
    }
    return user;
};

const createUser = async (adminId, userData = {}) => {
    const email = String(userData.email || '').trim().toLowerCase();
    const password = String(userData.password || '');
    const first_name = String(userData.first_name || '').trim();
    const last_name = String(userData.last_name || '').trim();
    const roleIdRaw = userData.role_id !== undefined ? userData.role_id : userData.roleId;
    const role_id = roleIdRaw !== undefined ? Number(roleIdRaw) : 2;

    if (!email || !email.includes('@')) {
        throw crearError('Ingresa un correo electrónico válido.', 400);
    }
    if (password.length < 6) {
        throw crearError('La contraseña debe tener al menos 6 caracteres.', 400);
    }
    if (!first_name || !last_name) {
        throw crearError('El nombre y apellido son obligatorios.', 400);
    }
    if (!ROLES_VALIDOS.includes(role_id)) {
        throw crearError('El rol seleccionado no es válido (usa 2, 3, 4 o 5).', 400);
    }

    const password_hash = await hashPassword(password);
    const createdUser = await adminRepository.createUserByAdmin({
        email,
        password_hash,
        first_name,
        last_name,
        role_id
    });

    await adminRepository.insertLog(
        adminId,
        'CREACION_USUARIO',
        { target: createdUser.id, email: createdUser.email, role_id },
        'Interno'
    );

    return createdUser;
};

const updateUser = async (adminId, targetUserId, userData = {}) => {
    const existing = await adminRepository.getUserById(targetUserId);
    if (!existing) {
        throw crearError('Usuario no encontrado.', 404);
    }

    const updateData = {};

    if (userData.first_name !== undefined) {
        const firstName = String(userData.first_name || '').trim();
        if (!firstName) throw crearError('El nombre no puede estar vacío.', 400);
        updateData.first_name = firstName;
    }

    if (userData.last_name !== undefined) {
        const lastName = String(userData.last_name || '').trim();
        if (!lastName) throw crearError('El apellido no puede estar vacío.', 400);
        updateData.last_name = lastName;
    }

    if (userData.email !== undefined) {
        const email = String(userData.email || '').trim().toLowerCase();
        if (!email || !email.includes('@')) {
            throw crearError('Ingresa un correo electrónico válido.', 400);
        }
        updateData.email = email;
    }

    const roleRaw = userData.role_id !== undefined ? userData.role_id : userData.roleId;
    if (roleRaw !== undefined) {
        const nuevoRol = Number(roleRaw);
        if (!ROLES_VALIDOS.includes(nuevoRol)) {
            throw crearError('El rol seleccionado no es válido (usa 2, 3, 4 o 5).', 400);
        }
        if (String(adminId) === String(targetUserId) && nuevoRol !== Number(existing.role_id)) {
            throw crearError('No puedes cambiar tu propio rol por medidas de seguridad.', 400);
        }
        if (Number(existing.role_id) === 4 && nuevoRol !== 4) {
            const totalAdmins = await adminRepository.countAdmins();
            if (totalAdmins <= 1) {
                throw crearError('No puedes degradar al último administrador del sistema.', 400);
            }
        }
        updateData.role_id = nuevoRol;
    }

    if (userData.password !== undefined && String(userData.password) !== '') {
        const password = String(userData.password);
        if (password.length < 6) {
            throw crearError('La contraseña debe tener al menos 6 caracteres.', 400);
        }
        updateData.password_hash = await hashPassword(password);
    }

    if (Object.keys(updateData).length === 0) {
        throw crearError('Debes proporcionar al menos un campo válido para actualizar.', 400);
    }

    const updatedUser = await adminRepository.updateUserByAdmin(targetUserId, updateData);

    const camposAuditados = Object.keys(updateData).filter((k) => k !== 'password_hash');
    await adminRepository.insertLog(
        adminId,
        'ACTUALIZACION_USUARIO',
        { target: targetUserId, fields: camposAuditados },
        'Interno'
    );

    return updatedUser;
};

const updateUserRole = async (adminId, targetUserId, newRoleId) => {
    // Evitamos que un Admin se quite el rol a sí mismo por accidente
    if (String(adminId) === String(targetUserId)) {
        throw crearError('No puedes cambiar tu propio rol por medidas de seguridad.', 400);
    }

    const rolNumerico = Number(newRoleId);
    if (!ROLES_VALIDOS.includes(rolNumerico)) {
        throw crearError('El rol seleccionado no es válido (usa 2, 3, 4 o 5).', 400);
    }

    const existing = await adminRepository.getUserById(targetUserId);
    if (!existing) {
        throw crearError('Usuario no encontrado.', 404);
    }

    if (Number(existing.role_id) === 4 && rolNumerico !== 4) {
        const totalAdmins = await adminRepository.countAdmins();
        if (totalAdmins <= 1) {
            throw crearError('No puedes degradar al último administrador del sistema.', 400);
        }
    }

    const updatedUser = await adminRepository.changeUserRole(targetUserId, rolNumerico);

    // Guardamos un log de seguridad de esta acción sensible
    await adminRepository.insertLog(adminId, 'CAMBIO_DE_ROL', { target: targetUserId, new_role: rolNumerico }, 'Interno');

    return updatedUser;
};

const removeUser = async (adminId, targetUserId) => {
    if (String(adminId) === String(targetUserId)) {
        throw crearError('No puedes eliminar tu propia cuenta de administrador.', 400);
    }

    const existing = await adminRepository.getUserById(targetUserId);
    if (!existing) {
        throw crearError('Usuario no encontrado.', 404);
    }

    if (Number(existing.role_id) === 4) {
        const totalAdmins = await adminRepository.countAdmins();
        if (totalAdmins <= 1) {
            throw crearError('No puedes eliminar al último administrador del sistema.', 400);
        }
    }

    const deletedUser = await adminRepository.deleteUserByAdmin(targetUserId);

    await adminRepository.insertLog(
        adminId,
        'ELIMINACION_USUARIO',
        { target: targetUserId, email: existing.email },
        'Interno'
    );

    return deletedUser;
};

const fetchLogs = async () => {
    return await adminRepository.getSystemLogs();
};

const runSystemDiagnostics = async () => {
    const memory = process.memoryUsage();
    const uptimeSeconds = process.uptime();

    const start = Date.now();
    const { error } = await supabase.from('roles').select('id').limit(1);
    const latency = Date.now() - start;

    const dbStatus = error ? 'Desconectada/Error' : 'Conectada y Saludable';

    await adminRepository.insertLog(null, 'DIAGNOSTICO_SISTEMA', { latency_ms: latency }, 'Sistema');

    return {
        servidor: 'Activo',
        tiempo_encendido_segundos: Math.floor(uptimeSeconds),
        memoria_ram_usada_mb: Math.round(memory.heapUsed / 1024 / 1024),
        estado_base_de_datos: dbStatus,
        latencia_bd_ms: latency
    };
};

module.exports = {
    fetchUsers,
    fetchUserById,
    createUser,
    updateUser,
    updateUserRole,
    removeUser,
    fetchLogs,
    runSystemDiagnostics
};
