const path = require('path');
const express = require('express');
const cors = require('cors');
const connectDB = require('./src/config/db');
const { port } = require('./src/config/env');

const authRoutes = require('./src/interfaces/routes/authRoutes');
const productRoutes = require('./src/interfaces/routes/productRoutes');

// Initialize Express App
const app = express();

// Connect Database
connectDB();

// Allowed frontend origins
const allowedOrigins = [
    'http://localhost:5173',
    'https://axleroshop.vercel.app',
];

// Middleware
const corsOptions = {
    origin: function (origin, callback) {
        // Allow requests without an Origin header (e.g. Postman)
        if (!origin || allowedOrigins.includes(origin)) {
            return callback(null, true);
        }

        return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve uploaded product images statically
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);

// Root Endpoint
app.get('/', (req, res) => {
    res.send('Axlero Backend API is running...');
});

// Global Error Handler
app.use((err, req, res, next) => {
    console.error('Unhandled Backend Error:', err);

    const statusCode = err.status || err.statusCode || 500;

    res.status(statusCode).json({
        error: err.message || 'Internal Server Error',
    });
});

// Start Server
app.listen(port, () => {
    console.log(`Server is running on port ${port}`);
});