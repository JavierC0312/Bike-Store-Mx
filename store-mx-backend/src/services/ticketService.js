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

module.exports = { openTicket, fetchUserTickets, replyToTicket, fetchTicketChat };