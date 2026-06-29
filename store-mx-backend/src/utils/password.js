// src/utils/password.js
const bcrypt = require('bcryptjs');

// Encripta la contraseña antes de guardarla en Supabase
const hashPassword = async (password) => {
    const salt = await bcrypt.genSalt(10);
    return await bcrypt.hash(password, salt);
};

// Compara la contraseña que el usuario escribe en el login con el hash de la BD
const comparePassword = async (enteredPassword, savedHash) => {
    return await bcrypt.compare(enteredPassword, savedHash);
};

module.exports = { hashPassword, comparePassword };