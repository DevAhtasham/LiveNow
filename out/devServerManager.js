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
Object.defineProperty(exports, "__esModule", { value: true });
exports.DevServerManager = void 0;
const vscode = __importStar(require("vscode"));
const fs = __importStar(require("fs-extra"));
const path = __importStar(require("path"));
const cross_spawn_1 = require("cross-spawn");
const simpleServer_1 = require("./server/simpleServer");
class DevServerManager {
    constructor() {
        this.commonPorts = [3000, 5173, 8080, 4173, 8000, 9000];
        this.config = vscode.workspace.getConfiguration('livenow');
        this.simpleServer = null;
    }
    async getOrCreateDevServer(workspaceUri) {
        // First try to detect running dev servers
        const runningServer = await this.detectRunningDevServer();
        if (runningServer) {
            return runningServer;
        }
        // If no server running and auto-start is enabled, start one
        if (this.config.get('autoStartServer', true)) {
            return await this.startDevServer(workspaceUri);
        }
        return null;
    }
    async detectRunningDevServer() {
        const ports = this.config.get('ports', this.commonPorts);
        for (const port of ports) {
            if (await this.isPortInUse(port)) {
                return `http://localhost:${port}`;
            }
        }
        return null;
    }
    async isPortInUse(port) {
        try {
            const response = await fetch(`http://localhost:${port}`, {
                method: 'HEAD',
                signal: AbortSignal.timeout(1000)
            });
            return response.ok;
        }
        catch {
            return false;
        }
    }
    async startDevServer(workspaceUri) {
        const workspacePath = this.findWorkspaceRoot(workspaceUri.fsPath);
        const packageJsonPath = path.join(workspacePath, 'package.json');
        if (!await fs.pathExists(packageJsonPath)) {
            // Try to find package.json in other locations
            const alternativePath = this.findAlternativePackageJson(workspaceUri.fsPath);
            if (alternativePath) {
                return await this.startDevServerWithPackageJson(alternativePath);
            }
            vscode.window.showWarningMessage('No package.json found in workspace. Using built-in preview server.');
            return await this.startBuiltInServer();
        }
        try {
            const packageJson = await fs.readJson(packageJsonPath);
            const scripts = packageJson.scripts || {};
            // Look for common dev server scripts
            const devScript = this.findDevScript(scripts);
            if (!devScript) {
                vscode.window.showWarningMessage('No dev script found in package.json');
                return null;
            }
            // Start the dev server
            const result = await this.runDevScript(workspacePath, devScript);
            if (result.success) {
                // Wait a bit for server to start
                await this.delay(3000);
                // Check if server started on expected port
                const runningServer = await this.detectRunningDevServer();
                if (runningServer) {
                    return runningServer;
                }
            }
            return null;
        }
        catch (error) {
            console.error('Error starting dev server:', error);
            return null;
        }
    }
    findDevScript(scripts) {
        const commonDevScripts = ['dev', 'start', 'serve', 'preview'];
        for (const scriptName of commonDevScripts) {
            if (scripts[scriptName]) {
                return scriptName;
            }
        }
        return null;
    }
    async runDevScript(workspacePath, scriptName) {
        return new Promise((resolve) => {
            const child = (0, cross_spawn_1.spawn)('npm', ['run', scriptName], {
                cwd: workspacePath,
                stdio: 'pipe',
                shell: true
            });
            let output = '';
            child.stdout?.on('data', (data) => {
                output += data.toString();
                // Try to extract port from output
                const portMatch = output.match(/localhost:(\d+)/);
                if (portMatch) {
                    resolve({ success: true, port: parseInt(portMatch[1]) });
                }
            });
            child.stderr?.on('data', (data) => {
                output += data.toString();
            });
            child.on('error', (error) => {
                console.error('Failed to start dev server:', error);
                resolve({ success: false });
            });
            // Timeout after 10 seconds
            setTimeout(() => {
                child.kill();
                resolve({ success: false });
            }, 10000);
        });
    }
    delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
    findWorkspaceRoot(filePath) {
        // First try VS Code workspace folders
        const workspaceFolders = vscode.workspace.workspaceFolders;
        if (workspaceFolders && workspaceFolders.length > 0) {
            const rootPath = workspaceFolders[0].uri.fsPath;
            console.log('Using VS Code workspace root:', rootPath);
            return rootPath;
        }
        // Fall back to file's directory
        const fallbackPath = path.dirname(filePath);
        console.log('Using fallback path:', fallbackPath);
        return fallbackPath;
    }
    findAlternativePackageJson(filePath) {
        const searchPaths = [
            path.dirname(filePath),
            path.join(path.dirname(filePath), 'src'),
            path.join(path.dirname(filePath), 'app'),
            path.join(path.dirname(filePath), 'client'),
            path.join(path.dirname(filePath), 'frontend'),
            path.dirname(path.dirname(filePath)),
            path.dirname(path.dirname(path.dirname(filePath))) // Go up two levels
        ];
        for (const searchPath of searchPaths) {
            const packageJsonPath = path.join(searchPath, 'package.json');
            if (fs.existsSync(packageJsonPath)) {
                return packageJsonPath;
            }
        }
        return null;
    }
    async startDevServerWithPackageJson(packageJsonPath) {
        try {
            const packageJson = await fs.readJson(packageJsonPath);
            const scripts = packageJson.scripts || {};
            const devScript = this.findDevScript(scripts);
            if (!devScript) {
                vscode.window.showWarningMessage('No dev script found in package.json. Using built-in preview server.');
                return await this.startBuiltInServer();
            }
            const workspacePath = path.dirname(packageJsonPath);
            const result = await this.runDevScript(workspacePath, devScript);
            if (result.success) {
                await this.delay(3000);
                const runningServer = await this.detectRunningDevServer();
                if (runningServer) {
                    return runningServer;
                }
            }
            // Fallback to built-in server if external fails
            vscode.window.showWarningMessage('External dev server failed to start. Using built-in preview server.');
            return await this.startBuiltInServer();
        }
        catch (error) {
            console.error('Error starting dev server with package.json:', error);
            return await this.startBuiltInServer();
        }
    }
    async findAvailablePort(startPort) {
        for (let port = startPort; port <= startPort + 100; port++) {
            if (!(await this.isPortInUse(port))) {
                return port;
            }
        }
        return startPort; // Fallback to original port
    }
    async startBuiltInServer() {
        try {
            console.log('Starting built-in preview server...');
            // Find available port
            const port = await this.findAvailablePort(8080);
            console.log('Found available port:', port);
            // Get workspace root
            const workspaceRoot = this.findWorkspaceRoot('');
            console.log('Using workspace root:', workspaceRoot);
            // Create preview directory
            const previewDir = path.join(workspaceRoot, '.livenow-preview');
            await fs.ensureDir(previewDir);
            console.log('Preview directory:', previewDir);
            // Create and start SimpleServer
            this.simpleServer = new simpleServer_1.SimpleServer({
                port,
                workspaceRoot,
                previewDir
            });
            const serverUrl = await this.simpleServer.start();
            console.log(`SimpleServer started successfully: ${serverUrl}`);
            vscode.window.showInformationMessage(`LiveNow preview server running on ${serverUrl}`);
            return serverUrl;
        }
        catch (error) {
            console.error('Error starting built-in server:', error);
            vscode.window.showErrorMessage(`Failed to start built-in preview server: ${error instanceof Error ? error.message : 'Unknown error'}`);
            return null;
        }
    }
    async stopBuiltInServer() {
        if (this.simpleServer) {
            await this.simpleServer.stop();
            this.simpleServer = null;
        }
    }
}
exports.DevServerManager = DevServerManager;
//# sourceMappingURL=devServerManager.js.map