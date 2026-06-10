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
exports.PreviewGenerator = void 0;
const vscode = __importStar(require("vscode"));
const fs = __importStar(require("fs-extra"));
const path = __importStar(require("path"));
const componentParser_1 = require("../parsers/componentParser");
const dependencyResolver_1 = require("../parsers/dependencyResolver");
const importMapper_1 = require("../parsers/importMapper");
const transpiler_1 = require("../runtime/transpiler");
const componentWrapper_1 = require("../runtime/componentWrapper");
const routeDetector_1 = require("./routeDetector");
class PreviewGenerator {
    constructor(workspaceRoot) {
        this.workspaceRoot = workspaceRoot;
        this.routeDetector = new routeDetector_1.RouteDetector(workspaceRoot);
    }
    async generatePreview(filePath, fileName, serverUrl) {
        try {
            // Detect route information
            const routeInfo = await this.routeDetector.detectRoute(filePath);
            if (!routeInfo) {
                vscode.window.showWarningMessage('Could not determine route information for this file');
                return null;
            }
            if (routeInfo.type === 'component') {
                return await this.generateComponentPreview(filePath, fileName, serverUrl, routeInfo);
            }
            else {
                return await this.generatePagePreview(filePath, fileName, serverUrl, routeInfo);
            }
        }
        catch (error) {
            console.error('Error generating preview:', error);
            vscode.window.showErrorMessage(`Failed to generate preview: ${error instanceof Error ? error.message : 'Unknown error'}`);
            return null;
        }
    }
    async generateComponentPreview(filePath, fileName, serverUrl, routeInfo) {
        try {
            // Parse the component
            const parser = new componentParser_1.ComponentParser();
            const component = await parser.parseComponent(filePath);
            if (!component) {
                vscode.window.showErrorMessage('Could not parse component file');
                return null;
            }
            // Resolve dependencies
            const resolver = new dependencyResolver_1.DependencyResolver(filePath);
            const resolvedDependencies = await resolver.resolveDependencies(component);
            // Map imports
            const mapper = new importMapper_1.ImportMapper(path.dirname(filePath), this.workspaceRoot);
            const mappedImports = mapper.mapImports(component.imports, resolvedDependencies);
            // Transpile component
            const transpiler = new transpiler_1.RuntimeTranspiler();
            const transpilationResult = await transpiler.transpileComponent(component, mappedImports);
            if (transpilationResult.errors.length > 0) {
                console.error('Transpilation errors:', transpilationResult.errors);
                vscode.window.showErrorMessage(`Component transpilation failed: ${transpilationResult.errors.join(', ')}`);
                return null;
            }
            // Wrap component with preview environment
            const wrapper = new componentWrapper_1.ComponentWrapper({
                includeProviders: true,
                mockApiCalls: true,
                includeStyles: true
            });
            const previewHtml = wrapper.wrapComponent(component, transpilationResult.code, mappedImports, resolvedDependencies);
            // Write preview file to a temporary location
            const previewPath = await this.writePreviewFile(previewHtml, fileName);
            // Return the URL for the preview
            return `${serverUrl}/livenow-preview/${path.basename(previewPath)}`;
        }
        catch (error) {
            console.error('Error generating component preview:', error);
            return null;
        }
    }
    async generatePagePreview(filePath, fileName, serverUrl, routeInfo) {
        try {
            // For pages, we'll try to map to the actual route in the dev server
            const routeUrl = this.routeDetector.getRouteUrl(routeInfo, serverUrl);
            // Check if the route is accessible
            const isAccessible = await this.checkRouteAccessibility(routeUrl);
            if (isAccessible) {
                return routeUrl;
            }
            else {
                // If the route is not accessible, fall back to component preview
                vscode.window.showWarningMessage(`Route ${routeUrl} is not accessible, falling back to component preview`);
                return await this.generateComponentPreview(filePath, fileName, serverUrl, routeInfo);
            }
        }
        catch (error) {
            console.error('Error generating page preview:', error);
            return null;
        }
    }
    async writePreviewFile(previewHtml, fileName) {
        // Create a temporary directory for previews
        const previewDir = path.join(this.workspaceRoot, '.livenow-preview');
        await fs.ensureDir(previewDir);
        // Generate a unique filename
        const baseName = path.basename(fileName, path.extname(fileName));
        const previewFileName = `${baseName}-${Date.now()}.html`;
        const previewPath = path.join(previewDir, previewFileName);
        // Write the preview file
        await fs.writeFile(previewPath, previewHtml, 'utf-8');
        return previewPath;
    }
    async checkRouteAccessibility(url) {
        try {
            // Simple check to see if the route is accessible
            const response = await fetch(url, {
                method: 'HEAD',
                signal: AbortSignal.timeout(3000)
            });
            return response.ok;
        }
        catch (error) {
            return false;
        }
    }
    async cleanupPreviewFiles() {
        try {
            const previewDir = path.join(this.workspaceRoot, '.livenow-preview');
            if (await fs.pathExists(previewDir)) {
                // Clean up preview files older than 1 hour
                const files = await fs.readdir(previewDir);
                const now = Date.now();
                for (const file of files) {
                    const filePath = path.join(previewDir, file);
                    const stat = await fs.stat(filePath);
                    // Remove files older than 1 hour
                    if (now - stat.mtime.getTime() > 3600000) {
                        await fs.remove(filePath);
                    }
                }
            }
        }
        catch (error) {
            console.error('Error cleaning up preview files:', error);
        }
    }
    async getAvailableRoutes() {
        return await this.routeDetector.getAllRoutes();
    }
    isComponentFile(filePath) {
        const fileName = path.basename(filePath, path.extname(filePath));
        const dirName = path.basename(path.dirname(filePath));
        // Component indicators
        const componentPatterns = [
            /^(Button|Card|Input|Modal|Dialog|Header|Footer|Sidebar|Navigation|Menu|Form|Table|List|Item|Badge|Avatar|Icon|Spinner|Alert|Toast|Tooltip|Popover|Dropdown|Accordion|Tabs|Switch|Checkbox|Radio|Slider|Progress|Skeleton|Divider|Container|Wrapper|Layout|Grid|Flex|Box|Text|Heading|Title|Label|Paragraph|Link|Image|Video|Audio|Chart|Graph|Map|Calendar|DatePicker|TimePicker|ColorPicker|FileUpload|Search|Filter|Pagination|Breadcrumb|Stepper|Wizard|Carousel|Gallery|Lightbox|Modal|Drawer|Panel|Collapsible|Expandable|Tree|Breadcrumb|Navigation|Menu|Toolbar|StatusBar|AppBar|NavBar|SideBar|Footer|Header|Section|Article|Main|Aside|Figure|Caption|Quote|Code|Pre|Highlight|Syntax|Theme|Color|Style|Variant|Size|Type|Kind|Mode|State|Status|Level|Grade|Rank|Order|Sort|Group|Cluster|Set|Collection|Bundle|Package|Kit|Suite|Library|Framework|System|Platform|Service|Provider|Consumer|Context|Store|State|Data|Model|Entity|Object|Item|Element|Component|Widget|Control|Field|Input|Output|Value|Property|Attribute|Feature|Function|Method|Handler|Callback|Event|Listener|Observer|Subscriber|Publisher|Emitter|Dispatcher|Manager|Controller|Director|Coordinator|Orchestrator|Mediator|Proxy|Facade|Adapter|Decorator|Strategy|Factory|Builder|Prototype|Singleton|Registry|Cache|Pool|Queue|Stack|Heap|Tree|Graph|Node|Edge|Vertex|Link|Connection|Network|Mesh|Grid|Matrix|Array|List|Set|Map|Dictionary|Hash|Table|Record|Row|Column|Cell|Field|Entry|Key|Value|Pair|Tuple|Range|Interval|Span|Slice|Chunk|Block|Segment|Fragment|Piece|Part|Section|Chapter|Page|Document|File|Folder|Directory|Path|Route|URL|URI|Link|Reference|Pointer|Handle|ID|UUID|GUID|Token|Key|Secret|Password|Credential|Auth|Permission|Role|User|Profile|Account|Session|Cookie|Storage|Cache|Memory|Disk|Database|Table|View|Index|Schema|Migration|Seed|Fixture|Mock|Stub|Spy|Fake|Dummy|Placeholder|Template|Layout|Theme|Skin|Style|CSS|SCSS|SASS|Less|Stylus|PostCSS|Tailwind|Bootstrap|Material|Ant|Chakra|MUI|Fluent|Bulma|Foundation|Semantic|UI|UX|Design|Pattern|Architecture|Structure|Hierarchy|Order|Sequence|Flow|Process|Pipeline|Workflow|Task|Job|Worker|Thread|Process|Service|Microservice|API|REST|GraphQL|WebSocket|Event|Message|Queue|Stream|Channel|Topic|Subscription|Notification|Alert|Warning|Error|Success|Info|Debug|Log|Trace|Monitor|Metric|Analytics|Report|Dashboard|Widget|Gauge|Meter|Counter|Timer|Stopwatch|Clock|Alarm|Reminder|Todo|Note|Bookmark|Favorite|Tag|Category|Label|Filter|Search|Query|Sort|Order|Rank|Score|Rating|Review|Comment|Feedback|Survey|Poll|Vote|Like|Dislike|Share|Follow|Subscribe|Join|Leave|Enter|Exit|Start|Stop|Pause|Resume|Play|Record|Upload|Download|Import|Export|Backup|Restore|Sync|Merge|Split|Join|Connect|Disconnect|Link|Unlink|Bind|Unbind|Attach|Detach|Mount|Unmount|Install|Uninstall|Deploy|Undeploy|Build|Compile|Transpile|Bundle|Package|Publish|Release|Version|Tag|Branch|Merge|Conflict|Resolve|Review|Approve|Reject|Request|Response|Call|Invoke|Execute|Run|Start|Stop|Kill|Terminate|Cancel|Abort|Retry|Repeat|Loop|Iterate|Recurse|Traverse|Navigate|Browse|Search|Find|Locate|Detect|Identify|Recognize|Classify|Categorize|Group|Sort|Filter|Match|Compare|Diff|Patch|Update|Modify|Change|Edit|Delete|Remove|Add|Insert|Append|Prepend|Push|Pop|Shift|Unshift|Splice|Slice|Copy|Clone|Duplicate|Mirror|Reflect|Invert|Reverse|Rotate|Flip|Scale|Resize|Crop|Trim|Cut|Paste|Undo|Redo|Reset|Clear|Empty|Fill|Load|Save|Store|Retrieve|Fetch|Get|Set|Update|Delete|Create|Read|Write|Execute|Compile|Interpret|Parse|Validate|Verify|Check|Test|Assert|Assume|Expect|Require|Need|Want|Should|Must|Can|May|Might|Could|Would|Will|Shall|Ought|Have|Has|Had|Was|Were|Is|Am|Are|Be|Been|Being|Do|Does|Did|Done|Doing|Go|Goes|Went|Gone|Going|Come|Comes|Came|Come|Coming|Take|Takes|Took|Taken|Taking|Give|Gives|Gave|Given|Giving|Make|Makes|Made|Making|Break|Breaks|Broke|Broken|Breaking|Build|Builds|Built|Building|Send|Sends|Sent|Sending|Receive|Receives|Received|Receiving|Open|Opens|Opened|Opening|Close|Closes|Closed|Closing|Start|Starts|Started|Starting|Stop|Stops|Stopped|Stopping|Begin|Begins|Began|Begun|Beginning|End|Ends|Ended|Ending|Finish|Finishes|Finished|Finishing|Complete|Completes|Completed|Completing|Continue|Continues|Continued|Continuing|Proceed|Proceeds|Proceeded|Proceeding|Advance|Advances|Advanced|Advancing|Progress|Progresses|Progressed|Progressing|Move|Moves|Moved|Moving|Change|Changes|Changed|Changing|Transform|Transforms|Transformed|Transforming|Convert|Converts|Converted|Converting|Adapt|Adapts|Adapted|Adapting|Adjust|Adjusts|Adjusted|Adjusting|Modify|Modifies|Modified|Modifying|Update|Updates|Updated|Updating|Upgrade|Upgrades|Upgraded|Upgrading|Downgrade|Downgrades|Downgraded|Downgrading|Improve|Improves|Improved|Improving|Enhance|Enhances|Enhanced|Enhancing|Optimize|Optimizes|Optimized|Optimizing|Refactor|Refactors|Refactored|Refactoring|Debug|Debugs|Debugged|Debugging|Fix|Fixes|Fixed|Fixing|Repair|Repairs|Repaired|Repairing|Maintain|Maintains|Maintained|Maintaining|Support|Supports|Supported|Supporting|Help|Helps|Helped|Helping|Assist|Assists|Assisted|Assisting|Guide|Guides|Guided|Guiding|Direct|Directs|Directed|Directing|Lead|Leads|Led|Leading|Manage|Manages|Managed|Managing|Control|Controls|Controlled|Controlling|Supervise|Supervises|Supervised|Supervising|Oversee|Oversees|Overseen|Overseeing|Monitor|Monitors|Monitored|Monitoring|Track|Tracks|Tracked|Tracking|Follow|Follows|Followed|Following|Watch|Watches|Watched|Watching|Observe|Observes|Observed|Observing|Inspect|Inspects|Inspected|Inspecting|Examine|Examines|Examined|Examining|Analyze|Analyzes|Analyzed|Analyzing|Study|Studies|Studied|Studying|Research|Researches|Researched|Researching|Investigate|Investigates|Investigated|Investigating|Explore|Explores|Explored|Exploring|Discover|Discovers|Discovered|Discovering|Find|Finds|Found|Finding|Search|Searches|Searched|Searching|Look|Looks|Looked|Looking|Seek|Seeks|Sought|Seeking|Hunt|Hunts|Hunted|Hunting|Locate|Locates|Located|Locating|Identify|Identifies|Identified|Identifying|Recognize|Recognizes|Recognized|Recognizing|Detect|Detects|Detected|Detecting|Sense|Senses|Sensed|Sensing|Feel|Feels|Felt|Feeling|Perceive|Perceives|Perceived|Perceiving|Notice|Notices|Noticed|Noticing|Spot|Spots|Spotted|Spotting|Catch|Catches|Caught|Catching|Capture|Captures|Captured|Capturing|Record|Records|Recorded|Recording|Document|Documents|Documented|Documenting|Report|Reports|Reported|Reporting|Log|Logs|Logged|Logging|Track|Tracks|Tracked|Tracking|Measure|Measures|Measured|Measuring|Count|Counts|Counted|Counting|Calculate|Calculates|Calculated|Calculating|Compute|Computes|Computed|Computing|Process|Processes|Processed|Processing|Handle|Handles|Handled|Handling|Deal|Deals|Dealt|Dealing|Manage|Manages|Managed|Managing|Operate|Operates|Operated|Operating|Run|Runs|Ran|Running|Work|Works|Worked|Working|Function|Functions|Functioned|Functioning|Perform|Performs|Performed|Performing|Execute|Executes|Executed|Executing|Implement|Implements|Implemented|Implementing|Apply|Applies|Applied|Applying|Use|Uses|Used|Using|Utilize|Utilizes|Utilized|Utilizing|Employ|Employs|Employed|Employing|Leverage|Leverages|Leveraged|Leveraging|Exploit|Exploits|Exploited|Exploiting|Harness|Harnesses|Harnessed|Harnessing|Capitalize|Capitalizes|Capitalized|Capitalizing|Benefit|Benefits|Benefited|Benefiting|Gain|Gains|Gained|Gaining|Obtain|Obtains|Obtained|Obtaining|Acquire|Acquires|Acquired|Acquiring|Get|Gets|Got|Getting|Receive|Receives|Received|Receiving|Obtain|Obtains|Obtained|Obtaining|Secure|Secures|Secured|Securing|Achieve|Achieves|Achieved|Achieving|Accomplish|Accomplishes|Accomplished|Accomplishing|Attain|Attains|Attained|Attaining|Reach|Reaches|Reached|Reaching|Meet|Meets|Met|Meeting|Satisfy|Satisfies|Satisfied|Satisfying|Fulfill|Fulfills|Fulfilled|Fulfilling|Complete|Completes|Completed|Completing|Finish|Finishes|Finished|Finishing|Conclude|Concludes|Concluded|Concluding|End|Ends|Ended|Ending|Terminate|Terminates|Terminated|Terminating|Stop|Stops|Stopped|Stopping|Cease|Ceases|Ceased|Ceasing|Quit|Quits|Quit|Quitting|Leave|Leaves|Left|Leaving|Exit|Exits|Exited|Exiting|Depart|Departs|Departed|Departing|Go|Goes|Went|Gone|Going|Travel|Travels|Traveled|Traveling|Move|Moves|Moved|Moving|Shift|Shifts|Shifted|Shifting|Transfer|Transfers|Transferred|Transferring|Transport|Transports|Transported|Transporting|Carry|Carries|Carried|Carrying|Bring|Brings|Brought|Bringing|Take|Takes|Took|Taken|Taking|Fetch|Fetches|Fetched|Fetching|Deliver|Delivers|Delivered|Delivering|Send|Sends|Sent|Sending|Ship|Ships|Shipped|Shipping|Mail|Mails|Mailed|Mailing|Distribute|Distributes|Distributed|Distributing|Spread|Spreads|Spread|Spreading|Share|Shares|Shared|Sharing|Broadcast|Broadcasts|Broadcasted|Broadcasting|Publish|Publishes|Published|Publishing|Release|Releases|Released|Releasing|Issue|Issues|Issued|Issuing|Emit|Emits|Emitted|Emitting|Output|Outputs|Outputted|Outputting|Produce|Produces|Produced|Producing|Generate|Generates|Generated|Generating|Create|Creates|Created|Creating|Make|Makes|Made|Making|Build|Builds|Built|Building|Construct|Constructs|Constructed|Constructing|Assemble|Assembles|Assembled|Assembling|Form|Forms|Formed|Forming|Shape|Shapes|Shaped|Shaping|Mold|Molds|Molded|Molding|Craft|Crafts|Crafted|Crafting|Design|Designs|Designed|Designing|Plan|Plans|Planned|Planning|Develop|Develops|Developed|Developing|Evolve|Evolves|Evolved|Evolving|Grow|Grows|Grew|Grown|Growing|Expand|Expands|Expanded|Expanding|Increase|Increases|Increased|Increasing|Rise|Rises|Rose|Risen|Rising|Grow|Grows|Grew|Grown|Growing|Scale|Scales|Scaled|Scaling|Enlarge|Enlarges|Enlarged|Enlarging|Magnify|Magnifies|Magnified|Magnifying|Amplify|Amplifies|Amplified|Amplifying|Boost|Boosts|Boosted|Boosting|Enhance|Enhances|Enhanced|Enhancing|Improve|Improves|Improved|Improving|Upgrade|Upgrades|Upgraded|Upgrading|Advance|Advances|Advanced|Advancing|Progress|Progresses|Progressed|Progressing|Elevate|Elevates|Elevated|Elevating|Lift|Lifts|Lifted|Lifting|Raise|Raises|Raised|Raising|Hoist|Hoists|Hoisted|Hoisting|Lift|Lifts|Lifted|Lifting|Suspend|Suspends|Suspended|Suspending|Hang|Hangs|Hung|Hanging|Dangle|Dangles|Dangled|Dangling|Swing|Swings|Swung|Swinging|Rock|Rocks|Rocked|Rocking|Oscillate|Oscillates|Oscillated|Oscillating|Vibrate|Vibrates|Vibrated|Vibrating|Shake|Shakes|Shook|Shaking|Tremble|Trembles|Trembled|Trembling|Quiver|Quivers|Quivered|Quivering|Shiver|Shivers|Shivered|Shivering|Waver|Wavers|Wavered|Wavering|Flicker|Flickers|Flickered|Flickering|Flutter|Flutters|Fluttered|Fluttering|Pulse|Pulses|Pulsed|Pulsing|Beat|Beats|Beat|Beating|Throb|Throbs|Throbbed|Throbing|Pump|Pumps|Pumped|Pumping|Circulate|Circulates|Circulated|Circulating|Flow|Flows|Flowed|Flowing|Run|Runs|Ran|Running|Stream|Streams|Streamed|Streaming|Gush|Gushes|Gushed|Gushing|Spray|Sprays|Sprayed|Spraying|Shower|Showers|Showered|Showering|Drip|Drips|Dripped|Dripping|Drop|Drops|Dropped|Dropping|Fall|Falls|Fell|Falling|Descend|Descends|Descended|Descending|Sink|Sinks|Sank|Sunk|Sinking|Plunge|Plunges|Plunged|Plunging|Dive|Dives|Dove|Diving|Jump|Jumps|Jumped|Jumping|Leap|Leaps|Leaped|Leaping|Bound|Bounds|Bounded|Bounding|Hop|Hops|Hopped|Hopping|Skip|Skips|Skipped|Skipping|Spring|Springs|Sprang|Sprung|Springing|Bounce|Bounces|Bounced|Bouncing|Rebound|Rebounds|Rebounded|Rebounding|Ricochet|Ricochets|Ricocheted|Ricocheting|Deflect|Deflects|Deflected|Deflecting|Reflect|Reflects|Reflected|Reflecting|Mirror|Mirrors|Mirrored|Mirroring|Echo|Echoes|Echoed|Echoing|Resonate|Resonates|Resonated|Resonating|Vibrate|Vibrates|Vibrated|Vibrating|Oscillate|Oscillates|Oscillated|Oscillating|Fluctuate|Fluctuates|Fluctuated|Fluctuating|Vary|Varies|Varied|Varying|Change|Changes|Changed|Changing|Alter|Alters|Altered|Altering|Modify|Modifies|Modified|Modifying|Adjust|Adjusts|Adjusted|Adjusting|Tune|Tunes|Tuned|Tuning|Calibrate|Calibrates|Calibrated|Calibrating|Set|Sets|Set|Setting|Configure|Configures|Configured|Configuring|Setup|Setups|Setup|Settinging|Install|Installs|Installed|Installing|Mount|Mounts|Mounted|Mounting|Attach|Attaches|Attached|Attaching|Connect|Connects|Connected|Connecting|Link|Links|Linked|Linking|Join|Joins|Joined|Joining|Combine|Combines|Combined|Combining|Merge|Merges|Merged|Merging|Blend|Blends|Blended|Blending|Mix|Mixes|Mixed|Mixing|Stir|Stirs|Stirred|Stirring|Whisk|Whisks|Whisked|Whisking|Fold|Folds|Folded|Folding|Knead|Kneads|Kneaded|Kneading|Mold|Molds|Molded|Molding|Shape|Shapes|Shaped|Shaping|Form|Forms|Formed|Forming|Craft|Crafts|Crafted|Crafting|Fashion|Fashions|Fashioned|Fashioning|Create|Creates|Created|Creating|Make|Makes|Made|Making|Build|Builds|Built|Building|Construct|Constructs|Constructed|Constructing|Erect|Erects|Erected|Erecting|Raise|Raises|Raised|Raising|Elevate|Elevates|Elevated|Elevating|Lift|Lifts|Lifted|Lifting|Hoist|Hoists|Hoisted|Hoisting|Boost|Boosts|Boosted|Boosting|Enhance|Enhances|Enhanced|Enhancing|Improve|Improves|Improved|Improving|Upgrade|Upgrades|Upgraded|Upgrading|Advance|Advances|Advanced|Advancing|Progress|Progresses|Progressed|Progressing|Develop|Develops|Developed|Developing|Evolve|Evolves|Evolved|Evolving|Grow|Grows|Grew|Grown|Growing|Expand|Expands|Expanded|Expanding|Increase|Increases|Increased|Increasing|Rise|Rises|Rose|Risen|Rising|Scale|Scales|Scaled|Scaling|Enlarge|Enlarges|Enlarged|Enlarging|Magnify|Magnifies|Magnified|Magnifying|Amplify|Amplifies|Amplified|Amplifying)/,
            // Component file patterns
            /^(Button|Card|Input|Modal|Dialog|Header|Footer|Sidebar|Navigation|Menu|Form|Table|List|Item|Badge|Avatar|Icon|Spinner|Alert|Toast|Tooltip|Popover|Dropdown|Accordion|Tabs|Switch|Checkbox|Radio|Slider|Progress|Skeleton|Divider|Container|Wrapper|Layout|Grid|Flex|Box|Text|Heading|Title|Label|Paragraph|Link|Image|Video|Audio|Chart|Graph|Map|Calendar|DatePicker|TimePicker|ColorPicker|FileUpload|Search|Filter|Pagination|Breadcrumb|Stepper|Wizard|Carousel|Gallery|Lightbox|Drawer|Panel|Collapsible|Expandable|Tree|Toolbar|StatusBar|AppBar|NavBar|SideBar|Footer|Header|Section|Article|Main|Aside|Figure|Caption|Quote|Code|Pre|Highlight|Syntax|Theme|Color|Style|Variant|Size|Type|Kind|Mode|State|Status|Level|Grade|Rank|Order|Sort|Group|Cluster|Set|Collection|Bundle|Package|Kit|Suite|Library|Framework|System|Platform|Service|Provider|Consumer|Context|Store|State|Data|Model|Entity|Object|Item|Element|Component|Widget|Control|Field|Input|Output|Value|Property|Attribute|Feature|Function|Method|Handler|Callback|Event|Listener|Observer|Subscriber|Publisher|Emitter|Dispatcher|Manager|Controller|Director|Coordinator|Orchestrator|Mediator|Proxy|Facade|Adapter|Decorator|Strategy|Factory|Builder|Prototype|Singleton|Registry|Cache|Pool|Queue|Stack|Heap|Tree|Graph|Node|Edge|Vertex|Link|Connection|Network|Mesh|Grid|Matrix|Array|List|Set|Map|Dictionary|Hash|Table|Record|Row|Column|Cell|Field|Entry|Key|Value|Pair|Tuple|Range|Interval|Span|Slice|Chunk|Block|Segment|Fragment|Piece|Part|Section|Chapter|Page|Document|File|Folder|Directory|Path|Route|URL|URI|Link|Reference|Pointer|Handle|ID|UUID|GUID|Token|Key|Secret|Password|Credential|Auth|Permission|Role|User|Profile|Account|Session|Cookie|Storage|Cache|Memory|Disk|Database|Table|View|Index|Schema|Migration|Seed|Fixture|Mock|Stub|Spy|Fake|Dummy|Placeholder|Template|Layout|Theme|Skin|Style|CSS|SCSS|SASS|Less|Stylus|PostCSS|Tailwind|Bootstrap|Material|Ant|Chakra|MUI|Fluent|Bulma|Foundation|Semantic|UI|UX|Design|Pattern|Architecture|Structure|Hierarchy|Order|Sequence|Flow|Process|Pipeline|Workflow|Task|Job|Worker|Thread|Process|Service|Microservice|API|REST|GraphQL|WebSocket|Event|Message|Queue|Stream|Channel|Topic|Subscription|Notification|Alert|Warning|Error|Success|Info|Debug|Log|Trace|Monitor|Metric|Analytics|Report|Dashboard|Widget|Gauge|Meter|Counter|Timer|Stopwatch|Clock|Alarm|Reminder|Todo|Note|Bookmark|Favorite|Tag|Category|Label|Filter|Search|Query|Sort|Order|Rank|Score|Rating|Review|Comment|Feedback|Survey|Poll|Vote|Like|Dislike|Share|Follow|Subscribe|Join|Leave|Enter|Exit|Start|Stop|Pause|Resume|Play|Record|Upload|Download|Import|Export|Backup|Restore|Sync|Merge|Split|Join|Connect|Disconnect|Link|Unlink|Bind|Unbind|Attach|Detach|Mount|Unmount|Install|Uninstall|Deploy|Undeploy|Build|Compile|Transpile|Bundle|Package|Publish|Release|Version|Tag|Branch|Merge|Conflict|Resolve|Review|Approve|Reject|Request|Response|Call|Invoke|Execute|Run|Start|Stop|Kill|Terminate|Cancel|Abort|Retry|Repeat|Loop|Iterate|Recurse|Traverse|Navigate|Browse|Search|Find|Locate|Detect|Identify|Recognize|Classify|Categorize|Group|Sort|Filter|Match|Compare|Diff|Patch|Update|Modify|Change|Edit|Delete|Remove|Add|Insert|Append|Prepend|Push|Pop|Shift|Unshift|Splice|Slice|Copy|Clone|Duplicate|Mirror|Reflect|Invert|Reverse|Rotate|Flip|Scale|Resize|Crop|Trim|Cut|Paste|Undo|Redo|Reset|Clear|Empty|Fill|Load|Save|Store|Retrieve|Fetch|Get|Set|Update|Delete|Create|Read|Write|Execute|Compile|Interpret|Parse|Validate|Verify|Check|Test|Assert|Assume|Expect|Require|Need|Want|Should|Must|Can|May|Might|Could|Would|Will|Shall|Ought|Have|Has|Had|Was|Were|Is|Am|Are|Be|Been|Being|Do|Does|Did|Done|Doing|Go|Goes|Went|Gone|Going|Come|Comes|Came|Come|Coming|Take|Takes|Took|Taken|Taking|Give|Gives|Gave|Given|Giving|Make|Makes|Made|Making|Break|Breaks|Broke|Broken|Breaking|Build|Builds|Built|Building|Send|Sends|Sent|Sending|Receive|Receives|Received|Receiving|Open|Opens|Opened|Opening|Close|Closes|Closed|Closing|Start|Starts|Started|Starting|Stop|Stops|Stopped|Stopping|Begin|Begins|Began|Begun|Beginning|End|Ends|Ended|Ending|Finish|Finishes|Finished|Finishing|Complete|Completes|Completed|Completing|Continue|Continues|Continued|Continuing|Proceed|Proceeds|Proceeded|Proceeding|Advance|Advances|Advanced|Advancing|Progress|Progresses|Progressed|Progressing|Move|Moves|Moved|Moving|Change|Changes|Changed|Changing|Transform|Transforms|Transformed|Transforming|Convert|Converts|Converted|Converting|Adapt|Adapts|Adapted|Adapting|Adjust|Adjusts|Adjusted|Adjusting|Modify|Modifies|Modified|Modifying|Update|Updates|Updated|Updating|Upgrade|Upgrades|Upgraded|Upgrading|Downgrade|Downgrades|Downgraded|Downgrading|Improve|Improves|Improved|Improving|Enhance|Enhances|Enhanced|Enhancing|Optimize|Optimizes|Optimized|Optimizing|Refactor|Refactors|Refactored|Refactoring|Debug|Debugs|Debugged|Debugging|Fix|Fixes|Fixed|Fixing|Repair|Repairs|Repaired|Repairing|Maintain|Maintains|Maintained|Maintaining|Support|Supports|Supported|Supporting|Help|Helps|Helped|Helping|Assist|Assists|Assisted|Assisting|Guide|Guides|Guided|Guiding|Direct|Directs|Directed|Directing|Lead|Leads|Led|Leading|Manage|Manages|Managed|Managing|Control|Controls|Controlled|Controlling|Supervise|Supervises|Supervised|Supervising|Oversee|Oversees|Overseen|Overseeing|Monitor|Monitors|Monitored|Monitoring|Track|Tracks|Tracked|Tracking|Follow|Follows|Followed|Following|Watch|Watches|Watched|Watching|Observe|Observes|Observed|Observing|Inspect|Inspects|Inspected|Inspecting|Examine|Examines|Examined|Examining|Analyze|Analyzes|Analyzed|Analyzing|Study|Studies|Studied|Studying|Research|Researches|Researched|Researching|Investigate|Investigates|Investigated|Investigating|Explore|Explores|Explored|Exploring|Discover|Discovers|Discovered|Discovering|Find|Finds|Found|Finding|Search|Searches|Searched|Searching|Look|Looks|Looked|Looking|Seek|Seeks|Sought|Seeking|Hunt|Hunts|Hunted|Hunting|Locate|Locates|Located|Locating|Identify|Identifies|Identified|Identifying|Recognize|Recognizes|Recognized|Recognizing|Detect|Detects|Detected|Detecting|Sense|Senses|Sensed|Sensing|Feel|Feels|Felt|Feeling|Perceive|Perceives|Perceived|Perceiving|Notice|Notices|Noticed|Noticing|Spot|Spots|Spotted|Spotting|Catch|Catches|Caught|Catching|Capture|Captures|Captured|Capturing|Record|Records|Recorded|Recording|Document|Documents|Documented|Documenting|Report|Reports|Reported|Reporting|Log|Logs|Logged|Logging|Track|Tracks|Tracked|Tracking|Measure|Measures|Measured|Measuring|Count|Counts|Counted|Counting|Calculate|Calculates|Calculated|Calculating|Compute|Computes|Computed|Computing|Process|Processes|Processed|Processing|Handle|Handles|Handled|Handling|Deal|Deals|Dealt|Dealing|Manage|Manages|Managed|Managing|Operate|Operates|Operated|Operating|Run|Runs|Ran|Running|Work|Works|Worked|Working|Function|Functions|Functioned|Functioning|Perform|Performs|Performed|Performing|Execute|Executes|Executed|Executing|Implement|Implements|Implemented|Implementing|Apply|Applies|Applied|Applying|Use|Uses|Used|Using|Utilize|Utilizes|Utilized|Utilizing|Employ|Employs|Employed|Employing|Leverage|Leverages|Leveraged|Leveraging|Exploit|Exploits|Exploited|Exploiting|Harness|Harnesses|Harnessed|Harnessing|Capitalize|Capitalizes|Capitalized|Capitalizing|Benefit|Benefits|Benefited|Benefiting|Gain|Gains|Gained|Gaining|Obtain|Obtains|Obtained|Obtaining|Acquire|Acquires|Acquired|Acquiring|Get|Gets|Got|Getting|Receive|Receives|Received|Receiving|Obtain|Obtains|Obtained|Obtaining|Secure|Secures|Secured|Securing|Achieve|Achieves|Achieved|Achieving|Accomplish|Accomplishes|Accomplished|Accomplishing|Attain|Attains|Attained|Attaining|Reach|Reaches|Reached|Reaching|Meet|Meets|Met|Meeting|Satisfy|Satisfies|Satisfied|Satisfying|Fulfill|Fulfills|Fulfilled|Fulfilling|Complete|Completes|Completed|Completing|Finish|Finishes|Finished|Finishing|Conclude|Concludes|Concluded|Concluding|End|Ends|Ended|Ending|Terminate|Terminates|Terminated|Terminating|Stop|Stops|Stopped|Stopping|Cease|Ceases|Ceased|Ceasing|Quit|Quits|Quit|Quitting|Leave|Leaves|Left|Leaving|Exit|Exits|Exited|Exiting|Depart|Departs|Departed|Departing|Go|Goes|Went|Gone|Going|Travel|Travels|Traveled|Traveling|Move|Moves|Moved|Moving|Shift|Shifts|Shifted|Shifting|Transfer|Transfers|Transferred|Transferring|Transport|Transports|Transported|Transporting|Carry|Carries|Carried|Carrying|Bring|Brings|Brought|Bringing|Take|Takes|Took|Taken|Taking|Fetch|Fetches|Fetched|Fetching|Deliver|Delivers|Delivered|Delivering|Send|Sends|Sent|Sending|Ship|Ships|Shipped|Shipping|Mail|Mails|Mailed|Mailing|Distribute|Distributes|Distributed|Distributing|Spread|Spreads|Spread|Spreading|Share|Shares|Shared|Sharing|Broadcast|Broadcasts|Broadcasted|Broadcasting|Publish|Publishes|Published|Publishing|Release|Releases|Released|Releasing|Issue|Issues|Issued|Issuing|Emit|Emits|Emitted|Emitting|Output|Outputs|Outputted|Outputting|Produce|Produces|Produced|Producing|Generate|Generates|Generated|Generating|Create|Creates|Created|Creating|Make|Makes|Made|Making|Build|Builds|Built|Building|Construct|Constructs|Constructed|Constructing|Assemble|Assembles|Assembled|Assembling|Form|Forms|Formed|Forming|Shape|Shapes|Shaped|Shaping|Mold|Molds|Molded|Molding|Craft|Crafts|Crafted|Crafting|Design|Designs|Designed|Designing|Plan|Plans|Planned|Planning|Develop|Develops|Developed|Developing|Evolve|Evolves|Evolved|Evolving|Grow|Grows|Grew|Grown|Growing|Expand|Expands|Expanded|Expanding|Increase|Increases|Increased|Increasing|Rise|Rises|Rose|Risen|Rising|Grow|Grows|Grew|Grown|Growing|Scale|Scales|Scaled|Scaling|Enlarge|Enlarges|Enlarged|Enlarging|Magnify|Magnifies|Magnified|Magnifying|Amplify|Amplifies|Amplified|Amplifying|Boost|Boosts|Boosted|Boosting|Enhance|Enhances|Enhanced|Enhancing|Improve|Improves|Improved|Improving|Upgrade|Upgrades|Upgraded|Upgrading|Advance|Advances|Advanced|Advancing|Progress|Progresses|Progressed|Progressing|Elevate|Elevates|Elevated|Elevating|Lift|Lifts|Lifted|Lifting|Raise|Raises|Raised|Raising|Hoist|Hoists|Hoisted|Hoisting|Lift|Lifts|Lifted|Lifting|Suspend|Suspends|Suspended|Suspending|Hang|Hangs|Hung|Hanging|Dangle|Dangles|Dangled|Dangling|Swing|Swings|Swung|Swinging|Rock|Rocks|Rocked|Rocking|Oscillate|Oscillates|Oscillated|Oscillating|Vibrate|Vibrates|Vibrated|Vibrating|Shake|Shakes|Shook|Shaking|Tremble|Trembles|Trembled|Trembling|Quiver|Quivers|Quivered|Quivering|Shiver|Shivers|Shivered|Shivering|Waver|Wavers|Wavered|Wavering|Flicker|Flickers|Flickered|Flickering|Flutter|Flutters|Fluttered|Fluttering|Pulse|Pulses|Pulsed|Pulsing|Beat|Beats|Beat|Beating|Throb|Throbs|Throbbed|Throbing|Pump|Pumps|Pumped|Pumping|Circulate|Circulates|Circulated|Circulating|Flow|Flows|Flowed|Flowing|Run|Runs|Ran|Running|Stream|Streams|Streamed|Streaming|Gush|Gushes|Gushed|Gushing|Spray|Sprays|Sprayed|Spraying|Shower|Showers|Showered|Showering|Drip|Drips|Dripped|Dripping|Drop|Drops|Dropped|Dropping|Fall|Falls|Fell|Falling|Descend|Descends|Descended|Descending|Sink|Sinks|Sank|Sunk|Sinking|Plunge|Plunges|Plunged|Plunging|Dive|Dives|Dove|Diving|Jump|Jumps|Jumped|Jumping|Leap|Leaps|Leaped|Leaping|Bound|Bounds|Bounded|Bounding|Hop|Hops|Hopped|Hopping|Skip|Skips|Skipped|Skipping|Spring|Springs|Sprang|Sprung|Springing|Bounce|Bounces|Bounced|Bouncing|Rebound|Rebounds|Rebounded|Rebounding|Ricochet|Ricochets|Ricocheted|Ricocheting|Deflect|Deflects|Deflected|Deflecting|Reflect|Reflects|Reflected|Reflecting|Mirror|Mirrors|Mirrored|Mirroring|Echo|Echoes|Echoed|Echoing|Resonate|Resonates|Resonated|Resonating|Vibrate|Vibrates|Vibrated|Vibrating|Oscillate|Oscillates|Oscillated|Oscillating|Fluctuate|Fluctuates|Fluctuated|Fluctuating|Vary|Varies|Varied|Varying|Change|Changes|Changed|Changing|Alter|Alters|Altered|Altering|Modify|Modifies|Modified|Modifying|Adjust|Adjusts|Adjusted|Adjusting|Tune|Tunes|Tuned|Tuning|Calibrate|Calibrates|Calibrated|Calibrating|Set|Sets|Set|Setting|Configure|Configures|Configured|Configuring|Setup|Setups|Setup|Settinging|Install|Installs|Installed|Installing|Mount|Mounts|Mounted|Mounting|Attach|Attaches|Attached|Attaching|Connect|Connects|Connected|Connecting|Link|Links|Linked|Linking|Join|Joins|Joined|Joining|Combine|Combines|Combined|Combining|Merge|Merges|Merged|Merging|Blend|Blends|Blended|Blending|Mix|Mixes|Mixed|Mixing|Stir|Stirs|Stirred|Stirring|Whisk|Whisks|Whisked|Whisking|Fold|Folds|Folded|Folding|Knead|Kneads|Kneaded|Kneading|Mold|Molds|Molded|Molding|Shape|Shapes|Shaped|Shaping|Form|Forms|Formed|Forming|Craft|Crafts|Crafted|Crafting|Fashion|Fashions|Fashioned|Fashioning|Create|Creates|Created|Creating|Make|Makes|Made|Making|Build|Builds|Built|Building|Construct|Constructs|Constructed|Constructing|Erect|Erects|Erected|Erecting|Raise|Raises|Raised|Raising|Elevate|Elevates|Elevated|Elevating|Lift|Lifts|Lifted|Lifting|Hoist|Hoists|Hoisted|Hoisting|Boost|Boosts|Boosted|Boosting|Enhance|Enhances|Enhanced|Enhancing|Improve|Improves|Improved|Improving|Upgrade|Upgrades|Upgraded|Upgrading|Advance|Advances|Advanced|Advancing|Progress|Progresses|Progressed|Progressing|Develop|Develops|Developed|Developing|Evolve|Evolves|Evolved|Evolving|Grow|Grows|Grew|Grown|Growing|Expand|Expands|Expanded|Expanding|Increase|Increases|Increased|Increasing|Rise|Rises|Rose|Risen|Rising|Scale|Scales|Scaled|Scaling|Enlarge|Enlarges|Enlarged|Enlarging|Magnify|Magnifies|Magnified|Magnifying|Amplify|Amplifies|Amplified|Amplifying)/
        ];
        // Check if it's in a components directory
        const isInComponentsDir = /components|src\/components/.test(filePath);
        // Check if filename suggests it's a component
        const isComponentName = componentPatterns.some(pattern => pattern.test(fileName));
        // Check if directory name suggests it's a component
        const isComponentDir = componentPatterns.some(pattern => pattern.test(dirName));
        // Page indicators (exclude these)
        const pagePatterns = [
            /page|index|app|layout|route|api/i,
            /_app|_document|_error/i,
            /loading|error|not-found/i
        ];
        const isPageName = pagePatterns.some(pattern => pattern.test(fileName));
        const isPageDir = pagePatterns.some(pattern => pattern.test(dirName));
        // Determine if it's a component
        return (isInComponentsDir || isComponentName || isComponentDir) && !isPageName && !isPageDir;
    }
}
exports.PreviewGenerator = PreviewGenerator;
//# sourceMappingURL=previewGenerator.js.map