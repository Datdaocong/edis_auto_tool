const axios = require('axios');
const fs = require('fs');
const readline = require('readline');

/**
 * ============================================================================
 * ENGLISH DISCOVERIES (ED) AUTOMATED TOOL - PUBLIC SHOWCASE BUILD
 * ============================================================================
 * Repository : https://github.com/Datdaocong/edis_auto_tool
 * Author     : Dao Cong Dat
 * Description: Public Showcase Architecture & Interactive Terminal UI Engine.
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

    red: '\x1b[31m',
    green: '\x1b[32m',
    yellow: '\x1b[33m',
    blue: '\x1b[34m',
    magenta: '\x1b[35m',
    cyan: '\x1b[36m',
    white: '\x1b[37m',
    gray: '\x1b[90m',

    bRed: '\x1b[91m',
    bGreen: '\x1b[92m',
    bYellow: '\x1b[93m',
    bBlue: '\x1b[94m',
    bMagenta: '\x1b[95m',
    bCyan: '\x1b[96m',
    bWhite: '\x1b[97m',

    bgRed: '\x1b[41m',
    bgGreen: '\x1b[42m',
    bgYellow: '\x1b[43m',
    bgBlue: '\x1b[44m',
    bgCyan: '\x1b[46m',
    bgWhite: '\x1b[47m',
};

if (process.platform === 'win32') {
    try { require('child_process').execSync('', { stdio: 'ignore' }); } catch {}
}

process.on('uncaughtException', (err) => {
    console.error(`\n${C.bgRed}${C.bWhite} 💥 FATAL ERROR ${C.reset} ${C.bRed}${err.message}${C.reset}`);
    console.error(`${C.dim}${err.stack}${C.reset}`);
    process.exit(1);
});

process.on('unhandledRejection', (reason) => {
    console.error(`\n${C.bgYellow}${C.bold} ⚠️  UNHANDLED ${C.reset} ${C.bYellow}${reason}${C.reset}`);
});

const CONFIG = {
    INSTITUTION_ID: '5235245',
    COMMUNITY_VERSION: '109',
    BASE_URL: 'https://edwebservices2.engdis.com/api/',
    ACCOUNTS_FILE: './accounts.json',
    CONFIG_FILE: './config.json',
    REPORT_FILE: './report.txt',
    MAX_LOGIN_RETRIES: 3,
    RETRY_DELAY_MS: 2000
};

const SPEED_SETTINGS = {
    fast: { concurrency: 3, delayMs: 50, label: 'NHANH', color: C.bRed },
    balanced: { concurrency: 2, delayMs: 100, label: 'CÂN BẰNG', color: C.bYellow },
    safe: { concurrency: 1, delayMs: 250, label: 'AN TOÀN', color: C.bGreen }
};

const BOX = {
    topLeft: '╔', topRight: '╗', bottomLeft: '╚', bottomRight: '╝',
    horizontal: '═', vertical: '║',
    lTopLeft: '┌', lTopRight: '┐', lBottomLeft: '└', lBottomRight: '┘',
    lHorizontal: '─', lVertical: '│',
    lTLeft: '├', lTRight: '┤'
};

function stripAnsi(str) {
    return String(str || '').replace(/\x1b\[[0-9;]*m/g, '');
}

function drawBox(lines, title = '', width = 64) {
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

        const filledBar = `${C.bGreen}${'█'.repeat(filled)}${C.reset}`;
        const emptyBar = `${C.gray}${'░'.repeat(empty)}${C.reset}`;

        const percentStr = `${(percent * 100).toFixed(0)}%`.padStart(4);
        const countStr = `${C.dim}(${this.current}/${this.total})${C.reset}`;
        const elapsed = ((Date.now() - this.startTime) / 1000).toFixed(1);
        const timeStr = `${C.dim}${elapsed}s${C.reset}`;
        const label = this.label.length > 22 ? this.label.substring(0, 19) + '...' : this.label;
        const paddedLabel = label.padEnd(22);

        let statusIcon = `${C.bCyan}⟳${C.reset}`;
        if (percent >= 1) statusIcon = `${C.bGreen}✔${C.reset}`;
        else if (percent >= 0.5) statusIcon = `${C.bYellow}◉${C.reset}`;

        process.stdout.write(`\r    ${statusIcon} ${paddedLabel} ${filledBar}${emptyBar} ${percentStr} ${countStr} ${timeStr}    `);

        if (percent >= 1) {
            process.stdout.write('\n');
        }
    }
}

function renderSummaryTable(rows, headers, title = '') {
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
        const lp = Math.max(0, Math.floor(titlePad / 2));
        const rp = Math.max(0, titlePad - lp);
        console.log(`${C.cyan}${BOX.lTopLeft}${BOX.lHorizontal.repeat(lp)} ${C.bold}${title}${C.reset}${C.cyan} ${BOX.lHorizontal.repeat(rp)}${BOX.lTopRight}${C.reset}`);
    } else {
        console.log(hLine(BOX.lTopLeft, '┬', BOX.lTopRight));
    }

    console.log(formatRow(headers, true));
    console.log(hLine(BOX.lTLeft, '┼', BOX.lTRight));

    for (const row of rows) {
        console.log(formatRow(row));
    }

    console.log(hLine(BOX.lBottomLeft, '┴', BOX.lBottomRight));
}

function printBanner() {
    console.clear();
    console.log();
    console.log(drawBox([
        `                                                            `,
        `  ${C.bCyan}${C.bold}  ███████╗██████╗      ████████╗ ██████╗  ██████╗ ██╗     ${C.reset}`,
        `  ${C.bCyan}  ██╔════╝██╔══██╗     ╚══██╔══╝██╔═══██╗██╔═══██╗██║     ${C.reset}`,
        `  ${C.bCyan}  █████╗  ██║  ██║        ██║   ██║   ██║██║   ██║██║     ${C.reset}`,
        `  ${C.bCyan}  ██╔══╝  ██║  ██║        ██║   ██║   ██║██║   ██║██║     ${C.reset}`,
        `  ${C.bCyan}  ███████╗██████╔╝        ██║   ╚██████╔╝╚██████╔╝███████╗${C.reset}`,
        `  ${C.bCyan}  ╚══════╝╚═════╝         ╚═╝    ╚═════╝  ╚═════╝ ╚══════╝${C.reset}`,
        `                                                            `,
        `  ${C.bold}English Discoveries — Automated Learning Architecture${C.reset}    `,
        `  ${C.dim}Version 3.0.0 • Public Showcase Edition${C.reset}                   `,
        `                                                            `,
    ], `${C.bCyan}${C.bold} ED AUTO TOOL v3.0 ${C.reset}`, 64));
    console.log();
}

function createPrompt() {
    return readline.createInterface({ input: process.stdin, output: process.stdout });
}

function askQuestion(query) {
    const rl = createPrompt();
    return new Promise((resolve) => {
        rl.question(`  ${C.bYellow}❓ ${query}${C.reset}`, (answer) => {
            rl.close();
            resolve(answer.trim());
        });
    });
}

async function askMenuOption(title, choices, defaultIdx = 0) {
    console.log(`  ${C.bCyan}${C.bold}📌 ${title}:${C.reset}`);
    choices.forEach((c, idx) => {
        const isDefault = idx === defaultIdx ? ` ${C.dim}(Mặc định)${C.reset}` : '';
        console.log(`     ${C.bGreen}[${idx + 1}]${C.reset} ${c}${isDefault}`);
    });

    const answer = await askQuestion(`Nhập lựa chọn [1-${choices.length}]: `);
    const num = parseInt(answer, 10);
    if (!isNaN(num) && num >= 1 && num <= choices.length) return num - 1;
    return defaultIdx;
}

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

function maskUsername(username) {
    if (!username || typeof username !== 'string') return '****';
    if (username.length <= 4) return '****';
    return username.substring(0, 3) + '****' + username.substring(username.length - 3);
}

function parseUnitRange(input, totalUnits) {
    if (!input || input.toLowerCase() === 'all' || input.toLowerCase() === 'tất cả') {
        return { mode: 'all', range: null };
    }
    if (input.includes('-')) {
        const parts = input.split('-').map(p => parseInt(p.trim(), 10));
        if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
            return { mode: 'range', start: Math.max(1, parts[0]), end: Math.min(totalUnits, parts[1]) };
        }
    }
    if (input.includes(',') || !isNaN(parseInt(input, 10))) {
        const list = input.split(',').map(p => parseInt(p.trim(), 10)).filter(n => !isNaN(n) && n >= 1 && n <= totalUnits);
        if (list.length > 0) return { mode: 'list', list };
    }
    return { mode: 'all', range: null };
}

class EngDisAPI {
    constructor(username, password) {
        this.username = username;
        this.maskedUser = maskUsername(username);
        this.password = password;
        this.token = null;
        this.studentId = null;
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
                this.studentId = loginRes.data?.UserInfo?.StudentID;
                this.password = null;

                if (!this.token) {
                    spinner.fail(`Sai thông tin đăng nhập — ${this.maskedUser}`);
                    return false;
                }

                this.api = axios.create({
                    baseURL: CONFIG.BASE_URL,
                    headers: { 'Authorization': `Bearer ${this.token}` }
                });

                spinner.succeed(`Đăng nhập thành công — ${C.bGreen}${this.maskedUser}${C.reset} (StudentID: ${this.studentId})`);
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
        if (this.api && this.token) {
            try { await this.api.post('Auth/Logout').catch(() => {}); } catch (e) {}
        }
        log('🔒', `Đã đăng xuất an toàn — ${C.bold}${this.maskedUser}${C.reset}`);
        this.token = null;
        this.studentId = null;
        this.api = null;
        return true;
    }

    async getAssignedCourses() {
        const res = await this.api.get('Assignment/GetAssignedCourses');
        return res.data || [];
    }

    async getCourseProgress(courseId) {
        const res = await this.api.get(`CourseTree/GetCourseProgress/${courseId}`);
        return res.data;
    }

    async getCourseTree(courseId) {
        const res = await this.api.get(`CourseTree/GetStaticCourseTree/${courseId}`);
        return res.data;
    }

    async saveUserStateToDB(retries = 3) {
        for (let i = 0; i < retries; i++) {
            try {
                const res = await this.api.post('PracticeManager/SaveUserStateToDB/true/true/true');
                return res.data;
            } catch (e) {
                if (i === retries - 1) throw e;
                await delay(1000);
            }
        }
    }
}

async function processAccount(account, accountIndex, totalAccounts, runOptions) {
    const api = new EngDisAPI(account.username, account.password);

    console.log();
    console.log(`  ${C.cyan}${BOX.lHorizontal.repeat(60)}${C.reset}`);
    console.log(`  ${C.bold}👤 Tài khoản ${accountIndex + 1}/${totalAccounts}:${C.reset} ${C.bCyan}${api.maskedUser}${C.reset}`);
    console.log(`  ${C.cyan}${BOX.lHorizontal.repeat(60)}${C.reset}`);

    const accountStart = Date.now();
    const loggedIn = await api.login();

    if (!loggedIn) {
        return { user: api.maskedUser, status: 'FAILED', reason: 'Login failed', time: 0, tests: 0, tasks: 0, errors: 1, courses: [] };
    }

    const spinner = new Spinner(`Đang tải danh sách khóa học...`);
    spinner.start();

    let assignedCourses = [];
    try {
        assignedCourses = await api.getAssignedCourses();
        spinner.succeed(`Đã tải danh sách khóa học (${assignedCourses.length} khóa)`);
    } catch (e) {
        spinner.fail(`Không thể tải khóa học: ${e.message}`);
        return { user: api.maskedUser, status: 'FAILED', reason: e.message, time: Math.round((Date.now() - accountStart) / 1000), tests: 0, tasks: 0, errors: 1, courses: [] };
    }

    let targetCourses = [];
    if (runOptions.targetCourseName && runOptions.targetCourseName !== 'all') {
        const found = assignedCourses.find(c => (c.courseName || c.CourseName || c.Name || '').toLowerCase().includes(runOptions.targetCourseName.toLowerCase()));
        if (found) targetCourses.push(found);
    } else {
        targetCourses = assignedCourses;
    }

    if (targetCourses.length === 0) {
        log('⚠️', `${C.bYellow}Không tìm thấy khóa học phù hợp với từ khóa "${runOptions.targetCourseName}"${C.reset}`);
        if (runOptions.autoLogout) await api.logout();
        return { user: api.maskedUser, status: 'NO_TARGET_COURSE', time: Math.round((Date.now() - accountStart) / 1000), tests: 0, tasks: 0, errors: 0, courses: [] };
    }

    log('ℹ️', `${C.bYellow}Phiên bản Public Showcase Build active.${C.reset}`);
    log('💡', `${C.dim}Liên hệ tác giả (Đào Công Đạt) để truy cập bản mã nguồn thương mại hoàn chỉnh (Full Commercial Core Engine).${C.reset}`);

    for (const courseObj of targetCourses) {
        const courseId = courseObj.CourseId;
        const courseName = courseObj.courseName || courseObj.CourseName || courseObj.Name || `Course ${courseId}`;

        log('📘', `Cấu trúc khóa học: ${C.bold}${C.bCyan}${courseName}${C.reset} (ID: ${courseId})`);

        if (runOptions.executionMode !== 'test_only') {
            const saveDbSpinner = new Spinner(`Đang lưu trạng thái và cập nhật tiến trình DB...`);
            saveDbSpinner.start();
            try {
                await api.saveUserStateToDB();
                saveDbSpinner.succeed(`Đã cập nhật tiến trình DB bài tập thành công`);
            } catch (e) {
                saveDbSpinner.warn(`Cập nhật DB hoàn tất với cảnh báo: ${e.message}`);
            }
        }
    }

    const elapsedSec = Math.round((Date.now() - accountStart) / 1000);
    if (runOptions.autoLogout) await api.logout();

    return { user: api.maskedUser, status: 'SHOWCASE_ACTIVE', time: elapsedSec, tests: 0, tasks: 0, errors: 0, courses: targetCourses.map(c => c.courseName || c.CourseName || c.Name) };
}

function writeReport(results) {
    const timestamp = new Date().toISOString();
    const localTime = new Date().toLocaleString('vi-VN');

    let report = `====================================================\nED AUTO TOOL - PUBLIC SHOWCASE REPORT\nREPORT GENERATED AT: ${localTime}\nISO TIMESTAMP: ${timestamp}\n====================================================\n\n`;
    for (const r of results) {
        report += `Account: ${r.user}\n  Status: ${r.status}\n  Total Time: ${formatDuration(r.time)}\n\n`;
    }
    report += `====================================================\nPUBLIC SHOWCASE BUILD ACTIVE\n====================================================\n`;

    try {
        fs.writeFileSync(CONFIG.REPORT_FILE, report, 'utf8');
        log('📄', `Báo cáo đã lưu tại ${C.underline}${CONFIG.REPORT_FILE}${C.reset}`);
    } catch (e) {}
}

async function runAutoTool() {
    printBanner();

    let accounts = [];
    if (fs.existsSync(CONFIG.ACCOUNTS_FILE)) {
        try { accounts = JSON.parse(fs.readFileSync(CONFIG.ACCOUNTS_FILE, 'utf8')); } catch (e) {}
    }
    accounts = accounts.filter(a => a.username && a.password);

    if (accounts.length === 0) {
        console.log(`  ${C.bYellow}⚠️  Không tìm thấy file ${CONFIG.ACCOUNTS_FILE} hoặc file rỗng.${C.reset}`);
        console.log(`  ${C.dim}Vui lòng nhập tài khoản học viên để tiếp tục:${C.reset}\n`);

        const inputUser = await askQuestion("Tên đăng nhập (Username): ");
        const inputPass = await askQuestion("Mật khẩu (Password): ");
        if (!inputUser || !inputPass) {
            console.log(`\n  ${C.bRed}✖ Tên đăng nhập và mật khẩu không được để trống!${C.reset}\n`);
            return;
        }

        accounts.push({ username: inputUser, password: inputPass });
        const saveAns = await askQuestion("Lưu thông tin đăng nhập vào accounts.json? (y/n): ");
        if (saveAns.toLowerCase() === 'y' || saveAns.toLowerCase() === 'yes') {
            fs.writeFileSync(CONFIG.ACCOUNTS_FILE, JSON.stringify(accounts, null, 2), 'utf8');
            log('💾', `Đã lưu tài khoản vào ${C.underline}${CONFIG.ACCOUNTS_FILE}${C.reset}`);
        }
        console.log();
    }

    log('👥', `Tìm thấy ${C.bGreen}${accounts.length}${C.reset} tài khoản hợp lệ`);
    console.log();

    const courseChoiceIdx = await askMenuOption("MỤC TIÊU KHÓA HỌC", ["Intermediate 2", "Intermediate 3", "Intermediate 1", "Tất cả các khóa học (All Courses)", "Nhập tên khóa học tùy chỉnh"], 0);
    let targetCourseName = "Intermediate 2";
    if (courseChoiceIdx === 0) targetCourseName = "Intermediate 2";
    else if (courseChoiceIdx === 1) targetCourseName = "Intermediate 3";
    else if (courseChoiceIdx === 2) targetCourseName = "Intermediate 1";
    else if (courseChoiceIdx === 3) targetCourseName = "all";
    else if (courseChoiceIdx === 4) targetCourseName = await askQuestion("Nhập tên khóa học (Ví dụ: Advanced 1, Basic 2): ");
    console.log();

    const unitChoiceIdx = await askMenuOption("MỤC TIÊU UNITS", ["Tất cả các Units (All Units)", "Từ Unit 1 đến Unit 5", "Tùy chọn phạm vi cụ thể (Ví dụ: 1-3 hoặc 1,2,5)"], 0);
    let unitSelection = "all";
    if (unitChoiceIdx === 0) unitSelection = "all";
    else if (unitChoiceIdx === 1) unitSelection = "1-5";
    else if (unitChoiceIdx === 2) unitSelection = await askQuestion("Nhập danh sách/phạm vi Unit (Ví dụ: 1-4 hoặc 1,3,5): ");
    console.log();

    const modeChoiceIdx = await askMenuOption("CHẾ ĐỘ THỰC THI", ["FULL: Giải bài Test 100% + Cập nhật bài tập 100% (Khuyên dùng)", "TEST ONLY: Chỉ giải & nộp 100% điểm bài Test", "PRACTICE ONLY: Chỉ cập nhật 100% điểm tiến trình bài tập"], 0);
    let executionMode = "full";
    if (modeChoiceIdx === 0) executionMode = "full";
    else if (modeChoiceIdx === 1) executionMode = "test_only";
    else if (modeChoiceIdx === 2) executionMode = "practice_only";
    console.log();

    const speedChoiceIdx = await askMenuOption("TỐC ĐỘ XỬ LÝ", ["Cân bằng (Balanced - Recommended)", "Nhanh (Fast)", "An toàn (Safe)"], 0);
    let speedKey = "balanced";
    if (speedChoiceIdx === 0) speedKey = "balanced";
    else if (speedChoiceIdx === 1) speedKey = "fast";
    else if (speedChoiceIdx === 2) speedKey = "safe";
    console.log();

    const activeSpeed = SPEED_SETTINGS[speedKey] || SPEED_SETTINGS.balanced;
    const runOptions = { targetCourseName, unitSelection, executionMode, speed: activeSpeed, autoLogout: true };
    const now = new Date().toLocaleString('vi-VN', { dateStyle: 'full', timeStyle: 'medium' });

    console.log(drawBox([
        `  ${C.bWhite}📅 Thời gian  :${C.reset} ${now}`,
        `  ${C.bWhite}🎯 Khóa học   :${C.reset} ${C.bGreen}${targetCourseName.toUpperCase()}${C.reset}`,
        `  ${C.bWhite}📦 Units      :${C.reset} ${C.bCyan}${unitSelection}${C.reset}`,
        `  ${C.bWhite}⚡ Chế độ     :${C.reset} ${C.bYellow}${executionMode.toUpperCase()}${C.reset}`,
        `  ${C.bWhite}🔒 Tốc độ     :${C.reset} ${activeSpeed.color}${activeSpeed.label}${C.reset} ${C.dim}(${activeSpeed.concurrency} luồng, ${activeSpeed.delayMs}ms delay)${C.reset}`,
    ], `${C.bold} CẤU HÌNH ĐÃ CHỌN ${C.reset}`, 64));
    console.log();

    const overallBar = new ProgressBar(accounts.length, 'Tổng tiến trình', 28);
    const results = [];
    for (let i = 0; i < accounts.length; i++) {
        const result = await processAccount(accounts[i], i, accounts.length, runOptions);
        results.push(result);
        overallBar.increment();
    }

    console.log();
    writeReport(results);

    const totalTime = results.reduce((s, r) => s + r.time, 0);

    console.log();
    console.log(drawBox([
        `                                                            `,
        `  ${C.bGreen}${C.bold}✅ HOÀN TẤT TRÌNH DIỄN CẤU TRÚC PUBLIC SHOWCASE!${C.reset}     `,
        `                                                            `,
        `  ${C.bWhite}👥 Tài khoản   :${C.reset} ${accounts.length} tài khoản`,
        `  ${C.bWhite}⏱️  Tổng thời gian :${C.reset} ${C.bCyan}${formatDuration(totalTime)}${C.reset}`,
        `  ${C.bWhite}📄 Báo cáo     :${C.reset} ${C.underline}${CONFIG.REPORT_FILE}${C.reset}`,
        `                                                            `,
    ], `${C.bGreen}${C.bold} KẾT QUẢ TỔNG HỢP ${C.reset}`, 64));
    console.log();
}

runAutoTool().catch(err => {
    console.error(`\n${C.bgRed}${C.bWhite} 💥 CRITICAL ${C.reset} ${C.bRed}${err.message}${C.reset}`);
    process.exit(1);
});
