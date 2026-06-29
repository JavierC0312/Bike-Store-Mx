// src/services/authService.js
const userRepository = require('../repositories/userRepository');
const { hashPassword, comparePassword } = require('../utils/password');
const { generateToken } = require('../utils/jwt');

const registerUser = async (userData) => {
    const { email, password, first_name, last_name } = userData;

    if (!email || !password || !first_name || !last_name) {
        throw new Error('Todos los campos son obligatorios.');
    }

    // 1. Encriptar la contraseña
    const hashedPassword = await hashPassword(password);

    // 2. Preparar los datos para el repositorio
    const userToCreate = {
        email,
        password_hash: hashedPassword,
        first_name,
        last_name
    };

    // 3. Guardar en la base de datos
    const newUser = await userRepository.createUser(userToCreate);

    // 4. Generar el Token JWT
    const token = generateToken(newUser.id, newUser.role_id);

    return { user: newUser, token };
};

const loginUser = async (email, password) => {
    if (!email || !password) throw new Error('Correo y contraseña requeridos.');

    // 1. Buscar al usuario
    const user = await userRepository.findUserByEmail(email);
    if (!user) throw new Error('Credenciales inválidas.');

    // 2. Verificar que la contraseña coincida con el Hash
    const isMatch = await comparePassword(password, user.password_hash);
    if (!isMatch) throw new Error('Credenciales inválidas.');

    // 3. Generar el Token
    const token = generateToken(user.id, user.role_id);

    // Por seguridad, eliminamos el hash antes de devolver los datos al frontend
    delete user.password_hash;

    return { user, token };
};

// Función para procesar el inicio de sesión con Google o Facebook
const socialLogin = async (userData) => {
    const { email, first_name, last_name, provider } = userData;

    if (!email || !first_name) {
        throw new Error('Faltan datos obligatorios del proveedor social.');
    }

    // 1. Buscamos si el usuario ya existe en nuestra base de datos
    let user = await userRepository.findUserByEmail(email);

    // 2. Si nos devuelve "null" (no existe), entonces lo creamos
    if (!user) {
        const userToCreate = {
            email,
            password_hash: `OAUTH_${provider.toUpperCase()}_NO_PASSWORD`, 
            first_name,
            last_name: last_name || ''
        };
        user = await userRepository.createUser(userToCreate);
    }

    // 3. Generamos su Token VIP
    const token = generateToken(user.id, user.role_id);
    
    // Por seguridad, limpiamos el hash antes de enviar la respuesta
    if (user.password_hash) delete user.password_hash;

    return { user, token };
};

module.exports = { registerUser, loginUser, socialLogin };