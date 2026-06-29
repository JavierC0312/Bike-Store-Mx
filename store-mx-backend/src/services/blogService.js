// src/services/blogService.js
const blogRepository = require('../repositories/blogRepository');

const createNewPost = async (authorId, postData) => {
    if (!postData.title || !postData.content) {
        throw new Error('El título y el contenido son obligatorios.');
    }
    return await blogRepository.createPost(authorId, postData);
};

const fetchPublicBlog = async () => {
    return await blogRepository.getApprovedPosts();
};

const authorizePost = async (postId) => {
    return await blogRepository.approvePostStatus(postId);
};

const postComment = async (postId, userId, content) => {
    if (!content || content.trim() === '') {
        throw new Error('El comentario no puede estar vacío.');
    }
    return await blogRepository.addComment(postId, userId, content);
};

const fetchPostComments = async (postId) => {
    return await blogRepository.getCommentsForPost(postId);
};

module.exports = { createNewPost, fetchPublicBlog, authorizePost, postComment, fetchPostComments };