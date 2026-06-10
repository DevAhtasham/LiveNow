import * as vscode from 'vscode';

export class BrowserIntegration {
    async openPreview(url: string): Promise<boolean> {
        try {
            // Open URL in default system browser
            const success = await vscode.env.openExternal(vscode.Uri.parse(url));
            
            if (!success) {
                // Fallback to alternative method
                return await this.openBrowserFallback(url);
            }
            
            return true;
        } catch (error) {
            console.error('Error opening browser:', error);
            return await this.openBrowserFallback(url);
        }
    }

    private async openBrowserFallback(url: string): Promise<boolean> {
        try {
            // Use Node.js child_process to open browser as fallback
            const { spawn } = require('child_process');
            
            let command: string;
            let args: string[];
            
            switch (process.platform) {
                case 'win32':
                    command = 'cmd';
                    args = ['/c', 'start', url];
                    break;
                case 'darwin':
                    command = 'open';
                    args = [url];
                    break;
                default:
                    command = 'xdg-open';
                    args = [url];
                    break;
            }

            const child = spawn(command, args, { stdio: 'ignore' });
            
            return new Promise((resolve) => {
                child.on('error', () => resolve(false));
                child.on('close', (code: number | null) => resolve(code === 0));
                
                // Timeout after 5 seconds
                setTimeout(() => resolve(false), 5000);
            });
        } catch (error) {
            console.error('Fallback browser open failed:', error);
            return false;
        }
    }
}
