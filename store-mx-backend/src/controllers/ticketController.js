// src/controllers/ticketController.js
const ticketService = require('../services/ticketService');

const createTicket = async (req, res) => {
    try {
        const ticket = await ticketService.openTicket(req.user.id, req.body.subject);
        res.status(201).json({ status: 'success', message: 'Ticket abierto.', data: ticket });
    } catch (error) {
        res.status(400).json({ status: 'error', message: error.message });
    }
};

const getTickets = async (req, res) => {
    try {
        const tickets = await ticketService.fetchUserTickets(req.user);
        res.status(200).json({ status: 'success', data: tickets });
    } catch (error) {
        res.status(400).json({ status: 'error', message: error.message });
    }
};

const sendMessage = async (req, res) => {
    try {
        const { ticketId } = req.params;
        const message = await ticketService.replyToTicket(req.user, ticketId, req.body.content);
        res.status(201).json({ status: 'success', data: message });
    } catch (error) {
        res.status(403).json({ status: 'error', message: error.message });
    }
};

const getChat = async (req, res) => {
    try {
        const { ticketId } = req.params;
        const chat = await ticketService.fetchTicketChat(req.user, ticketId);
        res.status(200).json({ status: 'success', data: chat });
    } catch (error) {
        res.status(403).json({ status: 'error', message: error.message });
    }
};

const updateStatus = async (req, res) => {
    try {
        const { ticketId } = req.params;
        const { status } = req.body || {};
        const ticket = await ticketService.changeTicketStatus(req.user, ticketId, status);
        res.status(200).json({ status: 'success', data: ticket });
    } catch (error) {
        const code = error.message && error.message.includes('Acceso denegado') ? 403 : 400;
        res.status(code).json({ status: 'error', message: error.message });
    }
};

module.exports = { createTicket, getTickets, sendMessage, getChat, updateStatus };