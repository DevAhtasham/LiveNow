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
exports.DependencyResolver = void 0;
const fs = __importStar(require("fs-extra"));
const path = __importStar(require("path"));
class DependencyResolver {
    constructor(componentFilePath) {
        this.componentDir = path.dirname(componentFilePath);
        this.workspaceRoot = this.findWorkspaceRoot(componentFilePath);
    }
    async resolveDependencies(component) {
        const resolved = [];
        for (const imp of component.imports) {
            const dependency = await this.resolveImport(imp, component);
            if (dependency) {
                resolved.push(dependency);
            }
        }
        return resolved;
    }
    async resolveImport(imp, component) {
        switch (imp.type) {
            case 'local':
                return await this.resolveLocalImport(imp);
            case 'react':
                return this.resolveReactImport(imp);
            case 'external':
                return await this.resolveExternalImport(imp, component);
            default:
                return null;
        }
    }
    async resolveLocalImport(imp) {
        const importPath = path.resolve(this.componentDir, imp.source);
        // Try different file extensions
        const extensions = ['.ts', '.tsx', '.js', '.jsx', '.json'];
        for (const ext of extensions) {
            const filePath = importPath + ext;
            if (await fs.pathExists(filePath)) {
                try {
                    const content = await fs.readFile(filePath, 'utf-8');
                    return {
                        source: imp.source,
                        resolvedPath: filePath,
                        type: 'local',
                        content
                    };
                }
                catch (error) {
                    console.error(`Error reading local dependency ${filePath}:`, error);
                }
            }
        }
        // Try index files
        for (const ext of extensions) {
            const indexPath = path.join(importPath, 'index' + ext);
            if (await fs.pathExists(indexPath)) {
                try {
                    const content = await fs.readFile(indexPath, 'utf-8');
                    return {
                        source: imp.source,
                        resolvedPath: indexPath,
                        type: 'local',
                        content
                    };
                }
                catch (error) {
                    console.error(`Error reading index dependency ${indexPath}:`, error);
                }
            }
        }
        return null;
    }
    resolveReactImport(imp) {
        // React imports are handled by the runtime environment
        return {
            source: imp.source,
            type: 'react'
        };
    }
    async resolveExternalImport(imp, component) {
        // Check if it's a common library we can mock or provide
        const commonLibs = {
            'lucide-react': this.createLucideMock(),
            'clsx': this.createClsxMock(),
            'class-variance-authority': this.createCvaMock(),
            '@radix-ui/react-.*': this.createRadixMock(),
            'next/navigation': this.createNextNavigationMock(),
            'next/link': this.createNextLinkMock(),
            'axios': this.createAxiosMock(),
            'date-fns': this.createDateFnsMock()
        };
        // Check if the import matches any of our common libraries
        for (const [pattern, mock] of Object.entries(commonLibs)) {
            const regex = new RegExp(pattern);
            if (regex.test(imp.source)) {
                return {
                    source: imp.source,
                    type: 'mock',
                    mockData: mock
                };
            }
        }
        // For other external dependencies, try to find them in node_modules
        try {
            const nodeModulesPath = path.join(this.workspaceRoot, 'node_modules', imp.source);
            // Try to find package.json
            const packageJsonPath = path.join(nodeModulesPath, 'package.json');
            if (await fs.pathExists(packageJsonPath)) {
                const packageJson = await fs.readJson(packageJsonPath);
                // Try to find the main entry point
                let entryPoint = packageJson.main || packageJson.module || 'index.js';
                const entryPath = path.join(nodeModulesPath, entryPoint);
                if (await fs.pathExists(entryPath)) {
                    const content = await fs.readFile(entryPath, 'utf-8');
                    return {
                        source: imp.source,
                        resolvedPath: entryPath,
                        type: 'external',
                        content
                    };
                }
            }
        }
        catch (error) {
            // If we can't resolve it, create a mock
            console.warn(`Could not resolve external dependency: ${imp.source}, creating mock`);
        }
        // Create a generic mock for unknown dependencies
        return {
            source: imp.source,
            type: 'mock',
            mockData: this.createGenericMock(imp.imports)
        };
    }
    createLucideMock() {
        return {
            // Common lucide icons
            ChevronDown: () => 'ChevronDown',
            ChevronUp: () => 'ChevronUp',
            ChevronLeft: () => 'ChevronLeft',
            ChevronRight: () => 'ChevronRight',
            Search: () => 'Search',
            Menu: () => 'Menu',
            X: () => 'X',
            Plus: () => 'Plus',
            Minus: () => 'Minus',
            Edit: () => 'Edit',
            Trash: () => 'Trash',
            Save: () => 'Save',
            Cancel: () => 'Cancel',
            Check: () => 'Check',
            AlertCircle: () => 'AlertCircle',
            Info: () => 'Info',
            Warning: () => 'Warning',
            Loader: () => 'Loader',
            User: () => 'User',
            Mail: () => 'Mail',
            Lock: () => 'Lock',
            Eye: () => 'Eye',
            EyeOff: () => 'EyeOff'
        };
    }
    createClsxMock() {
        return function clsx(...classes) {
            return classes.filter(Boolean).join(' ');
        };
    }
    createCvaMock() {
        return {
            cva: (base, config) => (props) => {
                let classes = Array.isArray(base) ? base.join(' ') : base || '';
                if (config?.variants) {
                    for (const [variantName, variantConfig] of Object.entries(config.variants)) {
                        const variantValue = props[variantName];
                        if (variantValue && variantConfig[variantValue]) {
                            const variantClasses = Array.isArray(variantConfig[variantValue])
                                ? variantConfig[variantValue].join(' ')
                                : variantConfig[variantValue];
                            classes += ' ' + variantClasses;
                        }
                    }
                }
                return classes;
            }
        };
    }
    createRadixMock() {
        return {
            // Common Radix UI components
            Dialog: { Content: 'DialogContent', Trigger: 'DialogTrigger' },
            DropdownMenu: { Content: 'DropdownMenuContent', Trigger: 'DropdownMenuTrigger' },
            Tabs: { List: 'TabsList', Trigger: 'TabsTrigger', Content: 'TabsContent' },
            Select: { Content: 'SelectContent', Trigger: 'SelectTrigger' },
            Tooltip: { Content: 'TooltipContent', Trigger: 'TooltipTrigger' }
        };
    }
    createNextNavigationMock() {
        return {
            useRouter: () => ({
                push: () => { },
                replace: () => { },
                back: () => { },
                forward: () => { },
                refresh: () => { },
                prefetch: () => { }
            }),
            usePathname: () => '/preview',
            useSearchParams: () => new URLSearchParams(),
            useParams: () => ({}),
            useServerInsertedHTML: () => { }
        };
    }
    createNextLinkMock() {
        return ({ href, children, ...props }) => {
            return { type: 'a', props: { href, children, ...props } };
        };
    }
    createAxiosMock() {
        return {
            get: () => Promise.resolve({ data: {} }),
            post: () => Promise.resolve({ data: {} }),
            put: () => Promise.resolve({ data: {} }),
            delete: () => Promise.resolve({ data: {} }),
            patch: () => Promise.resolve({ data: {} }),
            create: () => ({
                get: () => Promise.resolve({ data: {} }),
                post: () => Promise.resolve({ data: {} }),
                put: () => Promise.resolve({ data: {} }),
                delete: () => Promise.resolve({ data: {} }),
                patch: () => Promise.resolve({ data: {} })
            })
        };
    }
    createDateFnsMock() {
        return {
            format: () => '2024-01-01',
            parseISO: () => new Date(),
            isValid: () => true,
            isAfter: () => false,
            isBefore: () => false,
            addDays: () => new Date(),
            subDays: () => new Date(),
            startOfDay: () => new Date(),
            endOfDay: () => new Date()
        };
    }
    createGenericMock(imports) {
        const mock = {};
        imports.forEach(imp => {
            if (imp === 'default') {
                mock.default = () => 'MockComponent';
            }
            else {
                mock[imp] = () => `Mock${imp}`;
            }
        });
        return mock;
    }
    findWorkspaceRoot(filePath) {
        let currentDir = path.dirname(filePath);
        while (currentDir !== path.dirname(currentDir)) {
            const packageJsonPath = path.join(currentDir, 'package.json');
            if (fs.existsSync(packageJsonPath)) {
                return currentDir;
            }
            currentDir = path.dirname(currentDir);
        }
        return path.dirname(filePath);
    }
}
exports.DependencyResolver = DependencyResolver;
//# sourceMappingURL=dependencyResolver.js.map