// src/repositories/userRepository.js
const supabase = require('../config/database');

// Buscar un usuario por su correo electrónico
const findUserByEmail = async (email) => {
    const { data, error } = await supabase
        .from('users')
        .select('*, roles(name)') // Traemos también el nombre de su rol
        .eq('email', email)
        .single(); // Esperamos solo 1 resultado

    if (error && error.code !== 'PGRST116') { // PGRST116 es "No se encontraron filas"
        throw new Error('Error al buscar usuario en la base de datos.');
    }
    return data;
};

// Crear un nuevo usuario en la base de datos
const createUser = async (userData) => {
    // 1. Buscamos el ID del rol "cliente" por defecto para los registros nuevos
    const { data: roleData, error: roleError } = await supabase
        .from('roles')
        .select('id')
        .eq('name', 'cliente')
        .single();

    if (roleError) throw new Error('Error al asignar el rol base.');

    // 2. Insertamos el usuario
    const { data, error } = await supabase
        .from('users')
        .insert([{
            email: userData.email,
            password_hash: userData.password_hash,
            first_name: userData.first_name,
            last_name: userData.last_name,
            role_id: roleData.id
        }])
        .select('id, email, first_name, last_name, role_id') // Devolvemos datos sin el password
        .single();

    if (error) {
        if (error.code === '23505') throw new Error('Este correo ya está registrado.');
        throw new Error('Error al crear el usuario en la base de datos.');
    }

    return data;
};

const CAMPOS_PERFIL_PUBLICOS = 'id, email, first_name, last_name, role_id, roles(name), created_at';

// Buscar un usuario por su ID
const findUserById = async (userId, includePassword = false) => {
    const columnas = includePassword
        ? `${CAMPOS_PERFIL_PUBLICOS}, password_hash`
        : CAMPOS_PERFIL_PUBLICOS;

    const { data, error } = await supabase
        .from('users')
        .select(columnas)
        .eq('id', userId)
        .maybeSingle();

    if (error && error.code !== 'PGRST116') {
        throw new Error('Error al consultar los datos del usuario.');
    }
    return data || null;
};

// Actualizar datos básicos del perfil de usuario
const updateUserProfile = async (userId, { first_name, last_name }) => {
    const { data, error } = await supabase
        .from('users')
        .update({ first_name, last_name })
        .eq('id', userId)
        .select(CAMPOS_PERFIL_PUBLICOS)
        .maybeSingle();

    if (error) {
        throw new Error('Error al actualizar los datos del perfil en la base de datos.');
    }
    if (!data) {
        throw new Error('Usuario no encontrado.');
    }
    return data;
};

// Actualizar contraseña del usuario
const updateUserPassword = async (userId, passwordHash) => {
    const { data, error } = await supabase
        .from('users')
        .update({ password_hash: passwordHash })
        .eq('id', userId)
        .select('id')
        .maybeSingle();

    if (error) {
        throw new Error('Error al actualizar la contraseña en la base de datos.');
    }
    if (!data) {
        throw new Error('Usuario no encontrado.');
    }
    return true;
};

module.exports = {
    findUserByEmail,
    findUserById,
    createUser,
    updateUserProfile,
    updateUserPassword
};