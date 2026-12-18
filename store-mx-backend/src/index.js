// src/index.js
require('dotenv').config(); // Carga las variables del archivo .env
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');

// Inicializar la aplicación Express
const app = express();

// ================= MIDDLEWARES GLOBALES =================
// Helmet protege la aplicación configurando cabeceras HTTP de seguridad
app.use(helmet());

// CORS restringido por variable de entorno CORS_ORIGIN (lista separada por comas)
const esProduccion = String(process.env.NODE_ENV || '').toLowerCase().trim() === 'production';
const normalizarOrigen = (origen) => String(origen || '').trim().replace(/\/+$/, '');
const origenesEnv = String(process.env.CORS_ORIGIN || '')
    .split(',')
    .map(normalizarOrigen)
    .filter(Boolean);
const origenesLocales = [
    'http://localhost:5500',
    'http://127.0.0.1:5500',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:5173',
    'http://127.0.0.1:5173'
];
const origenesPermitidos = new Set(
    esProduccion ? origenesEnv : [...origenesLocales, ...origenesEnv]
);

app.use(cors({
    origin(origin, callback) {
        if (!origin) {
            return callback(null, true);
        }
        if (origenesPermitidos.has(normalizarOrigen(origin))) {
            return callback(null, true);
        }
        const error = new Error('Origen no permitido por CORS.');
        error.statusCode = 403;
        return callback(error);
    },
    credentials: true
}));

// Morgan registra las peticiones HTTP en la consola (útil para debug)
app.use(morgan('dev'));

// Permite a Express leer JSON y formularios extensos (artículos enriquecidos del blog)
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));


// Importar rutas
const authRoutes = require('./routes/authRoutes');
const productRoutes = require('./routes/productRoutes');
const cartRoutes = require('./routes/cartRoutes');
const orderRoutes = require('./routes/orderRoutes');
const ticketRoutes = require('./routes/ticketRoutes');
const blogRoutes = require('./routes/blogRoutes');
const adminRoutes = require('./routes/adminRoutes');
const favoriteRoutes = require('./routes/favoriteRoutes');
const paymentRoutes = require('./routes/paymentRoutes');

// ================= RUTAS BASE =================
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/products', productRoutes); 
app.use('/api/v1/cart', cartRoutes);
app.use('/api/v1/orders', orderRoutes);
app.use('/api/v1/tickets', ticketRoutes);
app.use('/api/v1/blog', blogRoutes);
app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/favorites', favoriteRoutes);
app.use('/api/v1/payments', paymentRoutes);

// Ruta de "Health Check" (Comprobación de salud del servidor)
app.get('/api/v1/health', (req, res) => {
    res.status(200).json({
        status: 'success',
        message: '¡El servidor de Store MX está funcionando correctamente!',
        timestamp: new Date().toISOString()
    });
});

// ================= MANEJO GLOBAL DE ERRORES JSON =================
app.use((err, req, res, next) => {
    if (!err) return next();

    if (err.type === 'entity.too.large' || err.status === 413) {
        return res.status(413).json({
            status: 'error',
            message: 'El contenido del artículo supera el límite máximo permitido de 10 MB. Reduce o comprime las imágenes embebidas.'
        });
    }

    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
        return res.status(400).json({
            status: 'error',
            message: 'El cuerpo de la petición JSON no tiene un formato válido.'
        });
    }

    return res.status(err.statusCode || err.status || 500).json({
        status: 'error',
        message: err.message || 'Error interno del servidor.'
    });
});

// ================= INICIO DEL SERVIDOR =================
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`=========================================`);
    console.log(`🚀 Servidor Store MX iniciado en el puerto ${PORT}`);
    console.log(`🌍 Entorno: ${process.env.NODE_ENV}`);
    console.log(`=========================================`);
});