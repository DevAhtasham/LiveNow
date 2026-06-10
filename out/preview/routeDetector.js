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
exports.RouteDetector = void 0;
const fs = __importStar(require("fs-extra"));
const path = __importStar(require("path"));
class RouteDetector {
    constructor(workspaceRoot) {
        this.workspaceRoot = workspaceRoot;
        this.framework = this.detectFramework();
    }
    async detectRoute(filePath) {
        const relativePath = path.relative(this.workspaceRoot, filePath);
        switch (this.framework) {
            case 'next':
                return this.detectNextRoute(relativePath, filePath);
            case 'react':
                return this.detectReactRoute(relativePath, filePath);
            default:
                return this.detectGenericRoute(relativePath, filePath);
        }
    }
    detectFramework() {
        try {
            const packageJsonPath = path.join(this.workspaceRoot, 'package.json');
            if (fs.existsSync(packageJsonPath)) {
                const packageJson = fs.readJsonSync(packageJsonPath);
                const dependencies = { ...packageJson.dependencies, ...packageJson.devDependencies };
                if (dependencies.next) {
                    return 'next';
                }
                else if (dependencies.react) {
                    return 'react';
                }
            }
        }
        catch (error) {
            console.error('Error detecting framework:', error);
        }
        return 'unknown';
    }
    async detectNextRoute(relativePath, filePath) {
        const normalizedPath = relativePath.replace(/\\/g, '/');
        // Check for App Router (app/ directory)
        if (normalizedPath.startsWith('app/')) {
            return this.detectAppRouterRoute(normalizedPath, filePath);
        }
        // Check for Pages Router (pages/ directory)
        if (normalizedPath.startsWith('pages/')) {
            return this.detectPagesRouterRoute(normalizedPath, filePath);
        }
        // Check for components directory
        if (normalizedPath.startsWith('components/') || normalizedPath.startsWith('src/components/')) {
            return this.detectComponentRoute(normalizedPath, filePath);
        }
        return null;
    }
    detectAppRouterRoute(normalizedPath, filePath) {
        const appPath = normalizedPath.replace('app/', '');
        const routePath = this.convertAppPathToRoute(appPath);
        const isDynamic = this.isDynamicRoute(appPath);
        const params = isDynamic ? this.extractRouteParams(appPath) : [];
        return {
            type: this.determineRouteType(filePath),
            route: routePath,
            filePath,
            framework: 'next',
            isDynamic,
            params
        };
    }
    detectPagesRouterRoute(normalizedPath, filePath) {
        const pagesPath = normalizedPath.replace('pages/', '');
        const routePath = this.convertPagesPathToRoute(pagesPath);
        const isDynamic = this.isDynamicRoute(pagesPath);
        const params = isDynamic ? this.extractRouteParams(pagesPath) : [];
        return {
            type: this.determineRouteType(filePath),
            route: routePath,
            filePath,
            framework: 'next',
            isDynamic,
            params
        };
    }
    detectComponentRoute(normalizedPath, filePath) {
        const componentName = path.basename(filePath, path.extname(filePath));
        return {
            type: 'component',
            route: `/components/${componentName}`,
            filePath,
            framework: 'next',
            isDynamic: false
        };
    }
    detectReactRoute(normalizedPath, filePath) {
        const componentName = path.basename(filePath, path.extname(filePath));
        return {
            type: 'component',
            route: `/components/${componentName}`,
            filePath,
            framework: 'react',
            isDynamic: false
        };
    }
    detectGenericRoute(normalizedPath, filePath) {
        const componentName = path.basename(filePath, path.extname(filePath));
        return {
            type: 'component',
            route: `/components/${componentName}`,
            filePath,
            framework: 'unknown',
            isDynamic: false
        };
    }
    convertAppPathToRoute(appPath) {
        // Remove file extension
        const withoutExt = appPath.replace(/\.(tsx|jsx|ts|js)$/, '');
        // Handle special files
        if (withoutExt === 'page') {
            return '/';
        }
        if (withoutExt === 'layout') {
            return '/layout';
        }
        if (withoutExt === 'loading') {
            return '/loading';
        }
        if (withoutExt === 'error') {
            return '/error';
        }
        if (withoutExt === 'not-found') {
            return '/404';
        }
        // Convert folder structure to route
        const segments = withoutExt.split('/');
        // Remove layout, loading, error files from route segments
        const filteredSegments = segments.filter(segment => !['layout', 'loading', 'error', 'not-found'].includes(segment));
        // Handle dynamic segments
        const routeSegments = filteredSegments.map(segment => {
            if (segment.startsWith('(') && segment.endsWith(')')) {
                // Group segments (optional)
                return segment.slice(1, -1);
            }
            else if (segment.startsWith('[') && segment.endsWith(']')) {
                // Dynamic segments
                return segment.slice(1, -1);
            }
            return segment;
        });
        const route = '/' + routeSegments.join('/');
        // Clean up double slashes and trailing slashes
        return route.replace(/\/+/g, '/').replace(/\/$/, '') || '/';
    }
    convertPagesPathToRoute(pagesPath) {
        // Remove file extension
        const withoutExt = pagesPath.replace(/\.(tsx|jsx|ts|js)$/, '');
        // Handle index file
        if (withoutExt === 'index') {
            return '/';
        }
        if (withoutExt.endsWith('/index')) {
            return withoutExt.replace(/\/index$/, '') || '/';
        }
        // Handle dynamic segments
        const segments = withoutExt.split('/').map(segment => {
            if (segment.startsWith('[') && segment.endsWith(']')) {
                return segment.slice(1, -1);
            }
            return segment;
        });
        const route = '/' + segments.join('/');
        // Clean up double slashes and trailing slashes
        return route.replace(/\/+/g, '/').replace(/\/$/, '') || '/';
    }
    isDynamicRoute(path) {
        // Check for dynamic segments in both App Router and Pages Router
        return /\[.*?\]/.test(path) || /\(.*?\)/.test(path);
    }
    extractRouteParams(path) {
        const params = [];
        // Extract dynamic segments like [id] or [slug]
        const dynamicMatches = path.match(/\[(.*?)\]/g);
        if (dynamicMatches) {
            params.push(...dynamicMatches.map(match => match.slice(1, -1)));
        }
        // Extract group segments like (dashboard)
        const groupMatches = path.match(/\((.*?)\)/g);
        if (groupMatches) {
            params.push(...groupMatches.map(match => match.slice(1, -1)));
        }
        return params;
    }
    determineRouteType(filePath) {
        const fileName = path.basename(filePath, path.extname(filePath));
        const dirName = path.basename(path.dirname(filePath));
        // Check for special Next.js files
        if (fileName === 'layout') {
            return 'layout';
        }
        if (fileName === 'page' || fileName === 'index') {
            return 'page';
        }
        if (fileName === 'loading') {
            return 'page';
        }
        if (fileName === 'error' || fileName === 'not-found') {
            return 'page';
        }
        // Check for API routes
        if (dirName === 'api' || filePath.includes('/api/')) {
            return 'api';
        }
        // Default to component
        return 'component';
    }
    async getAllRoutes() {
        const routes = [];
        try {
            // Scan for Next.js routes
            if (this.framework === 'next') {
                await this.scanNextRoutes(routes);
            }
            // Scan for React components
            await this.scanReactComponents(routes);
        }
        catch (error) {
            console.error('Error scanning routes:', error);
        }
        return routes;
    }
    async scanNextRoutes(routes) {
        const directories = ['app', 'pages', 'src/app', 'src/pages'];
        for (const dir of directories) {
            const dirPath = path.join(this.workspaceRoot, dir);
            if (await fs.pathExists(dirPath)) {
                await this.scanDirectory(dirPath, routes, dir);
            }
        }
    }
    async scanReactComponents(routes) {
        const componentDirs = ['components', 'src/components'];
        for (const dir of componentDirs) {
            const dirPath = path.join(this.workspaceRoot, dir);
            if (await fs.pathExists(dirPath)) {
                await this.scanDirectory(dirPath, routes, dir);
            }
        }
    }
    async scanDirectory(dirPath, routes, basePath) {
        try {
            const items = await fs.readdir(dirPath);
            for (const item of items) {
                const itemPath = path.join(dirPath, item);
                const stat = await fs.stat(itemPath);
                if (stat.isDirectory()) {
                    await this.scanDirectory(itemPath, routes, path.join(basePath, item));
                }
                else if (stat.isFile() && this.isReactFile(item)) {
                    const route = await this.detectRoute(itemPath);
                    if (route) {
                        routes.push(route);
                    }
                }
            }
        }
        catch (error) {
            console.error(`Error scanning directory ${dirPath}:`, error);
        }
    }
    isReactFile(fileName) {
        return /\.(tsx|jsx|ts|js)$/.test(fileName);
    }
    getRouteUrl(route, serverUrl) {
        if (route.type === 'component') {
            // For components, we'll generate a special preview URL
            return `${serverUrl}/livenow-preview/${path.basename(route.filePath, path.extname(route.filePath))}`;
        }
        // For pages and layouts, use the actual route
        return `${serverUrl}${route.route}`;
    }
}
exports.RouteDetector = RouteDetector;
//# sourceMappingURL=routeDetector.js.map