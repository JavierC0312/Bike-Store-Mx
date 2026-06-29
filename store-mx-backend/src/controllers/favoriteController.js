//src/controllers/favoriteController.js
const favoriteService = require('../services/favoriteService');
const toggleFavorite = async (req, res) => {
    try {
        const result = await favoriteService.toggle(req.user.id, req.body.productId);
        res.status(200).json({ status: 'success', data: result });
    } catch (error) {
        res.status(400).json({ status: 'error', message: error.message });
    }
};
const getFavorites = async (req, res) => {
    try {
        const favorites = await favoriteService.fetchFavorites(req.user.id);
        res.status(200).json({ status: 'success', data: favorites });
    } catch (error) {
        res.status(400).json({ status: 'error', message: error.message });
    }
};
module.exports = { toggleFavorite, getFavorites };