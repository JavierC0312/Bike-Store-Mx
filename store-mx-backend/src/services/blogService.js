// src/services/blogService.js
const blogRepository = require('../repositories/blogRepository');

const MAX_TITLE_LENGTH = 200;
const MAX_CONTENT_TEXT_LENGTH = 50000;
const MAX_CONTENT_HTML_BYTES = 8 * 1024 * 1024;
const MAX_COMENTARIOS_POR_USUARIO_POST = 3;
const COOLDOWN_COMENTARIO_MS = 30 * 1000;

const crearError = (mensaje, statusCode = 400) => {
    const error = new Error(mensaje);
    error.statusCode = statusCode;
    return error;
};

const normalizarTextoComentario = (texto) => String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

const extraerTextoPlano = (html) => String(html || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const validarLimitesArticulo = ({ title, content }) => {
    if (title !== undefined && title.length > MAX_TITLE_LENGTH) {
        throw crearError(`El título no puede superar los ${MAX_TITLE_LENGTH} caracteres.`, 400);
    }

    if (content !== undefined) {
        const bytes = Buffer.byteLength(content, 'utf8');
        if (bytes > MAX_CONTENT_HTML_BYTES) {
            throw crearError(
                'El peso del documento HTML supera el límite máximo permitido de 8 MB. Reduce o comprime las imágenes embebidas.',
                400
            );
        }

        const texto = extraerTextoPlano(content);
        if (!texto) {
            throw crearError('El contenido del artículo no puede estar vacío.', 400);
        }
        if (texto.length > MAX_CONTENT_TEXT_LENGTH) {
            throw crearError(
                `El texto del artículo supera el límite máximo de ${MAX_CONTENT_TEXT_LENGTH.toLocaleString('es-MX')} caracteres.`,
                400
            );
        }
    }
};

const createNewPost = async (authorId, authorRole, postData = {}) => {
    const title = String(postData.title || '').trim();
    const content = String(postData.content || '').trim();

    if (!title || !content) {
        throw crearError('El título y el contenido son obligatorios.', 400);
    }

    validarLimitesArticulo({ title, content });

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

    validarLimitesArticulo({
        title: updateFields.title,
        content: updateFields.content
    });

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

    const existentes = await blogRepository.getCommentsForPost(postId);
    if (Array.isArray(existentes) && existentes.length > 0 && String(existentes[0].user_id) === String(userId)) {
        throw crearError(
            'No puedes responderte a ti mismo de forma consecutiva. Edita tu último comentario o espera a que otro usuario participe.',
            429
        );
    }

    const propios = (Array.isArray(existentes) ? existentes : []).filter(
        (c) => String(c.user_id) === String(userId)
    );
    if (propios.length >= MAX_COMENTARIOS_POR_USUARIO_POST) {
        throw crearError(
            `Alcanzaste el límite de ${MAX_COMENTARIOS_POR_USUARIO_POST} comentarios en este artículo. Puedes editar o eliminar tus comentarios existentes.`,
            429
        );
    }

    const textoNormalizado = normalizarTextoComentario(contenidoLimpio);
    if (propios.some((c) => normalizarTextoComentario(c.content) === textoNormalizado)) {
        throw crearError(
            'Ya publicaste este mismo comentario en este artículo. Evita comentarios duplicados.',
            400
        );
    }

    if (propios.length > 0 && propios[0].created_at) {
        const transcurridoMs = Date.now() - new Date(propios[0].created_at).getTime();
        if (!Number.isNaN(transcurridoMs) && transcurridoMs < COOLDOWN_COMENTARIO_MS) {
            throw crearError('Espera al menos 30 segundos antes de publicar otro comentario.', 429);
        }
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

    if (Number(userRole) === 4 || String(comment.user_id) !== String(userId)) {
        throw crearError(
            'Solo el autor puede editar su propio comentario. El administrador únicamente puede moderarlo o eliminarlo.',
            403
        );
    }

    const existentes = await blogRepository.getCommentsForPost(postId);
    const textoNormalizado = normalizarTextoComentario(contenidoLimpio);
    const hayDuplicado = (Array.isArray(existentes) ? existentes : []).some(
        (c) =>
            String(c.id) !== String(commentId) &&
            String(c.user_id) === String(userId) &&
            normalizarTextoComentario(c.content) === textoNormalizado
    );
    if (hayDuplicado) {
        throw crearError(
            'Ya publicaste este mismo comentario en este artículo. Evita comentarios duplicados.',
            400
        );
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
