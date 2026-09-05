const axios = require('axios');
const fs = require('fs');

/**
 * ============================================================================
 * ENGLISH DISCOVERIES (ED) AUTO TOOL - PURE API VERSION (UPGRADED)
 * ============================================================================
 * Multi-Account & Auto-Reporting Version with Enhanced Stability
 * ============================================================================
 */

const CONFIG = {
    INSTITUTION_ID: '5235245',
    COMMUNITY_VERSION: '109',
    BASE_URL: 'https://edwebservices2.engdis.com/api/',
    STATIC_BASE_URL: 'https://static.engdis.com/edprod01/edprod/Runtime/Lessons/',
    DELAY_BETWEEN_TASKS_MS: 800,
    DELAY_BETWEEN_API_CALLS_MS: 500,
    TASK_MAX_RETRIES: 3,
    ACCOUNTS_FILE: './accounts.json',
    REPORT_FILE: './report.txt',
    UNKNOWN_LOG_FILE: './unknown_formats.log'
};

const delay = ms => new Promise(r => setTimeout(r, ms));

function log(emoji, message) {
    const time = new Date().toLocaleTimeString('en-US', { hour12: false });
    console.log(`[${time}] ${emoji} ${message}`);
}

class EngDisAPI {
    constructor(username, password) {
        this.username = username;
        this.password = password;
        this.token = null;
        this.api = null;
    }

    async login() {
        try {
            log('🔄', `Authenticating user: ${this.username}...`);
            const fakeHeaders = {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
                'Accept': 'application/json, text/plain, */*',
                'Origin': 'https://ed.engdis.com',
                'Referer': 'https://ed.engdis.com/',
                'Sec-Ch-Ua': '"Chromium";v="124", "Google Chrome";v="124", "Not-A.Brand";v="99"',
                'Sec-Ch-Ua-Mobile': '?0',
                'Sec-Ch-Ua-Platform': '"Windows"',
                'Sec-Fetch-Dest': 'empty',
                'Sec-Fetch-Mode': 'cors',
                'Sec-Fetch-Site': 'same-site'
            };

            const { data } = await axios.post(CONFIG.BASE_URL + 'Auth/ForceLogin', {
                CommunityVersion: CONFIG.COMMUNITY_VERSION,
                InstitutionId: CONFIG.INSTITUTION_ID,
                Password: this.password,
                UserName: this.username,
            }, { headers: fakeHeaders });

            this.token = data?.UserInfo?.Token;
            if (!this.token) throw new Error('Token not received from server');

            this.api = axios.create({
                baseURL: CONFIG.BASE_URL,
                headers: { 
                    'Authorization': `Bearer ${this.token}`,
                    ...fakeHeaders
                }
            });
            log('✅', `Authentication successful!`);
            return true;
        } catch (error) {
            log('❌', `Login failed for ${this.username}: ${error.response?.data?.Message || error.message}`);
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
                    log('⚠️', `Network/Server error (${error.response.status}) on ${endpoint}. Retrying in ${baseDelay}ms...`);
                    await delay(baseDelay);
                    baseDelay *= 2; // Exponential backoff
                    retries--;
                } else {
                    log('❌', `API Error on ${endpoint}: ${error.response?.data?.Message || error.message}`);
                    throw error;
                }
            }
        }
        throw new Error(`Max retries reached for API call: ${endpoint}`);
    }

    async getDefaultCourseProgress() {
        const { data } = await this.request('get', 'CourseTree/GetDefaultCourseProgress');
        return data.CourseProgressTree;
    }

    async getCourseTree(nodeId, parentNodeId) {
        const { data } = await this.request('post', `CourseTree/GetUserNodeProgress/${parentNodeId}`, [{
            ParticleId: nodeId,
            NodeType: 2,
            LockedNodes: null,
            particleHasProgress: true,
            lowestNodeType: 5,
        }]);
        return data[0]?.Children || [];
    }

    async setTaskSuccess(courseId, taskId) {
        const payload = [{
            "NodeId": taskId,
            "CourseId": courseId,
            "ActionType": 5,
            "CompletionPercentage": 100,
            "FirstWordAttempt": -1,
            "IsInteraction": false
        }];
        const { data } = await this.request('post', 'Progress/SetProgressPerTask', payload);
        return data;
    }

    async setTaskSuccessWithRetry(courseId, taskId, maxRetries = CONFIG.TASK_MAX_RETRIES) {
        let attempt = 0;
        while (attempt < maxRetries) {
            try {
                attempt++;
                const result = await this.setTaskSuccess(courseId, taskId);
                if (result && !result.error && !result.HasError) {
                    return true;
                }
                log('⚠️', `[${taskId}] Attempt ${attempt}/${maxRetries} failed, retrying...`);
            } catch (err) {
                log('⚠️', `[${taskId}] Attempt ${attempt}/${maxRetries} network error (${err.message}), retrying...`);
            }
            await delay(1000 * attempt);
        }
        return false;
    }

    async getTestStructure(lessonCode) {
        const url = `${CONFIG.STATIC_BASE_URL}${lessonCode}.js`;
        const { data } = await axios.get(url, { timeout: 15000 });
        
        let jsonStr = '';
        const match = data.match(/var\s+lesson\s*=\s*(\{[\s\S]*?\});/);
        if (match && match[1]) {
            jsonStr = match[1];
        } else if (data.includes('var lesson = ')) {
            jsonStr = data.split('var lesson = ')[1].split(';')[0];
        } else {
            throw new Error(`Unable to parse lesson structure JS for code: ${lessonCode}`);
        }
        return JSON.parse(jsonStr);
    }

    async getTaskAnswers(taskCode) {
        const { data } = await this.request('get', `practiceManager/GetItem/0/${taskCode}/23/0/7/`);
        return data;
    }

    async submitTest(courseId, testStepNodeId, answersPayload) {
        const { data } = await this.request('post', `UserTestV1/SaveUserTest/${courseId}/${testStepNodeId}/true`, { a: answersPayload });
        return data;
    }
}

/**
 * Enhanced answer payload builder.
 * Aggregates all tasks across ALL steps in testData.
 */
function buildTestAnswers(allTasks, answerDataMap) {
    const submitAnswers = [];
    let hasUnknownFormats = false;

    for (const task of allTasks) {
        const { id, code, type } = task;
        const answerData = answerDataMap[code];
        if (!answerData) continue;

        // Extract question list from various JSON wrapper forms
        const questions = answerData.i?.q || answerData.q || [];
        if (!Array.isArray(questions) || questions.length === 0) continue;

        const uaList = [];
        for (const q of questions) {
            const correctAnswerList = q.al || q.answers || [];
            if (!Array.isArray(correctAnswerList) || correctAnswerList.length === 0) continue;

            let aId = [];
            let foundCorrect = false;

            // Pattern 1: Standard Choice List with c === '1' or c === 1
            const hasCorrectFlag = correctAnswerList.some(obj => 
                obj.a && Array.isArray(obj.a) && obj.a.some(a => a.c === '1' || a.c === 1 || a.isCorrect === true)
            );

            if (hasCorrectFlag) {
                foundCorrect = true;
                aId = correctAnswerList.map(obj => {
                    const correctOpt = obj.a.find(a => a.c === '1' || a.c === 1 || a.isCorrect === true);
                    return [obj.id, correctOpt ? correctOpt.id : obj.a[0].id];
                });
            } else {
                // Pattern 2: Single-level choices or direct answer objects
                aId = correctAnswerList.map(ans => {
                    if (ans.a && Array.isArray(ans.a) && ans.a.length > 0) {
                        return [ans.id, ans.a[0].id];
                    }
                    if (ans.id && ans.valId) {
                        return [ans.id, ans.valId];
                    }
                    return [ans.id || q.id, ans.a ? ans.a : (ans.id || '1')];
                });

                hasUnknownFormats = true;
                const logData = `[${new Date().toISOString()}] Task: ${code}, Question: ${q.id}\n${JSON.stringify(q, null, 2)}\n\n`;
                fs.appendFileSync(CONFIG.UNKNOWN_LOG_FILE, logData, 'utf8');
            }

            uaList.push({ qId: q.id, aId: aId });
        }

        if (uaList.length > 0) {
            submitAnswers.push({ iId: id, iCode: code, iType: type, ua: uaList });
        }
    }

    if (hasUnknownFormats) {
        log('🔍', `Detected unknown question formats. Logged details to ${CONFIG.UNKNOWN_LOG_FILE}`);
    }

    return submitAnswers;
}

// ============================================================================
// MAIN EXECUTION FLOW
// ============================================================================
async function runAutoTool() {
    console.log(`\n==================================================`);
    console.log(`🚀 ENGLISH DISCOVERIES AUTO-SOLVER (UPGRADED) 🚀`);
    console.log(`==================================================\n`);

    if (!fs.existsSync(CONFIG.ACCOUNTS_FILE)) {
        log('🛑', `Missing ${CONFIG.ACCOUNTS_FILE}! Please create it based on the README.`);
        return;
    }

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
    reportContent += `====================================================\n\n`;

    for (let i = 0; i < accounts.length; i++) {
        const { username, password } = accounts[i];
        console.log(`\n==================================================`);
        log('👤', `Processing Account [${i+1}/${accounts.length}]: ${username}`);
        console.log(`==================================================`);
        
        let accountReport = `Account: ${username}\n`;
        let tasksCompleted = 0;
        let testsCompleted = 0;
        let errors = 0;

        const api = new EngDisAPI(username, password);
        const loginSuccess = await api.login();
        
        if (!loginSuccess) {
            accountReport += `- Status: LOGIN FAILED\n\n`;
            reportContent += accountReport;
            continue;
        }

        try {
            const courseTree = await api.getDefaultCourseProgress();
            const courseName = courseTree.Name;
            const courses = courseTree.Children || [];
            
            log('📘', `Target Course: ${courseName}`);
            accountReport += `- Target Course: ${courseName}\n`;

            for (const course of courses) {
                const unitProgress = Math.round(course.CompletionPercentage || 0);
                
                if (unitProgress >= 100) {
                    log('⏭️', `${course.Name} (${unitProgress}%) - Skipped (Already Completed)`);
                    continue;
                }

                console.log(`\n📖 ═══ ${course.Name} (${unitProgress}%) ═══`);
                const units = await api.getCourseTree(course.NodeId, course.ParentNodeId);

                for (const unit of units) {
                    const lessonCode = unit.Metadata?.Code;
                    
                    // Practice Tasks Process
                    for (const step of (unit.Children || [])) {
                        if (step.Name === 'Test') continue;
                        
                        for (const task of (step.Children || [])) {
                            if (task.CompletionPercentage >= 100) continue;

                            const success = await api.setTaskSuccessWithRetry(course.ParentNodeId, task.NodeId);
                            if (success) {
                                log('✅', `[${task.NodeId}] Marked Done: ${task.Name}`);
                                tasksCompleted++;
                            } else {
                                errors++;
                                log('❌', `[${task.NodeId}] Failed to complete: ${task.Name}`);
                            }
                            await delay(CONFIG.DELAY_BETWEEN_TASKS_MS);
                        }
                    }

                    // Test Tasks Process
                    const testStep = (unit.Children || []).find(step => step.Name === 'Test');
                    if (testStep && lessonCode) {
                        try {
                            log('📝', `Parsing Test Structure for Lesson [${lessonCode}]...`);
                            const testDataRaw = await api.getTestStructure(lessonCode);
                            
                            // Collect ALL tasks across ALL steps in testDataRaw
                            const allTestTasks = [];
                            if (Array.isArray(testDataRaw.steps)) {
                                for (const stepData of testDataRaw.steps) {
                                    if (Array.isArray(stepData.tasks)) {
                                        allTestTasks.push(...stepData.tasks);
                                    }
                                }
                            }

                            if (allTestTasks.length > 0) {
                                log('🔍', `Found ${allTestTasks.length} test tasks across ${testDataRaw.steps?.length || 0} step(s). Fetching answers...`);
                                const answerMap = {};
                                for (const task of allTestTasks) {
                                    answerMap[task.code] = await api.getTaskAnswers(task.code);
                                    await delay(CONFIG.DELAY_BETWEEN_API_CALLS_MS);
                                }

                                const submitAnswers = buildTestAnswers(allTestTasks, answerMap);
                                if (submitAnswers.length > 0) {
                                    const testResult = await api.submitTest(course.ParentNodeId, testStep.NodeId, submitAnswers);
                                    const mark = testResult?.finalMark !== undefined ? testResult.finalMark : (testResult?.Mark !== undefined ? testResult.Mark : '?');
                                    log('🏆', `Test Submitted! Score: ${mark}% (${unit.Name})`);
                                    testsCompleted++;
                                } else {
                                    log('⚠️', `No valid test answers assembled for ${unit.Name}`);
                                    errors++;
                                }
                            } else {
                                log('⚠️', `No test tasks found in lesson structure for ${unit.Name}`);
                            }
                        } catch (e) {
                            errors++;
                            log('❌', `Test processing failed for ${unit.Name}: ${e.message}`);
                        }
                    }
                }
            }

            accountReport += `- Status: SUCCESS\n`;
            accountReport += `- Practice Tasks Completed: ${tasksCompleted}\n`;
            accountReport += `- Tests Submitted: ${testsCompleted}\n`;
            accountReport += `- Errors Encountered: ${errors}\n\n`;

        } catch (error) {
            log('🛑', `Critical Execution Error: ${error.message}`);
            accountReport += `- Status: ERROR (${error.message})\n\n`;
        }
        
        reportContent += accountReport;
    }

    // Write final report
    fs.writeFileSync(CONFIG.REPORT_FILE, reportContent, 'utf8');
    console.log(`\n🎉 All accounts processed! Detailed report saved to ${CONFIG.REPORT_FILE}`);
}

runAutoTool();

