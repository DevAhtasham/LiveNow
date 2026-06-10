import { ResolvedDependency } from './dependencyResolver';
import { ImportStatement } from './componentParser';
import * as path from 'path';

export interface MappedImport {
    original: string;
    mapped: string;
    type: 'react' | 'local' | 'external' | 'mock';
    moduleType: 'default' | 'named' | 'namespace';
    importName: string;
}

export class ImportMapper {
    private readonly componentDir: string;
    private readonly workspaceRoot: string;

    constructor(componentDir: string, workspaceRoot: string) {
        this.componentDir = componentDir;
        this.workspaceRoot = workspaceRoot;
    }

    mapImports(imports: ImportStatement[], resolvedDependencies: ResolvedDependency[]): MappedImport[] {
        const mapped: MappedImport[] = [];
        
        for (const imp of imports) {
            const resolved = resolvedDependencies.find(dep => dep.source === imp.source);
            const mappedImport = this.mapImport(imp, resolved);
            if (mappedImport) {
                mapped.push(mappedImport);
            }
        }
        
        return mapped;
    }

    private mapImport(imp: ImportStatement, resolved?: ResolvedDependency): MappedImport | null {
        switch (imp.type) {
            case 'react':
                return this.mapReactImport(imp);
            case 'local':
                return this.mapLocalImport(imp, resolved);
            case 'external':
                return this.mapExternalImport(imp, resolved);
            default:
                return this.mapMockImport(imp, resolved);
        }
    }

    private mapReactImport(imp: ImportStatement): MappedImport | null {
        const reactMappings: Record<string, string> = {
            'React': 'React',
            'useState': 'useState',
            'useEffect': 'useEffect',
            'useContext': 'useContext',
            'useReducer': 'useReducer',
            'useCallback': 'useCallback',
            'useMemo': 'useMemo',
            'useRef': 'useRef',
            'useImperativeHandle': 'useImperativeHandle',
            'useLayoutEffect': 'useLayoutEffect',
            'useDebugValue': 'useDebugValue',
            'Fragment': 'Fragment',
            'StrictMode': 'StrictMode',
            'Suspense': 'Suspense',
            'lazy': 'lazy',
            'createElement': 'createElement'
        };

        if (imp.isDefault) {
            return {
                original: imp.source,
                mapped: 'React',
                type: 'react',
                moduleType: 'default',
                importName: imp.imports[0] || 'React'
            };
        }

        // Handle named imports
        const mappedNames = imp.imports.map((name: string) => reactMappings[name] || name).join(', ');
        
        return {
            original: imp.source,
            mapped: `React`,
            type: 'react',
            moduleType: 'named',
            importName: mappedNames
        };
    }

    private mapLocalImport(imp: ImportStatement, resolved?: ResolvedDependency): MappedImport | null {
        if (!resolved) {
            return null;
        }

        // Convert local file path to a browser-compatible import
        const relativePath = this.getRelativeImportPath(resolved.resolvedPath || imp.source);
        
        return {
            original: imp.source,
            mapped: relativePath,
            type: 'local',
            moduleType: imp.isDefault ? 'default' : 'named',
            importName: imp.imports.join(', ')
        };
    }

    private mapExternalImport(imp: ImportStatement, resolved?: ResolvedDependency): MappedImport | null {
        // For external dependencies, we'll use CDN URLs or mocks
        const cdnMappings: Record<string, string> = {
            'lucide-react': 'https://unpkg.com/lucide-react@latest/dist/esm/index.js',
            'clsx': 'https://unpkg.com/clsx@latest/dist/clsx.mjs',
            'class-variance-authority': 'https://unpkg.com/class-variance-authority@latest/dist/index.js'
        };

        const mappedSource = cdnMappings[imp.source] || this.createMockModulePath(imp.source);
        
        return {
            original: imp.source,
            mapped: mappedSource,
            type: 'external',
            moduleType: imp.isDefault ? 'default' : 'named',
            importName: imp.imports.join(', ')
        };
    }

    private mapMockImport(imp: ImportStatement, resolved?: ResolvedDependency): MappedImport | null {
        // Mock imports are handled inline in the component wrapper
        return {
            original: imp.source,
            mapped: `__mocks__/${imp.source}`,
            type: 'mock',
            moduleType: imp.isDefault ? 'default' : 'named',
            importName: imp.imports.join(', ')
        };
    }

    private getRelativeImportPath(resolvedPath: string): string {
        // Convert absolute path to relative path for browser imports
        const relativePath = path.relative(this.componentDir, resolvedPath);
        
        // Convert to URL path and remove extension
        return relativePath
            .replace(/\\/g, '/')
            .replace(/\.(ts|tsx|js|jsx)$/, '');
    }

    private createMockModulePath(source: string): string {
        // Create a standardized mock module path
        return `__mocks__/${source.replace(/[^a-zA-Z0-9]/g, '_')}`;
    }

    generateImportMap(mappedImports: MappedImport[]): string {
        const importMap: Record<string, any> = {
            imports: {},
            scopes: {}
        };

        // Add React imports
        importMap.imports['react'] = 'https://unpkg.com/react@18/umd/react.development.js';
        importMap.imports['react-dom'] = 'https://unpkg.com/react-dom@18/umd/react-dom.development.js';
        importMap.imports['react/jsx-runtime'] = 'https://unpkg.com/react@18/umd/react-jsx-runtime.development.js';

        // Add mapped imports
        mappedImports.forEach(imp => {
            if (imp.type === 'external' && imp.mapped.startsWith('http')) {
                importMap.imports[imp.original] = imp.mapped;
            }
        });

        return JSON.stringify(importMap, null, 2);
    }

    transformImports(content: string, mappedImports: MappedImport[]): string {
        let transformedContent = content;

        // Transform each import statement
        mappedImports.forEach(imp => {
            const originalImportRegex = new RegExp(
                `import\\s+(?:type\\s+)?(?:[^\\s]+\\s+from\\s+)?['"]${this.escapeRegExp(imp.original)}['"]`,
                'g'
            );

            let replacement: string;
            
            switch (imp.type) {
                case 'react':
                    replacement = `import ${imp.importName} from '${imp.mapped}'`;
                    break;
                case 'local':
                    replacement = `import ${imp.importName} from '${imp.mapped}'`;
                    break;
                case 'external':
                    if (imp.mapped.startsWith('http')) {
                        replacement = `import ${imp.importName} from '${imp.mapped}'`;
                    } else {
                        replacement = `import ${imp.importName} from '${imp.mapped}'`;
                    }
                    break;
                case 'mock':
                    // Mock imports are handled separately
                    replacement = `// Mock import: ${imp.original}`;
                    break;
                default:
                    replacement = `import ${imp.importName} from '${imp.mapped}'`;
            }

            transformedContent = transformedContent.replace(originalImportRegex, replacement);
        });

        return transformedContent;
    }

    private escapeRegExp(string: string): string {
        return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
}
