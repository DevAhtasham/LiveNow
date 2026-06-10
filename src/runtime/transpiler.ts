import { MappedImport } from '../parsers/importMapper';
import { ParsedComponent } from '../parsers/componentParser';

export interface TranspilationResult {
    code: string;
    sourceMap?: string;
    errors: string[];
    warnings: string[];
}

export class RuntimeTranspiler {
    private readonly babelConfig: any;

    constructor() {
        this.babelConfig = this.createBabelConfig();
    }

    async transpileComponent(
        component: ParsedComponent,
        mappedImports: MappedImport[]
    ): Promise<TranspilationResult> {
        try {
            const transformedContent = this.transformImports(component.content, mappedImports);
            const transpiledCode = await this.transpileWithBabel(transformedContent);
            
            return {
                code: transpiledCode,
                errors: [],
                warnings: []
            };
        } catch (error) {
            // Return a simple fallback component
            const fallbackCode = `
                const ${component.name} = () => React.createElement('div', {
                    style: {
                        padding: '20px',
                        border: '2px dashed #ccc',
                        borderRadius: '8px',
                        textAlign: 'center',
                        color: '#666'
                    }
                }, React.createElement('h3', {}, '${component.name} Component'), 
                React.createElement('p', {}, 'Component could not be rendered due to transpilation error'),
                React.createElement('small', {}, 'Error: ${error instanceof Error ? error.message : 'Unknown error'}'));
            `;
            
            return {
                code: fallbackCode,
                errors: [error instanceof Error ? error.message : 'Unknown transpilation error'],
                warnings: []
            };
        }
    }

    private createBabelConfig(): any {
        return {
            presets: [
                ['@babel/preset-env', {
                    targets: {
                        browsers: ['last 2 versions']
                    },
                    modules: false
                }],
                ['@babel/preset-react', {
                    runtime: 'automatic',
                    development: true,
                    importSource: 'react'
                }],
                ['@babel/preset-typescript', {
                    isTSX: true,
                    allExtensions: true
                }]
            ],
            plugins: [
                '@babel/plugin-transform-runtime',
                '@babel/plugin-proposal-class-properties',
                '@babel/plugin-proposal-optional-chaining',
                '@babel/plugin-proposal-nullish-coalescing-operator'
            ]
        };
    }

    private async transpileWithBabel(code: string): Promise<string> {
        // For the browser environment, we'll use Babel standalone
        // This is a simplified version - in production, you'd want to use the actual Babel API
        
        // Basic TypeScript to JavaScript transformation
        let transpiledCode = this.transformTypeScript(code);
        
        // JSX transformation
        transpiledCode = this.transformJSX(transpiledCode);
        
        // Module transformation
        transpiledCode = this.transformModules(transpiledCode);
        
        return transpiledCode;
    }

    private transformTypeScript(code: string): string {
        let transformed = code;
        
        // Remove type annotations
        transformed = transformed.replace(/:\s*[^=;{}()]+(?=\s*[=;{}()])/g, '');
        
        // Remove interface declarations
        transformed = transformed.replace(/interface\s+\w+\s*{[^}]*}/g, '');
        
        // Remove type declarations
        transformed = transformed.replace(/type\s+\w+\s*=\s*{[^}]*}/g, '');
        
        // Remove type imports
        transformed = transformed.replace(/import\s+type\s+[^;]+;/g, '');
        
        return transformed;
    }

    private transformJSX(code: string): string {
        let transformed = code;
        
        // Transform JSX to React.createElement calls
        // This is a simplified transformation
        const jsxRegex = /<(\w+)([^>]*?)>(.*?)<\/\1>/gs;
        
        transformed = transformed.replace(jsxRegex, (match, tagName, props, children) => {
            const propsObj = this.parseJSXProps(props);
            const childrenArray = this.parseJSXChildren(children);
            
            return `React.createElement('${tagName}', ${propsObj}, ${childrenArray})`;
        });
        
        // Handle self-closing tags
        const selfClosingRegex = /<(\w+)([^>]*?)\/>/g;
        
        transformed = transformed.replace(selfClosingRegex, (match, tagName, props) => {
            const propsObj = this.parseJSXProps(props);
            return `React.createElement('${tagName}', ${propsObj})`;
        });
        
        return transformed;
    }

    private parseJSXProps(propsString: string): string {
        if (!propsString.trim()) {
            return '{}';
        }
        
        const props: Record<string, any> = {};
        const propRegex = /(\w+)=\{([^}]+)\}|(\w+)=["']([^"']+)["']/g;
        
        let match;
        while ((match = propRegex.exec(propsString)) !== null) {
            if (match[1]) {
                // Expression prop
                props[match[1]] = match[2];
            } else if (match[3]) {
                // String prop
                props[match[3]] = `'${match[4]}'`;
            }
        }
        
        return JSON.stringify(props);
    }

    private parseJSXChildren(children: string): string {
        if (!children.trim()) {
            return 'null';
        }
        
        // For simplicity, treat children as a string
        // In a real implementation, you'd recursively parse nested JSX
        return `'${children.replace(/'/g, "\\'")}'`;
    }

    private transformModules(code: string): string {
        let transformed = code;
        
        // Preserve React imports - don't transform them
        const reactImportRegex = /import\s+(?:\{([^}]+)\}\s+from\s+)?['"]react['"]/g;
        transformed = transformed.replace(reactImportRegex, (match) => match);
        
        // Transform other ES6 imports to CommonJS (simplified)
        transformed = transformed.replace(
            /import\s+([^{}]+)\s+from\s+['"]([^'"]+)['"]/g,
            (match, imports, source) => {
                if (source === 'react') return match; // Preserve React imports
                return `const ${imports} = require("${source}")`;
            }
        );
        
        transformed = transformed.replace(
            /import\s*\{([^}]+)\}\s+from\s+['"]([^'"]+)['"]/g,
            (match, imports, source) => {
                if (source === 'react') return match; // Preserve React imports
                const importNames = imports.split(',').map((imp: string) => imp.trim());
                const requires = importNames.map((name: string) => `const ${name} = require("${source}").${name}`).join('; ');
                return requires;
            }
        );
        
        // Transform default exports
        transformed = transformed.replace(
            /export\s+default\s+/g,
            'module.exports = '
        );
        
        // Transform named exports
        transformed = transformed.replace(
            /export\s+(const|let|var|function)\s+(\w+)/g,
            '$1 $2; module.exports.$2 = $2'
        );
        
        return transformed;
    }

    private transformImports(content: string, mappedImports: MappedImport[]): string {
        let transformed = content;
        
        // Replace imports with mapped versions
        mappedImports.forEach(imp => {
            const originalImportRegex = new RegExp(
                `import\\s+(?:type\\s+)?(?:[^\\s]+\\s+from\\s+)?['"]${this.escapeRegExp(imp.original)}['"]`,
                'g'
            );
            
            if (imp.type === 'mock') {
                // Replace mock imports with inline mock code
                transformed = transformed.replace(originalImportRegex, this.generateMockImport(imp));
            } else {
                transformed = transformed.replace(originalImportRegex, `import ${imp.importName} from '${imp.mapped}'`);
            }
        });
        
        return transformed;
    }

    private generateMockImport(imp: MappedImport): string {
        // Generate inline mock code for the import
        const mockNames = imp.importName.split(',').map(name => name.trim());
        const mockCode = mockNames.map(name => {
            if (name.includes('{')) {
                // Named imports
                const namedImports = name.replace(/[{}]/g, '').split(',').map(n => n.trim());
                return namedImports.map(n => `const ${n} = () => 'Mock${n}';`).join('\n');
            } else {
                // Default import
                return `const ${name} = () => 'Mock${name}';`;
            }
        }).join('\n');
        
        return mockCode;
    }

    private escapeRegExp(string: string): string {
        return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }

    generateImportMap(mappedImports: MappedImport[]): string {
        const importMap: Record<string, any> = {
            imports: {
                'react': 'https://unpkg.com/react@18/umd/react.development.js',
                'react-dom': 'https://unpkg.com/react-dom@18/umd/react-dom.development.js',
                'react/jsx-runtime': 'https://unpkg.com/react@18/umd/react-jsx-runtime.development.js'
            }
        };

        // Add external dependencies to import map
        mappedImports.forEach(imp => {
            if (imp.type === 'external' && imp.mapped.startsWith('http')) {
                importMap.imports[imp.original] = imp.mapped;
            }
        });

        return JSON.stringify(importMap, null, 2);
    }
}
