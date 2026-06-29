// src/repositories/blogRepository.js
const supabase = require('../config/database');

const createPost = async (authorId, postData) => {
    // Generamos un "slug" automático a partir del título (ej. "Mi Bici" -> "mi-bici")
    const slug = postData.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');

    const { data, error } = await supabase
        .from('blog_posts')
        .insert([{ 
            author_id: authorId, 
            title: postData.title, 
            content: postData.content, 
            slug: slug 
            // is_approved por defecto es false en la base de datos
        }])
        .select()
        .single();

    if (error) {
        if (error.code === '23505') throw new Error('Ya existe una publicación con un título muy similar.');
        throw new Error('Error al crear la publicación.');
    }
    return data;
};

const getApprovedPosts = async () => {
    const { data, error } = await supabase
        .from('blog_posts')
        .select('id, title, slug, content, created_at, users!blog_posts_author_id_fkey(first_name)')
        .eq('is_approved', true)
        .order('created_at', { ascending: false });

    if (error) throw new Error('Error al obtener el blog.');
    return data;
};

const approvePostStatus = async (postId) => {
    const { data, error } = await supabase
        .from('blog_posts')
        .update({ is_approved: true })
        .eq('id', postId)
        .select()
        .single();

    if (error) throw new Error('Error al aprobar la publicación.');
    return data;
};

const addComment = async (postId, userId, content) => {
    const { data, error } = await supabase
        .from('comments')
        .insert([{ post_id: postId, user_id: userId, content }])
        .select()
        .single();

    if (error) throw new Error('Error al guardar el comentario.');
    return data;
};

const getCommentsForPost = async (postId) => {
    const { data, error } = await supabase
        .from('comments')
        .select('content, created_at, users!comments_user_id_fkey(first_name)')
        .eq('post_id', postId)
        .order('created_at', { ascending: false });

    if (error) throw new Error('Error al obtener los comentarios.');
    return data;
};

module.exports = { createPost, getApprovedPosts, approvePostStatus, addComment, getCommentsForPost };