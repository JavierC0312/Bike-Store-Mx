// src/repositories/ticketRepository.js
const supabase = require('../config/database');

const createTicket = async (userId, subject) => {
    const { data, error } = await supabase
        .from('tickets')
        .insert([{ user_id: userId, subject, status: 'abierto' }])
        .select()
        .single();

    if (error) throw new Error('Error al crear el ticket de soporte.');
    return data;
};

// Obtener tickets dependiendo del rol
const getTickets = async (userId, roleId) => {
    let query = supabase.from('tickets').select('*, users!tickets_user_id_fkey(first_name, email)');

    // Si es un Cliente (Rol 2), solo ve sus propios tickets
    if (roleId === 2) {
        query = query.eq('user_id', userId);
    }
    // Si es Vendedor (Rol 3) o Admin (Rol 4), ve todos los tickets para poder responderlos
    
    const { data, error } = await query.order('created_at', { ascending: false });
    if (error) throw new Error('Error al obtener los tickets.');
    return data;
};

const getTicketById = async (ticketId) => {
    const { data, error } = await supabase.from('tickets').select('*').eq('id', ticketId).single();
    if (error) throw new Error('Ticket no encontrado.');
    return data;
};

const addMessage = async (ticketId, senderId, content) => {
    const { data, error } = await supabase
        .from('messages')
        .insert([{ ticket_id: ticketId, sender_id: senderId, content }])
        .select()
        .single();

    if (error) throw new Error('Error al guardar el mensaje.');
    return data;
};

const getMessagesByTicket = async (ticketId) => {
    const { data, error } = await supabase
        .from('messages')
        .select('*, users(first_name, role_id)')
        .eq('ticket_id', ticketId)
        .order('created_at', { ascending: true }); // Ordenados del más viejo al más nuevo

    if (error) throw new Error('Error al obtener el historial del chat.');
    return data;
};

const updateTicketStatus = async (ticketId, status) => {
    const { data, error } = await supabase
        .from('tickets')
        .update({ status })
        .eq('id', ticketId)
        .select('id, user_id, assigned_to, subject, status, created_at')
        .single();

    if (error || !data) throw new Error('No se pudo actualizar el estado del ticket.');
    return data;
};

module.exports = { createTicket, getTickets, getTicketById, addMessage, getMessagesByTicket, updateTicketStatus };