const express = require('express');
const cors = require('cors');
const fs = require('fs').promises;
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors()); // Enable CORS for all routes
app.use(express.json()); // Parse JSON bodies
app.use(express.urlencoded({ extended: true })); // Parse URL-encoded bodies

// Logger middleware
app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
    next();
});

// ============ ROUTES ============

// Root endpoint
app.get('/', (req, res) => {
    res.json({
        message: 'Welcome to Simple Express Server!',
        endpoints: {
            'GET /': 'This help message',
            'GET /api/health': 'Server health check',
            'GET /api/info': 'Server information',
            'GET /api/echo/:message': 'Echo message',
            'POST /api/upload': 'Receive data (JSON/Form)'
        }
    });
});

// Health check
app.get('/api/health', (req, res) => {
    res.json({
        status: 'OK',
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
    });
});

// Server info
app.get('/api/info', (req, res) => {
    res.json({
        server: 'Express Backend',
        version: '1.0.0',
        nodeVersion: process.version,
        platform: process.platform,
        memoryUsage: process.memoryUsage(),
        currentTime: new Date().toISOString()
    });
});

// Echo endpoint
app.get('/api/echo/:message', (req, res) => {
    const message = req.params.message;
    res.json({
        success: true,
        message: `Echo: ${message}`,
        original: message,
        timestamp: new Date().toISOString()
    });
});

// Data upload endpoint (accepts JSON or form data)
app.post('/api/upload', (req, res) => {
    const receivedData = req.body;
    
    res.json({
        success: true,
        message: 'Data received successfully',
        receivedData: receivedData,
        contentType: req.get('content-type'),
        timestamp: new Date().toISOString()
    });
});

// 404 handler for undefined routes
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: `Route ${req.method} ${req.path} not found`
    });
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(500).json({
        success: false,
        message: 'Internal server error',
        error: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`
    ╔══════════════════════════════════════════════════╗
    ║         🚀 Server is running!                    ║
    ║                                                  ║
    ║     Server: http://localhost:${PORT}              ║
    ║     Environment: ${process.env.NODE_ENV || 'development'}              ║
    ║                                                  ║
    ║     Try these endpoints:                         ║
    ║     💚 GET  /api/health                          ║
    ║     ℹ️  GET  /api/info                            ║
    ║     🗣️  GET  /api/echo/:message                  ║
    ║     📤 POST /api/upload                          ║
    ╚══════════════════════════════════════════════════╝
    `);
});

// Handle graceful shutdown
process.on('SIGINT', () => {
    console.log('\n\n🛑 Server shutting down...');
    process.exit(0);
});