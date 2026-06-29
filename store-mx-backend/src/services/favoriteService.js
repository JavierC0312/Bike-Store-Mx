// src/service/favoriteService.js
const favoriteRepository = require('../repositories/favoriteRepository');
const toggle = async (userId, productId) => {
    if (!productId) throw new Error('ID de producto requerido.');
    return await favoriteRepository.toggleFavorite(userId, productId);
};
const fetchFavorites = async (userId) => {
    return await favoriteRepository.getUserFavorites(userId);
};
module.exports = { toggle, fetchFavorites };