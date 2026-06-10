import * as fs from 'fs-extra';
import * as path from 'path';

export interface RouteInfo {
    type: 'page' | 'layout' | 'component' | 'api';
    route: string;
    filePath: string;
    framework: 'next' | 'react' | 'unknown';
    isDynamic: boolean;
    params?: string[];
}

export class RouteDetector {
    private readonly workspaceRoot: string;
    private readonly framework: 'next' | 'react' | 'unknown';

    constructor(workspaceRoot: string) {
        this.workspaceRoot = workspaceRoot;
        this.framework = this.detectFramework();
    }

    async detectRoute(filePath: string): Promise<RouteInfo | null> {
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

    private detectFramework(): 'next' | 'react' | 'unknown' {
        try {
            const packageJsonPath = path.join(this.workspaceRoot, 'package.json');
            if (fs.existsSync(packageJsonPath)) {
                const packageJson = fs.readJsonSync(packageJsonPath);
                const dependencies = { ...packageJson.dependencies, ...packageJson.devDependencies };
                
                if (dependencies.next) {
                    return 'next';
                } else if (dependencies.react) {
                    return 'react';
                }
            }
        } catch (error) {
            console.error('Error detecting framework:', error);
        }
        
        return 'unknown';
    }

    private async detectNextRoute(relativePath: string, filePath: string): Promise<RouteInfo | null> {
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

    private detectAppRouterRoute(normalizedPath: string, filePath: string): RouteInfo {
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

    private detectPagesRouterRoute(normalizedPath: string, filePath: string): RouteInfo {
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

    private detectComponentRoute(normalizedPath: string, filePath: string): RouteInfo {
        const componentName = path.basename(filePath, path.extname(filePath));
        
        return {
            type: 'component',
            route: `/components/${componentName}`,
            filePath,
            framework: 'next',
            isDynamic: false
        };
    }

    private detectReactRoute(normalizedPath: string, filePath: string): RouteInfo {
        const componentName = path.basename(filePath, path.extname(filePath));
        
        return {
            type: 'component',
            route: `/components/${componentName}`,
            filePath,
            framework: 'react',
            isDynamic: false
        };
    }

    private detectGenericRoute(normalizedPath: string, filePath: string): RouteInfo {
        const componentName = path.basename(filePath, path.extname(filePath));
        
        return {
            type: 'component',
            route: `/components/${componentName}`,
            filePath,
            framework: 'unknown',
            isDynamic: false
        };
    }

    private convertAppPathToRoute(appPath: string): string {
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
        const filteredSegments = segments.filter(segment => 
            !['layout', 'loading', 'error', 'not-found'].includes(segment)
        );
        
        // Handle dynamic segments
        const routeSegments = filteredSegments.map(segment => {
            if (segment.startsWith('(') && segment.endsWith(')')) {
                // Group segments (optional)
                return segment.slice(1, -1);
            } else if (segment.startsWith('[') && segment.endsWith(']')) {
                // Dynamic segments
                return segment.slice(1, -1);
            }
            return segment;
        });
        
        const route = '/' + routeSegments.join('/');
        
        // Clean up double slashes and trailing slashes
        return route.replace(/\/+/g, '/').replace(/\/$/, '') || '/';
    }

    private convertPagesPathToRoute(pagesPath: string): string {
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

    private isDynamicRoute(path: string): boolean {
        // Check for dynamic segments in both App Router and Pages Router
        return /\[.*?\]/.test(path) || /\(.*?\)/.test(path);
    }

    private extractRouteParams(path: string): string[] {
        const params: string[] = [];
        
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

    private determineRouteType(filePath: string): RouteInfo['type'] {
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

    async getAllRoutes(): Promise<RouteInfo[]> {
        const routes: RouteInfo[] = [];
        
        try {
            // Scan for Next.js routes
            if (this.framework === 'next') {
                await this.scanNextRoutes(routes);
            }
            
            // Scan for React components
            await this.scanReactComponents(routes);
            
        } catch (error) {
            console.error('Error scanning routes:', error);
        }
        
        return routes;
    }

    private async scanNextRoutes(routes: RouteInfo[]): Promise<void> {
        const directories = ['app', 'pages', 'src/app', 'src/pages'];
        
        for (const dir of directories) {
            const dirPath = path.join(this.workspaceRoot, dir);
            if (await fs.pathExists(dirPath)) {
                await this.scanDirectory(dirPath, routes, dir);
            }
        }
    }

    private async scanReactComponents(routes: RouteInfo[]): Promise<void> {
        const componentDirs = ['components', 'src/components'];
        
        for (const dir of componentDirs) {
            const dirPath = path.join(this.workspaceRoot, dir);
            if (await fs.pathExists(dirPath)) {
                await this.scanDirectory(dirPath, routes, dir);
            }
        }
    }

    private async scanDirectory(dirPath: string, routes: RouteInfo[], basePath: string): Promise<void> {
        try {
            const items = await fs.readdir(dirPath);
            
            for (const item of items) {
                const itemPath = path.join(dirPath, item);
                const stat = await fs.stat(itemPath);
                
                if (stat.isDirectory()) {
                    await this.scanDirectory(itemPath, routes, path.join(basePath, item));
                } else if (stat.isFile() && this.isReactFile(item)) {
                    const route = await this.detectRoute(itemPath);
                    if (route) {
                        routes.push(route);
                    }
                }
            }
        } catch (error) {
            console.error(`Error scanning directory ${dirPath}:`, error);
        }
    }

    private isReactFile(fileName: string): boolean {
        return /\.(tsx|jsx|ts|js)$/.test(fileName);
    }

    getRouteUrl(route: RouteInfo, serverUrl: string): string {
        if (route.type === 'component') {
            // For components, we'll generate a special preview URL
            return `${serverUrl}/livenow-preview/${path.basename(route.filePath, path.extname(route.filePath))}`;
        }
        
        // For pages and layouts, use the actual route
        return `${serverUrl}${route.route}`;
    }
}
