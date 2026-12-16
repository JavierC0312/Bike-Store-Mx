// src/repositories/blogRepository.js
const supabase = require('../config/database');

const crearErrorRepo = (mensaje, statusCode = 400) => {
    const error = new Error(mensaje);
    error.statusCode = statusCode;
    return error;
};

const generarSlug = (title) => {
    const base = String(title || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)+/g, '');

    if (base) return base;
    return `articulo-${Date.now().toString(36)}`;
};

const createPost = async (authorId, postData, isApproved = false) => {
    const slug = generarSlug(postData.title);

    const { data, error } = await supabase
        .from('blog_posts')
        .insert([{
            author_id: authorId,
            title: postData.title,
            content: postData.content,
            slug,
            is_approved: Boolean(isApproved)
        }])
        .select('id, author_id, title, slug, content, is_approved, created_at, users!blog_posts_author_id_fkey(first_name, last_name)')
        .single();

    if (error) {
        if (error.code === '23505') {
            throw crearErrorRepo('Ya existe una publicación con un título muy similar.', 409);
        }
        throw crearErrorRepo('Error al crear la publicación.', 400);
    }
    return data;
};

const getApprovedPosts = async () => {
    const { data, error } = await supabase
        .from('blog_posts')
        .select('id, author_id, title, slug, content, is_approved, created_at, users!blog_posts_author_id_fkey(first_name, last_name)')
        .eq('is_approved', true)
        .order('created_at', { ascending: false });

    if (error) throw crearErrorRepo('Error al obtener el blog.', 400);
    return data;
};

const getAllPostsForManagement = async (authorId = null) => {
    let query = supabase
        .from('blog_posts')
        .select('id, author_id, title, slug, content, is_approved, created_at, users!blog_posts_author_id_fkey(first_name, last_name, email)')
        .order('created_at', { ascending: false });

    if (authorId !== null && authorId !== undefined) {
        query = query.eq('author_id', authorId);
    }

    const { data, error } = await query;
    if (error) throw crearErrorRepo('Error al obtener las publicaciones del blog.', 400);
    return data;
};

const getPostById = async (postId) => {
    const { data, error } = await supabase
        .from('blog_posts')
        .select('id, author_id, title, slug, content, is_approved, created_at, users!blog_posts_author_id_fkey(first_name, last_name, email)')
        .eq('id', postId)
        .maybeSingle();

    if (error) {
        if (error.code === 'PGRST116') return null;
        throw crearErrorRepo('Error al consultar la publicación.', 400);
    }
    return data;
};

const updatePost = async (postId, updateFields) => {
    const camposPermitidos = {};
    if (updateFields.title !== undefined) camposPermitidos.title = updateFields.title;
    if (updateFields.slug !== undefined) camposPermitidos.slug = updateFields.slug;
    if (updateFields.content !== undefined) camposPermitidos.content = updateFields.content;
    if (updateFields.is_approved !== undefined) camposPermitidos.is_approved = Boolean(updateFields.is_approved);

    const { data, error } = await supabase
        .from('blog_posts')
        .update(camposPermitidos)
        .eq('id', postId)
        .select('id, author_id, title, slug, content, is_approved, created_at, users!blog_posts_author_id_fkey(first_name, last_name, email)')
        .maybeSingle();

    if (error) {
        if (error.code === '23505') {
            throw crearErrorRepo('Ya existe otra publicación con un título/slug muy similar.', 409);
        }
        throw crearErrorRepo('Error al actualizar la publicación.', 400);
    }
    if (!data) {
        throw crearErrorRepo('Publicación no encontrada.', 404);
    }
    return data;
};

const updatePostApprovalStatus = async (postId, isApproved) => {
    const { data, error } = await supabase
        .from('blog_posts')
        .update({ is_approved: Boolean(isApproved) })
        .eq('id', postId)
        .select('id, author_id, title, slug, content, is_approved, created_at, users!blog_posts_author_id_fkey(first_name, last_name, email)')
        .maybeSingle();

    if (error) throw crearErrorRepo('Error al actualizar el estado de la publicación.', 400);
    if (!data) throw crearErrorRepo('Publicación no encontrada.', 404);
    return data;
};

const approvePostStatus = async (postId) => {
    return await updatePostApprovalStatus(postId, true);
};

const deletePost = async (postId) => {
    const { error: commentsError } = await supabase
        .from('comments')
        .delete()
        .eq('post_id', postId);

    if (commentsError) {
        throw crearErrorRepo('Error al limpiar los comentarios de la publicación.', 400);
    }

    const { data, error } = await supabase
        .from('blog_posts')
        .delete()
        .eq('id', postId)
        .select('id, author_id, title, slug')
        .maybeSingle();

    if (error) throw crearErrorRepo('Error al eliminar la publicación.', 400);
    if (!data) throw crearErrorRepo('Publicación no encontrada.', 404);
    return data;
};

const addComment = async (postId, userId, content) => {
    const { data, error } = await supabase
        .from('comments')
        .insert([{ post_id: postId, user_id: userId, content }])
        .select('id, post_id, user_id, content, created_at, users!comments_user_id_fkey(first_name)')
        .single();

    if (error) throw crearErrorRepo('Error al guardar el comentario.', 400);
    return data;
};

const getCommentsForPost = async (postId) => {
    const { data, error } = await supabase
        .from('comments')
        .select('id, post_id, user_id, content, created_at, users!comments_user_id_fkey(first_name)')
        .eq('post_id', postId)
        .order('created_at', { ascending: false });

    if (error) throw crearErrorRepo('Error al obtener los comentarios.', 400);
    return data;
};

const getCommentById = async (commentId) => {
    const { data, error } = await supabase
        .from('comments')
        .select('id, post_id, user_id, content, created_at')
        .eq('id', commentId)
        .maybeSingle();

    if (error) {
        if (error.code === 'PGRST116') return null;
        throw crearErrorRepo('Error al consultar el comentario.', 400);
    }
    return data;
};

const updateComment = async (commentId, content) => {
    const { data, error } = await supabase
        .from('comments')
        .update({ content })
        .eq('id', commentId)
        .select('id, post_id, user_id, content, created_at, users!comments_user_id_fkey(first_name)')
        .maybeSingle();

    if (error) throw crearErrorRepo('Error al actualizar el comentario.', 400);
    if (!data) throw crearErrorRepo('Comentario no encontrado.', 404);
    return data;
};

const deleteComment = async (commentId) => {
    const { data, error } = await supabase
        .from('comments')
        .delete()
        .eq('id', commentId)
        .select('id, post_id, user_id')
        .maybeSingle();

    if (error) throw crearErrorRepo('Error al eliminar el comentario.', 400);
    if (!data) throw crearErrorRepo('Comentario no encontrado.', 404);
    return data;
};

module.exports = {
    generarSlug,
    createPost,
    getApprovedPosts,
    getAllPostsForManagement,
    getPostById,
    updatePost,
    updatePostApprovalStatus,
    approvePostStatus,
    deletePost,
    addComment,
    getCommentsForPost,
    getCommentById,
    updateComment,
    deleteComment
};
