// src/controllers/blogController.js
const blogService = require('../services/blogService');

const getBlog = async (req, res) => {
    try {
        const posts = await blogService.fetchPublicBlog();
        res.status(200).json({ status: 'success', data: posts });
    } catch (error) {
        res.status(error.statusCode || 400).json({ status: 'error', message: error.message });
    }
};

const getManagedBlog = async (req, res) => {
    try {
        const posts = await blogService.fetchManagedBlog(req.user.id, req.user.role);
        res.status(200).json({ status: 'success', data: posts });
    } catch (error) {
        res.status(error.statusCode || 400).json({ status: 'error', message: error.message });
    }
};

const getPostById = async (req, res) => {
    try {
        const { postId } = req.params;
        const post = await blogService.fetchPostById(postId, req.user || null);
        res.status(200).json({ status: 'success', data: post });
    } catch (error) {
        res.status(error.statusCode || 400).json({ status: 'error', message: error.message });
    }
};

const createPost = async (req, res) => {
    try {
        const post = await blogService.createNewPost(req.user.id, req.user.role, req.body);
        const mensaje = post.is_approved
            ? 'Publicación creada y aprobada.'
            : 'Publicación enviada a revisión.';
        res.status(201).json({ status: 'success', message: mensaje, data: post });
    } catch (error) {
        res.status(error.statusCode || 400).json({ status: 'error', message: error.message });
    }
};

const updatePost = async (req, res) => {
    try {
        const { postId } = req.params;
        const post = await blogService.editPost(postId, req.user.id, req.user.role, req.body);
        res.status(200).json({ status: 'success', message: 'Publicación actualizada.', data: post });
    } catch (error) {
        res.status(error.statusCode || 400).json({ status: 'error', message: error.message });
    }
};

const approvePost = async (req, res) => {
    try {
        const { postId } = req.params;
        const post = await blogService.authorizePost(postId);
        res.status(200).json({ status: 'success', message: 'Publicación aprobada y visible.', data: post });
    } catch (error) {
        res.status(error.statusCode || 400).json({ status: 'error', message: error.message });
    }
};

const updatePostStatus = async (req, res) => {
    try {
        const { postId } = req.params;
        const post = await blogService.setPostApprovalStatus(postId, req.body);
        const mensaje = post.is_approved
            ? 'Publicación aprobada y visible.'
            : 'Publicación marcada como pendiente / desaprobada.';
        res.status(200).json({ status: 'success', message: mensaje, data: post });
    } catch (error) {
        res.status(error.statusCode || 400).json({ status: 'error', message: error.message });
    }
};

const deletePost = async (req, res) => {
    try {
        const { postId } = req.params;
        const deleted = await blogService.removePost(postId, req.user.id, req.user.role);
        res.status(200).json({ status: 'success', message: 'Publicación eliminada.', data: deleted });
    } catch (error) {
        res.status(error.statusCode || 400).json({ status: 'error', message: error.message });
    }
};

const addComment = async (req, res) => {
    try {
        const { postId } = req.params;
        const comment = await blogService.postComment(postId, req.user.id, req.body.content);
        res.status(201).json({ status: 'success', message: 'Comentario publicado.', data: comment });
    } catch (error) {
        res.status(error.statusCode || 400).json({ status: 'error', message: error.message });
    }
};

const getComments = async (req, res) => {
    try {
        const { postId } = req.params;
        const comments = await blogService.fetchPostComments(postId);
        res.status(200).json({ status: 'success', data: comments });
    } catch (error) {
        res.status(error.statusCode || 400).json({ status: 'error', message: error.message });
    }
};

const updateComment = async (req, res) => {
    try {
        const { postId, commentId } = req.params;
        const comment = await blogService.editComment(
            postId,
            commentId,
            req.user.id,
            req.user.role,
            req.body.content
        );
        res.status(200).json({ status: 'success', message: 'Comentario actualizado.', data: comment });
    } catch (error) {
        res.status(error.statusCode || 400).json({ status: 'error', message: error.message });
    }
};

const deleteComment = async (req, res) => {
    try {
        const { postId, commentId } = req.params;
        const deleted = await blogService.removeComment(postId, commentId, req.user.id, req.user.role);
        res.status(200).json({ status: 'success', message: 'Comentario eliminado.', data: deleted });
    } catch (error) {
        res.status(error.statusCode || 400).json({ status: 'error', message: error.message });
    }
};

module.exports = {
    getBlog,
    getManagedBlog,
    getPostById,
    createPost,
    updatePost,
    approvePost,
    updatePostStatus,
    deletePost,
    addComment,
    getComments,
    updateComment,
    deleteComment
};
