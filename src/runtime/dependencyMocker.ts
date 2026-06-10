import { ResolvedDependency } from '../parsers/dependencyResolver';

export interface MockConfig {
    mockApiCalls: boolean;
    mockContext: boolean;
    mockRouter: boolean;
    generateSampleData: boolean;
}

export class DependencyMocker {
    private readonly config: MockConfig;

    constructor(config: Partial<MockConfig> = {}) {
        this.config = {
            mockApiCalls: true,
            mockContext: true,
            mockRouter: true,
            generateSampleData: true,
            ...config
        };
    }

    generateMock(dependency: ResolvedDependency): string {
        const source = dependency.source;
        
        // Check for common libraries and generate appropriate mocks
        if (source.includes('lucide-react')) {
            return this.generateLucideMock();
        } else if (source.includes('clsx')) {
            return this.generateClsxMock();
        } else if (source.includes('class-variance-authority')) {
            return this.generateCvaMock();
        } else if (source.includes('@radix-ui')) {
            return this.generateRadixMock(source);
        } else if (source.includes('next/navigation')) {
            return this.generateNextNavigationMock();
        } else if (source.includes('next/link')) {
            return this.generateNextLinkMock();
        } else if (source.includes('axios') || source.includes('fetch')) {
            return this.generateApiMock();
        } else if (source.includes('date-fns')) {
            return this.generateDateFnsMock();
        } else if (source.includes('react-hook-form')) {
            return this.generateReactHookFormMock();
        } else if (source.includes('zod')) {
            return this.generateZodMock();
        } else {
            return this.generateGenericMock(dependency);
        }
    }

    private generateLucideMock(): string {
        return `
// Lucide React Icons Mock
const LucideIcons = {
    ChevronDown: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'ChevronDown'),
    ChevronUp: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'ChevronUp'),
    ChevronLeft: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'ChevronLeft'),
    ChevronRight: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'ChevronRight'),
    Search: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'Search'),
    Menu: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'Menu'),
    X: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'X'),
    Plus: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'Plus'),
    Minus: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'Minus'),
    Edit: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'Edit'),
    Trash: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'Trash'),
    Save: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'Save'),
    Cancel: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'Cancel'),
    Check: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'Check'),
    AlertCircle: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'AlertCircle'),
    Info: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'Info'),
    Warning: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'Warning'),
    Loader: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'Loader'),
    User: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'User'),
    Mail: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'Mail'),
    Lock: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'Lock'),
    Eye: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'Eye'),
    EyeOff: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'EyeOff'),
    Calendar: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'Calendar'),
    Clock: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'Clock'),
    Star: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'Star'),
    Heart: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'Heart'),
    Download: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'Download'),
    Upload: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'Upload'),
    Settings: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'Settings'),
    Filter: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'Filter'),
    RefreshCw: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'RefreshCw'),
    Copy: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'Copy'),
    Share: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'Share'),
    MoreHorizontal: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'MoreHorizontal'),
    MoreVertical: ({ className, ...props }) => React.createElement('svg', { className, ...props }, 'MoreVertical')
};

// Export all icons
const iconNames = Object.keys(LucideIcons);
iconNames.forEach((icon) => { window[icon] = LucideIcons[icon]; });
`;
    }

    private generateClsxMock(): string {
        return `
// clsx utility mock
const clsx = (...inputs) => {
    const classes = [];
    for (const input of inputs) {
        if (!input) continue;
        
        if (typeof input === 'string') {
            classes.push(input);
        } else if (typeof input === 'object') {
            for (const [key, value] of Object.entries(input)) {
                if (value) classes.push(key);
            }
        }
    }
    return classes.join(' ');
};
`;
    }

    private generateCvaMock(): string {
        return `
// Class Variance Authority mock
const cva = (base, config) => {
    return (props) => {
        let classes = Array.isArray(base) ? base.join(' ') : (base || '');
        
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
        
        if (config?.defaultVariants) {
            for (const [variantName, defaultValue] of Object.entries(config.defaultVariants)) {
                if (!props[variantName] && config.variants[variantName]?.[defaultValue]) {
                    const variantClasses = Array.isArray(config.variants[variantName][defaultValue]) 
                        ? config.variants[variantName][defaultValue].join(' ')
                        : config.variants[variantName][defaultValue];
                    classes += ' ' + variantClasses;
                }
            }
        }
        
        return classes;
    };
};
`;
    }

    private generateRadixMock(source: string): string {
        const radixComponents = {
            'dialog': 'Dialog',
            'dropdown-menu': 'DropdownMenu',
            'tabs': 'Tabs',
            'select': 'Select',
            'tooltip': 'Tooltip',
            'popover': 'Popover',
            'accordion': 'Accordion',
            'switch': 'Switch',
            'checkbox': 'Checkbox',
            'radio-group': 'RadioGroup',
            'slider': 'Slider',
            'progress': 'Progress',
            'scroll-area': 'ScrollArea',
            'separator': 'Separator',
            'sheet': 'Sheet',
            'command': 'Command',
            'context-menu': 'ContextMenu'
        };

        const componentName = Object.keys(radixComponents).find((comp: string) => source.includes(comp));
        const baseName = componentName ? (radixComponents as any)[componentName] : 'Component';

        return `
// Radix UI ${baseName} mock
const ${baseName} = {
    Root: ({ children, ...props }) => React.createElement('div', props, children),
    Trigger: ({ children, ...props }) => React.createElement('button', props, children),
    Content: ({ children, ...props }) => React.createElement('div', props, children),
    Portal: ({ children, ...props }) => React.createElement('div', props, children),
    Overlay: ({ children, ...props }) => React.createElement('div', props, children),
    Item: ({ children, ...props }) => React.createElement('div', props, children),
    Label: ({ children, ...props }) => React.createElement('label', props, children),
    Value: ({ children, ...props }) => React.createElement('span', props, children),
    Header: ({ children, ...props }) => React.createElement('div', props, children),
    Footer: ({ children, ...props }) => React.createElement('div', props, children),
    Title: ({ children, ...props }) => React.createElement('h3', props, children),
    Description: ({ children, ...props }) => React.createElement('p', props, children),
    Close: ({ children, ...props }) => React.createElement('button', props, children)
};
`;
    }

    private generateNextNavigationMock(): string {
        return `
// Next.js navigation mock
const useRouter = () => ({
    push: () => Promise.resolve(true),
    replace: () => Promise.resolve(true),
    back: () => {},
    forward: () => {},
    refresh: () => {},
    prefetch: () => Promise.resolve(),
    pathname: '/preview',
    query: {},
    asPath: '/preview',
    route: '/preview',
    locale: 'en',
    locales: ['en'],
    defaultLocale: 'en',
    isLocaleDomainReady: true,
    isReady: true
});

const usePathname = () => '/preview';

const useSearchParams = () => new URLSearchParams();

const useParams = () => ({});

const useServerInsertedHTML = () => {};

const useSelectedLayoutSegment = () => null;

const useSelectedLayoutSegments = () => [];
`;
    }

    private generateNextLinkMock(): string {
        return `
// Next.js Link mock
const Link = ({ href, children, ...props }) => {
    return React.createElement('a', { href, ...props }, children);
};

const default as LinkDefault = Link;
`;
    }

    private generateApiMock(): string {
        return `
// API mocking utilities
const createMockApiResponse = (data, delay = 100) => {
    return new Promise(resolve => {
        setTimeout(() => {
            resolve({
                data: data,
                status: 200,
                statusText: 'OK',
                headers: {},
                config: {},
                request: {}
            });
        }, delay);
    });
};

// Axios mock
const axios = {
    get: (url, config) => createMockApiResponse({ url, method: 'GET', data: {} }),
    post: (url, data, config) => createMockApiResponse({ url, method: 'POST', data }),
    put: (url, data, config) => createMockApiResponse({ url, method: 'PUT', data }),
    delete: (url, config) => createMockApiResponse({ url, method: 'DELETE', data: {} }),
    patch: (url, data, config) => createMockApiResponse({ url, method: 'PATCH', data }),
    create: (config) => axios,
    defaults: {
        headers: {
            common: {},
            get: {},
            post: {},
            put: {},
            delete: {},
            patch: {}
        }
    }
};

// Fetch mock
const originalFetch = window.fetch;
window.fetch = (url, options) => {
    return createMockApiResponse({ url, options });
};
`;
    }

    private generateDateFnsMock(): string {
        return `
// date-fns mock
const dateFns = {
    format: (date, formatStr) => '2024-01-01',
    parseISO: (dateString) => new Date(dateString),
    isValid: (date) => date instanceof Date && !isNaN(date),
    isAfter: (date, dateToCompare) => date > dateToCompare,
    isBefore: (date, dateToCompare) => date < dateToCompare,
    isEqual: (date, dateToCompare) => date.getTime() === dateToCompare.getTime(),
    addDays: (date, amount) => new Date(date.getTime() + (amount * 24 * 60 * 60 * 1000)),
    subDays: (date, amount) => new Date(date.getTime() - (amount * 24 * 60 * 60 * 1000)),
    addMonths: (date, amount) => new Date(date),
    subMonths: (date, amount) => new Date(date),
    addYears: (date, amount) => new Date(date),
    subYears: (date, amount) => new Date(date),
    startOfDay: (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()),
    endOfDay: (date) => new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999),
    startOfWeek: (date) => new Date(date),
    endOfWeek: (date) => new Date(date),
    startOfMonth: (date) => new Date(date.getFullYear(), date.getMonth(), 1),
    endOfMonth: (date) => new Date(date.getFullYear(), date.getMonth() + 1, 0),
    differenceInDays: (dateLeft, dateRight) => Math.floor((dateLeft - dateRight) / (1000 * 60 * 60 * 24)),
    formatDistanceToNow: (date) => 'about 1 hour ago',
    formatRelative: (date) => 'today'
};

// Export individual functions
const format = dateFns.format;
const parseISO = dateFns.parseISO;
const isValid = dateFns.isValid;
const isAfter = dateFns.isAfter;
const isBefore = dateFns.isBefore;
const isEqual = dateFns.isEqual;
const addDays = dateFns.addDays;
const subDays = dateFns.subDays;
const addMonths = dateFns.addMonths;
const subMonths = dateFns.subMonths;
const addYears = dateFns.addYears;
const subYears = dateFns.subYears;
const startOfDay = dateFns.startOfDay;
const endOfDay = dateFns.endOfDay;
const startOfWeek = dateFns.startOfWeek;
const endOfWeek = dateFns.endOfWeek;
const startOfMonth = dateFns.startOfMonth;
const endOfMonth = dateFns.endOfMonth;
const differenceInDays = dateFns.differenceInDays;
const formatDistanceToNow = dateFns.formatDistanceToNow;
const formatRelative = dateFns.formatRelative;
`;
    }

    private generateReactHookFormMock(): string {
        return `
// React Hook Form mock
const useForm = (defaultValues) => {
    const [values, setValues] = React.useState(defaultValues || {});
    const [errors, setErrors] = React.useState({});
    const [touched, setTouched] = React.useState({});

    const register = (name, options) => ({
        name,
        value: values[name] || '',
        onChange: (e) => {
            setValues(prev => ({ ...prev, [name]: e.target.value }));
            if (options?.validate) {
                const error = options.validate(e.target.value);
                setErrors(prev => ({ ...prev, [name]: error }));
            }
        },
        onBlur: () => {
            setTouched(prev => ({ ...prev, [name]: true }));
        },
        ref: () => {}
    });

    const handleSubmit = (onSubmit) => (e) => {
        e.preventDefault();
        onSubmit(values);
    };

    const reset = () => {
        setValues(defaultValues || {});
        setErrors({});
        setTouched({});
    };

    const setValue = (name, value) => {
        setValues(prev => ({ ...prev, [name]: value }));
    };

    const getValues = () => values;

    const trigger = async (name) => {
        // Validate field
        return true;
    };

    const formState = {
        isDirty: Object.keys(touched).length > 0,
        isSubmitting: false,
        submitCount: 0,
        touched,
        errors,
        isValid: Object.keys(errors).length === 0
    };

    return {
        register,
        handleSubmit,
        reset,
        setValue,
        getValues,
        trigger,
        formState,
        control: {},
        watch: (name) => values[name],
        setError: (name, error) => setErrors(prev => ({ ...prev, [name]: error })),
        clearErrors: (name) => setErrors(prev => {
            if (name) {
                const { [name]: removed, ...rest } = prev;
                return rest;
            }
            return {};
        })
    };
};

const Controller = ({ render, ...props }) => {
    const [value, setValue] = React.useState('');
    
    return render({
        value,
        onChange: (e) => setValue(e.target.value),
        onBlur: () => {},
        ref: () => {}
    });
};
`;
    }

    private generateZodMock(): string {
        return `
// Zod mock
const z = {
    string: () => ({
        min: () => z.string(),
        max: () => z.string(),
        email: () => z.string(),
        url: () => z.string(),
        regex: () => z.string(),
        optional: () => z.string(),
        nullable: () => z.string(),
        default: () => z.string(),
        parse: (value) => value,
        safeParse: (value) => ({ success: true, data: value })
    }),
    number: () => ({
        min: () => z.number(),
        max: () => z.number(),
        positive: () => z.number(),
        negative: () => z.number(),
        integer: () => z.number(),
        optional: () => z.number(),
        nullable: () => z.number(),
        default: () => z.number(),
        parse: (value) => Number(value),
        safeParse: (value) => ({ success: true, data: Number(value) })
    }),
    boolean: () => ({
        optional: () => z.boolean(),
        nullable: () => z.boolean(),
        default: () => z.boolean(),
        parse: (value) => Boolean(value),
        safeParse: (value) => ({ success: true, data: Boolean(value) })
    }),
    array: (schema) => ({
        min: () => z.array(schema),
        max: () => z.array(schema),
        optional: () => z.array(schema),
        nullable: () => z.array(schema),
        default: () => z.array(schema),
        parse: (value) => Array.isArray(value) ? value : [value],
        safeParse: (value) => ({ success: true, data: Array.isArray(value) ? value : [value] })
    }),
    object: (shape) => ({
        extend: () => z.object(shape),
        optional: () => z.object(shape),
        nullable: () => z.object(shape),
        default: () => z.object(shape),
        parse: (value) => value || {},
        safeParse: (value) => ({ success: true, data: value || {} })
    }),
    union: (schemas) => ({
        optional: () => z.union(schemas),
        nullable: () => z.union(schemas),
        default: () => z.union(schemas),
        parse: (value) => value,
        safeParse: (value) => ({ success: true, data: value })
    }),
    literal: (value) => ({
        optional: () => z.literal(value),
        nullable: () => z.literal(value),
        default: () => z.literal(value),
        parse: (val) => val,
        safeParse: (val) => ({ success: true, data: val })
    }),
    enum: (values) => ({
        optional: () => z.enum(values),
        nullable: () => z.enum(values),
        default: () => z.enum(values),
        parse: (value) => values.includes(value) ? value : values[0],
        safeParse: (value) => ({ 
            success: values.includes(value), 
            data: values.includes(value) ? value : values[0] 
        })
    })
};
`;
    }

    private generateGenericMock(dependency: ResolvedDependency): string {
        const mockName = dependency.source.replace(/[^a-zA-Z0-9]/g, '_');
        
        return `
// Generic mock for ${dependency.source}
const ${mockName} = {
    // Default export
    default: () => React.createElement('div', {}, 'Mock ${dependency.source}'),
    
    // Named exports (if any)
    ${dependency.mockData && typeof dependency.mockData === 'object' 
        ? Object.keys(dependency.mockData).map(key => 
            `${key}: () => ${JSON.stringify(dependency.mockData[key])}`
          ).join(',\n    ')
        : 'Component: () => React.createElement("div", {}, "Mock Component")'
    }
};
`;
    }
}
