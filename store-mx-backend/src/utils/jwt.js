// src/utils/jwt.js
const jwt = require('jsonwebtoken');

// Genera un token con el ID y el Rol del usuario
const generateToken = (userId, roleId) => {
    return jwt.sign(
        { id: userId, role: roleId },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN }
    );
};

// Verifica si un token es válido y no ha expirado
const verifyToken = (token) => {
    return jwt.verify(token, process.env.JWT_SECRET);
};

module.exports = { generateToken, verifyToken };