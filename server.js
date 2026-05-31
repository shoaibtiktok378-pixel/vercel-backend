const express = require('express');
const cors = require('cors');
const fs = require('fs').promises;
const path = require('path');
const { exec } = require('child_process');
const util = require('util');
const execPromise = util.promisify(exec);

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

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
            'POST /api/upload': 'Receive data (JSON/Form)',
            'GET /api/deploy-status': 'CI/CD deployment verification'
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

// Data upload endpoint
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

// ============ MEANINGFUL CI/CD ROUTE ============
app.get('/api/deploy-status', async (req, res) => {
    try {
        // Get deployment timestamp from environment (set by CI/CD)
        const deployTime = process.env.DEPLOY_TIME || new Date().toISOString();
        const deployVersion = process.env.DEPLOY_VERSION || '1.0.0';
        const deployBranch = process.env.DEPLOY_BRANCH || 'main';
        const deployCommit = process.env.DEPLOY_COMMIT || 'unknown';
        
        // Get Git information
        let gitInfo = {};
        try {
            const { stdout: branch } = await execPromise('git rev-parse --abbrev-ref HEAD');
            const { stdout: commit } = await execPromise('git rev-parse HEAD');
            const { stdout: shortCommit } = await execPromise('git rev-parse --short HEAD');
            const { stdout: lastCommitMsg } = await execPromise('git log -1 --pretty=%B');
            const { stdout: lastCommitAuthor } = await execPromise('git log -1 --pretty=%an');
            const { stdout: lastCommitDate } = await execPromise('git log -1 --pretty=%aI');
            
            gitInfo = {
                branch: branch.trim(),
                commitHash: commit.trim(),
                shortHash: shortCommit.trim(),
                lastCommitMessage: lastCommitMsg.trim(),
                lastCommitAuthor: lastCommitAuthor.trim(),
                lastCommitDate: lastCommitDate.trim()
            };
        } catch (gitError) {
            gitInfo = { error: 'Git not available in this environment' };
        }
        
        // Check if running on Vercel
        const isVercel = process.env.VERCEL === '1';
        const vercelEnv = process.env.VERCEL_ENV || 'development';
        const vercelUrl = process.env.VERCEL_URL || null;
        
        // Check if running on other platforms
        const platform = {
            isVercel,
            vercelEnv,
            vercelUrl,
            isProduction: process.env.NODE_ENV === 'production',
            platformName: isVercel ? 'Vercel' : (process.env.RENDER ? 'Render' : (process.env.HEROKU ? 'Heroku' : 'Unknown')),
            region: process.env.VERCEL_REGION || process.env.FLY_REGION || 'unknown'
        };
        
        // Check critical files exist (validates build)
        const criticalFiles = ['package.json', 'server.js'];
        const filesExist = {};
        for (const file of criticalFiles) {
            try {
                await fs.access(file);
                filesExist[file] = true;
            } catch {
                filesExist[file] = false;
            }
        }
        
        // Environment variables check (without exposing values)
        const requiredEnvVars = ['PORT', 'NODE_ENV'];
        const optionalEnvVars = ['DEPLOY_VERSION', 'DEPLOY_BRANCH', 'DEPLOY_COMMIT'];
        
        const envStatus = {
            required: {},
            optional: {}
        };
        
        requiredEnvVars.forEach(varName => {
            envStatus.required[varName] = !!process.env[varName];
        });
        
        optionalEnvVars.forEach(varName => {
            envStatus.optional[varName] = !!process.env[varName];
        });
        
        // Calculate uptime in a readable format
        const uptimeSeconds = process.uptime();
        const uptimeReadable = {
            seconds: Math.floor(uptimeSeconds % 60),
            minutes: Math.floor((uptimeSeconds % 3600) / 60),
            hours: Math.floor((uptimeSeconds % 86400) / 3600),
            days: Math.floor(uptimeSeconds / 86400),
            totalSeconds: uptimeSeconds
        };
        
        // Generate deployment signature for verification
        const deploymentSignature = require('crypto')
            .createHash('sha256')
            .update(`${deployVersion}-${deployTime}-${gitInfo.commitHash || 'no-git'}`)
            .digest('hex')
            .substring(0, 16);
        
        res.json({
            success: true,
            timestamp: new Date().toISOString(),
            
            // Deployment Information
            deployment: {
                version: deployVersion,
                deployedAt: deployTime,
                branch: deployBranch,
                commit: deployCommit,
                signature: deploymentSignature,
                environment: process.env.NODE_ENV || 'development',
                platform: platform,
                uptime: uptimeReadable
            },
            
            // Git Information
            git: gitInfo,
            
            // Build Verification
            build: {
                filesExist: filesExist,
                allCriticalFilesExist: Object.values(filesExist).every(v => v === true),
                nodeVersion: process.version,
                platform: process.platform,
                arch: process.arch
            },
            
            // Environment Check
            environment: envStatus,
            
            // CI/CD Pipeline Status
            pipeline: {
                status: 'healthy',
                lastDeploy: deployTime,
                deployCount: process.env.DEPLOY_COUNT || 1,
                rollbackSupport: true,
                healthCheckEndpoint: '/api/health',
                readyForTraffic: true
            },
            
            // Useful for debugging
            diagnostics: {
                memoryUsage: process.memoryUsage(),
                cpuCount: require('os').cpus().length,
                hostname: require('os').hostname(),
                timezone: Intl.DateTimeFormat().resolvedOptions().timeZone
            }
        });
        
    } catch (error) {
        console.error('Error in deploy-status route:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to get deployment status',
            error: process.env.NODE_ENV === 'development' ? error.message : undefined
        });
    }
});

// 404 handler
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
    ║     🚀 GET  /api/deploy-status (CI/CD)           ║
    ╚══════════════════════════════════════════════════╝
    `);
});

// Handle graceful shutdown
process.on('SIGINT', () => {
    console.log('\n\n🛑 Server shutting down...');
    process.exit(0);
});