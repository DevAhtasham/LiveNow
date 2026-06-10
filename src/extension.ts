import * as vscode from 'vscode';
import * as path from 'path';
import { DevServerManager } from './devServerManager';
import { PreviewGenerator } from './preview/previewGenerator';
import { BrowserIntegration } from './browserIntegration';

let devServerManager: DevServerManager;
let previewGenerator: PreviewGenerator;
let browserIntegration: BrowserIntegration;

export function activate(context: vscode.ExtensionContext) {
    console.log('LiveNow extension is now active!');

    // Find workspace root - never return empty string
    const workspaceFolders = vscode.workspace.workspaceFolders;
    let workspaceRoot = workspaceFolders && workspaceFolders.length > 0 
        ? workspaceFolders[0].uri.fsPath 
        : '';
    
    // If no workspace folders, we'll set it when the command is executed
    console.log('Initial workspaceRoot:', workspaceRoot || 'None (will be set per-file)');

    devServerManager = new DevServerManager();
    previewGenerator = new PreviewGenerator(workspaceRoot);
    browserIntegration = new BrowserIntegration();

    const disposable = vscode.commands.registerCommand('livenow.preview', async (uri: vscode.Uri) => {
        try {
            const fileUri = uri || vscode.window.activeTextEditor?.document.uri;
            
            if (!fileUri) {
                vscode.window.showErrorMessage('No file selected for preview');
                return;
            }

            const filePath = fileUri.fsPath;
            const fileName = fileUri.path.split('/').pop() || '';

            // Determine workspace root for this specific file
            let fileWorkspaceRoot = workspaceRoot;
            if (!fileWorkspaceRoot) {
                // Use file's directory as workspace root
                fileWorkspaceRoot = path.dirname(filePath);
                console.log('Using file directory as workspace root:', fileWorkspaceRoot);
                
                // Update previewGenerator with the correct workspace root
                previewGenerator = new PreviewGenerator(fileWorkspaceRoot);
            }

            console.log('Processing file:', filePath);
            console.log('Using workspace root:', fileWorkspaceRoot);

            // Show progress indicator
            await vscode.window.withProgress({
                location: vscode.ProgressLocation.Notification,
                title: 'LiveNow Preview',
                cancellable: false
            }, async (progress) => {
                progress.report({ increment: 0, message: 'Detecting dev server...' });

                // Detect or start dev server
                const serverUrl = await devServerManager.getOrCreateDevServer(fileUri);
                
                if (!serverUrl) {
                    vscode.window.showErrorMessage('Could not start or detect dev server');
                    return;
                }

                progress.report({ increment: 25, message: 'Analyzing component...' });

                // Generate preview using new system
                const previewUrl = await previewGenerator.generatePreview(filePath, fileName, serverUrl);
                
                if (!previewUrl) {
                    vscode.window.showErrorMessage('Could not generate preview');
                    return;
                }

                progress.report({ increment: 75, message: 'Opening browser...' });

                // Open in browser
                await browserIntegration.openPreview(previewUrl);

                progress.report({ increment: 100, message: 'Preview opened!' });
                
                vscode.window.showInformationMessage(`LiveNow preview opened for ${fileName}`);
            });

        } catch (error) {
            console.error('LiveNow preview error:', error);
            vscode.window.showErrorMessage(`LiveNow error: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    });

    // Register cleanup command
    const cleanupCommand = vscode.commands.registerCommand('livenow.cleanup', async () => {
        try {
            await previewGenerator.cleanupPreviewFiles();
            vscode.window.showInformationMessage('LiveNow preview files cleaned up');
        } catch (error) {
            console.error('Cleanup error:', error);
            vscode.window.showErrorMessage('Failed to cleanup preview files');
        }
    });

    context.subscriptions.push(disposable);
    context.subscriptions.push(cleanupCommand);
}

export function deactivate() {
    console.log('LiveNow extension deactivated');
    
    // Clean up built-in server if running
    if (devServerManager) {
        devServerManager.stopBuiltInServer();
    }
}
