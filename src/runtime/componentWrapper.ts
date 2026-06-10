import { ParsedComponent } from '../parsers/componentParser';
import { ResolvedDependency } from '../parsers/dependencyResolver';
import { MappedImport } from '../parsers/importMapper';

export interface ComponentWrapperConfig {
    includeProviders?: boolean;
    mockApiCalls?: boolean;
    includeStyles?: boolean;
    theme?: 'light' | 'dark' | 'auto';
}

export class ComponentWrapper {
    private readonly config: ComponentWrapperConfig;

    constructor(config: ComponentWrapperConfig = {}) {
        this.config = {
            includeProviders: true,
            mockApiCalls: true,
            includeStyles: true,
            theme: 'light',
            ...config
        };
    }

    wrapComponent(
        component: ParsedComponent,
        transpiledCode: string,
        mappedImports: MappedImport[],
        resolvedDependencies: ResolvedDependency[]
    ): string {
        const mockCode = this.generateMockCode(mappedImports, resolvedDependencies);
        const providerCode = this.generateProviderCode(component);
        const styleCode = this.generateStyleCode();
        const componentCode = this.generateComponentCode(component, transpiledCode);

        return `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>LiveNow Preview - ${component.name}</title>
    <script crossorigin src="https://unpkg.com/react@18/umd/react.development.js"></script>
    <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.development.js"></script>
    <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
    ${styleCode}
</head>
<body>
    <div id="root">
        <div class="preview-loading">
            <div class="loading-spinner"></div>
            <p>Loading ${component.name} component...</p>
        </div>
    </div>

    <script type="text/babel">
        // Mock implementations
        ${mockCode}
        
        // Provider wrappers
        ${providerCode}
        
        // Component code
        ${componentCode}
        
        // Error boundary component
        function ErrorBoundary({ children }) {
            const [hasError, setHasError] = React.useState(false);
            const [error, setError] = React.useState(null);
            
            React.useEffect(() => {
                const handleError = (error, errorInfo) => {
                    setHasError(true);
                    setError(error);
                    console.error('Component Error:', error, errorInfo);
                };
                
                // Try to test component
                try {
                    const TestComponent = ${component.name};
                    if (typeof TestComponent !== 'function') {
                        handleError(new Error('Component is not a valid React component'), {});
                    }
                } catch (err) {
                    handleError(err, {});
                }
            }, []);
            
            if (hasError) {
                return (
                    <div className="error-container">
                        <h3>Component Error</h3>
                        <p>{error?.message || 'Unknown error'}</p>
                        <details>
                            <summary>Component Code</summary>
                            <pre>{\`${transpiledCode}\`}</pre>
                        </details>
                    </div>
                );
            }
            
            return children;
        }
        
        // Preview wrapper
        function PreviewWrapper() {
            const [props, setProps] = React.useState(this.getDefaultProps(${component.name}));
            
            const Component = ${component.name};
            
            return (
                <ErrorBoundary>
                    <div className="preview-container">
                        <div className="preview-header">
                            <h2>${component.name} Component Preview</h2>
                            <div className="preview-controls">
                                <button onClick={() => setProps(this.getDefaultProps(${component.name}))}>
                                    Reset Props
                                </button>
                                <details>
                                    <summary>Edit Props</summary>
                                    <textarea 
                                        value={JSON.stringify(props, null, 2)}
                                        onChange={(e) => {
                                            try {
                                                const newProps = JSON.parse(e.target.value);
                                                setProps(newProps);
                                            } catch (err) {
                                                // Invalid JSON, ignore
                                            }
                                        }}
                                        rows={10}
                                        cols={50}
                                    />
                                </details>
                            </div>
                        </div>
                        
                        <div className="preview-content">
                            <Component {...props} />
                        </div>
                        
                        <div className="preview-info">
                            <h4>Component Information</h4>
                            <p><strong>Name:</strong> ${component.name}</p>
                            <p><strong>Hooks:</strong> ${component.hooks.join(', ') || 'None'}</p>
                            <p><strong>Dependencies:</strong> ${component.dependencies.join(', ') || 'None'}</p>
                            ${component.props ? `
                            <p><strong>Props:</strong></p>
                            <ul>
                                ${component.props.properties.map(prop => 
                                    `<li><code>${prop.name}</code>: ${prop.type}${prop.optional ? ' (optional)' : ''}</li>`
                                ).join('')}
                            </ul>
                            ` : ''}
                        </div>
                    </div>
                </ErrorBoundary>
            );
        }
        
        // Helper function to get default props
        PreviewWrapper.prototype.getDefaultProps = function(componentName) {
            ${this.generateDefaultProps(component)}
        };
        
        // Render the preview
        ReactDOM.render(<PreviewWrapper />, document.getElementById('root'));
    </script>
</body>
</html>`;
    }

    private generateMockCode(mappedImports: MappedImport[], resolvedDependencies: ResolvedDependency[]): string {
        let mockCode = '';
        
        // Generate mocks for external dependencies
        mappedImports.forEach(imp => {
            if (imp.type === 'mock') {
                mockCode += this.generateMockForImport(imp);
            }
        });
        
        // Generate mocks for resolved dependencies
        resolvedDependencies.forEach(dep => {
            if (dep.type === 'mock') {
                mockCode += this.generateMockForDependency(dep);
            }
        });
        
        return mockCode;
    }

    private generateMockForImport(imp: MappedImport): string {
        const mockNames = imp.importName.split(',').map(name => name.trim());
        
        return mockNames.map(name => {
            if (name.includes('{')) {
                // Named imports
                const namedImports = name.replace(/[{}]/g, '').split(',').map(n => n.trim());
                return namedImports.map(n => `const ${n} = () => 'Mock${n}';`).join('\n');
            } else {
                // Default import
                return `const ${name} = () => 'Mock${name}';`;
            }
        }).join('\n');
    }

    private generateMockForDependency(dep: ResolvedDependency): string {
        if (!dep.mockData) return '';
        
        if (typeof dep.mockData === 'function') {
            return `// Mock for ${dep.source}\nconst mock_${dep.source.replace(/[^a-zA-Z0-9]/g, '_')} = ${dep.mockData.toString()};\n`;
        } else {
            return `// Mock for ${dep.source}\nconst mock_${dep.source.replace(/[^a-zA-Z0-9]/g, '_')} = ${JSON.stringify(dep.mockData)};\n`;
        }
    }

    private generateProviderCode(component: ParsedComponent): string {
        let providerCode = '';
        
        // Add common providers if the component uses related hooks
        if (component.hooks.includes('useContext') || component.dependencies.some(dep => dep.includes('context'))) {
            providerCode += `
                // Mock context providers
                const MockContext = React.createContext({});
                const MockProvider = ({ children }) => (
                    <MockContext.Provider value={{}}>
                        {children}
                    </MockContext.Provider>
                );
            `;
        }
        
        // Add router provider if navigation hooks are used
        if (component.dependencies.some(dep => dep.includes('next/navigation') || dep.includes('react-router'))) {
            providerCode += `
                // Mock router provider
                const MockRouter = ({ children }) => (
                    <div>{children}</div>
                );
            `;
        }
        
        return providerCode;
    }

    private generateStyleCode(): string {
        return `
        <style>
            body {
                margin: 0;
                padding: 20px;
                font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'Roboto', sans-serif;
                background: #f8fafc;
                color: #1e293b;
            }
            
            .preview-loading {
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                height: 200px;
                color: #64748b;
            }
            
            .loading-spinner {
                width: 40px;
                height: 40px;
                border: 4px solid #e2e8f0;
                border-top: 4px solid #3b82f6;
                border-radius: 50%;
                animation: spin 1s linear infinite;
                margin-bottom: 16px;
            }
            
            @keyframes spin {
                0% { transform: rotate(0deg); }
                100% { transform: rotate(360deg); }
            }
            
            .preview-container {
                background: white;
                border-radius: 12px;
                box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.1);
                overflow: hidden;
                margin: 20px 0;
            }
            
            .preview-header {
                background: #f8fafc;
                padding: 20px;
                border-bottom: 1px solid #e2e8f0;
            }
            
            .preview-header h2 {
                margin: 0 0 16px 0;
                font-size: 1.5rem;
                font-weight: 600;
                color: #1e293b;
            }
            
            .preview-controls {
                display: flex;
                gap: 12px;
                align-items: center;
            }
            
            .preview-controls button {
                background: #3b82f6;
                color: white;
                border: none;
                padding: 8px 16px;
                border-radius: 6px;
                cursor: pointer;
                font-size: 14px;
            }
            
            .preview-controls button:hover {
                background: #2563eb;
            }
            
            .preview-controls details {
                summary {
                    cursor: pointer;
                    color: #3b82f6;
                    font-size: 14px;
                }
                
                textarea {
                    margin-top: 8px;
                    font-family: 'Monaco', 'Menlo', monospace;
                    font-size: 12px;
                    border: 1px solid #e2e8f0;
                    border-radius: 4px;
                    padding: 8px;
                }
            }
            
            .preview-content {
                padding: 20px;
                min-height: 200px;
            }
            
            .preview-info {
                background: #f1f5f9;
                padding: 20px;
                border-top: 1px solid #e2e8f0;
            }
            
            .preview-info h4 {
                margin: 0 0 12px 0;
                font-size: 1rem;
                font-weight: 600;
                color: #1e293b;
            }
            
            .preview-info p {
                margin: 8px 0;
                font-size: 14px;
                color: #64748b;
            }
            
            .preview-info ul {
                margin: 8px 0;
                padding-left: 20px;
            }
            
            .preview-info li {
                font-size: 14px;
                color: #64748b;
                margin: 4px 0;
            }
            
            .preview-info code {
                background: #e2e8f0;
                padding: 2px 4px;
                border-radius: 2px;
                font-family: 'Monaco', 'Menlo', monospace;
                font-size: 12px;
            }
            
            .error-container {
                background: #fef2f2;
                border: 1px solid #fecaca;
                border-radius: 8px;
                padding: 20px;
                margin: 20px 0;
            }
            
            .error-container h3 {
                color: #dc2626;
                margin: 0 0 12px 0;
            }
            
            .error-container p {
                color: #7f1d1d;
                margin: 8px 0;
            }
            
            .error-container details {
                margin-top: 16px;
            }
            
            .error-container summary {
                cursor: pointer;
                color: #dc2626;
                font-weight: 500;
            }
            
            .error-container pre {
                background: #1e293b;
                color: #e2e8f0;
                padding: 16px;
                border-radius: 4px;
                overflow-x: auto;
                font-family: 'Monaco', 'Menlo', monospace;
                font-size: 12px;
                line-height: 1.5;
            }
        </style>`;
    }

    private generateComponentCode(component: ParsedComponent, transpiledCode: string): string {
        // Generate component code without wrapping in try-catch to avoid import issues
        return transpiledCode;
    }

    private generateDefaultProps(component: ParsedComponent): string {
        if (!component.props || component.props.properties.length === 0) {
            return '{}';
        }
        
        const defaultProps: Record<string, any> = {};
        
        component.props.properties.forEach(prop => {
            if (prop.defaultValue) {
                // Try to parse the default value
                try {
                    defaultProps[prop.name] = eval(prop.defaultValue);
                } catch {
                    defaultProps[prop.name] = prop.defaultValue;
                }
            } else {
                // Generate reasonable default values based on type
                const type = prop.type.toLowerCase();
                if (type.includes('string')) {
                    defaultProps[prop.name] = 'Example text';
                } else if (type.includes('number')) {
                    defaultProps[prop.name] = 42;
                } else if (type.includes('boolean')) {
                    defaultProps[prop.name] = false;
                } else if (type.includes('array')) {
                    defaultProps[prop.name] = [];
                } else if (type.includes('object')) {
                    defaultProps[prop.name] = {};
                } else {
                    defaultProps[prop.name] = null;
                }
            }
        });
        
        return JSON.stringify(defaultProps);
    }
}
