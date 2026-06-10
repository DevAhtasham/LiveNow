import * as vscode from 'vscode';
import * as fs from 'fs-extra';
import * as path from 'path';
import { spawn } from 'cross-spawn';
import { SimpleServer } from './server/simpleServer';

export class DevServerManager {
    private readonly commonPorts = [3000, 5173, 8080, 4173, 8000, 9000];
    private readonly config = vscode.workspace.getConfiguration('livenow');
    private simpleServer: SimpleServer | null = null;

    async getOrCreateDevServer(workspaceUri: vscode.Uri): Promise<string | null> {
        // First try to detect running dev servers
        const runningServer = await this.detectRunningDevServer();
        if (runningServer) {
            return runningServer;
        }

        // If no server running and auto-start is enabled, start one
        if (this.config.get<boolean>('autoStartServer', true)) {
            return await this.startDevServer(workspaceUri);
        }

        return null;
    }

    private async detectRunningDevServer(): Promise<string | null> {
        const ports = this.config.get<number[]>('ports', this.commonPorts);
        
        for (const port of ports) {
            if (await this.isPortInUse(port)) {
                return `http://localhost:${port}`;
            }
        }

        return null;
    }

    private async isPortInUse(port: number): Promise<boolean> {
        try {
            const response = await fetch(`http://localhost:${port}`, { 
                method: 'HEAD',
                signal: AbortSignal.timeout(1000)
            });
            return response.ok;
        } catch {
            return false;
        }
    }

    private async startDevServer(workspaceUri: vscode.Uri): Promise<string | null> {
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
        } catch (error) {
            console.error('Error starting dev server:', error);
            return null;
        }
    }

    private findDevScript(scripts: Record<string, string>): string | null {
        const commonDevScripts = ['dev', 'start', 'serve', 'preview'];
        
        for (const scriptName of commonDevScripts) {
            if (scripts[scriptName]) {
                return scriptName;
            }
        }

        return null;
    }

    private async runDevScript(workspacePath: string, scriptName: string): Promise<{ success: boolean; port?: number }> {
        return new Promise((resolve) => {
            const child = spawn('npm', ['run', scriptName], {
                cwd: workspacePath,
                stdio: 'pipe',
                shell: true
            });

            let output = '';
            
            child.stdout?.on('data', (data: Buffer) => {
                output += data.toString();
                
                // Try to extract port from output
                const portMatch = output.match(/localhost:(\d+)/);
                if (portMatch) {
                    resolve({ success: true, port: parseInt(portMatch[1]) });
                }
            });

            child.stderr?.on('data', (data: Buffer) => {
                output += data.toString();
            });

            child.on('error', (error: Error) => {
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

    private delay(ms: number): Promise<void> {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    private findWorkspaceRoot(filePath: string): string {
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

    private findAlternativePackageJson(filePath: string): string | null {
        const searchPaths = [
            path.dirname(filePath),
            path.join(path.dirname(filePath), 'src'),
            path.join(path.dirname(filePath), 'app'),
            path.join(path.dirname(filePath), 'client'),
            path.join(path.dirname(filePath), 'frontend'),
            path.dirname(path.dirname(filePath)), // Go up one level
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

    private async startDevServerWithPackageJson(packageJsonPath: string): Promise<string | null> {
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
        } catch (error) {
            console.error('Error starting dev server with package.json:', error);
            return await this.startBuiltInServer();
        }
    }

    private async findAvailablePort(startPort: number): Promise<number> {
        for (let port = startPort; port <= startPort + 100; port++) {
            if (!(await this.isPortInUse(port))) {
                return port;
            }
        }
        return startPort; // Fallback to original port
    }

    private async startBuiltInServer(): Promise<string | null> {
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
            this.simpleServer = new SimpleServer({
                port,
                workspaceRoot,
                previewDir
            });

            const serverUrl = await this.simpleServer.start();
            console.log(`SimpleServer started successfully: ${serverUrl}`);
            
            vscode.window.showInformationMessage(`LiveNow preview server running on ${serverUrl}`);
            return serverUrl;
            
        } catch (error) {
            console.error('Error starting built-in server:', error);
            vscode.window.showErrorMessage(`Failed to start built-in preview server: ${error instanceof Error ? error.message : 'Unknown error'}`);
            return null;
        }
    }

    async stopBuiltInServer(): Promise<void> {
        if (this.simpleServer) {
            await this.simpleServer.stop();
            this.simpleServer = null;
        }
    }
}
