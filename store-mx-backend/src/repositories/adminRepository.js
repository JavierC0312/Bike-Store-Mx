// src/repositories/adminRepository.js
const supabase = require('../config/database');

const getAllUsers = async () => {
    // Traemos todos los usuarios sin su contraseña
    const { data, error } = await supabase
        .from('users')
        .select('id, email, first_name, last_name, roles(name), created_at')
        .order('created_at', { ascending: false });

    if (error) throw new Error('Error al consultar la lista de usuarios.');
    return data;
};

const changeUserRole = async (userId, newRoleId) => {
    const { data, error } = await supabase
        .from('users')
        .update({ role_id: newRoleId })
        .eq('id', userId)
        .select('id, email, role_id')
        .single();

    if (error) throw new Error('Error al actualizar el rol del usuario.');
    return data;
};

const getSystemLogs = async () => {
    const { data, error } = await supabase
        .from('system_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100); // Traemos los últimos 100 eventos para no saturar la memoria

    if (error) throw new Error('Error al leer los registros del sistema.');
    return data;
};

// Función interna para que el sistema guarde logs automáticamente
const insertLog = async (userId, action, details, ipAddress) => {
    await supabase.from('system_logs').insert([{
        user_id: userId,
        action,
        details,
        ip_address: ipAddress
    }]);
};

module.exports = { getAllUsers, changeUserRole, getSystemLogs, insertLog };