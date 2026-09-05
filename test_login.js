const axios = require('axios');
const fs = require('fs');

const CONFIG = {
    INSTITUTION_ID: '5235245',
    COMMUNITY_VERSION: '109',
    BASE_URL: 'https://edwebservices2.engdis.com/api/',
    ACCOUNTS_FILE: './accounts.json'
};

function log(emoji, message) {
    const time = new Date().toLocaleTimeString('en-US', { hour12: false });
    console.log(`[${time}] ${emoji} ${message}`);
}

async function testLogin(username, password) {
    try {
        log('🔄', `Thử đăng nhập tài khoản: ${username}...`);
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
            Password: password,
            UserName: username,
        }, { headers: fakeHeaders });

        if (data && data.UserInfo && data.UserInfo.Token) {
            log('✅', `Đăng nhập THÀNH CÔNG cho [${username}]!`);
            log('🔑', `User ID: ${data.UserInfo.UserId || 'N/A'}, Name: ${data.UserInfo.UserFirstName || ''} ${data.UserInfo.UserLastName || ''}`);
            log('🎫', `Token (viết tắt): ${data.UserInfo.Token.substring(0, 30)}...`);
            return true;
        } else {
            log('❌', `Đăng nhập THẤT BẠI cho [${username}]: Không nhận được Token.`);
            return false;
        }
    } catch (error) {
        log('❌', `Đăng nhập THẤT BẠI cho [${username}]: ${error.response?.data?.Message || error.message}`);
        return false;
    }
}

async function run() {
    console.log(`\n========================================`);
    console.log(`🧪 KIỂM TRA ĐĂNG NHẬP ENGLISH DISCOVERIES 🧪`);
    console.log(`========================================\n`);

    if (!fs.existsSync(CONFIG.ACCOUNTS_FILE)) {
        log('🛑', `Chưa tìm thấy file ${CONFIG.ACCOUNTS_FILE}!`);
        console.log(`Vui lòng tạo file accounts.json với nội dung dạng:`);
        console.log(`[\n  { "username": "tai_khoan_1", "password": "mat_khau_1" }\n]\n`);
        return;
    }

    let accounts;
    try {
        accounts = JSON.parse(fs.readFileSync(CONFIG.ACCOUNTS_FILE, 'utf8'));
    } catch (e) {
        log('🛑', `File ${CONFIG.ACCOUNTS_FILE} không đúng định dạng JSON!`);
        return;
    }

    if (!Array.isArray(accounts) || accounts.length === 0) {
        log('🛑', `Danh sách tài khoản trong ${CONFIG.ACCOUNTS_FILE} rỗng.`);
        return;
    }

    log('📋', `Tìm thấy ${accounts.length} tài khoản để kiểm tra...\n`);

    for (let i = 0; i < accounts.length; i++) {
        const { username, password } = accounts[i];
        console.log(`----------------------------------------`);
        log('👤', `Tài khoản [${i+1}/${accounts.length}]: ${username}`);
        await testLogin(username, password);
        console.log(`----------------------------------------\n`);
    }
}

run();
