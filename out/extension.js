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
exports.deactivate = exports.activate = void 0;
const vscode = __importStar(require("vscode"));
const path = __importStar(require("path"));
const devServerManager_1 = require("./devServerManager");
const previewGenerator_1 = require("./preview/previewGenerator");
const browserIntegration_1 = require("./browserIntegration");
let devServerManager;
let previewGenerator;
let browserIntegration;
function activate(context) {
    console.log('LiveNow extension is now active!');
    // Find workspace root - never return empty string
    const workspaceFolders = vscode.workspace.workspaceFolders;
    let workspaceRoot = workspaceFolders && workspaceFolders.length > 0
        ? workspaceFolders[0].uri.fsPath
        : '';
    // If no workspace folders, we'll set it when the command is executed
    console.log('Initial workspaceRoot:', workspaceRoot || 'None (will be set per-file)');
    devServerManager = new devServerManager_1.DevServerManager();
    previewGenerator = new previewGenerator_1.PreviewGenerator(workspaceRoot);
    browserIntegration = new browserIntegration_1.BrowserIntegration();
    const disposable = vscode.commands.registerCommand('livenow.preview', async (uri) => {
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
                previewGenerator = new previewGenerator_1.PreviewGenerator(fileWorkspaceRoot);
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
        }
        catch (error) {
            console.error('LiveNow preview error:', error);
            vscode.window.showErrorMessage(`LiveNow error: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    });
    // Register cleanup command
    const cleanupCommand = vscode.commands.registerCommand('livenow.cleanup', async () => {
        try {
            await previewGenerator.cleanupPreviewFiles();
            vscode.window.showInformationMessage('LiveNow preview files cleaned up');
        }
        catch (error) {
            console.error('Cleanup error:', error);
            vscode.window.showErrorMessage('Failed to cleanup preview files');
        }
    });
    context.subscriptions.push(disposable);
    context.subscriptions.push(cleanupCommand);
}
exports.activate = activate;
function deactivate() {
    console.log('LiveNow extension deactivated');
    // Clean up built-in server if running
    if (devServerManager) {
        devServerManager.stopBuiltInServer();
    }
}
exports.deactivate = deactivate;
//# sourceMappingURL=extension.js.map