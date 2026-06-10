import express from 'express';
import * as fs from 'fs-extra';
import * as path from 'path';
import * as http from 'http';

export interface SimpleServerConfig {
    port: number;
    workspaceRoot: string;
    previewDir: string;
}

export class SimpleServer {
    private app: express.Application;
    private server: http.Server | null = null;
    private config: SimpleServerConfig;

    constructor(config: SimpleServerConfig) {
        this.config = config;
        this.app = express();
        this.setupMiddleware();
        this.setupRoutes();
    }

    private setupMiddleware(): void {
        // Enable CORS
        this.app.use((req, res, next) => {
            res.header('Access-Control-Allow-Origin', '*');
            res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
            res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
            if (req.method === 'OPTIONS') {
                res.sendStatus(200);
            } else {
                next();
            }
        });

        // Serve static files from preview directory
        this.app.use('/livenow-preview', express.static(this.config.previewDir));

        // Basic logging
        this.app.use((req, res, next) => {
            console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
            next();
        });
    }

    private setupRoutes(): void {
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

    async start(): Promise<string> {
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

                this.server.on('error', (error: any) => {
                    console.error('Server error:', error);
                    if (error.code === 'EADDRINUSE') {
                        reject(new Error(`Port ${this.config.port} is already in use`));
                    } else {
                        reject(error);
                    }
                });

            } catch (error) {
                console.error('Failed to start server:', error);
                reject(error);
            }
        });
    }

    async stop(): Promise<void> {
        return new Promise((resolve) => {
            if (this.server) {
                this.server.close(() => {
                    console.log('LiveNow server stopped');
                    this.server = null;
                    resolve();
                });
            } else {
                resolve();
            }
        });
    }

    isRunning(): boolean {
        return this.server !== null && this.server.listening;
    }
}
