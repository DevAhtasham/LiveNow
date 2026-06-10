"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SimpleServer = void 0;
const express_1 = __importDefault(require("express"));
const fs = __importStar(require("fs-extra"));
class SimpleServer {
    constructor(config) {
        this.server = null;
        this.config = config;
        this.app = (0, express_1.default)();
        this.setupMiddleware();
        this.setupRoutes();
    }
    setupMiddleware() {
        // Enable CORS
        this.app.use((req, res, next) => {
            res.header('Access-Control-Allow-Origin', '*');
            res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
            res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
            if (req.method === 'OPTIONS') {
                res.sendStatus(200);
            }
            else {
                next();
            }
        });
        // Serve static files from preview directory
        this.app.use('/livenow-preview', express_1.default.static(this.config.previewDir));
        // Basic logging
        this.app.use((req, res, next) => {
            console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
            next();
        });
    }
    setupRoutes() {
        // Root route - show server status
        this.app.get('/', (req, res) => {
            const html = `
<!DOCTYPE html>
<html>
<head>
    <title>LiveNow Preview Server</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 40px; }
        h1 { color: #333; }
        .status { background: #e8f5e8; padding: 15px; border-radius: 5px; margin: 20px 0; }
        .info { background: #e3f2fd; padding: 15px; border-radius: 5px; margin: 20px 0; }
        .preview-list { list-style: none; padding: 0; }
        .preview-list li { margin: 10px 0; }
        .preview-list a { 
            color: #0066cc; 
            text-decoration: none; 
            padding: 8px 12px; 
            border: 1px solid #ccc; 
            border-radius: 4px; 
            display: inline-block;
        }
        .preview-list a:hover { background: #f0f0f0; }
    </style>
</head>
<body>
    <h1>LiveNow Preview Server</h1>
    <div class="status">
        <strong>Server Status:</strong> Running on port ${this.config.port}<br>
        <strong>Workspace:</strong> ${this.config.workspaceRoot}<br>
        <strong>Preview Directory:</strong> ${this.config.previewDir}
    </div>
    <div class="info">
        <p>Right-click on any React component and select "LiveNow Preview" to generate a preview.</p>
        <p>Previews will be available at: <code>http://localhost:${this.config.port}/livenow-preview/[component-name].html</code></p>
    </div>
</body>
</html>`;
            res.send(html);
        });
        // Health check endpoint
        this.app.get('/health', (req, res) => {
            res.json({
                status: 'ok',
                port: this.config.port,
                workspace: this.config.workspaceRoot,
                timestamp: new Date().toISOString()
            });
        });
        // 404 handler
        this.app.use((req, res) => {
            console.log('404 - File not found:', req.url);
            res.status(404).send(`
<!DOCTYPE html>
<html>
<head>
    <title>File Not Found - LiveNow</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 40px; text-align: center; }
        .error { color: #d32f2f; }
        .info { color: #666; margin-top: 20px; }
    </style>
</head>
<body>
    <h1 class="error">File Not Found</h1>
    <p>The requested file <code>${req.url}</code> was not found.</p>
    <p class="info">Generate a preview by right-clicking a React component and selecting "LiveNow Preview".</p>
    <p><a href="/">Return to server home</a></p>
</body>
</html>`);
        });
    }
    async start() {
        return new Promise(async (resolve, reject) => {
            try {
                // Ensure preview directory exists
                await fs.ensureDir(this.config.previewDir);
                console.log('Preview directory ensured:', this.config.previewDir);
                // Start the server
                this.server = this.app.listen(this.config.port, () => {
                    console.log(`LiveNow server started successfully on port ${this.config.port}`);
                    resolve(`http://localhost:${this.config.port}`);
                });
                this.server.on('error', (error) => {
                    console.error('Server error:', error);
                    if (error.code === 'EADDRINUSE') {
                        reject(new Error(`Port ${this.config.port} is already in use`));
                    }
                    else {
                        reject(error);
                    }
                });
            }
            catch (error) {
                console.error('Failed to start server:', error);
                reject(error);
            }
        });
    }
    async stop() {
        return new Promise((resolve) => {
            if (this.server) {
                this.server.close(() => {
                    console.log('LiveNow server stopped');
                    this.server = null;
                    resolve();
                });
            }
            else {
                resolve();
            }
        });
    }
    isRunning() {
        return this.server !== null && this.server.listening;
    }
}
exports.SimpleServer = SimpleServer;
//# sourceMappingURL=simpleServer.js.map