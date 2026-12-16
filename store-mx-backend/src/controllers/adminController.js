// src/controllers/adminController.js
const adminService = require('../services/adminService');

const getUsers = async (req, res) => {
    try {
        const users = await adminService.fetchUsers();
        res.status(200).json({ status: 'success', data: users });
    } catch (error) {
        res.status(error.statusCode || 400).json({ status: 'error', message: error.message });
    }
};

const getUserById = async (req, res) => {
    try {
        const { id } = req.params;
        const user = await adminService.fetchUserById(id);
        res.status(200).json({ status: 'success', data: user });
    } catch (error) {
        res.status(error.statusCode || 400).json({ status: 'error', message: error.message });
    }
};

const createUser = async (req, res) => {
    try {
        const user = await adminService.createUser(req.user.id, req.body);
        res.status(201).json({ status: 'success', message: 'Usuario creado correctamente.', data: user });
    } catch (error) {
        res.status(error.statusCode || 400).json({ status: 'error', message: error.message });
    }
};

const updateUser = async (req, res) => {
    try {
        const { id } = req.params;
        const user = await adminService.updateUser(req.user.id, id, req.body);
        res.status(200).json({ status: 'success', message: 'Usuario actualizado correctamente.', data: user });
    } catch (error) {
        res.status(error.statusCode || 400).json({ status: 'error', message: error.message });
    }
};

const updateRole = async (req, res) => {
    try {
        const { id } = req.params;
        const { roleId } = req.body;
        const user = await adminService.updateUserRole(req.user.id, id, roleId);
        res.status(200).json({ status: 'success', message: 'Rol actualizado.', data: user });
    } catch (error) {
        res.status(error.statusCode || 400).json({ status: 'error', message: error.message });
    }
};

const deleteUser = async (req, res) => {
    try {
        const { id } = req.params;
        const deleted = await adminService.removeUser(req.user.id, id);
        res.status(200).json({ status: 'success', message: 'Usuario eliminado correctamente.', data: deleted });
    } catch (error) {
        res.status(error.statusCode || 400).json({ status: 'error', message: error.message });
    }
};

const getLogs = async (req, res) => {
    try {
        const logs = await adminService.fetchLogs();
        res.status(200).json({ status: 'success', data: logs });
    } catch (error) {
        res.status(error.statusCode || 400).json({ status: 'error', message: error.message });
    }
};

const checkSystemHealth = async (req, res) => {
    try {
        const health = await adminService.runSystemDiagnostics();
        res.status(200).json({ status: 'success', data: health });
    } catch (error) {
        res.status(500).json({ status: 'error', message: error.message });
    }
};

module.exports = {
    getUsers,
    getUserById,
    createUser,
    updateUser,
    updateRole,
    deleteUser,
    getLogs,
    checkSystemHealth
};
