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
exports.PreviewGenerator = void 0;
const fs = __importStar(require("fs-extra"));
const path = __importStar(require("path"));
class PreviewGenerator {
    async generatePreview(filePath, fileName, serverUrl) {
        try {
            const fileExtension = path.extname(fileName).toLowerCase();
            const isComponent = await this.isComponentFile(filePath);
            if (isComponent) {
                return await this.generateComponentPreview(filePath, fileName, serverUrl, fileExtension);
            }
            else {
                return await this.generatePagePreview(filePath, fileName, serverUrl, fileExtension);
            }
        }
        catch (error) {
            console.error('Error generating preview:', error);
            return null;
        }
    }
    async isComponentFile(filePath) {
        try {
            const content = await fs.readFile(filePath, 'utf-8');
            const fileName = path.basename(filePath, path.extname(filePath));
            // Simple heuristics to determine if it's a component
            const componentIndicators = [
                /export\s+(default\s+)?function\s+\w+\s*\(/,
                /export\s+(default\s+)?class\s+\w+\s+extends/,
                /export\s+default\s+\w+/,
                /const\s+\w+\s*=\s*\(/,
                /Vue\.component/,
                /defineComponent/,
                /React\.(FC|Component)/,
                /svelte/, // Svelte component
            ];
            // Check if filename suggests it's a page
            const pageIndicators = [
                /page/i,
                /index/i,
                /app/i,
                /layout/i,
                /route/i,
            ];
            const isPageName = pageIndicators.some(pattern => pattern.test(fileName));
            if (isPageName) {
                return false;
            }
            // Check content for component patterns
            const hasComponentPattern = componentIndicators.some(pattern => pattern.test(content));
            // Additional checks for component vs page
            const hasRouting = content.includes('router') || content.includes('Route') || content.includes('useRouter');
            const hasMultipleExports = (content.match(/export\s+/g) || []).length > 2;
            return hasComponentPattern && !hasRouting && !hasMultipleExports;
        }
        catch (error) {
            console.error('Error determining file type:', error);
            return true; // Default to component if unsure
        }
    }
    async generateComponentPreview(filePath, fileName, serverUrl, fileExtension) {
        const relativePath = path.relative(path.dirname(filePath), filePath);
        const importPath = this.getImportPath(relativePath, fileExtension);
        let previewHtml = '';
        switch (fileExtension) {
            case '.tsx':
            case '.jsx':
            case '.ts':
            case '.js':
                previewHtml = this.generateReactComponentPreview(importPath, fileName);
                break;
            case '.vue':
                previewHtml = this.generateVueComponentPreview(importPath, fileName);
                break;
            case '.svelte':
                previewHtml = this.generateSvelteComponentPreview(importPath, fileName);
                break;
            case '.html':
                previewHtml = await this.generateHtmlComponentPreview(filePath);
                break;
            default:
                return null;
        }
        if (!previewHtml) {
            return null;
        }
        return `${serverUrl}/livenow-preview-${fileName.replace(/\.[^/.]+$/, '')}.html`;
    }
    async generatePagePreview(filePath, fileName, serverUrl, fileExtension) {
        // For pages, we'll try to map to the actual route
        const relativePath = path.relative(path.dirname(filePath), filePath);
        // Remove file extension and convert to URL path
        let routePath = relativePath.replace(/\.[^/.]+$/, '');
        // Handle index files
        if (routePath.endsWith('index')) {
            routePath = routePath.replace(/\/index$/, '');
        }
        // Convert to URL format
        routePath = routePath.replace(/\\/g, '/').replace(/^src\//, '');
        return `${serverUrl}/${routePath}`;
    }
    generateReactComponentPreview(importPath, fileName) {
        const componentName = this.getComponentName(fileName);
        return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>LiveNow Preview - ${componentName}</title>
    <script crossorigin src="https://unpkg.com/react@18/umd/react.development.js"></script>
    <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.development.js"></script>
    <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
    <style>
        body {
            margin: 0;
            padding: 20px;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
            background: #f5f5f5;
        }
        .preview-container {
            background: white;
            border-radius: 8px;
            padding: 20px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.1);
            min-height: 200px;
        }
    </style>
</head>
<body>
    <div id="root">
        <div class="preview-container">
            <p>Loading component preview...</p>
        </div>
    </div>

    <script type="text/babel">
        const { useState, useEffect } = React;
        
        // Component loading simulation
        function PreviewWrapper() {
            const [Component, setComponent] = useState(null);
            const [error, setError] = useState(null);
            
            useEffect(() => {
                // In a real implementation, this would load the actual component
                // For now, we'll show a placeholder
                setComponent(() => () => (
                    <div style={{ 
                        padding: '20px', 
                        border: '2px dashed #ccc', 
                        borderRadius: '8px',
                        textAlign: 'center',
                        color: '#666'
                    }}>
                        <h3>${componentName} Component</h3>
                        <p>Component preview would be rendered here</p>
                        <small>File: ${importPath}</small>
                    </div>
                ));
            }, []);

            if (error) {
                return <div style={{ color: 'red' }}>Error loading component: {error.message}</div>;
            }

            if (!Component) {
                return <div>Loading component...</div>;
            }

            return <Component />;
        }

        ReactDOM.render(<PreviewWrapper />, document.getElementById('root'));
    </script>
</body>
</html>`;
    }
    generateVueComponentPreview(importPath, fileName) {
        const componentName = this.getComponentName(fileName);
        return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>LiveNow Preview - ${componentName}</title>
    <script src="https://unpkg.com/vue@3/dist/vue.global.js"></script>
    <style>
        body {
            margin: 0;
            padding: 20px;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
            background: #f5f5f5;
        }
        .preview-container {
            background: white;
            border-radius: 8px;
            padding: 20px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.1);
            min-height: 200px;
        }
    </style>
</head>
<body>
    <div id="app">
        <div class="preview-container">
            <h3>{{ componentName }} Component</h3>
            <p>Vue component preview would be rendered here</p>
            <small>File: {{ importPath }}</small>
        </div>
    </div>

    <script>
        const { createApp } = Vue;
        
        createApp({
            data() {
                return {
                    componentName: '${componentName}',
                    importPath: '${importPath}'
                };
            }
        }).mount('#app');
    </script>
</body>
</html>`;
    }
    generateSvelteComponentPreview(importPath, fileName) {
        const componentName = this.getComponentName(fileName);
        return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>LiveNow Preview - ${componentName}</title>
    <style>
        body {
            margin: 0;
            padding: 20px;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
            background: #f5f5f5;
        }
        .preview-container {
            background: white;
            border-radius: 8px;
            padding: 20px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.1);
            min-height: 200px;
        }
    </style>
</head>
<body>
    <div class="preview-container">
        <h3>${componentName} Component</h3>
        <p>Svelte component preview would be rendered here</p>
        <small>File: ${importPath}</small>
    </div>
</body>
</html>`;
    }
    async generateHtmlComponentPreview(filePath) {
        try {
            const content = await fs.readFile(filePath, 'utf-8');
            // Extract body content if it's a full HTML document
            const bodyMatch = content.match(/<body[^>]*>([\s\S]*?)<\/body>/i);
            const bodyContent = bodyMatch ? bodyMatch[1] : content;
            return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>LiveNow Preview - HTML Component</title>
    <style>
        body {
            margin: 0;
            padding: 20px;
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
            background: #f5f5f5;
        }
        .preview-container {
            background: white;
            border-radius: 8px;
            padding: 20px;
            box-shadow: 0 2px 8px rgba(0,0,0,0.1);
            min-height: 200px;
        }
    </style>
</head>
<body>
    <div class="preview-container">
        ${bodyContent}
    </div>
</body>
</html>`;
        }
        catch (error) {
            console.error('Error reading HTML file:', error);
            return null;
        }
    }
    getImportPath(relativePath, fileExtension) {
        // Convert file path to import path
        return relativePath.replace(/\\/g, '/').replace(fileExtension, '');
    }
    getComponentName(fileName) {
        // Remove extension and convert to PascalCase
        const nameWithoutExt = fileName.replace(/\.[^/.]+$/, '');
        return nameWithoutExt
            .split(/[-_]/)
            .map(part => part.charAt(0).toUpperCase() + part.slice(1))
            .join('');
    }
}
exports.PreviewGenerator = PreviewGenerator;
//# sourceMappingURL=previewGenerator.js.map