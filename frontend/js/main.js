const API_BASE              = document.querySelector('meta[name="api-base"]')?.content || window.location.origin;
let   allNatives            = [];
let   currentNativeHash     = null;
let   currentNativeParams   = [];
let   currentNativeExamples = {};
let   authToken             = localStorage.getItem('native_db_token') || null;
let   currentUser           = null;
let   transEditor           = null;
let   codeEditor            = null;
let   monacoLoaded          = false;
let   renderQueue           = [];
let   renderedCount         = 0;
let   currentThemeColor     = 'blue';
let   currentThemeBg        = 'gray';
let   currentLocale         = document.documentElement.lang || navigator.language || 'zh-CN';
let   loadedLocale          = {}; // 默认为空对象，等待加载
const BATCH_SIZE            = 100;

// 用户设置
let userSettings = {
    game: 'fivem', // 'fivem' or 'gta5'
    lang: 'raw',   // 'raw', 'lua', 'c#', 'javascript'
    theme: 'blue', // 'blue', 'red', 'green', 'yellow'
    highlight: 'tomorrow', // 'tomorrow', 'okaidia', 'twilight'
    locale: document.documentElement.lang || navigator.language || 'zh-CN'
};

// 翻译辅助函数
function _t(key, params = {}) {
    let text = loadedLocale[key] || key;
    // 简单的参数替换 {name}
    for (const [k, v] of Object.entries(params)) {
        text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), v);
    }
    return text;
}

$(document).ready(function () {
    marked.use({ gfm: true, breaks: true });
    $('.loading-overlay').fadeOut();

    // 加载设置 (包括 locale)
    loadSettings();

    checkLoginStatus();
    fetchNatives();
    initMonaco();

    let debounceTimer;
    $('#search-input').on('input', function () {
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => filterData(), 300);
    });
    $('#filter-apiset, #filter-namespace').on('change', filterData);

    $('#quick-language').on('change', function () {
        userSettings.lang = $(this).val();
        saveSettings();
        filterData();
        if (currentNativeHash) {
            selectNative(currentNativeHash);
        }
    });

    $('#natives-list').on('scroll', function () {
        const $this = $(this);
        if ($this.scrollTop() + $this.innerHeight() >= $this[0].scrollHeight - 200) {
            renderNextBatch();
        }
    });

    $(window).on('hashchange', function () {
        const hashFromURL = window.location.hash.slice(2);
        if (hashFromURL) {
            selectNative(hashFromURL);
        }
    });
    
    // 打开登录框
    $('#btn-login').click(() => {
        $('#modal-login').removeClass('hidden');
        $('#input-username').focus();
    });

    // 点击头像打开个人信息
    $('#user-info').click(() => {
        if(currentUser) {
            $('#profile-avatar').attr('src', currentUser.avatar);
            $('#profile-name').text(currentUser.username);
            $('#profile-email').text(currentUser.email);
            $('#modal-user').removeClass('hidden');
        }
    });

    // 打开修改密码模态框
    $('#btn-change-pass').click(() => {
        $('#modal-user').addClass('hidden');
        $('#modal-change-pass').removeClass('hidden');
        $('#input-old-pass').val('');
        $('#input-new-pass').val('');
        $('#input-confirm-pass').val('');
        $('#input-old-pass').focus();
    });

    // 提交修改密码
    $('#btn-submit-change-pass').click(submitChangePassword);

    // 提交登录
    $('#btn-submit-login').click(doLogin);
    $('#input-password').keypress(function (e) {
        if (e.which == 13) doLogin();
    });

    // 打开翻译编辑
    $('#btn-edit-trans').click(() => {
        const currentDesc = allNatives.find(n => n.hash === currentNativeHash)?.description_cn || "";
        $('#modal-trans').removeClass('hidden');
        if (transEditor) {
            transEditor.setValue(currentDesc);
            setTimeout(() => transEditor.layout(), 50);
        } else {
            console.warn('Monaco editor not ready yet');
            $('#input-trans-cn').val(currentDesc);
        }
    });

    // 提交翻译
    $('#btn-submit-trans').click(submitTranslation);

    // 打开代码编辑
    $('#btn-edit-code').click(() => {
        $('#modal-code').removeClass('hidden');

        if (codeEditor) {
            const lang = $('#input-code-lang').val();
            updateCodeEditorLang(lang);
            const existingCode = currentNativeExamples[lang] || '';
            codeEditor.setValue(existingCode);
            setTimeout(() => codeEditor.layout(), 50);
        }
    });

    // 语言改变
    $('#input-code-lang').on('change', function () {
        if (codeEditor) {
            const lang = $(this).val();
            updateCodeEditorLang(lang);
            const existingCode = currentNativeExamples[lang] || '';
            codeEditor.setValue(existingCode);
        }
    });

    // 提交代码
    $('#btn-submit-code').click(submitExample);

    // 打开参数编辑
    $('#btn-edit-params').click(() => {
        openParamsEditor();
    });

    // 提交参数
    $('#btn-submit-params').click(submitParams);

    // 绑定设置按钮事件
    $('#btn-settings').click(() => {
        $(`input[name="setting-game"][value="${userSettings.game}"]`).prop('checked', true);
        $('#setting-lang').val(userSettings.lang);
        $('#setting-theme').val(userSettings.theme);
        $('#setting-highlight').val(userSettings.highlight);
        $('#setting-locale').val(userSettings.locale);
        $('#modal-settings').removeClass('hidden');
    });

    // 绑定保存设置按钮事件
    $('#btn-save-settings').click(() => {
        userSettings.game = $('input[name="setting-game"]:checked').val();
        userSettings.lang = $('#setting-lang').val();
        userSettings.theme = $('#setting-theme').val();
        userSettings.highlight = $('#setting-highlight').val();
        userSettings.locale = $('#setting-locale').val();
        $('#quick-language').val(userSettings.lang || 'raw');

        saveSettings();
        
        $('#modal-settings').addClass('hidden');
        sendNotification('success', _t('msg.setting_saved'));
        
        // 重新渲染页面
        filterData(); 
        if (currentNativeHash) {
            selectNative(currentNativeHash);
        }

        loadTheme(userSettings.theme || 'blue');
        loadHighlight(userSettings.highlight || 'tomorrow');
        loadLocale(userSettings.locale || 'zh-CN');
    });

    // 加载默认文档（如果有的话）
    const defaultDoc = $('meta[name="default-document"]').attr('content');
    if (defaultDoc) {
        loadDefaultDocument(defaultDoc);
    }

    setInterval(function() {
        // 遍历所有链接，如果不是 #、/、./ 或者 ? 开头的，判断是否有 target=_blank，如果没有则添加
        $('a').each(function() {
            const href = $(this).attr('href');
            if (href && !href.startsWith('#') && !href.startsWith('/') && !href.startsWith('./') && !href.startsWith('?')) {
                if (!$(this).attr('target') || $(this).attr('target') != '_blank') {
                    $(this).attr('target', '_blank');
                }
            }
        });
    }, 1000);

    // 把页面滚动到顶部
    window.scrollTo(0, 0);
});

function loadDefaultDocument(url) {
    fetch(url)
        .then(response => response.text())
        .then(text => {
            $('#empty-state').removeClass('items-center justify-center text-gray-600').addClass('justify-start prose prose-invert prose-sm max-w-none text-gray-400 break-words p-6 overflow-y-auto');
            $('#empty-state').html(marked.parse(text));
        })
        .catch(error => console.error('加载默认文档失败:', error));
}

function loadLocale(locale) {
    let url = `${window.location.origin}/locale/${locale}.json`;
    fetch(url)
        .then(response => response.json())
        .then(data => {
            loadedLocale = data;
            // 遍历所有元素，如果有 translate 属性，就用 locale 对应的文本替换
            $('[translate]').each((index, element) => {
                let key = $(element).attr('translate');
                if (data[key]) {
                    // 检查是 input 还是普通元素
                    if ($(element).is('input') || $(element).is('textarea')) {
                         if ($(element).attr('placeholder')) {
                             $(element).attr('placeholder', data[key]);
                         }
                    } else {
                        if ($(element).text().trim() !== "") {
                            $(element).text(data[key]);
                        }
                        if ($(element).attr('title')) {
                            $(element).attr('title', data[key]);
                        }
                    }
                }
            });
            // 刷新当前可能需要动态翻译的内容
            if (currentNativeHash) {
                // 如果在详情页，刷新一下详情页的文本（如参数无等）
                const basicInfo = allNatives.find(n => n.hash === currentNativeHash);
                if (basicInfo) {
                    selectNative(currentNativeHash);
                }
            }
            filterData(); // 刷新列表中的分组标题等
        })
        .catch(error => console.error('加载语言文件失败:', error));
}

function loadSettings() {
    const saved = localStorage.getItem('ndb_settings');
    if (saved) {
        try {
            userSettings = { ...userSettings, ...JSON.parse(saved) };
        } catch(e) {}
    }
    loadTheme(userSettings.theme || 'blue');
    loadHighlight(userSettings.highlight || 'tomorrow');
    loadLocale(userSettings.locale || 'zh-CN');
    $('#quick-language').val(userSettings.lang || 'raw');
}

function saveSettings() {
    localStorage.setItem('ndb_settings', JSON.stringify(userSettings));
}

function loadTheme(color) {
    if (currentThemeColor == 'zinc' && color != 'zinc') {
        Swal.fire({
            icon: 'warning',
            title: _t('msg.error'), // 注意：标题可能需要具体化
            text: _t('msg.theme_change_warn'),
            showCancelButton: false,
            confirmButtonText: _t('msg.refresh_page'),
        }).then((result) => {
            if (result.isConfirmed) {
                location.reload();
            }
        });
    } else {
        // 查找所有元素，如果 class 里包含 currentThemeColor，就替换为新的颜色
        $(`[class*="${currentThemeColor}"]`).each((index, element) => {
            let classes = $(element).attr('class');
            if (classes.includes('theme-not-change')) {
                return;
            }
            classes = classes.replace(new RegExp(currentThemeColor, 'g'), color);
            $(element).attr('class', classes);
        });
        // 替换背景和边框
        let bgColorNames = {
            'blue': 'gray',
            'red': 'zinc',
            'orange': 'stone',
            'yellow': 'stone',
            'green': 'neutral',
            'purple': 'slate',
            'zinc': 'zinc',
        }
        $(`[class*="bg-${currentThemeBg}"]`).each((index, element) => {
            let classes = $(element).attr('class');
            if (classes.includes('theme-not-change')) {
                return;
            }
            classes = classes.replace(new RegExp(`bg-${currentThemeBg}`, 'g'), `bg-${bgColorNames[color]}`);
            $(element).attr('class', classes);
        });
        $(`[class*="border-${currentThemeBg}"]`).each((index, element) => {
            let classes = $(element).attr('class');
            if (classes.includes('theme-not-change')) {
                return;
            }
            classes = classes.replace(new RegExp(`border-${currentThemeBg}`, 'g'), `border-${bgColorNames[color]}`);
            $(element).attr('class', classes);
        });
        let colorMap = {
            'blue': '#345baf',
            'red': '#c34c4c',
            'orange': '#e17100',
            'yellow': '#c79c2d',
            'green': '#789f3c',
            'purple': '#8a63b0',
            'zinc': '#626262',
        };
        let themeColorMap = {
            'gray': '#1f2937',
            'zinc': '#27272a',
            'slate': '#1e293b',
            'neutral': '#262626',
            'stone': '#292524',
        };
        $('body').css('--theme-color', colorMap[color]);
        $('meta[name="theme-color"]').attr('content', themeColorMap[bgColorNames[color]]);
        currentThemeColor = color;
        currentThemeBg = bgColorNames[color];
    }
}

function loadHighlight(highlight) {
    if (highlight == 'tomorrow' || highlight == 'okaidia') {
        $('#highlight-theme').attr('href', `https://cdnjs.cloudflare.com/ajax/libs/prism/1.29.0/themes/prism-${highlight}.min.css`);
    } else {
        $('#highlight-theme').attr('href', `https://cdnjs.cloudflare.com/ajax/libs/prism-themes/1.9.0/prism-${highlight}.min.css`);
    }
}

function initMonaco() {
    if (typeof require === 'undefined') {
        console.error("Monaco loader not found.");
        return;
    }

    require.config({ paths: { 'vs': 'https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.45.0/min/vs' } });
    require(['vs/editor/editor.main'], function () {
        monacoLoaded = true;
        const transContainer = document.getElementById('editor-trans-cn');
        if (transContainer) {
            transEditor = monaco.editor.create(transContainer, {
                value: '',
                language: 'markdown',
                theme: 'vs-dark',
                automaticLayout: true,
                minimap: { enabled: false },
                scrollBeyondLastLine: false,
                wordWrap: 'on',
                fontSize: 14,
                fontFamily: "'JetBrains Mono', Consolas, monospace"
            });
        }

        const codeContainer = document.getElementById('editor-code-content');
        if (codeContainer) {
            codeEditor = monaco.editor.create(codeContainer, {
                value: '',
                language: 'lua',
                theme: 'vs-dark',
                automaticLayout: true,
                minimap: { enabled: true },
                scrollBeyondLastLine: false,
                fontSize: 14,
                fontFamily: "'JetBrains Mono', Consolas, monospace"
            });
        }
    });
}

function updateCodeEditorLang(langValue) {
    if (!codeEditor || !monacoLoaded) return;

    let monacoLang = 'lua';
    switch (langValue) {
        case 'c#': monacoLang = 'csharp'; break;
        case 'javascript': monacoLang = 'javascript'; break;
        default: monacoLang = 'lua';
    }

    monaco.editor.setModelLanguage(codeEditor.getModel(), monacoLang);
}

function getAuthHeader() {
    if (!authToken) return {};
    return { 'Authorization': `Bearer ${authToken}` };
}

async function checkLoginStatus() {
    if (!authToken) {
        updateAuthUI(false);
        return;
    }

    try {
        const res = await fetch(`${API_BASE}/api/auth/me`, {
            headers: getAuthHeader()
        });

        if (res.ok) {
            currentUser = await res.json();
            updateAuthUI(true);
        } else {
            // Token 失效
            logout(false); 
        }
    } catch (e) {
        console.error("Auth check failed", e);
        updateAuthUI(false);
    }
}

function updateAuthUI(isLoggedIn) {
    if (isLoggedIn && currentUser) {
        $('#btn-login').addClass('hidden');
        $('#user-info').removeClass('hidden').addClass('flex');
        $('#user-name').text(currentUser.username);
        $('#user-avatar').attr('src', currentUser.avatar);

        // 显示编辑按钮
        $('#btn-edit-trans').removeClass('hidden');
        $('#btn-edit-code').removeClass('hidden');
        $('#btn-edit-params').removeClass('hidden');
    } else {
        $('#btn-login').removeClass('hidden');
        $('#user-info').addClass('hidden').removeClass('flex');

        // 隐藏编辑按钮
        $('#btn-edit-trans').addClass('hidden');
        $('#btn-edit-code').addClass('hidden');
        $('#btn-edit-params').addClass('hidden');
    }
}

async function doLogin() {
    const username = $('#input-username').val().trim();
    const password = $('#input-password').val().trim();

    if (!username || !password) {
        Swal.fire({
            icon: 'error',
            title: _t('msg.error'),
            theme: "material-ui-dark",
            text: _t('msg.fill_all')
        });
        return;
    }

    try {
        const res = await fetch(`${API_BASE}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });

        const data = await res.json();

        if (res.ok) {
            authToken = data.token;
            currentUser = data.user;
            localStorage.setItem('native_db_token', authToken);
            
            $('#modal-login').addClass('hidden');
            $('#input-username').val('');
            $('#input-password').val('');
            
            updateAuthUI(true);
            sendNotification('success', _t('msg.welcome', {username: currentUser.username}));
        } else {
            Swal.fire({
                icon: 'error',
                title: _t('msg.login_fail'),
                theme: "material-ui-dark",
                text: data.error || _t('msg.user_pass_error')
            });
        }
    } catch (e) {
        Swal.fire({
            icon: 'error',
            title: _t('msg.error'),
            theme: "material-ui-dark",
            text: _t('msg.network_error') + e.message
        });
    }
}

async function submitChangePassword() {
    const oldPass = $('#input-old-pass').val();
    const newPass = $('#input-new-pass').val();
    const confirmPass = $('#input-confirm-pass').val();

    if (!oldPass || !newPass || !confirmPass) {
        Swal.fire({ icon: 'error', title: _t('msg.error'), text: _t('msg.fill_all') });
        return;
    }

    if (newPass !== confirmPass) {
        Swal.fire({ icon: 'error', title: _t('msg.error'), text: _t('msg.pass_mismatch') });
        return;
    }

    if (newPass.length < 6) {
        Swal.fire({ icon: 'error', title: _t('msg.error'), text: _t('msg.pass_short') });
        return;
    }

    try {
        const res = await fetch(`${API_BASE}/api/auth/change-password`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
            body: JSON.stringify({ old_password: oldPass, new_password: newPass })
        });

        const data = await res.json();
        if (res.ok) {
            Swal.fire({ icon: 'success', title: _t('msg.success'), text: _t('msg.pass_success') });
            $('#modal-change-pass').addClass('hidden');
        } else {
            Swal.fire({ icon: 'error', title: _t('msg.error'), text: data.error || _t('msg.save_fail') });
        }
    } catch (e) {
        Swal.fire({ icon: 'error', title: _t('msg.error'), text: _t('msg.network_error') + e.message });
    }
}

function logout(reload = true) {
    authToken = null;
    currentUser = null;
    localStorage.removeItem('native_db_token');
    if (reload) location.reload();
    else updateAuthUI(false);
}

function sendNotification(icon, text, cb) {
    Swal.fire({
        icon: icon,
        theme: "material-ui-dark",
        text: text,
        showConfirmButton: false,
        timer: 2000,
        position: 'top-end',
    }).then(() => {
        if (cb) cb();
    });
}

async function fetchNatives() {
    try {
        const res = await fetch(`${API_BASE}/api/natives`);
        if (!res.ok) throw new Error("API Error");

        allNatives = await res.json();

        $('#status-bar').text(_t('msg.loaded_count', {count: allNatives.length}));
        initFilters();
        filterData();
        const hashFromURL = window.location.hash.slice(2);
        if (hashFromURL) {
            selectNative(hashFromURL);
        }
    } catch (err) {
        $('#natives-list').html(`<div class="p-10 text-center text-red-500">${_t('list.load_failed')}<br>${err.message}</div>`);
    }
}

async function selectNative(hash) {
    currentNativeHash = hash;
    currentNativeExamples = {};

    $('.native-row').removeClass('active');
    $(`#row-${hash}`).addClass('active');
    $('#empty-state').removeClass('md:flex').addClass('hidden');
    $('#detail-container').removeClass('hidden');

    $('#detail-view').removeClass('translate-x-full');
    if (window.innerWidth < 768) {
        $('body').addClass('overflow-hidden');
    }

    const basicInfo = allNatives.find(n => n.hash === hash);
    if (basicInfo) renderDetailBasic(basicInfo);

    try {
        const res = await fetch(`${API_BASE}/api/native/${hash}`);
        const json = await res.json();

        if (json.data) {
            if (basicInfo) {
                basicInfo.description_cn = json.data.description_cn;
                basicInfo.params = json.data.params;
                basicInfo.name_sp = json.data.name_sp; 
            }

            renderDetailFull(json.data, json.source_available);
            window.location.hash = `_${hash}`;
        }
    } catch (e) {
        console.error("Fetch detail failed", e);
    }
}

function closeMobileDetail() {
    $('#detail-view').addClass('translate-x-full');
    $('body').removeClass('overflow-hidden');
    $('.native-row').removeClass('active');
    currentNativeHash = null;
    currentNativeExamples = {};
    window.location.hash = '';
    window.history.replaceState({}, document.title, window.location.pathname);
}

function renderDetailBasic(n) {
    currentNativeParams = n.params || [];

    let displayName = n.name || n.hash;
    if (userSettings.game === 'gta5' && n.name_sp) {
        displayName = n.name_sp;
    }

    if (userSettings.lang !== 'raw') {
        displayName = toPascalCase(displayName);
    }

    if (displayName.startsWith('0x')) {
        displayName = 'N_0x' + displayName.substring(2).toUpperCase();
    }

    $('#detail-name').text(displayName);
    $('#detail-namespace').text(n.namespace);
    $('#detail-apiset').text(getApisetName(n.apiset)).attr('class', `px-2 py-0.5 rounded text-xs font-semibold border ${getApisetColor(n.apiset)}`);
    $('#detail-hash').text(n.hash);

    if (n.jhash) {
        $('#detail-jhash').removeClass('hidden');
        $('#detail-jhash').text(n.jhash);
    } else {
        $('#detail-jhash').addClass('hidden');
    }

    let defText = "";
    
    if (userSettings.lang === 'raw') {
        const paramsStr = n.params.map(p => `${p.type} ${p.name}`).join(', ');
        defText = `// ${displayName.startsWith('N_') ? n.hash : toPascalCase(displayName)}\n${n.return_type} ${n.name || n.hash} (${paramsStr})`;
    
    } else if (userSettings.lang === 'lua') {
        const inputParams = [];
        const outParams = [];
        n.params.forEach(p => {
            if (p.type === 'char*' || !p.type.includes('*')) {
                inputParams.push(`${p.name} --[[ ${mapLuaType(p.type, true).replace('*', '')} ]]`);
            } else {
                outParams.push(p);
            }
        });

        const hasMultipleInputs = inputParams.length > 1;
        const paramsBody = inputParams.length > 0
            ? `\n\t\t${inputParams.join(', \n\t\t')}\n\t`
            : '';

        const retType = mapLuaType(n.return_type);
        if (retType === 'void' && outParams.length === 0) {
            const voidParamsBody = inputParams.length > 0
                ? `\n\t\t${inputParams.join(', \n\t\t')}\n`
                : '';
            defText = `${displayName}(${voidParamsBody})`;
        } else {
            const returnParts = [];
            if (retType !== 'void') {
                returnParts.push(`retval --[[ ${retType} ]]`);
            }
            outParams.forEach(p => {
                returnParts.push(`${p.name} --[[ ${mapLuaType(p.type, true).replace('*', '')} ]]`);
            });
            defText = `local ${returnParts.join(', \n\t')} =\n\t${displayName}(${paramsBody})`;
        }

        defText = `-- ${n.name || n.hash}\n${defText}`;
    } else if (userSettings.lang === 'javascript') {
        const retType = mapJavascriptType(n.return_type, true);
        const inputParams = [];
        const outParams = [];
        n.params.forEach(p => {
            if (p.type === 'char*' || !p.type.includes('*')) {
                inputParams.push(`${p.name}: ${mapJavascriptType(p.type, true).replace('*', '')}`);
            } else {
                outParams.push(p);
            }
        });

        const paramsBody = inputParams.length > 0
            ? `\n\t\t${inputParams.join(', \n\t\t')}\n\t`
            : '';

        if (retType === 'void' && outParams.length === 0) {
            const voidParamsBody = inputParams.length > 0
                ? `\n\t\t${inputParams.join(', \n\t\t')}\n`
                : '';
            defText = `${displayName}(${voidParamsBody})`;
        } else {
            const returnNames = [];
            const returnTypes = [];
            if (retType !== 'void') {
                returnNames.push('retval');
                returnTypes.push(retType);
            }
            outParams.forEach(p => {
                returnNames.push(p.name);
                returnTypes.push(mapJavascriptType(p.type, true).replace('*', ''));
            });
            const isTuple = outParams.length > 0;
            const namesExpr = isTuple ? `[${returnNames.join(', ')}]` : returnNames[0];
            const typesExpr = isTuple ? `[${returnTypes.join(', ')}]` : returnTypes[0];
            defText = `const ${namesExpr}: ${typesExpr} = \n\t${displayName}(${paramsBody});`;
        }

        defText = `// ${n.name || n.hash}\n${defText}`;
    } else if (userSettings.lang === 'c#') {
        const retType = mapCSharpType(n.return_type, true);
        let paramsStr = '';
        n.params.forEach(p => {
            paramsStr += `, \n\t${mapCSharpType(p.type)} ${p.name}`;
        });
        paramsStr += n.params.length > 0 ? '\n' : '';
        
        defText = `// ${n.name || n.hash}\n${retType} ${displayName}(${paramsStr.slice(2)})`
    }

    const $defCode = $('#detail-definition');
    $defCode.removeClass().addClass(`language-${userSettings.lang === 'raw' ? 'cpp' : userSettings.lang.replace('c#', 'csharp')}`);
    $defCode.text(defText);
    Prism.highlightElement($defCode[0]);

    renderParams(n.params);

    $('#detail-desc-cn').html(`<span class="text-gray-600 italic">${_t('msg.loading')}</span>`);
    $('#detail-desc-en').html('');

    switchTab('example');
    $('#source-code-viewer').text(_t('msg.source_click'));
}

function mapCSharpType(type, ignoreRef) {
    if (!type) return "object";
    const clean = type.trim().replace(/^const\s+/i, '');
    const t = clean.toLowerCase().replace(/\*/g, '');
    let m = clean.replace(/\*/g, '');
    if (t === 'void') m = 'void';
    else if (t === 'bool' || t === 'boolean') m = 'bool';
    else if (t === 'int' || t === 'scrhandle' || t === 'blip' || t === 'cam' || t === 'fireid' || t === 'pickup' || t === 'interior' || t === 'itemset' || t === 'decisionmaker' || t === 'group' || t === 'rope' || t === 'tasksequence' || t === 'texture' || t === 'texturedict') m = 'int';
    else if (t === 'hash') m = 'uint';
    else if (t === 'float') m = 'float';
    else if (t === 'char') m = 'string';
    else if (t === 'vector3') m = 'Vector3';
    else if (t === 'entity') m = 'int /* Entity */';
    else if (t === 'ped') m = 'int /* Ped */';
    else if (t === 'vehicle') m = 'int /* Vehicle */';
    else if (t === 'player') m = 'int /* Player */';
    else if (t === 'object') m = 'int /* Object */';
    else if (t === 'any') m = 'Any';
    if (clean.includes('*') && t !== 'char' && !ignoreRef) m = `ref ${m}`;
    return m;
}

function mapLuaType(type, ignoreRef) {
    if (!type) return "object";
    const clean = type.trim().replace(/^const\s+/i, '');
    if (clean.includes('*') && clean !== 'char*' && !ignoreRef) return false;
    const t = clean.toLowerCase().replace(/\*/g, '');
    if (t === 'void') return 'void';
    if (t === 'bool' || t === 'boolean') return 'boolean';
    if (t === 'int' || t === 'float' || t === 'hash') return 'number';
    if (t === 'char') return 'string';
    if (t === 'vector3') return 'Vector3';
    if (t === 'entity') return 'Entity';
    if (t === 'ped') return 'Ped';
    if (t === 'vehicle') return 'Vehicle';
    if (t === 'player') return 'Player';
    if (t === 'object') return 'Object';
    if (t === 'any') return 'Any';
    return clean.replace(/\*/g, '');
}

function mapJavascriptType(type, ignoreRef) {
    if (!type) return "object";
    const clean = type.trim().replace(/^const\s+/i, '');
    if (clean.includes('*') && clean !== 'char*' && !ignoreRef) return false;
    const t = clean.toLowerCase().replace(/\*/g, '');
    if (t === 'void') return 'void';
    if (t === 'bool' || t === 'boolean') return 'boolean';
    if (t === 'int') return 'int';
    if (t === 'float') return 'float';
    if (t === 'char') return 'string';
    if (t === 'vector3') return '[float, float, float]';
    if (t === 'entity') return 'Entity';
    if (t === 'ped') return 'Ped';
    if (t === 'vehicle') return 'Vehicle';
    if (t === 'player') return 'Player';
    if (t === 'object') return 'Object';
    if (t === 'any') return 'Any';
    return clean.replace(/\*/g, '');
}

function toCamelCase(str) {
    if (!str) return "";
    return str
        .toLowerCase()
        .split('_')
        .map((word, index) => index === 0 ? word : word.charAt(0).toUpperCase() + word.slice(1))
        .join('');
}

function toPascalCase(str) {
    if (!str) return "";
    if (/^0x[0-9a-f]+$/i.test(str)) return str;
    return str
        .toLowerCase()
        .split('_')
        .map(word => {
            if (!word) return '';
            if (/^\d/.test(word)) return '_' + word;
            return word.charAt(0).toUpperCase() + word.slice(1);
        })
        .join('');
}

function renderParams(params) {
    const $paramsList = $('#detail-params-list');
    $paramsList.empty();

    params.forEach(p => {
        let description = p.description_cn || p.description || '';
        let parsed = marked.parse(description).replace(/<p>/g, '').replace(/<\/p>/g, '');
        let displayType = p.type;
        if (userSettings.lang === 'javascript') {
            displayType = mapJavascriptType(p.type);
        } else if (userSettings.lang === 'c#') {
            displayType = mapCSharpType(p.type);
        } else if (userSettings.lang === 'lua') {
            displayType = mapLuaType(p.type);
        }
        if (!displayType) return;
        const paramHtml = `
                    <li class="param-item">
                        <span class="text-zinc-400 mr-1 param-type type-${p.type}">${displayType}</span>
                        <span class="text-white font-bold mr-1 param-name">${p.name}:</span>
                        <span class="param-desc">${parsed}</span>
                    </li>
                `;
        $paramsList.append(paramHtml);
    });

    if (params.length === 0) {
        $('#detail-params-list').html(`<li class="text-gray-500 italic">${_t('detail.params.none')}</li>`);
    }
}

function renderDetailFull(data, hasSource) {
    currentNativeParams = data.params || [];
    renderParams(currentNativeParams);

    if (data.description_cn && data.description_cn.trim() !== "") {
        $('#detail-desc-cn').html(marked.parse(data.description_cn));
    } else if (data.description_original) {
        $('#detail-desc-cn').html(marked.parse(data.description_original));
    } else {
        $('#detail-desc-cn').html(`<span class="text-gray-600">${_t('detail.desc.none')}</span>`);
    }

    if (data.description_original) {
        $('#detail-desc-en').html(marked.parse(data.description_original));
    }

    $('#detail-desc-cn pre code, #detail-desc-en pre code').each((i, b) => Prism.highlightElement(b));

    $('#detail-desc-en a, #detail-desc-cn a').each((i, a) => {
        const href = $(a).attr('href');
        if (!href.startsWith('#') && !href.startsWith('/')) {
            $(a).attr('target', '_blank');
        }
    });

    $('#tab-btn-source').attr('data-has-source', hasSource ? 'true' : 'false');
    if (!hasSource) {
        $('#source-code-viewer').text(_t('msg.source_none'));
    } else {
        $('#source-code-viewer').text(_t('msg.source_click'));
    }
    
    if (authToken && currentUser) updateAuthUI(true);
}

function formatCode(sourceCode) {
    let formatted = js_beautify(sourceCode, {
        indent_size: 4,
        indent_char: ' ',
        brace_style: "collapse",
        preserve_newlines: true,
        e4x: true
    });
    return formatted.replaceAll(" - > ", "->");
}

function cleanupCode(sourceCode) {
    return sourceCode
        .split('\n')
        .map(line => line.trim())
        .join('\n');
}

async function loadSourceCode(hash) {
    const $container = $('#source-code-viewer');
    $container.text(_t('msg.source_loading'));

    try {
        const res = await fetch(`${API_BASE}/api/native/${hash}/source`);
        if (res.status === 404) {
            $container.text(_t('msg.source_none'));
            return;
        }
        const data = await res.json();
        const codeContent = data.lang == 'cpp' ? cleanupCode(data.content) : data.content;
        $container.text(data.lang == 'cpp' ? formatCode(codeContent) : codeContent);
        $container.removeClass().addClass(`language-${data.lang}`);
        Prism.highlightElement($container[0]);
    } catch (e) {
        $container.text(_t('msg.source_error'));
    }
}

async function loadExampleCode(hash) {
    const $container = $('#example-code-viewer');
    const $tabsContainer = $('#example-lang-switches');
    
    $container.text(_t('msg.example_loading'));
    $tabsContainer.addClass('hidden').empty();
    currentNativeExamples = {};

    try {
        const res = await fetch(`${API_BASE}/api/native/${hash}/example`);
        if (res.status === 404) {
            $container.text(_t('msg.example_none'));
            return;
        }
        const data = await res.json();

        if (Array.isArray(data)) {
            data.forEach(item => {
                if (item.language && item.code) {
                    currentNativeExamples[item.language.toLowerCase()] = item.code;
                }
            });
        }

        const langs = Object.keys(currentNativeExamples);

        if (langs.length > 0) {
            $tabsContainer.removeClass('hidden');
            
            langs.forEach((lang, index) => {
                const isActive = index === 0;
                const btnClass = isActive 
                    ? `bg-${currentThemeColor}-600 border-${currentThemeColor}-500 text-white` 
                    : `bg-${currentThemeBg}-800 border-${currentThemeBg}-600 text-${currentThemeBg}-400 hover:text-${currentThemeBg}-200 hover:bg-${currentThemeBg}-700`;
                
                const $btn = $(`<button class="px-2 py-1 text-xs rounded border transition-colors ${btnClass}">${formatLangName(lang)}</button>`);
                
                $btn.click(function() {
                    $tabsContainer.children().removeClass(`bg-${currentThemeColor}-600 border-${currentThemeColor}-500 text-white`).addClass(`bg-${currentThemeBg}-800 border-${currentThemeBg}-600 text-${currentThemeBg}-400 hover:text-${currentThemeBg}-200 hover:bg-${currentThemeBg}-700`);
                    $(this).removeClass(`bg-${currentThemeBg}-800 border-${currentThemeBg}-600 text-${currentThemeBg}-400 hover:text-${currentThemeBg}-200 hover:bg-${currentThemeBg}-700`).addClass(`bg-${currentThemeColor}-600 border-${currentThemeColor}-500 text-white`);
                    showExampleCode(lang);
                });
                
                $tabsContainer.append($btn);
            });

            showExampleCode(langs[0]);
        } else {
            $container.text(_t('msg.example_none'));
        }
    } catch (e) {
        $container.text(_t('msg.example_error'));
        console.error(e);
        currentNativeExamples = {};
    }
}

function showExampleCode(lang) {
    const $container = $('#example-code-viewer');
    const code = currentNativeExamples[lang] || _t('msg.no_code');
    $container.text(code);
    $container.removeClass().addClass(`language-${lang}`);
    Prism.highlightElement($container[0]);
}

function formatLangName(lang) {
    lang = lang.toLowerCase();
    if(lang === 'cs' || lang === 'c#') return 'C#';
    if(lang === 'lua') return 'Lua';
    if(lang === 'javascript' || lang === 'js') return 'JavaScript';
    return lang.toUpperCase();
}

async function submitTranslation() {
    if (!currentNativeHash) return;
    const content = transEditor ? transEditor.getValue() : $('#input-trans-cn').val();
    const path = `/api/native/${currentNativeHash}/translate`;

    try {
        const res = await fetch(`${API_BASE}${path}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                ...getAuthHeader()
            },
            body: JSON.stringify({ description_cn: content })
        });

        if (res.ok) {
            sendNotification('success', _t('msg.trans_saved'));
            selectNative(currentNativeHash);
            const n = allNatives.find(x => x.hash === currentNativeHash);
            if (n) n.description_cn = content;
            $('#modal-trans').addClass('hidden');
        } else {
            const err = await res.json();
            Swal.fire({
                icon: 'error',
                title: _t('msg.error'),
                text: _t('msg.save_fail') + (err.error || "未知错误")
            });
        }
    } catch (e) {
        Swal.fire({icon: 'error', title: _t('msg.error'), text: _t('msg.req_fail') + e.message});
    }
}

async function submitExample() {
    if (!currentNativeHash) return;
    const lang = $('#input-code-lang').val();
    const code = codeEditor ? codeEditor.getValue() : $('#input-code-content').val();
    const path = `/api/native/${currentNativeHash}/example`;

    try {
        const res = await fetch(`${API_BASE}${path}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                ...getAuthHeader()
            },
            body: JSON.stringify({ language: lang, code: code })
        });

        if (res.ok) {
            sendNotification('success', _t('msg.code_saved'));
            $('#modal-code').addClass('hidden');
            loadExampleCode(currentNativeHash);
        } else {
            const err = await res.json();
            Swal.fire({icon: 'error', title: _t('msg.error'), text: _t('msg.save_fail') + err.error});
        }
    } catch (e) {
        Swal.fire({icon: 'error', title: _t('msg.error'), text: _t('msg.req_fail') + e.message});
    }
}

function openParamsEditor() {
    const $container = $('#params-edit-container');
    $container.empty();

    if (!currentNativeParams || currentNativeParams.length === 0) {
        $container.html(`<div class="text-center text-gray-500 py-4">${_t('edit.params.no_params')}</div>`);
    } else {
        currentNativeParams.forEach((p, index) => {
            const originalDesc = p.description || _t('edit.params.no_desc');
            const val = p.description_cn || "";

            const html = `
                <div class="bg-${currentThemeBg}-900 border border-${currentThemeBg}-700 p-3 rounded">
                    <div class="flex items-center gap-2 mb-2">
                        <span class="text-${currentThemeColor}-400 font-mono text-xs font-bold">${p.type}</span>
                        <span class="text-white font-mono text-sm font-bold">${p.name}</span>
                    </div>
                    <div class="mb-2 text-xs text-${currentThemeBg}-500 bg-${currentThemeBg}-950 p-2 rounded border border-${currentThemeBg}-800">
                        <span class="font-bold text-${currentThemeBg}-600 select-none">${_t('edit.params.original')}</span>
                        ${originalDesc}
                    </div>
                    <input type="text" 
                        class="param-input w-full bg-${currentThemeBg}-800 border border-${currentThemeBg}-600 rounded px-3 py-2 text-white text-sm focus:outline-none focus:border-${currentThemeColor}-500" 
                        placeholder="${_t('edit.params.placeholder')}" 
                        data-name="${p.name}" 
                        value="${val.replace(/"/g, '&quot;')}">
                </div>
            `;
            $container.append(html);
        });
    }

    $('#modal-params').removeClass('hidden');
}

async function submitParams() {
    if (!currentNativeHash) return;
    const newParams = [];
    $('.param-input').each(function () {
        const name = $(this).data('name');
        const descCn = $(this).val().trim();
        if (name) {
            newParams.push({
                name: name,
                description_cn: descCn
            });
        }
    });

    const path = `/api/native/${currentNativeHash}/params`;

    try {
        const res = await fetch(`${API_BASE}${path}`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                ...getAuthHeader()
            },
            body: JSON.stringify({ params: newParams })
        });

        if (res.ok) {
            sendNotification('success', _t('msg.params_saved'));
            $('#modal-params').addClass('hidden');
            selectNative(currentNativeHash);
            const n = allNatives.find(x => x.hash === currentNativeHash);
            if (n && n.params) {
                n.params.forEach(p => {
                    const updated = newParams.find(np => np.name === p.name);
                    if (updated) p.description_cn = updated.description_cn;
                });
            }
        } else {
            const err = await res.json();
            Swal.fire({icon: 'error', title: _t('msg.error'), text: _t('msg.save_fail') + err.error});
        }
    } catch (e) {
        Swal.fire({icon: 'error', title: _t('msg.error'), text: _t('msg.req_fail') + e.message});
    }
}

function initFilters() {
    const namespaces = [...new Set(allNatives.map(n => n.namespace))].sort();
    const $nsSelect = $('#filter-namespace');
    $nsSelect.find('option:not([value="all"])').remove();
    namespaces.forEach(ns => $nsSelect.append(`<option value="${ns}">${ns}</option>`));
}

function filterData() {
    const query = $('#search-input').val().toLowerCase();
    const apiFilter = $('#filter-apiset').val();
    const nsFilter = $('#filter-namespace').val();

    let filtered = allNatives.filter(n => {
        let matchText = n.hash.toLowerCase().includes(query);
        if (n.name && n.name.toLowerCase().includes(query)) matchText = true;
        if (n.name_sp && n.name_sp.toLowerCase().includes(query)) matchText = true;
        if (n.name && n.name.toLowerCase().replace(/_/g, '').includes(query)) matchText = true;

        const matchApi = apiFilter === 'all' || n.apiset === apiFilter;
        const matchNs = nsFilter === 'all' || n.namespace === nsFilter;
        return matchText && matchApi && matchNs;
    });

    filtered.sort((a, b) => {
        if (a.namespace !== b.namespace) return a.namespace.localeCompare(b.namespace);
        return a.name.localeCompare(b.name);
    });

    renderQueue = [];
    let lastNs = null;
    filtered.forEach(native => {
        if (native.namespace !== lastNs) {
            renderQueue.push({ type: 'header', text: native.namespace });
            lastNs = native.namespace;
        }
        renderQueue.push({ type: 'row', data: native });
    });

    const $container = $('#natives-list');
    $container.empty();
    renderedCount = 0;

    if (renderQueue.length === 0) {
        $container.html(`<div class="p-10 text-center text-gray-500">${_t('list.no_results')}</div>`);
    } else {
        renderNextBatch();
        $container.scrollTop(0);
    }
}

function renderNextBatch() {
    if (renderedCount >= renderQueue.length) return;

    const limit = Math.min(renderedCount + BATCH_SIZE, renderQueue.length);
    let htmlBuffer = '';

    for (let i = renderedCount; i < limit; i++) {
        const item = renderQueue[i];
        if (item.type === 'header') {
            htmlBuffer += `
                <div class="sticky top-0 bg-${currentThemeBg}-800/95 backdrop-blur border-b border-t border-${currentThemeBg}-700 px-4 py-1.5 text-xs font-bold text-${currentThemeBg}-400 uppercase tracking-wider z-0">
                    ${item.text}
                </div>
            `;
        } else {
            const native = item.data;
            const params = native.params || [];
            const paramsHtml = params.map(p => {
                let displayType = p.type;
                if (userSettings.lang === 'javascript') {
                    displayType = mapJavascriptType(p.type);
                } else if (userSettings.lang === 'c#') {
                    displayType = mapCSharpType(p.type);
                } else if (userSettings.lang === 'lua') {
                    displayType = mapLuaType(p.type);
                }
                if (displayType === false) {
                    return null;
                }
                return `<span class="text-gray-400">${displayType}</span> <span class="text-gray-300 group-hover:text-white">${p.name}</span>`;
            }).filter(Boolean).join(', ');

            let displayName = native.name || native.hash;
            if (userSettings.game === 'gta5' && native.name_sp) {
                displayName = native.name_sp;
            }

            if (userSettings.lang !== 'raw') {
                displayName = toPascalCase(displayName);
                if (displayName.startsWith('0x')) {
                    displayName = 'N_0x' + displayName.substring(2).toUpperCase();
                }
            } else if (displayName.startsWith('0x')) {
                displayName = '0x' + displayName.substring(2).toUpperCase();
            }

            const isActive = currentNativeHash === native.hash ? 'active' : '';
            let nativeIcons = '';
            if (native.source_available) {
                nativeIcons += `<i class="fas fa-code text-yellow-400 text-xs ml-1" title="${_t('detail.tabs.source')}"></i>`;
            }
            if (native.example_available) {
                nativeIcons += `<i class="fas fa-file-alt text-green-400 text-xs ml-1" title="${_t('detail.tabs.example')}"></i>`;
            }

            htmlBuffer += `
                <div class="native-row cursor-pointer px-4 py-1.5 border-b border-${currentThemeBg}-700/50 flex items-baseline gap-3 transition-colors group ${isActive}" 
                        onclick="location.hash='#_${native.hash}'" id="row-${native.hash}">
                    <span class="text-xs font-mono font-bold shrink-0 w-16 text-right ${getTypeColorClass(native.return_type)}">${native.return_type}</span>
                    <div class="flex-1 overflow-hidden whitespace-nowrap text-ellipsis font-mono text-sm text-gray-300 font-medium truncate">
                        <span class="text-gray-100 group-hover:text-${currentThemeColor}-300 transition-colors">${displayName}${nativeIcons}</span>
                        <span class="text-gray-500 text-xs ml-1">( ${paramsHtml} )</span>
                    </div>
                </div>
            `;
        }
    }

    $('#natives-list').append(htmlBuffer);
    renderedCount = limit;
}

function switchTab(tab) {
    if (tab === 'example') {
        $('#tab-content-example').removeClass('hidden').addClass('block');
        $('#tab-content-source').addClass('hidden').removeClass('block');
        $('#tab-btn-example').addClass(`border-${currentThemeColor}-500 text-white`).removeClass('border-transparent text-gray-500');
        $('#tab-btn-source').removeClass(`border-${currentThemeColor}-500 text-white`).addClass('border-transparent text-gray-500');
        if (currentNativeHash) {
            loadExampleCode(currentNativeHash);
        }
    } else {
        $('#tab-content-example').addClass('hidden').removeClass('block');
        $('#tab-content-source').removeClass('hidden').addClass('block');
        $('#tab-btn-source').addClass(`border-${currentThemeColor}-500 text-white`).removeClass('border-transparent text-gray-500');
        $('#tab-btn-example').removeClass(`border-${currentThemeColor}-500 text-white`).addClass('border-transparent text-gray-500');

        if (currentNativeHash && $('#tab-btn-source').attr('data-has-source') === 'true') {
            const currentText = $('#source-code-viewer').text();
            if (currentText.startsWith("// ")) { // 简化的检查，因为文本现在是多语言的
                loadSourceCode(currentNativeHash);
            }
        }
    }
}

function getTypeColorClass(type) {
    if (!type) return 'text-gray-400';
    type = type.replace('*', '').toLowerCase();
    if (type === 'void') return 'type-void';
    if (type === 'int' || type === 'hash') return 'type-int';
    if (type === 'float') return 'type-float';
    if (type === 'bool' || type === 'boolean') return 'type-bool';
    if (type === 'vector3') return 'type-vector3';
    if (['ped', 'vehicle', 'entity', 'object'].includes(type)) return 'type-entity';
    return 'text-gray-400';
}

function getApisetColor(apiset) {
    if (apiset === 'client') return 'bg-purple-900/50 text-purple-200 border-purple-700/50';
    if (apiset === 'server') return 'bg-orange-900/50 text-orange-200 border-orange-700/50';
    if (apiset === 'shared') return 'bg-blue-900/50 text-blue-200 border-blue-700/50';
    return 'bg-gray-700 text-gray-300';
}

function getApisetName(apiset) {
    if (apiset === 'client') return _t('filter.apiset.client');
    if (apiset === 'server') return _t('filter.apiset.server');
    if (apiset === 'shared') return _t('filter.apiset.shared');
    return 'Unknown';
}

function copyToClipboard(element) {
    const text = $(element).text();
    if (navigator.clipboard) {
        navigator.clipboard.writeText(text).then(() => {
            $(element).text(_t('msg.copy_success'));
            setTimeout(() => $(element).text(text), 1000);
        });
    } else {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        $(element).text(_t('msg.copy_success'));
        setTimeout(() => $(element).text(text), 1000);
    }
}