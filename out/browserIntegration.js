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
exports.BrowserIntegration = void 0;
const vscode = __importStar(require("vscode"));
class BrowserIntegration {
    async openPreview(url) {
        try {
            // Open URL in default system browser
            const success = await vscode.env.openExternal(vscode.Uri.parse(url));
            if (!success) {
                // Fallback to alternative method
                return await this.openBrowserFallback(url);
            }
            return true;
        }
        catch (error) {
            console.error('Error opening browser:', error);
            return await this.openBrowserFallback(url);
        }
    }
    async openBrowserFallback(url) {
        try {
            // Use Node.js child_process to open browser as fallback
            const { spawn } = require('child_process');
            let command;
            let args;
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
                child.on('close', (code) => resolve(code === 0));
                // Timeout after 5 seconds
                setTimeout(() => resolve(false), 5000);
            });
        }
        catch (error) {
            console.error('Fallback browser open failed:', error);
            return false;
        }
    }
}
exports.BrowserIntegration = BrowserIntegration;
//# sourceMappingURL=browserIntegration.js.map