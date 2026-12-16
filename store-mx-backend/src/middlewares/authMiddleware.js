// src/middlewares/authMiddleware.js
const { verifyToken } = require('../utils/jwt');

const extraerTokenBearer = (req) => {
    const authHeader = req.headers?.authorization;
    if (!authHeader || typeof authHeader !== 'string') return null;

    const match = authHeader.trim().match(/^Bearer\s+(.+)$/i);
    if (!match || !match[1]) return null;

    const limpio = match[1].trim().replace(/^["']|["']$/g, '').trim();
    return limpio || null;
};

const protect = (req, res, next) => {
    const token = extraerTokenBearer(req);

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
    const token = extraerTokenBearer(req);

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