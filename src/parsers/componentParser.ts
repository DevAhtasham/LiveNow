import * as fs from 'fs-extra';
import * as path from 'path';

export interface ParsedComponent {
    name: string;
    content: string;
    imports: ImportStatement[];
    exports: ExportStatement[];
    props?: PropInterface;
    hooks: string[];
    dependencies: string[];
    isDefaultExport: boolean;
}

export interface ImportStatement {
    type: 'local' | 'external' | 'react';
    source: string;
    imports: string[];
    isDefault: boolean;
    isTypeOnly: boolean;
}

export interface ExportStatement {
    type: 'default' | 'named';
    name: string;
    isType: boolean;
}

export interface PropInterface {
    name: string;
    properties: PropProperty[];
}

export interface PropProperty {
    name: string;
    type: string;
    optional: boolean;
    defaultValue?: string;
}

export class ComponentParser {
    async parseComponent(filePath: string): Promise<ParsedComponent | null> {
        try {
            const content = await fs.readFile(filePath, 'utf-8');
            const fileName = path.basename(filePath, path.extname(filePath));
            
            return this.parseContent(content, fileName);
        } catch (error) {
            console.error('Error parsing component:', error);
            return null;
        }
    }

    private parseContent(content: string, fileName: string): ParsedComponent {
        const imports = this.extractImports(content);
        const exports = this.extractExports(content);
        const hooks = this.extractHooks(content);
        const props = this.extractProps(content);
        const dependencies = this.extractDependencies(content, imports);
        
        const defaultExport = exports.find(exp => exp.type === 'default');
        const componentName = this.getComponentName(fileName, content, defaultExport);

        return {
            name: componentName,
            content,
            imports,
            exports,
            props,
            hooks,
            dependencies,
            isDefaultExport: !!defaultExport
        };
    }

    private extractImports(content: string): ImportStatement[] {
        const imports: ImportStatement[] = [];
        
        // Match import statements
        const importRegex = /import\s+(type\s+)?(?:(?:(\w+|\{[^}]+\})\s+from\s+)?|(?:(\w+)\s+as\s+(\w+)\s+from\s+))?['"]([^'"]+)['"]/g;
        
        let match;
        while ((match = importRegex.exec(content)) !== null) {
            const isTypeOnly = !!match[1];
            const namedImports = match[2];
            const defaultImport = match[3];
            const namespaceImport = match[4];
            const source = match[5];
            
            const importNames: string[] = [];
            let isDefault = false;
            
            if (defaultImport || namespaceImport) {
                importNames.push(defaultImport || namespaceImport);
                isDefault = true;
            }
            
            if (namedImports) {
                const named = namedImports.replace(/[{}]/g, '').split(',').map(n => n.trim());
                importNames.push(...named.filter(n => n));
            }
            
            const type = this.getImportType(source);
            
            imports.push({
                type,
                source,
                imports: importNames,
                isDefault,
                isTypeOnly
            });
        }
        
        return imports;
    }

    private extractExports(content: string): ExportStatement[] {
        const exports: ExportStatement[] = [];
        
        // Match export statements
        const exportRegex = /export\s+(type\s+)?(?:(default)\s+)?(?:function|const|let|var|class)\s+(\w+)/g;
        
        let match;
        while ((match = exportRegex.exec(content)) !== null) {
            const isType = !!match[1];
            const isDefault = !!match[2];
            const name = match[3];
            
            exports.push({
                type: isDefault ? 'default' : 'named',
                name,
                isType
            });
        }
        
        // Match export default for arrow functions
        const arrowExportRegex = /export\s+default\s+(?:const|let|var)?\s*(\w+)\s*=\s*\(/g;
        while ((match = arrowExportRegex.exec(content)) !== null) {
            const name = match[1];
            exports.push({
                type: 'default',
                name,
                isType: false
            });
        }
        
        return exports;
    }

    private extractHooks(content: string): string[] {
        const hooks: string[] = [];
        const hookRegex = /(?:use|useState|useEffect|useContext|useReducer|useCallback|useMemo|useRef|useImperativeHandle|useLayoutEffect|useDebugValue)\w*/g;
        
        let match;
        while ((match = hookRegex.exec(content)) !== null) {
            const hook = match[0];
            if (hook.startsWith('use') && !hooks.includes(hook)) {
                hooks.push(hook);
            }
        }
        
        return hooks;
    }

    private extractProps(content: string): PropInterface | undefined {
        // Look for interface definitions
        const interfaceRegex = /interface\s+(\w+Props)\s*{([^}]+)}/g;
        const typeRegex = /type\s+(\w+Props)\s*=\s*{([^}]+)}/g;
        
        let match;
        while ((match = interfaceRegex.exec(content)) !== null) {
            return {
                name: match[1],
                properties: this.parseProperties(match[2])
            };
        }
        
        while ((match = typeRegex.exec(content)) !== null) {
            return {
                name: match[1],
                properties: this.parseProperties(match[2])
            };
        }
        
        return undefined;
    }

    private parseProperties(propertiesStr: string): PropProperty[] {
        const properties: PropProperty[] = [];
        const propRegex = /(\w+)(\?)?:\s*([^;]+);?/g;
        
        let match;
        while ((match = propRegex.exec(propertiesStr)) !== null) {
            const name = match[1];
            const optional = !!match[2];
            const type = match[3].trim();
            
            // Check for default value
            const defaultValueMatch = type.match(/^(.+?)\s*=\s*(.+)$/);
            const cleanType = defaultValueMatch ? defaultValueMatch[1].trim() : type;
            const defaultValue = defaultValueMatch ? defaultValueMatch[2].trim() : undefined;
            
            properties.push({
                name,
                optional,
                type: cleanType,
                defaultValue
            });
        }
        
        return properties;
    }

    private extractDependencies(content: string, imports: ImportStatement[]): string[] {
        const dependencies: string[] = [];
        
        // Add external dependencies from imports
        imports.forEach(imp => {
            if (imp.type === 'external') {
                dependencies.push(imp.source);
            }
        });
        
        // Look for require calls
        const requireRegex = /require\(['"]([^'"]+)['"]\)/g;
        let match;
        while ((match = requireRegex.exec(content)) !== null) {
            dependencies.push(match[1]);
        }
        
        return [...new Set(dependencies)];
    }

    private getImportType(source: string): ImportStatement['type'] {
        if (source.startsWith('react') || source.startsWith('@react')) {
            return 'react';
        } else if (source.startsWith('.') || source.startsWith('/')) {
            return 'local';
        } else {
            return 'external';
        }
    }

    private getComponentName(fileName: string, content: string, defaultExport?: ExportStatement): string {
        // If there's a default export with a name, use that
        if (defaultExport && defaultExport.name !== 'default') {
            return defaultExport.name;
        }
        
        // Try to extract from function declaration
        const functionRegex = /(?:function|const|let|var)\s+(\w+).*?=\s*\(/;
        const match = content.match(functionRegex);
        if (match) {
            return match[1];
        }
        
        // Fallback to filename-based naming
        return fileName
            .split(/[-_]/)
            .map(part => part.charAt(0).toUpperCase() + part.slice(1))
            .join('');
    }
}
