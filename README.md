# LiveNow Preview VS Code Extension

A VS Code extension that provides live preview functionality for web components and pages with automatic dev server detection.

## Features

- **Right-click context menu** for all web-related files (tsx, jsx, ts, js, vue, svelte, html)
- **Smart preview detection**: Shows component preview for component files, full page preview for page files
- **Automatic dev server detection**: Detects running dev servers on common ports (3000, 5173, 8080, etc.)
- **Auto-start capability**: Starts dev server if none is running (configurable)
- **System browser integration**: Opens previews in default system browser
- **Manual refresh**: User-controlled refresh functionality

## Installation

1. Clone this repository
2. Run `npm install` to install dependencies
3. Run `npm run compile` to build the extension
4. Package and install in VS Code (or use for development)

## Usage

1. Right-click on any web-related file in the explorer or editor
2. Select "LiveNow Preview" from the context menu
3. The extension will:
   - Detect or start a dev server
   - Generate appropriate preview (component or page)
   - Open the preview in your system browser

## Configuration

The extension can be configured through VS Code settings:

- `livenow.ports`: Array of ports to check for running dev servers (default: [3000, 5173, 8080, 4173, 8000, 9000])
- `livenow.autoStartServer`: Automatically start dev server if none is running (default: true)

## Development

- `npm run compile`: Compile TypeScript to JavaScript
- `npm run watch`: Watch for changes and compile automatically

## File Type Support

The extension supports the following file types:
- React components (.tsx, .jsx, .ts, .js)
- Vue components (.vue)
- Svelte components (.svelte)
- HTML files (.html)

## Component vs Page Detection

The extension uses heuristics to determine whether a file is a component or a page:

**Component indicators:**
- Function/class component patterns
- Single export default
- Component-specific syntax (React.FC, Vue.component, etc.)

**Page indicators:**
- Filename containing "page", "index", "app", "layout", "route"
- Routing-related code
- Multiple exports

## License

MIT
