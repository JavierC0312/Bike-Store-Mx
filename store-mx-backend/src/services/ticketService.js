// src/services/ticketService.js
const ticketRepository = require('../repositories/ticketRepository');

const openTicket = async (userId, subject) => {
    if (!subject || subject.trim() === '') throw new Error('El asunto del ticket es obligatorio.');
    return await ticketRepository.createTicket(userId, subject);
};

const fetchUserTickets = async (user) => {
    // Mandamos el ID y el Rol para que el repositorio decida qué mostrar
    return await ticketRepository.getTickets(user.id, user.role);
};

const replyToTicket = async (user, ticketId, content) => {
    if (!content) throw new Error('El mensaje no puede estar vacío.');

    // Validamos que el ticket exista
    const ticket = await ticketRepository.getTicketById(ticketId);

    // Seguridad: Si es un cliente (rol 2), debe ser el dueño del ticket para poder comentar
    if (user.role === 2 && ticket.user_id !== user.id) {
        throw new Error('Acceso denegado. Este ticket no te pertenece.');
    }

    return await ticketRepository.addMessage(ticketId, user.id, content);
};

const fetchTicketChat = async (user, ticketId) => {
    const ticket = await ticketRepository.getTicketById(ticketId);

    // Misma seguridad: proteger la lectura de mensajes
    if (user.role === 2 && ticket.user_id !== user.id) {
        throw new Error('Acceso denegado. No puedes leer este chat.');
    }

    return await ticketRepository.getMessagesByTicket(ticketId);
};

const ESTADOS_TICKET_VALIDOS = ['abierto', 'en_revision', 'respondido', 'cerrado'];

const changeTicketStatus = async (user, ticketId, status) => {
    if (user.role !== 3 && user.role !== 4) {
        throw new Error('Acceso denegado. Solo personal autorizado puede cambiar el estado del ticket.');
    }
    const cleanStatus = String(status || '').trim().toLowerCase();
    if (!ESTADOS_TICKET_VALIDOS.includes(cleanStatus)) {
        throw new Error('Estado de ticket inválido.');
    }
    await ticketRepository.getTicketById(ticketId);
    return await ticketRepository.updateTicketStatus(ticketId, cleanStatus);
};

module.exports = { openTicket, fetchUserTickets, replyToTicket, fetchTicketChat, changeTicketStatus };