// src/controllers/adminController.js
const adminService = require('../services/adminService');

const getUsers = async (req, res) => {
    try {
        const users = await adminService.fetchUsers();
        res.status(200).json({ status: 'success', data: users });
    } catch (error) {
        res.status(400).json({ status: 'error', message: error.message });
    }
};

const updateRole = async (req, res) => {
    try {
        const { id } = req.params; // ID del usuario a modificar
        const { roleId } = req.body; // Nuevo rol
        const user = await adminService.updateUserRole(req.user.id, id, roleId);
        res.status(200).json({ status: 'success', message: 'Rol actualizado.', data: user });
    } catch (error) {
        res.status(400).json({ status: 'error', message: error.message });
    }
};

const getLogs = async (req, res) => {
    try {
        const logs = await adminService.fetchLogs();
        res.status(200).json({ status: 'success', data: logs });
    } catch (error) {
        res.status(400).json({ status: 'error', message: error.message });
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

module.exports = { getUsers, updateRole, getLogs, checkSystemHealth };