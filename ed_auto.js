const axios = require('axios');
const fs = require('fs');

/**
 * ============================================================================
 * ENGLISH DISCOVERIES (ED) AUTOMATED SOLVER TOOL
 * ============================================================================
 * Fully Automated & Configurable Tool.
 * Reads configuration from config.json and accounts from accounts.json.
 * Operates headlessly via ED Web API with zero manual interaction required.
 * ============================================================================
 */

// Default configuration with fallback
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
    console.log(`[CONFIG WARNING] Failed to parse config.json, using defaults (${e.message})`);
}

const SPEED_SETTINGS = {
    fast: { concurrency: 3, delayMs: 50 },
    balanced: { concurrency: 2, delayMs: 100 },
    safe: { concurrency: 1, delayMs: 250 }
};

const activeSpeed = SPEED_SETTINGS[USER_CONFIG.speed_mode] || SPEED_SETTINGS.balanced;

const CONFIG = {
    INSTITUTION_ID: '5235245',
    COMMUNITY_VERSION: '109',
    BASE_URL: 'https://edwebservices2.engdis.com/api/',
    STATIC_BASE_URL: 'https://static.engdis.com/edprod01/edprod/Runtime/Lessons/',
    TASK_MAX_RETRIES: 3,
    ACCOUNTS_FILE: USER_CONFIG.accounts_file || './accounts.json',
    REPORT_FILE: USER_CONFIG.report_file || './report.txt'
};

const delay = ms => new Promise(r => setTimeout(r, ms));

function log(emoji, message) {
    const time = new Date().toLocaleTimeString('en-US', { hour12: false });
    console.log(`[${time}] ${emoji} ${message}`);
}

function formatDuration(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs}s`;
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

class EngDisAPI {
    constructor(username, password) {
        this.username = username;
        this.password = password;
        this.token = null;
        this.api = null;
    }

    async login() {
        let attempts = 5;
        let baseDelay = 1500;
        const fakeHeaders = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
            'Accept': 'application/json, text/plain, */*',
            'Origin': 'https://ed22.engdis.com',
            'Referer': 'https://ed22.engdis.com/ptit',
            'Sec-Ch-Ua': '"Chromium";v="124", "Google Chrome";v="124", "Not-A.Brand";v="99"',
            'Sec-Ch-Ua-Mobile': '?0',
            'Sec-Ch-Ua-Platform': '"Windows"'
        };

        while (attempts > 0) {
            try {
                log('🔄', `Authenticating user: ${this.username}...`);

                const loginRes = await axios.post(CONFIG.BASE_URL + 'Auth/ForceLogin', {
                    CommunityVersion: CONFIG.COMMUNITY_VERSION,
                    InstitutionId: CONFIG.INSTITUTION_ID,
                    Password: this.password,
                    UserName: this.username,
                }, { headers: fakeHeaders, timeout: 20000 });

                const data = loginRes.data;
                this.token = data?.UserInfo?.Token;
                const sessionId = data?.UserInfo?.SessionID;
                if (data?.UserInfo?.CommunityVersion) {
                    CONFIG.COMMUNITY_VERSION = String(data.UserInfo.CommunityVersion);
                }

                if (!this.token) throw new Error('Token not received from server');

                this.api = axios.create({
                    baseURL: CONFIG.BASE_URL,
                    timeout: 25000
                });

                const rawCookies = loginRes.headers['set-cookie'] || [];
                let cookieString = rawCookies.map(c => c.split(';')[0]).filter(c => c && !c.includes('Secure') && !c.includes('HttpOnly')).join('; ');
                if (!cookieString) {
                    cookieString = `Token=${this.token}; SessionID=${sessionId}; InstitutionId=${CONFIG.INSTITUTION_ID}; CommunityVersion=${CONFIG.COMMUNITY_VERSION}`;
                }

                this.api.defaults.headers.common['Authorization'] = `Bearer ${this.token}`;
                this.api.defaults.headers.common['authorization'] = `Bearer ${this.token}`;
                this.api.defaults.headers.common['Cookie'] = cookieString;
                this.api.defaults.headers.common['InstitutionId'] = CONFIG.INSTITUTION_ID;
                Object.assign(this.api.defaults.headers.common, fakeHeaders);

                log('✅', `Authentication successful!`);
                return true;
            } catch (error) {
                log('⚠️', `Login attempt failed (${error.response?.status || 'Network'}): ${error.response?.data?.Message || error.message}. Retrying in ${baseDelay}ms...`);
                attempts--;
                await delay(baseDelay);
                baseDelay *= 1.5;
            }
        }
        log('❌', `Login failed for ${this.username} after multiple retries.`);
        return false;
    }

    async logout() {
        try {
            await this.request('get', 'Auth/Logout');
            log('🔒', `Logged out user ${this.username} successfully.`);
            return true;
        } catch (e) {
            log('⚠️', `Logout error for ${this.username}: ${e.message}`);
            return false;
        }
    }

    async request(method, endpoint, payload = null) {
        let retries = 5;
        let baseDelay = 1000;
        
        while (retries > 0) {
            try {
                if (method === 'get') return await this.api.get(endpoint);
                if (method === 'post') return await this.api.post(endpoint, payload);
            } catch (error) {
                if (error.response && error.response.status === 401) {
                    log('⚠️', `Token expired. Refreshing session...`);
                    await this.login();
                    retries--;
                    await delay(baseDelay);
                } else if (error.response && (error.response.status === 429 || error.response.status >= 500)) {
                    log('⚠️', `Server error (${error.response.status}) on ${endpoint}. Retrying in ${baseDelay}ms...`);
                    await delay(baseDelay);
                    baseDelay *= 1.5;
                    retries--;
                } else {
                    log('❌', `API Error on ${endpoint}: ${error.response?.data?.Message || error.message}`);
                    throw error;
                }
            }
        }
        throw new Error(`Max retries reached for API call: ${endpoint}`);
    }

    async getAssignedCourses() {
        try {
            const { data } = await this.request('get', 'Scheduler/GetSchedulerAssignedCourses');
            return data?.AssignedCourses || [];
        } catch (err) {
            log('⚠️', `Unable to fetch assigned courses (${err.message}).`);
            return [];
        }
    }

    async getCourseProgress(courseId) {
        try {
            const { data } = await this.request('get', `CourseTree/GetCourseProgress/${courseId}`);
            return data?.CourseProgressTree || null;
        } catch (err) {
            log('⚠️', `Unable to fetch course progress for courseId ${courseId} (${err.message}).`);
            return null;
        }
    }

    async getCourseTree(unitNodeId, rootCourseId) {
        const { data } = await this.request('post', `CourseTree/GetUserNodeProgress/${rootCourseId}`, [{
            ParticleId: unitNodeId,
            NodeType: 2,
            LockedNodes: null,
            particleHasProgress: true,
            lowestNodeType: 5
        }]);
        return data[0]?.Children || [];
    }

    async setTaskSuccess(courseId, taskId) {
        try {
            const { data } = await this.request('post', 'Progress/SetProgressPerTask', {
                CourseId: String(courseId),
                ItemId: String(taskId)
            });
            return (data !== undefined && data !== null && !data.error && !data.HasError);
        } catch (err) {
            log('⚠️', `[${taskId}] SetProgress error: ${err.response?.data?.Message || err.message}`);
            return false;
        }
    }

    async setTaskSuccessWithRetry(courseId, taskId, maxRetries = CONFIG.TASK_MAX_RETRIES) {
        let attempt = 0;
        while (attempt < maxRetries) {
            attempt++;
            const success = await this.setTaskSuccess(courseId, taskId);
            if (success) return true;
            log('⚠️', `[${taskId}] Attempt ${attempt}/${maxRetries} failed, retrying...`);
            await delay(1000 * attempt);
        }
        return false;
    }

    async getTestStructure(lessonCode) {
        const cdnUrls = [
            `${CONFIG.STATIC_BASE_URL}${lessonCode}.js`,
            `https://ed20.engdis.com/Runtime/Lessons/${lessonCode}.js`,
            `https://static.engdis.com/edprod01/edprod/Runtime/Lessons/${lessonCode}.js`
        ];

        let lastError = null;
        for (const url of cdnUrls) {
            try {
                const { data } = await axios.get(url, { timeout: 15000 });
                let jsonStr = '';
                const match = data.match(/var\s+lesson\s*=\s*(\{[\s\S]*?\});/);
                if (match && match[1]) {
                    jsonStr = match[1];
                } else if (data.includes('var lesson = ')) {
                    jsonStr = data.split('var lesson = ')[1].split(';')[0];
                }
                if (jsonStr) {
                    return JSON.parse(jsonStr);
                }
            } catch (err) {
                lastError = err;
            }
        }
        throw new Error(`Unable to parse lesson structure JS for code: ${lessonCode} (${lastError?.message || 'CDN Error'})`);
    }

    async getTaskAnswers(taskCode) {
        try {
            const { data } = await this.request('get', `practiceManager/GetItem/0/${taskCode}/23/0/7/`);
            return data;
        } catch (err) {
            log('⚠️', `[${taskCode}] GetItem failed: ${err.response?.data?.Message || err.message}`);
            return null;
        }
    }

    async submitTest(courseId, testStepNodeId, answersPayload) {
        const { data } = await this.request('post', `UserTestV1/SaveUserTest/${courseId}/${testStepNodeId}/true`, { a: answersPayload });
        return data;
    }
}

/**
 * Recursively extracts and flattens all question objects from answerData JSON.
 */
function extractQuestions(answerData) {
    if (!answerData) return [];

    const rawList = answerData.i?.q ||
                    answerData.q ||
                    answerData.i?.questions ||
                    answerData.questions ||
                    answerData.i?.items ||
                    answerData.items ||
                    answerData.i?.cards ||
                    answerData.cards ||
                    answerData.i?.flipCards ||
                    answerData.flipCards ||
                    answerData.data?.i?.q ||
                    (Array.isArray(answerData.i) ? answerData.i : null) ||
                    (Array.isArray(answerData) ? answerData : null) ||
                    [answerData];

    if (!Array.isArray(rawList)) return [];

    const flattened = [];

    function traverse(item) {
        if (!item || typeof item !== 'object') return;

        if (item.q && Array.isArray(item.q)) {
            item.q.forEach(traverse);
            return;
        }
        if (item.questions && Array.isArray(item.questions)) {
            item.questions.forEach(traverse);
            return;
        }
        if (item.subQuestions && Array.isArray(item.subQuestions)) {
            item.subQuestions.forEach(traverse);
            return;
        }
        if (item.parts && Array.isArray(item.parts)) {
            item.parts.forEach(traverse);
            return;
        }
        if (item.sections && Array.isArray(item.sections)) {
            item.sections.forEach(traverse);
            return;
        }

        if (item.al || item.answers || item.options || item.choices || item.pairs || item.cards || item.flipCards || item.matching || item.a) {
            flattened.push(item);
        }
    }

    rawList.forEach(traverse);
    return flattened;
}

function isOptionCorrect(opt) {
    if (!opt) return false;
    return (
        opt.c === "1" ||
        opt.c === 1 ||
        opt.c === true ||
        opt.c === "C" ||
        opt.isCorrect === true ||
        opt.correct === true ||
        opt.isAnswer === true ||
        opt.status === 1 ||
        opt.valid === true
    );
}

function buildTestAnswers(allTasks, answerDataMap) {
    const submitAnswers = [];

    for (const task of allTasks) {
        const { id, code, type } = task;
        const answerData = answerDataMap[code];
        if (!answerData) continue;

        const questions = extractQuestions(answerData);
        if (questions.length === 0) continue;

        const uaList = [];

        questions.forEach((q, qIdx) => {
            const qId = q.id || q.qId || q.questionId || (qIdx + 1);

            const rawAl = q.al ||
                         q.answers ||
                         q.options ||
                         q.choices ||
                         q.pairs ||
                         q.cards ||
                         q.flipCards ||
                         q.items ||
                         q.matching ||
                         (q.a ? [q] : null);

            if (!rawAl) return;

            const correctAnswerList = Array.isArray(rawAl) ? rawAl : [rawAl];
            if (correctAnswerList.length === 0) return;

            const aId = [];

            for (const slot of correctAnswerList) {
                if (!slot) continue;
                const slotId = slot.id || slot.slotId || slot.cardId || slot.sourceId || qId;

                if (slot.a && Array.isArray(slot.a) && slot.a.length > 0) {
                    const correctOptions = slot.a.filter(isOptionCorrect);
                    if (correctOptions.length > 0) {
                        for (const correctOpt of correctOptions) {
                            const optId = correctOpt.id !== undefined ? correctOpt.id : (correctOpt.valId || correctOpt.targetId || correctOpt.val || '1');
                            aId.push([slotId, optId]);
                        }
                    } else if (typeof slot.a[0] === 'object') {
                        const optId = slot.a[0].id !== undefined ? slot.a[0].id : (slot.a[0].valId || '1');
                        aId.push([slotId, optId]);
                    } else {
                        aId.push([slotId, String(slot.a[0])]);
                    }
                } else if (slot.targetId || slot.pairId || slot.matchId || slot.valId || slot.correctId || slot.aId || slot.correctAnswer || slot.correctOption) {
                    const target = slot.targetId || slot.pairId || slot.matchId || slot.valId || slot.correctId || slot.aId || slot.correctAnswer || slot.correctOption;
                    const targetId = typeof target === 'object' ? (target.id || target.valId || '1') : String(target);
                    aId.push([slotId, targetId]);
                } else if (isOptionCorrect(slot)) {
                    const targetId = slot.valId || slot.targetId || slot.a || slot.id || '1';
                    aId.push([slotId, typeof targetId === 'object' ? targetId.id : String(targetId)]);
                } else if (slot.a !== undefined && slot.a !== null && (typeof slot.a === 'string' || typeof slot.a === 'number')) {
                    aId.push([slotId, String(slot.a)]);
                } else if (slot.correctText || slot.text || slot.val) {
                    aId.push([slotId, String(slot.correctText || slot.text || slot.val)]);
                } else {
                    const fallbackTarget = slot.id || '1';
                    aId.push([slotId, fallbackTarget]);
                }
            }

            if (aId.length > 0) {
                uaList.push({ qId: qId, aId: aId });
            }
        });

        if (uaList.length > 0) {
            submitAnswers.push({ iId: id, iCode: code, iType: type, ua: uaList });
        }
    }

    return submitAnswers;
}

async function runAutoTool() {
    console.log(`==================================================`);
    console.log(`🚀 ED AUTO-SOLVER TOOL (FULLY AUTOMATED) 🚀`);
    console.log(`==================================================`);
    console.log(`🎯 Configured Target Courses : ${USER_CONFIG.target_courses.join(', ')}`);
    console.log(`🎯 Configured Target Units   : ${Array.isArray(USER_CONFIG.target_units) ? USER_CONFIG.target_units.join(', ') : USER_CONFIG.target_units}`);
    console.log(`⚡ Speed Mode                : ${USER_CONFIG.speed_mode.toUpperCase()}`);
    console.log(`==================================================\n`);

    let accounts = [];
    try {
        accounts = JSON.parse(fs.readFileSync(CONFIG.ACCOUNTS_FILE, 'utf8'));
    } catch (err) {
        log('🛑', `Failed to parse ${CONFIG.ACCOUNTS_FILE}: ${err.message}`);
        return;
    }

    if (!Array.isArray(accounts) || accounts.length === 0) {
        log('🛑', `No valid accounts found in ${CONFIG.ACCOUNTS_FILE}`);
        return;
    }

    log('📋', `Found ${accounts.length} account(s) to process.\n`);
    
    let reportContent = `====================================================\n`;
    reportContent += `REPORT GENERATED AT: ${new Date().toLocaleString()}\n`;
    reportContent += `TARGET COURSES: ${USER_CONFIG.target_courses.join(', ')}\n`;
    reportContent += `====================================================\n\n`;

    for (let i = 0; i < accounts.length; i++) {
        const { username, password } = accounts[i];
        const accountStartTime = Date.now();
        console.log(`==================================================`);
        log('👤', `Processing Account [${i+1}/${accounts.length}]: ${username}`);
        console.log(`==================================================`);
        
        let accountReport = `Account: ${username}\n`;
        let totalTasksCompleted = 0;
        let totalTestsSubmitted = 0;
        let totalErrors = 0;

        const api = new EngDisAPI(username, password);
        const loginSuccess = await api.login();
        
        if (!loginSuccess) {
            accountReport += `- Status: LOGIN FAILED\n\n`;
            reportContent += accountReport;
            continue;
        }

        try {
            const assignedCourses = await api.getAssignedCourses();
            log('📚', `Assigned Courses Count: ${assignedCourses.length}`);

            for (const targetCourseName of USER_CONFIG.target_courses) {
                const targetCourseNameLower = targetCourseName.trim().toLowerCase();
                const matchedCourse = assignedCourses.find(c => 
                    c.courseName?.trim().toLowerCase() === targetCourseNameLower || 
                    c.courseName?.trim().toLowerCase().includes(targetCourseNameLower)
                );

                if (!matchedCourse) {
                    log('⚠️', `Course "${targetCourseName}" not assigned to account ${username}. Skipping...`);
                    accountReport += `\n📘 Course: ${targetCourseName} - NOT ASSIGNED\n`;
                    continue;
                }

                const courseId = matchedCourse.CourseId;
                const courseTree = await api.getCourseProgress(courseId);
                if (!courseTree) {
                    log('⚠️', `Failed to load progress tree for ${matchedCourse.courseName} (ID: ${courseId})`);
                    continue;
                }

                const courseName = courseTree.Name;
                const units = courseTree.Children || [];
                const courseStartTime = Date.now();

                console.log(`\n📘 ═══════════════════════════════════════════════`);
                log('📘', `Processing Course: ${courseName} (NodeId: ${courseId})`);
                console.log(`📘 ═══════════════════════════════════════════════`);

                accountReport += `\n📘 Course: ${courseName} (NodeId: ${courseId})\n`;
                let courseTasksCompleted = 0;
                let courseTestsSubmitted = 0;

                for (let uIdx = 0; uIdx < units.length; uIdx++) {
                    const unitNum = uIdx + 1;

                    // Filter units based on config
                    if (Array.isArray(USER_CONFIG.target_units) && !USER_CONFIG.target_units.includes(unitNum)) {
                        log('⏭️', `Skipping Unit ${unitNum} as specified in config.json`);
                        continue;
                    }

                    const unitHeader = units[uIdx];
                    const unitStartTime = Date.now();
                    const initialPct = Math.round((unitHeader.Progress || 0) * 100);

                    console.log(`\n📖 ═══ Unit ${unitNum}: ${unitHeader.Name} (Initial: ${initialPct}%) ═══`);

                    const unitLessons = await api.getCourseTree(unitHeader.NodeId, courseId);
                    let unitTasksCompleted = 0;
                    let unitTestsSubmitted = 0;

                    for (const unitLesson of unitLessons) {
                        const lessonCode = unitLesson.Metadata?.Code;

                        // Practice Tasks Process
                        let pendingTasks = [];
                        for (const step of (unitLesson.Children || [])) {
                            if (step.Name === 'Test') continue;
                            for (const task of (step.Children || [])) {
                                if (!isTaskCompleted(task)) {
                                    pendingTasks.push(task);
                                }
                            }
                        }

                        // Max tasks per unit cap check
                        if (typeof USER_CONFIG.max_tasks_per_unit === 'number' && USER_CONFIG.max_tasks_per_unit > 0) {
                            pendingTasks = pendingTasks.slice(0, USER_CONFIG.max_tasks_per_unit);
                        }

                        if (pendingTasks.length > 0) {
                            await pMap(pendingTasks, async (task) => {
                                const success = await api.setTaskSuccessWithRetry(courseId, task.NodeId);
                                if (success) {
                                    log('✅', `[${task.NodeId}] Marked Done: ${task.Name || 'Practice Task'}`);
                                    unitTasksCompleted++;
                                } else {
                                    totalErrors++;
                                    log('❌', `[${task.NodeId}] Failed to complete: ${task.Name || 'Practice Task'}`);
                                }
                                await delay(activeSpeed.delayMs);
                            }, activeSpeed.concurrency);
                        }

                        // Test Tasks Process (Fully Automated Fetch & Submit)
                        const testStep = (unitLesson.Children || []).find(step => step.Name === 'Test');
                        if (testStep && lessonCode) {
                            try {
                                log('📝', `Parsing Test Structure for Lesson [${lessonCode}]...`);
                                const testDataRaw = await api.getTestStructure(lessonCode);

                                const testStepObj = (testDataRaw.steps || []).find(s => 
                                    s.name?.toLowerCase() === 'test' || s.title?.toLowerCase() === 'test'
                                ) || testDataRaw.steps?.[testDataRaw.steps.length - 1];

                                const allTestTasks = testStepObj?.tasks || [];

                                if (allTestTasks.length > 0) {
                                    log('🔍', `Found ${allTestTasks.length} test task(s). Fetching answers...`);
                                    const answerMap = {};
                                    await pMap(allTestTasks, async (task) => {
                                        answerMap[task.code] = await api.getTaskAnswers(task.code);
                                        await delay(activeSpeed.delayMs);
                                    }, activeSpeed.concurrency);

                                    const submitAnswers = buildTestAnswers(allTestTasks, answerMap);
                                    if (submitAnswers.length > 0) {
                                        const testResult = await api.submitTest(courseId, testStep.NodeId, submitAnswers);
                                        const mark = testResult?.finalMark !== undefined ? testResult.finalMark : (testResult?.Mark !== undefined ? testResult.Mark : '?');
                                        log('🏆', `Test Submitted Automatically! Score: ${mark}% (${unitLesson.Name})`);
                                        unitTestsSubmitted++;
                                    }

                                    // Mark individual test task nodes completed
                                    await pMap(testStep.Children || [], async (testTaskNode) => {
                                        await api.setTaskSuccess(courseId, testTaskNode.NodeId);
                                        await delay(activeSpeed.delayMs);
                                    }, activeSpeed.concurrency);
                                }
                            } catch (e) {
                                totalErrors++;
                                log('❌', `Test processing failed for ${unitLesson.Name}: ${e.message}`);
                            }
                        }
                    }

                    const unitEndTime = Date.now();
                    const unitDurationSec = Math.round((unitEndTime - unitStartTime) / 1000);
                    const unitDurationStr = formatDuration(unitDurationSec);

                    log('⏱️', `Unit ${unitNum} (${unitHeader.Name}) Completed in ${unitDurationStr}`);
                    accountReport += `  - Unit ${unitNum}: ${unitHeader.Name} | Time: ${unitDurationStr} | Practice: ${unitTasksCompleted} | Tests: ${unitTestsSubmitted}\n`;

                    courseTasksCompleted += unitTasksCompleted;
                    courseTestsSubmitted += unitTestsSubmitted;
                }

                const courseEndTime = Date.now();
                const courseDurationStr = formatDuration(Math.round((courseEndTime - courseStartTime) / 1000));
                log('🎉', `Finished Course ${courseName} in ${courseDurationStr}`);
                accountReport += `  Summary ${courseName}: Time: ${courseDurationStr} | Total Tasks: ${courseTasksCompleted} | Total Tests: ${courseTestsSubmitted}\n`;

                totalTasksCompleted += courseTasksCompleted;
                totalTestsSubmitted += courseTestsSubmitted;
            }

            const accountEndTime = Date.now();
            const accountTotalTimeStr = formatDuration(Math.round((accountEndTime - accountStartTime) / 1000));

            accountReport += `\nAccount Total Summary:\n`;
            accountReport += `- Status: SUCCESS\n`;
            accountReport += `- Total Time: ${accountTotalTimeStr}\n`;
            accountReport += `- Total Practice Tasks Completed: ${totalTasksCompleted}\n`;
            accountReport += `- Total Tests Submitted: ${totalTestsSubmitted}\n`;
            accountReport += `- Total Errors: ${totalErrors}\n\n`;

            if (USER_CONFIG.auto_logout) {
                await api.logout();
            }

        } catch (error) {
            log('🛑', `Critical Execution Error: ${error.message}`);
            accountReport += `- Status: ERROR (${error.message})\n\n`;
            if (USER_CONFIG.auto_logout) {
                await api.logout();
            }
        }

        reportContent += accountReport;
    }

    fs.writeFileSync(CONFIG.REPORT_FILE, reportContent, 'utf8');
    console.log(`\n==================================================`);
    log('🎉', `All tasks finished! Detailed report saved to ${CONFIG.REPORT_FILE}`);
    console.log(`==================================================`);
}

runAutoTool();
