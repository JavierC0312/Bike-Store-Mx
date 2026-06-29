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

// CORS permite que nuestro frontend se comunique con esta API
app.use(cors());

// Morgan registra las peticiones HTTP en la consola (útil para debug)
app.use(morgan('dev'));

// Permite a Express leer JSON en el cuerpo de las peticiones (req.body)
app.use(express.json());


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

// ================= INICIO DEL SERVIDOR =================
const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`=========================================`);
    console.log(`🚀 Servidor Store MX iniciado en el puerto ${PORT}`);
    console.log(`🌍 Entorno: ${process.env.NODE_ENV}`);
    console.log(`=========================================`);
});