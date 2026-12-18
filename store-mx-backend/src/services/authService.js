// src/services/authService.js
const userRepository = require('../repositories/userRepository');
const adminRepository = require('../repositories/adminRepository');
const { hashPassword, comparePassword } = require('../utils/password');
const { generateToken } = require('../utils/jwt');

const crearError = (mensaje, statusCode = 400) => {
    const error = new Error(mensaje);
    error.statusCode = statusCode;
    return error;
};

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

const getUserProfile = async (userId) => {
    const user = await userRepository.findUserById(userId, false);
    if (!user) {
        throw crearError('Usuario no encontrado.', 404);
    }
    return user;
};

const updateUserProfile = async (userId, profileData = {}) => {
    const first_name = String(profileData.first_name || '').trim();
    const last_name = String(profileData.last_name || '').trim();

    if (first_name.length < 2) {
        throw crearError('El nombre debe tener al menos 2 caracteres.', 400);
    }
    if (last_name.length < 2) {
        throw crearError('El apellido debe tener al menos 2 caracteres.', 400);
    }

    return await userRepository.updateUserProfile(userId, { first_name, last_name });
};

const changeUserPassword = async (userId, passwordData = {}) => {
    const currentPassword = String(passwordData.currentPassword || '');
    const newPassword = String(passwordData.newPassword || '');

    if (!currentPassword || !newPassword) {
        throw crearError('Debes ingresar tu contraseña actual y la nueva contraseña.', 400);
    }
    if (newPassword.length < 6) {
        throw crearError('La nueva contraseña debe tener al menos 6 caracteres.', 400);
    }

    const user = await userRepository.findUserById(userId, true);
    if (!user) {
        throw crearError('Usuario no encontrado.', 404);
    }

    if (String(user.password_hash || '').startsWith('OAUTH_')) {
        throw crearError('Esta cuenta inicia sesión mediante proveedor social y no utiliza contraseña local.', 400);
    }

    const coincide = await comparePassword(currentPassword, user.password_hash);
    if (!coincide) {
        throw crearError('La contraseña actual es incorrecta.', 400);
    }

    if (currentPassword === newPassword) {
        throw crearError('La nueva contraseña debe ser diferente a la actual.', 400);
    }

    const hashedPassword = await hashPassword(newPassword);
    await userRepository.updateUserPassword(userId, hashedPassword);
    return true;
};

const requestPasswordRecovery = async (email) => {
    const emailLimpio = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailLimpio)) {
        throw crearError('Ingresa un correo electrónico válido.', 400);
    }

    const user = await userRepository.findUserByEmail(emailLimpio);
    if (user) {
        await adminRepository
            .insertLog(user.id, 'RECUPERACION_PASSWORD', { email: user.email }, 'Web')
            .catch(() => {});
    }

    return {
        message: 'Si el correo está registrado en Bike Store MX, enviaremos instrucciones para restablecer tu contraseña.'
    };
};

module.exports = {
    registerUser,
    loginUser,
    socialLogin,
    getUserProfile,
    updateUserProfile,
    changeUserPassword,
    requestPasswordRecovery
};