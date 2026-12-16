// src/services/blogService.js
const blogRepository = require('../repositories/blogRepository');

const crearError = (mensaje, statusCode = 400) => {
    const error = new Error(mensaje);
    error.statusCode = statusCode;
    return error;
};

const createNewPost = async (authorId, authorRole, postData = {}) => {
    const title = String(postData.title || '').trim();
    const content = String(postData.content || '').trim();

    if (!title || !content) {
        throw crearError('El título y el contenido son obligatorios.', 400);
    }

    const isApproved = Number(authorRole) === 4
        ? (typeof postData.is_approved === 'boolean' ? postData.is_approved : true)
        : false;

    return await blogRepository.createPost(authorId, { title, content }, isApproved);
};

const fetchPublicBlog = async () => {
    return await blogRepository.getApprovedPosts();
};

const fetchManagedBlog = async (userId, userRole) => {
    if (Number(userRole) === 4) {
        return await blogRepository.getAllPostsForManagement(null);
    }
    return await blogRepository.getAllPostsForManagement(userId);
};

const fetchPostById = async (postId, user) => {
    const post = await blogRepository.getPostById(postId);
    if (!post) {
        throw crearError('Publicación no encontrada.', 404);
    }

    if (!post.is_approved) {
        const esAdmin = user && Number(user.role) === 4;
        const esAutor = user && String(post.author_id) === String(user.id);
        if (!esAdmin && !esAutor) {
            throw crearError('Publicación no encontrada.', 404);
        }
    }

    return post;
};

const editPost = async (postId, userId, userRole, postData = {}) => {
    const post = await blogRepository.getPostById(postId);
    if (!post) {
        throw crearError('Publicación no encontrada.', 404);
    }

    const esAdmin = Number(userRole) === 4;
    if (!esAdmin && String(post.author_id) !== String(userId)) {
        throw crearError('No tienes permiso para editar esta publicación.', 403);
    }

    const updateFields = {};
    if (postData.title !== undefined) {
        const title = String(postData.title || '').trim();
        if (!title) throw crearError('El título no puede estar vacío.', 400);
        updateFields.title = title;
        updateFields.slug = blogRepository.generarSlug(title);
    }

    if (postData.content !== undefined) {
        const content = String(postData.content || '').trim();
        if (!content) throw crearError('El contenido no puede estar vacío.', 400);
        updateFields.content = content;
    }

    if (esAdmin && typeof postData.is_approved === 'boolean') {
        updateFields.is_approved = postData.is_approved;
    }

    if (Object.keys(updateFields).length === 0) {
        throw crearError('Debes enviar al menos un campo válido para actualizar.', 400);
    }

    if (!esAdmin) {
        // Si un vendedor modifica un artículo, vuelve a revisión administrativa
        updateFields.is_approved = false;
    }

    return await blogRepository.updatePost(postId, updateFields);
};

const authorizePost = async (postId) => {
    const post = await blogRepository.getPostById(postId);
    if (!post) {
        throw crearError('Publicación no encontrada.', 404);
    }
    return await blogRepository.updatePostApprovalStatus(postId, true);
};

const setPostApprovalStatus = async (postId, body = {}) => {
    const post = await blogRepository.getPostById(postId);
    if (!post) {
        throw crearError('Publicación no encontrada.', 404);
    }

    let isApproved;
    if (typeof body.is_approved === 'boolean') {
        isApproved = body.is_approved;
    } else if (typeof body.approved === 'boolean') {
        isApproved = body.approved;
    } else if (typeof body.status === 'string') {
        const estado = body.status.trim().toLowerCase();
        if (estado === 'aprobado' || estado === 'approved') {
            isApproved = true;
        } else if (
            estado === 'pendiente' ||
            estado === 'desaprobado' ||
            estado === 'rechazado' ||
            estado === 'pending' ||
            estado === 'rejected'
        ) {
            isApproved = false;
        }
    }

    if (typeof isApproved !== 'boolean') {
        throw crearError('Estado de aprobación inválido. Envía is_approved (booleano) o status válido.', 400);
    }

    return await blogRepository.updatePostApprovalStatus(postId, isApproved);
};

const removePost = async (postId, userId, userRole) => {
    const post = await blogRepository.getPostById(postId);
    if (!post) {
        throw crearError('Publicación no encontrada.', 404);
    }

    if (Number(userRole) !== 4 && String(post.author_id) !== String(userId)) {
        throw crearError('No tienes permiso para eliminar esta publicación.', 403);
    }

    return await blogRepository.deletePost(postId);
};

const postComment = async (postId, userId, content) => {
    const contenidoLimpio = String(content || '').trim();
    if (!contenidoLimpio) {
        throw crearError('El comentario no puede estar vacío.', 400);
    }

    const post = await blogRepository.getPostById(postId);
    if (!post) {
        throw crearError('Publicación no encontrada.', 404);
    }
    if (!post.is_approved) {
        throw crearError('No se puede comentar en una publicación pendiente de aprobación.', 400);
    }

    return await blogRepository.addComment(postId, userId, contenidoLimpio);
};

const fetchPostComments = async (postId) => {
    return await blogRepository.getCommentsForPost(postId);
};

const editComment = async (postId, commentId, userId, userRole, content) => {
    const contenidoLimpio = String(content || '').trim();
    if (!contenidoLimpio) {
        throw crearError('El comentario no puede estar vacío.', 400);
    }

    const comment = await blogRepository.getCommentById(commentId);
    if (!comment || String(comment.post_id) !== String(postId)) {
        throw crearError('Comentario no encontrado.', 404);
    }

    if (Number(userRole) !== 4 && String(comment.user_id) !== String(userId)) {
        throw crearError('No tienes permiso para editar este comentario.', 403);
    }

    return await blogRepository.updateComment(commentId, contenidoLimpio);
};

const removeComment = async (postId, commentId, userId, userRole) => {
    const comment = await blogRepository.getCommentById(commentId);
    if (!comment || String(comment.post_id) !== String(postId)) {
        throw crearError('Comentario no encontrado.', 404);
    }

    if (Number(userRole) !== 4 && String(comment.user_id) !== String(userId)) {
        throw crearError('No tienes permiso para eliminar este comentario.', 403);
    }

    return await blogRepository.deleteComment(commentId);
};

module.exports = {
    createNewPost,
    fetchPublicBlog,
    fetchManagedBlog,
    fetchPostById,
    editPost,
    authorizePost,
    setPostApprovalStatus,
    removePost,
    postComment,
    fetchPostComments,
    editComment,
    removeComment
};
