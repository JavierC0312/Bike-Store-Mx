// src/repositories/adminRepository.js
const supabase = require('../config/database');

const crearErrorRepo = (mensaje, statusCode = 400) => {
    const error = new Error(mensaje);
    error.statusCode = statusCode;
    return error;
};

const CAMPOS_USUARIO_PUBLICOS = 'id, email, first_name, last_name, role_id, roles(name), created_at';

const getAllUsers = async () => {
    const { data, error } = await supabase
        .from('users')
        .select(CAMPOS_USUARIO_PUBLICOS)
        .order('created_at', { ascending: false });

    if (error) throw crearErrorRepo('Error al consultar la lista de usuarios.', 400);
    return data;
};

const getUserById = async (userId) => {
    const { data, error } = await supabase
        .from('users')
        .select(CAMPOS_USUARIO_PUBLICOS)
        .eq('id', userId)
        .maybeSingle();

    if (error) {
        if (error.code === 'PGRST116') return null;
        throw crearErrorRepo('Error al consultar el usuario.', 400);
    }
    return data;
};

const countAdmins = async () => {
    const { count, error } = await supabase
        .from('users')
        .select('id', { count: 'exact', head: true })
        .eq('role_id', 4);

    if (error) throw crearErrorRepo('Error al verificar administradores activos.', 400);
    return count || 0;
};

const createUserByAdmin = async (userData) => {
    const { data, error } = await supabase
        .from('users')
        .insert([{
            email: userData.email,
            password_hash: userData.password_hash,
            first_name: userData.first_name,
            last_name: userData.last_name,
            role_id: userData.role_id
        }])
        .select(CAMPOS_USUARIO_PUBLICOS)
        .single();

    if (error) {
        if (error.code === '23505') {
            throw crearErrorRepo('Este correo ya está registrado.', 409);
        }
        throw crearErrorRepo('Error al crear el usuario en la base de datos.', 400);
    }
    return data;
};

const updateUserByAdmin = async (userId, updateData) => {
    const { data, error } = await supabase
        .from('users')
        .update(updateData)
        .eq('id', userId)
        .select(CAMPOS_USUARIO_PUBLICOS)
        .maybeSingle();

    if (error) {
        if (error.code === '23505') {
            throw crearErrorRepo('Este correo ya está registrado.', 409);
        }
        throw crearErrorRepo('Error al actualizar el usuario.', 400);
    }
    if (!data) throw crearErrorRepo('Usuario no encontrado.', 404);
    return data;
};

const changeUserRole = async (userId, newRoleId) => {
    const { data, error } = await supabase
        .from('users')
        .update({ role_id: newRoleId })
        .eq('id', userId)
        .select('id, email, role_id, roles(name)')
        .maybeSingle();

    if (error) throw crearErrorRepo('Error al actualizar el rol del usuario.', 400);
    if (!data) throw crearErrorRepo('Usuario no encontrado.', 404);
    return data;
};

const deleteUserByAdmin = async (userId) => {
    const { data, error } = await supabase
        .from('users')
        .delete()
        .eq('id', userId)
        .select('id, email, role_id')
        .maybeSingle();

    if (error) {
        if (error.code === '23503') {
            throw crearErrorRepo(
                'No se puede eliminar este usuario porque tiene registros asociados (pedidos, tickets o publicaciones).',
                409
            );
        }
        throw crearErrorRepo('Error al eliminar el usuario.', 400);
    }
    if (!data) throw crearErrorRepo('Usuario no encontrado.', 404);
    return data;
};

const getSystemLogs = async () => {
    const { data, error } = await supabase
        .from('system_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);

    if (error) throw crearErrorRepo('Error al leer los registros del sistema.', 400);
    return data;
};

const insertLog = async (userId, action, details, ipAddress) => {
    await supabase.from('system_logs').insert([{
        user_id: userId,
        action,
        details,
        ip_address: ipAddress
    }]);
};

module.exports = {
    getAllUsers,
    getUserById,
    countAdmins,
    createUserByAdmin,
    updateUserByAdmin,
    changeUserRole,
    deleteUserByAdmin,
    getSystemLogs,
    insertLog
};
