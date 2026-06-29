// src/controllers/blogController.js
const blogService = require('../services/blogService');

const getBlog = async (req, res) => {
    try {
        const posts = await blogService.fetchPublicBlog();
        res.status(200).json({ status: 'success', data: posts });
    } catch (error) {
        res.status(400).json({ status: 'error', message: error.message });
    }
};

const createPost = async (req, res) => {
    try {
        const post = await blogService.createNewPost(req.user.id, req.body);
        res.status(201).json({ status: 'success', message: 'Publicación enviada a revisión.', data: post });
    } catch (error) {
        res.status(400).json({ status: 'error', message: error.message });
    }
};

const approvePost = async (req, res) => {
    try {
        const { postId } = req.params;
        const post = await blogService.authorizePost(postId);
        res.status(200).json({ status: 'success', message: 'Publicación aprobada y visible.', data: post });
    } catch (error) {
        res.status(400).json({ status: 'error', message: error.message });
    }
};

const addComment = async (req, res) => {
    try {
        const { postId } = req.params;
        const comment = await blogService.postComment(postId, req.user.id, req.body.content);
        res.status(201).json({ status: 'success', message: 'Comentario publicado.', data: comment });
    } catch (error) {
        res.status(400).json({ status: 'error', message: error.message });
    }
};

const getComments = async (req, res) => {
    try {
        const { postId } = req.params;
        const comments = await blogService.fetchPostComments(postId);
        res.status(200).json({ status: 'success', data: comments });
    } catch (error) {
        res.status(400).json({ status: 'error', message: error.message });
    }
};

module.exports = { getBlog, createPost, approvePost, addComment, getComments };