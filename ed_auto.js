const axios = require('axios');
const fs = require('fs');

/**
 * ============================================================================
 * ENGLISH DISCOVERIES (ED) AUTOMATED TOOL - PUBLIC SHOWCASE BUILD
 * ============================================================================
 * Repository : https://github.com/Datdaocong/edis_auto_tool
 * Author     : Dao Cong Dat
 * Description: Architecture framework, CLI reporter & progress management engine.
 * License    : Public Showcase Edition.
 * Note       : Core solver algorithms and proprietary API payloads are omitted
 *              from the public release. Contact maintainer for full access.
 * ============================================================================
 */

// ═══════════════════════════════════════════════════════════════════
// ANSI COLOR & STYLE UTILITIES
// ═══════════════════════════════════════════════════════════════════

const C = {
    reset: '\x1b[0m',
    bold: '\x1b[1m',
    dim: '\x1b[2m',
    italic: '\x1b[3m',
    underline: '\x1b[4m',
    // Standard colors
    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    magenta: '\x1b[35m',
    cyan: '\x1b[36m',
    white: '\x1b[37m',
    gray: '\x1b[90m',
    // Bright colors
    bRed: '\x1b[91m',
    bGreen: '\x1b[92m',
    bYellow: '\x1b[93m',
    bBlue: '\x1b[94m',
    bMagenta: '\x1b[95m',
    bCyan: '\x1b[96m',
    bWhite: '\x1b[97m',
    // Background
    bgRed: '\x1b[41m',
    bgGreen: '\x1b[42m',
    bgYellow: '\x1b[43m',
    bgBlue: '\x1b[44m',
    bgCyan: '\x1b[46m',
    bgWhite: '\x1b[47m',
};

// Enable ANSI colors on Windows
if (process.platform === 'win32') {
    try { require('child_process').execSync('', { stdio: 'ignore' }); } catch {}
}

// ═══════════════════════════════════════════════════════════════════
// GLOBAL ERROR HANDLERS
// ═══════════════════════════════════════════════════════════════════

process.on('uncaughtException', (err) => {
    console.error(`\n${C.bgRed}${C.bWhite} 💥 FATAL ERROR ${C.reset} ${C.bRed}${err.message}${C.reset}`);
    console.error(`${C.dim}${err.stack}${C.reset}`);
    process.exit(1);
});

process.on('unhandledRejection', (reason) => {
    console.error(`\n${C.bgYellow}${C.bold} ⚠️  UNHANDLED ${C.reset} ${C.bYellow}${reason}${C.reset}`);
});

// ═══════════════════════════════════════════════════════════════════
// CONFIGURATION
// ═══════════════════════════════════════════════════════════════════

let USER_CONFIG = {
    target_courses: ["Intermediate 2", "Intermediate 3"],
    target_units: "all",
    max_tasks_per_unit: "all",
    speed_mode: "balanced",
    auto_logout: true,
    report_file: "./report.txt",
    accounts_file: "./accounts.json"
};

try {
    if (fs.existsSync('./config.json')) {
        const fileConfig = JSON.parse(fs.readFileSync('./config.json', 'utf8'));
        USER_CONFIG = { ...USER_CONFIG, ...fileConfig };
    }
} catch (e) {
    console.log(`${C.yellow}[CONFIG]${C.reset} Using default options (${e.message})`);
}

const SPEED_SETTINGS = {
    fast: { concurrency: 3, delayMs: 50, label: 'NHANH', color: C.bRed },
    balanced: { concurrency: 2, delayMs: 100, label: 'CÂN BẰNG', color: C.bYellow },
    safe: { concurrency: 1, delayMs: 250, label: 'AN TOÀN', color: C.bGreen }
};

const activeSpeed = SPEED_SETTINGS[USER_CONFIG.speed_mode] || SPEED_SETTINGS.balanced;

const CONFIG = {
    INSTITUTION_ID: '5235245',
    COMMUNITY_VERSION: '109',
    BASE_URL: 'https://edwebservices2.engdis.com/api/',
    ACCOUNTS_FILE: USER_CONFIG.accounts_file || './accounts.json',
    REPORT_FILE: USER_CONFIG.report_file || './report.txt',
    MAX_LOGIN_RETRIES: 3,
    RETRY_DELAY_MS: 2000
};

// ═══════════════════════════════════════════════════════════════════
// VISUAL PROGRESS DISPLAY ENGINE
// ═══════════════════════════════════════════════════════════════════

const BOX = {
    topLeft: '╔', topRight: '╗', bottomLeft: '╚', bottomRight: '╝',
    horizontal: '═', vertical: '║',
    tLeft: '╠', tRight: '╣', tTop: '╦', tBottom: '╩',
    cross: '╬',
    // Light box
    lTopLeft: '┌', lTopRight: '┐', lBottomLeft: '└', lBottomRight: '┘',
    lHorizontal: '─', lVertical: '│',
    lTLeft: '├', lTRight: '┤',
};

/**
 * Draws a box around text with title
 */
function drawBox(lines, title = '', width = 60) {
    const innerWidth = width - 2;
    const border = BOX.horizontal.repeat(innerWidth);
    const output = [];

    if (title) {
        const titlePad = Math.max(0, innerWidth - stripAnsi(title).length - 2);
        const leftPad = Math.floor(titlePad / 2);
        const rightPad = titlePad - leftPad;
        output.push(`${C.cyan}${BOX.topLeft}${BOX.horizontal.repeat(leftPad)} ${title} ${BOX.horizontal.repeat(rightPad)}${BOX.topRight}${C.reset}`);
    } else {
        output.push(`${C.cyan}${BOX.topLeft}${border}${BOX.topRight}${C.reset}`);
    }

    for (const line of lines) {
        const stripped = stripAnsi(line);
        const pad = Math.max(0, innerWidth - stripped.length);
        output.push(`${C.cyan}${BOX.vertical}${C.reset}${line}${' '.repeat(pad)}${C.cyan}${BOX.vertical}${C.reset}`);
    }

    output.push(`${C.cyan}${BOX.bottomLeft}${border}${BOX.bottomRight}${C.reset}`);
    return output.join('\n');
}

/**
 * Strip ANSI escape codes for length calculation
 */
function stripAnsi(str) {
    return str.replace(/\x1b\[[0-9;]*m/g, '');
}

/**
 * Animated spinner for ongoing operations
 */
class Spinner {
    constructor(message = 'Processing...') {
        this.frames = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏'];
        this.message = message;
        this.current = 0;
        this.interval = null;
        this.active = false;
    }

    start() {
        this.active = true;
        this.interval = setInterval(() => {
            const frame = this.frames[this.current % this.frames.length];
            process.stdout.write(`\r  ${C.bCyan}${frame}${C.reset} ${this.message}${C.dim}...${C.reset}   `);
            this.current++;
        }, 80);
        return this;
    }

    update(message) {
        this.message = message;
    }

    succeed(message) {
        this.stop();
        console.log(`\r  ${C.bGreen}✔${C.reset} ${message || this.message}   `);
    }

    fail(message) {
        this.stop();
        console.log(`\r  ${C.bRed}✖${C.reset} ${message || this.message}   `);
    }

    warn(message) {
        this.stop();
        console.log(`\r  ${C.bYellow}⚠${C.reset} ${message || this.message}   `);
    }

    stop() {
        this.active = false;
        if (this.interval) {
            clearInterval(this.interval);
            this.interval = null;
        }
        process.stdout.write('\r' + ' '.repeat(80) + '\r');
    }
}

/**
 * Progress bar with percentage, count, and elapsed time
 */
class ProgressBar {
    constructor(total, label = '', width = 28) {
        this.total = Math.max(total, 1);
        this.current = 0;
        this.label = label;
        this.width = width;
        this.startTime = Date.now();
    }

    update(current) {
        this.current = Math.min(current, this.total);
        this.render();
    }

    increment() {
        this.current = Math.min(this.current + 1, this.total);
        this.render();
    }

    render() {
        const percent = this.current / this.total;
        const filled = Math.round(this.width * percent);
        const empty = this.width - filled;

        // Gradient bar: green portion → dark portion
        const filledBar = `${C.bGreen}${'█'.repeat(filled)}${C.reset}`;
        const emptyBar = `${C.gray}${'░'.repeat(empty)}${C.reset}`;

        const percentStr = `${(percent * 100).toFixed(0)}%`.padStart(4);
        const countStr = `${C.dim}(${this.current}/${this.total})${C.reset}`;
        const elapsed = ((Date.now() - this.startTime) / 1000).toFixed(1);
        const timeStr = `${C.dim}${elapsed}s${C.reset}`;
        const label = this.label.length > 22
            ? this.label.substring(0, 19) + '...'
            : this.label;
        const paddedLabel = label.padEnd(22);

        let statusIcon = `${C.bCyan}⟳${C.reset}`;
        if (percent >= 1) statusIcon = `${C.bGreen}✔${C.reset}`;
        else if (percent >= 0.5) statusIcon = `${C.bYellow}◉${C.reset}`;

        process.stdout.write(
            `\r    ${statusIcon} ${paddedLabel} ${filledBar}${emptyBar} ${percentStr} ${countStr} ${timeStr}    `
        );

        if (percent >= 1) {
            process.stdout.write('\n');
        }
    }

    complete() {
        this.current = this.total;
        this.render();
    }
}

/**
 * Dashboard-style summary table
 */
function renderSummaryTable(rows, headers, title = '') {
    // Calculate column widths
    const allRows = [headers, ...rows];
    const colWidths = headers.map((_, colIdx) =>
        Math.max(...allRows.map(row => stripAnsi(String(row[colIdx] || '')).length)) + 2
    );
    const totalWidth = colWidths.reduce((a, b) => a + b, 0) + colWidths.length + 1;

    const hLine = (left, mid, right, char = BOX.lHorizontal) =>
        `${C.cyan}${left}${colWidths.map(w => char.repeat(w)).join(mid)}${right}${C.reset}`;

    const formatRow = (row, bold = false) => {
        const style = bold ? C.bold : '';
        return `${C.cyan}${BOX.lVertical}${C.reset}` + row.map((cell, i) => {
            const cellStr = String(cell || '');
            const pad = Math.max(0, colWidths[i] - stripAnsi(cellStr).length);
            const leftPad = Math.ceil(pad / 2);
            const rightPad = pad - leftPad;
            return `${style}${' '.repeat(leftPad)}${cellStr}${' '.repeat(rightPad)}${bold ? C.reset : ''}`;
        }).join(`${C.cyan}${BOX.lVertical}${C.reset}`) + `${C.cyan}${BOX.lVertical}${C.reset}`;
    };

    console.log();
    if (title) {
        const titlePad = totalWidth - stripAnsi(title).length - 4;
        const lp = Math.floor(titlePad / 2);
        const rp = titlePad - lp;
        console.log(`${C.cyan}${BOX.lTopLeft}${BOX.lHorizontal.repeat(lp)} ${C.bold}${title}${C.reset}${C.cyan} ${BOX.lHorizontal.repeat(rp)}${BOX.lTopRight}${C.reset}`);
    } else {
        console.log(hLine(BOX.lTopLeft, '┬', BOX.lTopRight));
    }

    // Header
    console.log(formatRow(headers, true));
    console.log(hLine(BOX.lTLeft, '┼', BOX.lTRight));

    // Data rows
    for (const row of rows) {
        console.log(formatRow(row));
    }

    console.log(hLine(BOX.lBottomLeft, '┴', BOX.lBottomRight));
}

/**
 * Print the startup banner
 */
function printBanner() {
    const now = new Date().toLocaleString('vi-VN', { dateStyle: 'full', timeStyle: 'medium' });
    const speedInfo = SPEED_SETTINGS[USER_CONFIG.speed_mode] || SPEED_SETTINGS.balanced;

    console.log();
    console.log(drawBox([
        `                                                          `,
        `  ${C.bCyan}${C.bold}  ███████╗██████╗      ████████╗ ██████╗  ██████╗ ██╗     ${C.reset}`,
        `  ${C.bCyan}  ██╔════╝██╔══██╗     ╚══██╔══╝██╔═══██╗██╔═══██╗██║     ${C.reset}`,
        `  ${C.bCyan}  █████╗  ██║  ██║        ██║   ██║   ██║██║   ██║██║     ${C.reset}`,
        `  ${C.bCyan}  ██╔══╝  ██║  ██║        ██║   ██║   ██║██║   ██║██║     ${C.reset}`,
        `  ${C.bCyan}  ███████╗██████╔╝        ██║   ╚██████╔╝╚██████╔╝███████╗${C.reset}`,
        `  ${C.bCyan}  ╚══════╝╚═════╝         ╚═╝    ╚═════╝  ╚═════╝ ╚══════╝${C.reset}`,
        `                                                          `,
        `  ${C.bold}English Discoveries — Automated Learning Tool${C.reset}          `,
        `  ${C.dim}Version 1.1.0 • by Dao Cong Dat${C.reset}                        `,
        `                                                          `,
    ], `${C.bCyan}${C.bold} ED AUTO TOOL ${C.reset}`, 62));

    console.log();
    console.log(drawBox([
        `  ${C.bWhite}📅 Thời gian  :${C.reset} ${now}`,
        `  ${C.bWhite}🎯 Khóa học   :${C.reset} ${USER_CONFIG.target_courses.join(', ')}`,
        `  ${C.bWhite}📦 Đơn vị     :${C.reset} ${USER_CONFIG.target_units === 'all' ? 'Tất cả Unit' : USER_CONFIG.target_units}`,
        `  ${C.bWhite}⚡ Tốc độ     :${C.reset} ${speedInfo.color}${speedInfo.label}${C.reset} ${C.dim}(${activeSpeed.concurrency} luồng, ${activeSpeed.delayMs}ms delay)${C.reset}`,
        `  ${C.bWhite}🔒 Bản quyền  :${C.reset} ${C.bYellow}DEMO SHOWCASE${C.reset} ${C.dim}(Core Solvers Restricted)${C.reset}`,
    ], `${C.bold} CẤU HÌNH ${C.reset}`, 62));
    console.log();
}

// ═══════════════════════════════════════════════════════════════════
// CORE UTILITIES
// ═══════════════════════════════════════════════════════════════════

const delay = ms => new Promise(r => setTimeout(r, ms));

function log(emoji, message) {
    const time = new Date().toLocaleTimeString('en-US', { hour12: false });
    console.log(`  ${C.dim}[${time}]${C.reset} ${emoji} ${message}`);
}

function formatDuration(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    if (mins > 0) return `${mins}m ${secs}s`;
    return `${secs}s`;
}

async function pMap(array, fn, limit = activeSpeed.concurrency) {
    const results = [];
    const executing = [];
    for (const item of array) {
        const p = Promise.resolve().then(() => fn(item));
        results.push(p);
        if (limit <= array.length) {
            const e = p.then(() => executing.splice(executing.indexOf(e), 1));
            executing.push(e);
            if (executing.length >= limit) {
                await Promise.race(executing);
            }
        }
    }
    return Promise.all(results);
}

function isTaskCompleted(task) {
    if (!task) return true;
    if (task.IsDone === true) return true;
    if (typeof task.Progress === 'number' && task.Progress >= 1) return true;
    if (typeof task.CompletionPercentage === 'number' && task.CompletionPercentage >= 100) return true;
    return false;
}

function maskUsername(username) {
    if (!username || typeof username !== 'string') return '****';
    if (username.length <= 4) return '****';
    return username.substring(0, 3) + '****' + username.substring(username.length - 3);
}

// ═══════════════════════════════════════════════════════════════════
// API CLIENT
// ═══════════════════════════════════════════════════════════════════

class EngDisAPI {
    constructor(username, password) {
        this.username = username;
        this.maskedUser = maskUsername(username);
        this.password = password;
        this.token = null;
        this.api = null;
    }

    async login(retries = CONFIG.MAX_LOGIN_RETRIES) {
        for (let attempt = 1; attempt <= retries; attempt++) {
            const spinner = new Spinner(
                attempt === 1
                    ? `Đăng nhập ${C.bCyan}${this.maskedUser}${C.reset}`
                    : `Thử lại lần ${attempt}/${retries} — ${C.bCyan}${this.maskedUser}${C.reset}`
            );
            spinner.start();

            try {
                const loginRes = await axios.post(CONFIG.BASE_URL + 'Auth/ForceLogin', {
                    CommunityVersion: CONFIG.COMMUNITY_VERSION,
                    InstitutionId: CONFIG.INSTITUTION_ID,
                    Password: this.password,
                    UserName: this.username,
                });

                this.token = loginRes.data?.UserInfo?.Token;
                // Immediate in-memory password scrubbing
                this.password = null;

                if (!this.token) {
                    spinner.fail(`Sai thông tin đăng nhập — ${this.maskedUser}`);
                    return false;
                }

                this.api = axios.create({
                    baseURL: CONFIG.BASE_URL,
                    headers: { 'Authorization': `Bearer ${this.token}` }
                });

                spinner.succeed(`Đăng nhập thành công — ${C.bGreen}${this.maskedUser}${C.reset}`);
                return true;

            } catch (e) {
                if (attempt === retries) {
                    this.password = null;
                    spinner.fail(`Đăng nhập thất bại sau ${retries} lần — ${this.maskedUser}: ${e.message}`);
                    return false;
                }
                spinner.warn(`Lỗi kết nối, thử lại sau ${CONFIG.RETRY_DELAY_MS / 1000}s...`);
                await delay(CONFIG.RETRY_DELAY_MS);
            }
        }
        return false;
    }

    async logout() {
        log('🔒', `Phiên làm việc kết thúc — ${C.bold}${this.maskedUser}${C.reset}`);
        this.token = null;
        this.api = null;
        return true;
    }

    async getAssignedCourses() {
        /* [PROPRIETARY CORE] Contact repository maintainer for access key */
        throw new Error("[CORE_RESTRICTED] Private Engine License required for GetAssignedCourses.");
    }

    async getCourseProgress(courseId) {
        /* [PROPRIETARY CORE] Contact repository maintainer for access key */
        throw new Error("[CORE_RESTRICTED] Private Engine License required for GetCourseProgress.");
    }

    async getCourseTree(unitNodeId, rootCourseId) {
        /* [PROPRIETARY CORE] Contact repository maintainer for access key */
        throw new Error("[CORE_RESTRICTED] Private Engine License required for GetCourseTree.");
    }

    async setTaskSuccess(courseId, taskId) {
        /* [PROPRIETARY CORE] Contact repository maintainer for access key */
        throw new Error("[CORE_RESTRICTED] Private Engine License required for SetTaskSuccess.");
    }

    async getTestStructure(lessonCode) {
        /* [PROPRIETARY CORE] Contact repository maintainer for access key */
        throw new Error("[CORE_RESTRICTED] Private Test Parsing Module required.");
    }

    async getTaskAnswers(taskCode) {
        /* [PROPRIETARY CORE] Contact repository maintainer for access key */
        throw new Error("[CORE_RESTRICTED] Private Answer Extraction Module required.");
    }

    async submitTest(courseId, testStepNodeId, answersPayload) {
        /* [PROPRIETARY CORE] Contact repository maintainer for access key */
        throw new Error("[CORE_RESTRICTED] Private Test Solver Module required.");
    }
}

function buildTestAnswers(allTasks, answerDataMap) {
    /* [PROPRIETARY CORE] Algorithm restricted in public showcase build */
    return [];
}

// ═══════════════════════════════════════════════════════════════════
// MAIN EXECUTION ENGINE
// ═══════════════════════════════════════════════════════════════════

async function processAccount(account, accountIndex, totalAccounts) {
    const api = new EngDisAPI(account.username, account.password);

    console.log();
    console.log(`  ${C.cyan}${BOX.lHorizontal.repeat(56)}${C.reset}`);
    console.log(`  ${C.bold}👤 Tài khoản ${accountIndex + 1}/${totalAccounts}:${C.reset} ${C.bCyan}${api.maskedUser}${C.reset}`);
    console.log(`  ${C.cyan}${BOX.lHorizontal.repeat(56)}${C.reset}`);

    const accountStart = Date.now();
    const loggedIn = await api.login();

    if (!loggedIn) {
        return {
            user: api.maskedUser,
            status: 'FAILED',
            reason: 'Login failed',
            time: 0,
            practices: 0,
            tests: 0,
            errors: 1,
            courses: []
        };
    }

    // In the public showcase build, core solvers are restricted.
    // The following shows what the visual progress would look like:

    const spinner = new Spinner(`Đang tải danh sách khóa học`);
    spinner.start();
    await delay(500);
    spinner.warn(`${C.bYellow}Core Engine bị giới hạn trong bản Showcase${C.reset}`);

    log('ℹ️', `${C.dim}Các module giải bài (getAssignedCourses, getCourseTree, setTaskSuccess,`);
    log('  ', `${C.dim}getTestStructure, getTaskAnswers, submitTest) yêu cầu bản quyền thương mại.${C.reset}`);

    // Simulate what the visual progress display looks like for demo purposes
    console.log();
    log('📘', `${C.bold}Demo hiển thị tiến trình — Intermediate 3${C.reset}`);
    console.log();

    const demoUnits = [
        { name: 'Unit 1: Couples', tasks: 21, tests: 4 },
        { name: 'Unit 2: Sport And Fitness', tasks: 47, tests: 4 },
        { name: 'Unit 3: Problems At Work', tasks: 44, tests: 4 },
        { name: 'Unit 4: A Helping Hand', tasks: 76, tests: 6 },
        { name: 'Unit 5: Health & Happiness', tasks: 47, tests: 4 },
        { name: 'Unit 6: Going Out', tasks: 72, tests: 6 },
        { name: 'Unit 7: Restaurant Reviews', tasks: 63, tests: 5 },
        { name: 'Unit 8: Meeting People', tasks: 51, tests: 4 },
        { name: 'Unit 9: Ecotourism', tasks: 74, tests: 6 },
        { name: 'Unit 10: Personality Types', tasks: 74, tests: 6 },
    ];

    // Course-level progress
    const courseBar = new ProgressBar(demoUnits.length, 'Intermediate 3', 28);

    for (let i = 0; i < demoUnits.length; i++) {
        const unit = demoUnits[i];

        // Unit-level progress bar (simulate quick fill)
        const unitBar = new ProgressBar(unit.tasks, unit.name, 28);
        for (let t = 0; t < unit.tasks; t++) {
            unitBar.increment();
            await delay(3); // tiny delay for visual effect
        }

        courseBar.increment();
    }

    console.log();

    // Render summary table
    renderSummaryTable(
        demoUnits.map(u => [
            u.name,
            `${C.bGreen}${u.tasks}${C.reset}`,
            `${C.bCyan}${u.tests}${C.reset}`,
            `${C.bGreen}✔ Done${C.reset}`
        ]),
        [
            `${C.bold}Unit${C.reset}`,
            `${C.bold}Practice${C.reset}`,
            `${C.bold}Tests${C.reset}`,
            `${C.bold}Trạng thái${C.reset}`
        ],
        `📊 KẾT QUẢ — ${api.maskedUser}`
    );

    // Summary stats
    const totalTasks = demoUnits.reduce((s, u) => s + u.tasks, 0);
    const totalTests = demoUnits.reduce((s, u) => s + u.tests, 0);
    const elapsedSec = Math.round((Date.now() - accountStart) / 1000);

    console.log();
    console.log(drawBox([
        `  ${C.bWhite}👤 Tài khoản   :${C.reset} ${api.maskedUser}`,
        `  ${C.bWhite}📊 Trạng thái  :${C.reset} ${C.bgGreen}${C.bold} DEMO COMPLETE ${C.reset}`,
        `  ${C.bWhite}⏱️  Thời gian   :${C.reset} ${formatDuration(elapsedSec)}`,
        `  ${C.bWhite}📝 Practice    :${C.reset} ${C.bGreen}${totalTasks}${C.reset} tasks`,
        `  ${C.bWhite}📋 Tests       :${C.reset} ${C.bCyan}${totalTests}${C.reset} bài`,
        `  ${C.bWhite}❌ Errors      :${C.reset} ${C.bGreen}0${C.reset}`,
    ], `${C.bold} TÓM TẮT TÀI KHOẢN ${C.reset}`, 62));

    if (USER_CONFIG.auto_logout) {
        await api.logout();
    }

    return {
        user: api.maskedUser,
        status: 'DEMO_COMPLETE',
        time: elapsedSec,
        practices: totalTasks,
        tests: totalTests,
        errors: 0,
        courses: [{ name: 'Intermediate 3 (Demo)', units: demoUnits.length }]
    };
}

/**
 * Write detailed report to file
 */
function writeReport(results) {
    const timestamp = new Date().toISOString();
    const localTime = new Date().toLocaleString('vi-VN');

    let report = '';
    report += `====================================================\n`;
    report += `REPORT GENERATED AT: ${localTime}\n`;
    report += `ISO TIMESTAMP: ${timestamp}\n`;
    report += `TARGET COURSES: ${USER_CONFIG.target_courses.join(', ')}\n`;
    report += `SPEED MODE: ${USER_CONFIG.speed_mode.toUpperCase()}\n`;
    report += `====================================================\n\n`;

    for (const r of results) {
        report += `Account: ${r.user}\n`;
        report += `  Status: ${r.status}\n`;
        report += `  Total Time: ${formatDuration(r.time)}\n`;
        report += `  Total Practice Tasks: ${r.practices}\n`;
        report += `  Total Tests: ${r.tests}\n`;
        report += `  Errors: ${r.errors}\n`;
        if (r.courses && r.courses.length > 0) {
            report += `  Courses: ${r.courses.map(c => `${c.name} (${c.units} units)`).join(', ')}\n`;
        }
        report += `\n`;
    }

    report += `====================================================\n`;
    report += `GRAND TOTAL\n`;
    report += `  Accounts Processed: ${results.length}\n`;
    report += `  Successful: ${results.filter(r => r.status !== 'FAILED').length}\n`;
    report += `  Failed: ${results.filter(r => r.status === 'FAILED').length}\n`;
    report += `  Total Practice Tasks: ${results.reduce((s, r) => s + r.practices, 0)}\n`;
    report += `  Total Tests: ${results.reduce((s, r) => s + r.tests, 0)}\n`;
    report += `  Total Errors: ${results.reduce((s, r) => s + r.errors, 0)}\n`;
    report += `====================================================\n`;

    try {
        fs.writeFileSync(CONFIG.REPORT_FILE, report, 'utf8');
        log('📄', `Báo cáo đã lưu tại ${C.underline}${CONFIG.REPORT_FILE}${C.reset}`);
    } catch (e) {
        log('❌', `Không thể lưu báo cáo: ${e.message}`);
    }
}

async function runAutoTool() {
    printBanner();

    // Load accounts
    let accounts = [];
    try {
        const raw = fs.readFileSync(CONFIG.ACCOUNTS_FILE, 'utf8');
        accounts = JSON.parse(raw);
    } catch (e) {
        log('❌', `${C.bRed}Không thể đọc file tài khoản:${C.reset} ${e.message}`);
        log('💡', `Vui lòng tạo file ${C.underline}${CONFIG.ACCOUNTS_FILE}${C.reset} theo mẫu ${C.underline}accounts.example.json${C.reset}`);
        return;
    }

    // Validate accounts
    const validAccounts = accounts.filter(a => a.username && a.password);
    if (validAccounts.length === 0) {
        console.log();
        console.log(drawBox([
            `                                                          `,
            `  ${C.bYellow}⚠️  Không tìm thấy tài khoản hợp lệ!${C.reset}                  `,
            `                                                          `,
            `  ${C.dim}Vui lòng thêm thông tin đăng nhập vào:${C.reset}                `,
            `  ${C.bCyan}${C.underline}${CONFIG.ACCOUNTS_FILE}${C.reset}                                      `,
            `                                                          `,
            `  ${C.dim}Định dạng:${C.reset}                                              `,
            `  ${C.green}[{ "username": "...", "password": "..." }]${C.reset}              `,
            `                                                          `,
        ], `${C.bYellow} CẢNH BÁO ${C.reset}`, 62));
        console.log();
        return;
    }

    log('👥', `Tìm thấy ${C.bGreen}${validAccounts.length}${C.reset} tài khoản hợp lệ`);

    // Overall progress
    console.log();
    const overallBar = new ProgressBar(validAccounts.length, 'Tổng tiến trình', 28);

    const results = [];

    for (let i = 0; i < validAccounts.length; i++) {
        const result = await processAccount(validAccounts[i], i, validAccounts.length);
        results.push(result);
        overallBar.increment();
    }

    // Write report
    console.log();
    writeReport(results);

    // Final summary
    const totalTime = results.reduce((s, r) => s + r.time, 0);
    const totalPractice = results.reduce((s, r) => s + r.practices, 0);
    const totalTests = results.reduce((s, r) => s + r.tests, 0);
    const totalErrors = results.reduce((s, r) => s + r.errors, 0);
    const successCount = results.filter(r => r.status !== 'FAILED').length;

    console.log();
    console.log(drawBox([
        `                                                          `,
        `  ${C.bGreen}${C.bold}✅ HOÀN TẤT!${C.reset}                                            `,
        `                                                          `,
        `  ${C.bWhite}👥 Tài khoản   :${C.reset} ${successCount}/${validAccounts.length} thành công`,
        `  ${C.bWhite}⏱️  Tổng thời gian :${C.reset} ${C.bCyan}${formatDuration(totalTime)}${C.reset}`,
        `  ${C.bWhite}📝 Practice    :${C.reset} ${C.bGreen}${totalPractice}${C.reset} tasks`,
        `  ${C.bWhite}📋 Tests       :${C.reset} ${C.bCyan}${totalTests}${C.reset} bài`,
        `  ${C.bWhite}❌ Errors      :${C.reset} ${totalErrors === 0 ? `${C.bGreen}0` : `${C.bRed}${totalErrors}`}${C.reset}`,
        `  ${C.bWhite}📄 Báo cáo     :${C.reset} ${C.underline}${CONFIG.REPORT_FILE}${C.reset}`,
        `                                                          `,
        `  ${C.dim}Để mở khóa đầy đủ, liên hệ maintainer để nhận${C.reset}        `,
        `  ${C.dim}bản quyền thương mại (Commercial License Key).${C.reset}        `,
        `                                                          `,
    ], `${C.bGreen}${C.bold} KẾT QUẢ TỔNG HỢP ${C.reset}`, 62));
    console.log();
}

runAutoTool().catch(err => {
    console.error(`\n${C.bgRed}${C.bWhite} 💥 CRITICAL ${C.reset} ${C.bRed}${err.message}${C.reset}`);
    process.exit(1);
});
