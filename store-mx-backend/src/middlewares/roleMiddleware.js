// src/middlewares/roleMiddleware.js

// Esta función recibe qué roles tienen permitido pasar (ej: [4, 5] para Admin y Técnico)
const restrictTo = (...allowedRoleIds) => {
    return (req, res, next) => {
        // Verificamos si el rol del usuario (que sacamos del token) está en la lista permitida
        if (!req.user || !allowedRoleIds.includes(req.user.role)) {
            return res.status(403).json({ 
                status: 'error', 
                message: 'Acceso denegado. No tienes los permisos necesarios para realizar esta acción.' 
            });
        }
        next(); // El usuario tiene el rol correcto, lo dejamos pasar
    };
};

module.exports = { restrictTo };