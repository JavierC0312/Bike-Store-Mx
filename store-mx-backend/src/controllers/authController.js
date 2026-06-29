// src/controllers/authController.js
const authService = require('../services/authService');

const register = async (req, res) => {
    try {
        const result = await authService.registerUser(req.body);
        res.status(201).json({
            status: 'success',
            message: 'Usuario registrado exitosamente',
            data: result
        });
    } catch (error) {
        res.status(400).json({ status: 'error', message: error.message });
    }
};

const login = async (req, res) => {
    try {
        const { email, password } = req.body;
        const result = await authService.loginUser(email, password);
        res.status(200).json({
            status: 'success',
            message: 'Inicio de sesión exitoso',
            data: result
        });
    } catch (error) {
        res.status(401).json({ status: 'error', message: error.message });
    }
};

const loginOAuth = async (req, res) => {
    try {
        // Le pasamos al servicio los datos que envíe la red social (ej. Google)
        const result = await authService.socialLogin(req.body);
        res.status(200).json({
            status: 'success',
            message: 'Inicio de sesión social exitoso.',
            data: result
        });
    } catch (error) {
        res.status(401).json({ status: 'error', message: error.message });
    }
};

module.exports = { register, login, loginOAuth };