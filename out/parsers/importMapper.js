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
exports.ImportMapper = void 0;
const path = __importStar(require("path"));
class ImportMapper {
    constructor(componentDir, workspaceRoot) {
        this.componentDir = componentDir;
        this.workspaceRoot = workspaceRoot;
    }
    mapImports(imports, resolvedDependencies) {
        const mapped = [];
        for (const imp of imports) {
            const resolved = resolvedDependencies.find(dep => dep.source === imp.source);
            const mappedImport = this.mapImport(imp, resolved);
            if (mappedImport) {
                mapped.push(mappedImport);
            }
        }
        return mapped;
    }
    mapImport(imp, resolved) {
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
    mapReactImport(imp) {
        const reactMappings = {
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
        const mappedNames = imp.imports.map((name) => reactMappings[name] || name).join(', ');
        return {
            original: imp.source,
            mapped: `React`,
            type: 'react',
            moduleType: 'named',
            importName: mappedNames
        };
    }
    mapLocalImport(imp, resolved) {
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
    mapExternalImport(imp, resolved) {
        // For external dependencies, we'll use CDN URLs or mocks
        const cdnMappings = {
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
    mapMockImport(imp, resolved) {
        // Mock imports are handled inline in the component wrapper
        return {
            original: imp.source,
            mapped: `__mocks__/${imp.source}`,
            type: 'mock',
            moduleType: imp.isDefault ? 'default' : 'named',
            importName: imp.imports.join(', ')
        };
    }
    getRelativeImportPath(resolvedPath) {
        // Convert absolute path to relative path for browser imports
        const relativePath = path.relative(this.componentDir, resolvedPath);
        // Convert to URL path and remove extension
        return relativePath
            .replace(/\\/g, '/')
            .replace(/\.(ts|tsx|js|jsx)$/, '');
    }
    createMockModulePath(source) {
        // Create a standardized mock module path
        return `__mocks__/${source.replace(/[^a-zA-Z0-9]/g, '_')}`;
    }
    generateImportMap(mappedImports) {
        const importMap = {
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
    transformImports(content, mappedImports) {
        let transformedContent = content;
        // Transform each import statement
        mappedImports.forEach(imp => {
            const originalImportRegex = new RegExp(`import\\s+(?:type\\s+)?(?:[^\\s]+\\s+from\\s+)?['"]${this.escapeRegExp(imp.original)}['"]`, 'g');
            let replacement;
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
                    }
                    else {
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
    escapeRegExp(string) {
        return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    }
}
exports.ImportMapper = ImportMapper;
//# sourceMappingURL=importMapper.js.map