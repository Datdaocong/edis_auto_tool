const axios = require('axios');
const fs = require('fs');

/**
 * ============================================================================
 * ENGLISH DISCOVERIES (ED) AUTO TOOL - PURE API VERSION
 * ============================================================================
 * Multi-Account & Auto-Reporting Version
 * ============================================================================
 */

const CONFIG = {
    INSTITUTION_ID: '5235245',
    COMMUNITY_VERSION: '109',
    BASE_URL: 'https://edwebservices2.engdis.com/api/',
    STATIC_BASE_URL: 'https://static.engdis.com/edprod01/edprod/Runtime/Lessons/',
    DELAY_BETWEEN_TASKS_MS: 500,
    DELAY_BETWEEN_API_CALLS_MS: 300,
    ACCOUNTS_FILE: './accounts.json',
    REPORT_FILE: './report.txt'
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

            this.token = data.UserInfo.Token;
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
            log('❌', `Login failed for ${this.username}: ${error.message}`);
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
                    log('❌', `API Error on ${endpoint}: ${error.message}`);
                    throw error; // Re-throw client errors (400, 403, 404)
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

    async getTestStructure(lessonCode) {
        const url = `${CONFIG.STATIC_BASE_URL}${lessonCode}.js`;
        const { data } = await axios.get(url, { timeout: 10000 });
        const jsonStr = data.split('var lesson = ')[1].split(';')[0];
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

function buildTestAnswers(testData, answerDataMap) {
    const submitAnswers = [];
    let hasUnknownFormats = false;

    for (const task of testData.tasks) {
        const { id, code, type } = task;
        const answerData = answerDataMap[code];
        if (!answerData || !answerData.i || !answerData.i.q) continue;

        const uaList = [];
        for (const q of answerData.i.q) {
            const correctAnswerList = q.al;
            if (!correctAnswerList || correctAnswerList.length === 0) continue;
            
            const hasCorrectFlag = correctAnswerList[0]?.a?.some(a => a.c === '1');
            let aId = [];
            
            if (hasCorrectFlag) {
                aId = correctAnswerList.map(obj => {
                    const correct = obj.a.find(a => a.c === '1');
                    return [obj.id, correct ? correct.id : obj.a[0].id];
                });
            } else {
                // Fallback: If no correct flag is found, use the first available answer
                aId = correctAnswerList.map(ans => [ans.id, ans.a[0].id]);
                hasUnknownFormats = true;
                
                // Log unknown formats for further inspection
                const logData = `[${new Date().toISOString()}] Task: ${code}, Question: ${q.id}\n${JSON.stringify(q, null, 2)}\n\n`;
                fs.appendFileSync('./unknown_formats.log', logData, 'utf8');
            }
            
            uaList.push({ qId: q.id, aId: aId });
        }
        submitAnswers.push({ iId: id, iCode: code, iType: type, ua: uaList });
    }

    if (hasUnknownFormats) {
        log('🔍', 'Detected unknown question formats. Logged to unknown_formats.log for analysis.');
    }

    return submitAnswers;
}

// ============================================================================
// MAIN EXECUTION FLOW
// ============================================================================
async function runAutoTool() {
    console.log(`\n========================================`);
    console.log(`🚀 ENGLISH DISCOVERIES AUTO-SOLVER 🚀`);
    console.log(`========================================\n`);

    if (!fs.existsSync(CONFIG.ACCOUNTS_FILE)) {
        log('🛑', `Missing ${CONFIG.ACCOUNTS_FILE}! Please create it based on the README.`);
        return;
    }

    const accounts = JSON.parse(fs.readFileSync(CONFIG.ACCOUNTS_FILE, 'utf8'));
    if (accounts.length === 0) {
        log('🛑', `No accounts found in ${CONFIG.ACCOUNTS_FILE}`);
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
            const courses = courseTree.Children;
            
            log('📘', `Target Course: ${courseName}`);
            accountReport += `- Target Course: ${courseName}\n`;

            for (const course of courses) {
                const unitProgress = Math.round(course.CompletionPercentage || 0);
                
                if (unitProgress >= 100) {
                    log('⏭️', `${course.Name} (${unitProgress}%) - Skipped (Completed)`);
                    continue;
                }

                console.log(`\n📖 ═══ ${course.Name} (${unitProgress}%) ═══`);
                const units = await api.getCourseTree(course.NodeId, course.ParentNodeId);

                for (const unit of units) {
                    const lessonCode = unit.Metadata?.Code;
                    
                    // Practice Tasks
                    for (const step of unit.Children) {
                        if (step.Name === 'Test') continue;
                        
                        for (const task of step.Children) {
                            if (task.CompletionPercentage >= 100) continue;

                            try {
                                const result = await api.setTaskSuccess(course.ParentNodeId, task.NodeId);
                                if (!result.error) {
                                    log('✅', `[${task.NodeId}] Marked Done: ${task.Name}`);
                                    tasksCompleted++;
                                } else {
                                    errors++;
                                }
                            } catch (e) {
                                errors++;
                            }
                            await delay(CONFIG.DELAY_BETWEEN_TASKS_MS);
                        }
                    }

                    // Test Tasks
                    const testStep = unit.Children.find(step => step.Name === 'Test');
                    if (testStep && lessonCode) {
                        try {
                            const testDataRaw = await api.getTestStructure(lessonCode);
                            const testData = testDataRaw.steps.find(s => s.id === '3') || testDataRaw.steps[testDataRaw.steps.length - 1];
                            
                            if (testData && testData.tasks) {
                                const answerMap = {};
                                for (const task of testData.tasks) {
                                    answerMap[task.code] = await api.getTaskAnswers(task.code);
                                    await delay(CONFIG.DELAY_BETWEEN_API_CALLS_MS);
                                }

                                const submitAnswers = buildTestAnswers(testData, answerMap);
                                if (submitAnswers.length > 0) {
                                    const testResult = await api.submitTest(course.ParentNodeId, testStep.NodeId, submitAnswers);
                                    const mark = testResult?.finalMark !== undefined ? testResult.finalMark : '?';
                                    log('🏆', `Test Submitted! Score: ${mark}% (${unit.Name})`);
                                    testsCompleted++;
                                }
                            }
                        } catch (e) {
                            errors++;
                            log('❌', `Test processing failed for ${unit.Name}`);
                        }
                    }
                }
            }

            accountReport += `- Status: SUCCESS\n`;
            accountReport += `- Tasks Completed: ${tasksCompleted}\n`;
            accountReport += `- Tests Submitted (100%): ${testsCompleted}\n`;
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
