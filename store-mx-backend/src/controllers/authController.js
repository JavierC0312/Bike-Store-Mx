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

const getProfile = async (req, res) => {
    try {
        const user = await authService.getUserProfile(req.user.id);
        res.status(200).json({
            status: 'success',
            message: '¡Tienes acceso a tu perfil privado!',
            datosUsuarioDelToken: req.user,
            data: user
        });
    } catch (error) {
        res.status(error.statusCode || 400).json({ status: 'error', message: error.message });
    }
};

const updateProfile = async (req, res) => {
    try {
        const updatedUser = await authService.updateUserProfile(req.user.id, req.body);
        res.status(200).json({
            status: 'success',
            message: 'Perfil actualizado correctamente.',
            data: updatedUser
        });
    } catch (error) {
        res.status(error.statusCode || 400).json({ status: 'error', message: error.message });
    }
};

const changePassword = async (req, res) => {
    try {
        await authService.changeUserPassword(req.user.id, req.body);
        res.status(200).json({
            status: 'success',
            message: 'Contraseña actualizada correctamente.'
        });
    } catch (error) {
        res.status(error.statusCode || 400).json({ status: 'error', message: error.message });
    }
};

const forgotPassword = async (req, res) => {
    try {
        const result = await authService.requestPasswordRecovery(req.body?.email);
        res.status(200).json({
            status: 'success',
            message: result.message
        });
    } catch (error) {
        res.status(error.statusCode || 400).json({ status: 'error', message: error.message });
    }
};

module.exports = {
    register,
    login,
    loginOAuth,
    getProfile,
    updateProfile,
    changePassword,
    forgotPassword
};