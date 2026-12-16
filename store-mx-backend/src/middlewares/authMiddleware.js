// src/middlewares/authMiddleware.js
const { verifyToken } = require('../utils/jwt');

const protect = (req, res, next) => {
    let token;

    // 1. Verificamos si la petición trae el header de "Authorization" con la palabra "Bearer"
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        token = req.headers.authorization.split(' ')[1]; // Extraemos solo el token
    }

    if (!token) {
        return res.status(401).json({ 
            status: 'error', 
            message: 'No estás autorizado para acceder a esta ruta. Inicia sesión.' 
        });
    }

    try {
        // 2. Desencriptamos el token
        const decoded = verifyToken(token);
        
        // 3. Pegamos los datos del usuario (id y rol) a la petición para que el controlador los pueda usar
        req.user = decoded; 
        
        next(); // ¡Todo en orden! Le decimos a Express que deje pasar la petición
    } catch (error) {
        return res.status(401).json({ 
            status: 'error', 
            message: 'Token inválido o expirado. Vuelve a iniciar sesión.' 
        });
    }
};

const optionalProtect = (req, res, next) => {
    let token;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        token = req.headers.authorization.split(' ')[1];
    }

    if (token) {
        try {
            req.user = verifyToken(token);
        } catch {
            // Si el token es inválido o expiró, se trata como visitante en rutas públicas/opcionales
        }
    }

    next();
};

module.exports = { protect, optionalProtect };