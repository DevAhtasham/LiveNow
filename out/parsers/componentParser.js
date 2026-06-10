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
exports.ComponentParser = void 0;
const fs = __importStar(require("fs-extra"));
const path = __importStar(require("path"));
class ComponentParser {
    async parseComponent(filePath) {
        try {
            const content = await fs.readFile(filePath, 'utf-8');
            const fileName = path.basename(filePath, path.extname(filePath));
            return this.parseContent(content, fileName);
        }
        catch (error) {
            console.error('Error parsing component:', error);
            return null;
        }
    }
    parseContent(content, fileName) {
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
    extractImports(content) {
        const imports = [];
        // Match import statements
        const importRegex = /import\s+(type\s+)?(?:(?:(\w+|\{[^}]+\})\s+from\s+)?|(?:(\w+)\s+as\s+(\w+)\s+from\s+))?['"]([^'"]+)['"]/g;
        let match;
        while ((match = importRegex.exec(content)) !== null) {
            const isTypeOnly = !!match[1];
            const namedImports = match[2];
            const defaultImport = match[3];
            const namespaceImport = match[4];
            const source = match[5];
            const importNames = [];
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
    extractExports(content) {
        const exports = [];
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
    extractHooks(content) {
        const hooks = [];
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
    extractProps(content) {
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
    parseProperties(propertiesStr) {
        const properties = [];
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
    extractDependencies(content, imports) {
        const dependencies = [];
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
    getImportType(source) {
        if (source.startsWith('react') || source.startsWith('@react')) {
            return 'react';
        }
        else if (source.startsWith('.') || source.startsWith('/')) {
            return 'local';
        }
        else {
            return 'external';
        }
    }
    getComponentName(fileName, content, defaultExport) {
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
exports.ComponentParser = ComponentParser;
//# sourceMappingURL=componentParser.js.map