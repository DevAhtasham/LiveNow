import * as vscode from 'vscode';
import * as fs from 'fs-extra';
import * as path from 'path';

export class PreviewGenerator {
    async generatePreview(filePath: string, fileName: string, serverUrl: string): Promise<string | null> {
        try {
            const fileExtension = path.extname(fileName).toLowerCase();
            const isComponent = await this.isComponentFile(filePath);
            
            if (isComponent) {
                return await this.generateComponentPreview(filePath, fileName, serverUrl, fileExtension);
            } else {
                return await this.generatePagePreview(filePath, fileName, serverUrl, fileExtension);
            }
        } catch (error) {
            console.error('Error generating preview:', error);
            return null;
        }
    }

    private async isComponentFile(filePath: string): Promise<boolean> {
        try {
            const content = await fs.readFile(filePath, 'utf-8');
            const fileName = path.basename(filePath, path.extname(filePath));
            
            // Simple heuristics to determine if it's a component
            const componentIndicators = [
                /export\s+(default\s+)?function\s+\w+\s*\(/, // Function component
                /export\s+(default\s+)?class\s+\w+\s+extends/, // Class component
                /export\s+default\s+\w+/, // Export default
                /const\s+\w+\s*=\s*\(/, // Arrow function component
                /Vue\.component/, // Vue component
                /defineComponent/, // Vue 3 composition API
                /React\.(FC|Component)/, // React component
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
        } catch (error) {
            console.error('Error determining file type:', error);
            return true; // Default to component if unsure
        }
    }

    private async generateComponentPreview(filePath: string, fileName: string, serverUrl: string, fileExtension: string): Promise<string | null> {
        const relativePath = path.relative(path.dirname(filePath), filePath);
        const importPath = this.getImportPath(relativePath, fileExtension);
        
        let previewHtml: string | null = '';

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

    private async generatePagePreview(filePath: string, fileName: string, serverUrl: string, fileExtension: string): Promise<string | null> {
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

    private generateReactComponentPreview(importPath: string, fileName: string): string {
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

    private generateVueComponentPreview(importPath: string, fileName: string): string {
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

    private generateSvelteComponentPreview(importPath: string, fileName: string): string {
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

    private async generateHtmlComponentPreview(filePath: string): Promise<string | null> {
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
        } catch (error) {
            console.error('Error reading HTML file:', error);
            return null;
        }
    }

    private getImportPath(relativePath: string, fileExtension: string): string {
        // Convert file path to import path
        return relativePath.replace(/\\/g, '/').replace(fileExtension, '');
    }

    private getComponentName(fileName: string): string {
        // Remove extension and convert to PascalCase
        const nameWithoutExt = fileName.replace(/\.[^/.]+$/, '');
        return nameWithoutExt
            .split(/[-_]/)
            .map(part => part.charAt(0).toUpperCase() + part.slice(1))
            .join('');
    }
}
