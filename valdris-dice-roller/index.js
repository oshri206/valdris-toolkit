/**
 * VALDRIS DICE ROLLER v2.0 - SMART EDITION
 * Auto-detects skill checks, auto-rolls, enforces results!
 */

import { saveSettingsDebounced, eventSource, event_types } from '../../../../script.js';
import { extension_settings, getContext } from '../../../extensions.js';
import { debounce } from '../../../utils.js';

const extensionName = 'valdris-dice-roller';

// Default settings
const defaultSettings = {
    enabled: true,
    showPanel: true,
    autoRoll: true,
    autoSendResult: true,
    critSuccessRange: 5,
    critFailRange: 96,
    pendingRolls: [],
    rollHistory: []
};

// Skill categories
const SKILL_CATEGORIES = {
    'Combat': ['Storm Combat', 'Ranged Combat', 'Hand-to-Hand', 'Tactical Analysis'],
    'Magic': ['Storm Magic', 'Lightning Manipulation', 'Weather Control', 'Wind Magic', 'Mana Control'],
    'Social': ['Intimidation', 'Leadership', 'Persuasion', 'Seduction'],
    'Survival': ['Athletics', 'Perception', 'Stealth', 'First Aid'],
    'Knowledge': ['Military Strategy', 'Common Language', 'Valdris Lore']
};

// Flatten for easy lookup
const ALL_SKILLS = Object.values(SKILL_CATEGORIES).flat();

// Skill name variations for fuzzy matching
const SKILL_ALIASES = {
    'perception': 'Perception',
    'stealth': 'Stealth',
    'athletics': 'Athletics',
    'intimidation': 'Intimidation',
    'intimidate': 'Intimidation',
    'persuasion': 'Persuasion',
    'persuade': 'Persuasion',
    'seduction': 'Seduction',
    'seduce': 'Seduction',
    'leadership': 'Leadership',
    'lead': 'Leadership',
    'storm magic': 'Storm Magic',
    'lightning': 'Lightning Manipulation',
    'lightning manipulation': 'Lightning Manipulation',
    'weather': 'Weather Control',
    'weather control': 'Weather Control',
    'wind': 'Wind Magic',
    'wind magic': 'Wind Magic',
    'mana': 'Mana Control',
    'mana control': 'Mana Control',
    'combat': 'Storm Combat',
    'storm combat': 'Storm Combat',
    'ranged': 'Ranged Combat',
    'ranged combat': 'Ranged Combat',
    'melee': 'Hand-to-Hand',
    'hand-to-hand': 'Hand-to-Hand',
    'hand to hand': 'Hand-to-Hand',
    'unarmed': 'Hand-to-Hand',
    'tactics': 'Tactical Analysis',
    'tactical': 'Tactical Analysis',
    'tactical analysis': 'Tactical Analysis',
    'strategy': 'Military Strategy',
    'military': 'Military Strategy',
    'military strategy': 'Military Strategy',
    'first aid': 'First Aid',
    'healing': 'First Aid',
    'medicine': 'First Aid',
    'lore': 'Valdris Lore',
    'valdris lore': 'Valdris Lore',
    'knowledge': 'Valdris Lore',
    'language': 'Common Language',
    'common': 'Common Language'
};

// Detection patterns for skill check requests
const SKILL_CHECK_PATTERNS = [
    // Explicit tracker format: [SKILL_CHECK: skillname | difficulty]
    /\[SKILL_CHECK:\s*([^\]|]+)(?:\s*\|\s*(\w+))?\]/gi,
    // "Roll for X" / "Roll X"
    /roll\s+(?:for\s+)?(\w+(?:\s+\w+)?)/gi,
    // "Make a X check" / "Make an X check"
    /make\s+(?:a|an)\s+(\w+(?:\s+\w+)?)\s+check/gi,
    // "X check required" / "requires X check"
    /(?:requires?|needs?)\s+(?:a|an)?\s*(\w+(?:\s+\w+)?)\s+check/gi,
    // "Test your X"
    /test\s+(?:your\s+)?(\w+(?:\s+\w+)?)/gi,
    // "This calls for X"
    /(?:this\s+)?calls\s+for\s+(?:a|an)?\s*(\w+(?:\s+\w+)?)/gi,
    // "[X check]"
    /\[(\w+(?:\s+\w+)?)\s+check\]/gi,
    // "Can you X?" (for social skills)
    /can\s+you\s+(persuade|intimidate|seduce|deceive)/gi
];

// Difficulty modifiers
const DIFFICULTY_MODIFIERS = {
    'trivial': 30,
    'easy': 15,
    'normal': 0,
    'moderate': 0,
    'hard': -15,
    'difficult': -15,
    'very hard': -25,
    'extreme': -35,
    'impossible': -50
};

let pendingRollCallback = null;
let waitingForRoll = false;
let currentPendingCheck = null;

function getSettings() {
    if (!extension_settings[extensionName]) {
        extension_settings[extensionName] = JSON.parse(JSON.stringify(defaultSettings));
    }
    return extension_settings[extensionName];
}

// Get character skills from Valdris Companion
function getCharacterSkills() {
    if (window.valdrisCompanion && window.valdrisCompanion.getCharacter) {
        return window.valdrisCompanion.getCharacter().skills || [];
    }
    return [];
}

// Get skill level by name
function getSkillLevel(skillName) {
    const skills = getCharacterSkills();
    const normalized = normalizeSkillName(skillName);
    
    const skill = skills.find(s => 
        s.name.toLowerCase() === normalized.toLowerCase() ||
        normalizeSkillName(s.name).toLowerCase() === normalized.toLowerCase()
    );
    
    return skill ? skill.level : 50; // Default 50 if not found
}

// Normalize skill name using aliases
function normalizeSkillName(input) {
    const lower = input.toLowerCase().trim();
    return SKILL_ALIASES[lower] || input;
}

// Get character traits for modifiers
function getCharacterTraits() {
    if (window.valdrisCompanion && window.valdrisCompanion.getCharacter) {
        return window.valdrisCompanion.getCharacter().traits || [];
    }
    return [];
}

// Calculate modifiers from traits
function calculateTraitModifiers(skillName) {
    const traits = getCharacterTraits();
    const skills = getCharacterSkills();
    const skill = skills.find(s => s.name.toLowerCase() === skillName.toLowerCase());
    const category = skill?.category || 'Other';
    
    let modifier = 0;
    
    for (const trait of traits) {
        // Military Training: +20% Combat skills
        if (trait.name === 'Military Training' && category === 'Combat') {
            modifier += 20;
        }
        // Emotional Intensity: +15% Magic when emotional
        if (trait.name === 'Emotional Intensity' && category === 'Magic') {
            modifier += 10;
        }
        // Impossible Beauty: +10% Social
        if (trait.name === 'Impossible Beauty' && category === 'Social') {
            modifier += 10;
        }
    }
    
    return modifier;
}

// Roll d100
function rollD100() {
    return Math.floor(Math.random() * 100) + 1;
}

// Determine result
function determineResult(roll, skillLevel, modifier = 0, difficultyMod = 0) {
    const settings = getSettings();
    const effectiveSkill = Math.min(100, Math.max(1, skillLevel + modifier + difficultyMod));
    
    if (roll <= settings.critSuccessRange) {
        return { 
            type: 'crit-success', 
            label: 'CRITICAL SUCCESS!', 
            color: '#ffd700',
            degree: 'overwhelming'
        };
    }
    if (roll >= settings.critFailRange) {
        return { 
            type: 'crit-fail', 
            label: 'CRITICAL FAILURE!', 
            color: '#ff4444',
            degree: 'catastrophic'
        };
    }
    
    const margin = effectiveSkill - roll;
    
    if (roll <= effectiveSkill) {
        if (margin >= 30) {
            return { type: 'success', label: 'Great Success!', color: '#88ff88', degree: 'great' };
        } else if (margin >= 15) {
            return { type: 'success', label: 'Good Success', color: '#66dd66', degree: 'good' };
        } else {
            return { type: 'success', label: 'Success', color: '#44ff44', degree: 'bare' };
        }
    } else {
        const failMargin = roll - effectiveSkill;
        if (failMargin >= 30) {
            return { type: 'failure', label: 'Bad Failure', color: '#ff4444', degree: 'bad' };
        } else if (failMargin >= 15) {
            return { type: 'failure', label: 'Failure', color: '#ff6666', degree: 'normal' };
        } else {
            return { type: 'failure', label: 'Near Miss', color: '#ff8888', degree: 'near' };
        }
    }
}

// Parse AI message for skill check requests
function parseSkillCheckRequests(message) {
    const requests = [];
    
    for (const pattern of SKILL_CHECK_PATTERNS) {
        pattern.lastIndex = 0;
        
        let match;
        while ((match = pattern.exec(message)) !== null) {
            const rawSkill = match[1].trim();
            const difficulty = match[2] ? match[2].toLowerCase() : 'normal';
            const normalizedSkill = normalizeSkillName(rawSkill);
            
            const isValidSkill = ALL_SKILLS.some(s => 
                s.toLowerCase() === normalizedSkill.toLowerCase()
            ) || SKILL_ALIASES[rawSkill.toLowerCase()];
            
            if (isValidSkill) {
                requests.push({
                    rawSkill: rawSkill,
                    skill: normalizedSkill,
                    difficulty: difficulty,
                    difficultyMod: DIFFICULTY_MODIFIERS[difficulty] || 0,
                    fullMatch: match[0]
                });
            }
        }
    }
    
    // Deduplicate
    const unique = [];
    const seen = new Set();
    for (const req of requests) {
        const key = req.skill.toLowerCase();
        if (!seen.has(key)) {
            seen.add(key);
            unique.push(req);
        }
    }
    
    return unique;
}

// Perform a roll
function performRoll(skillName, skillLevel = null, modifier = 0, difficultyMod = 0, difficulty = 'normal') {
    const normalized = normalizeSkillName(skillName);
    const level = skillLevel !== null ? skillLevel : getSkillLevel(normalized);
    const traitMod = calculateTraitModifiers(normalized);
    const totalMod = modifier + traitMod;
    
    const roll = rollD100();
    const result = determineResult(roll, level, totalMod, difficultyMod);
    const effectiveSkill = Math.min(100, Math.max(1, level + totalMod + difficultyMod));
    
    const rollData = {
        skill: normalized,
        roll: roll,
        skillLevel: level,
        traitMod: traitMod,
        difficultyMod: difficultyMod,
        difficulty: difficulty,
        effectiveTarget: effectiveSkill,
        result: result,
        timestamp: Date.now()
    };
    
    // Add to history
    const settings = getSettings();
    settings.rollHistory.unshift(rollData);
    if (settings.rollHistory.length > 50) {
        settings.rollHistory = settings.rollHistory.slice(0, 50);
    }
    saveSettingsDebounced();
    
    animateDiceRoll(rollData);
    
    return rollData;
}

// Auto-roll handler
function handleAutoRoll(checkRequest) {
    const settings = getSettings();
    
    if (!settings.autoRoll) {
        showPendingRollUI(checkRequest);
        return;
    }
    
    const rollData = performRoll(
        checkRequest.skill,
        null,
        0,
        checkRequest.difficultyMod,
        checkRequest.difficulty
    );
    
    sendRollResult(rollData, checkRequest);
}

// Show pending roll UI (for manual mode)
function showPendingRollUI(checkRequest) {
    currentPendingCheck = checkRequest;
    waitingForRoll = true;
    
    const notification = $(`
        <div class="dice-pending-notification" id="dice-pending-notification">
            <div class="pending-content">
                <span class="pending-icon">🎲</span>
                <span class="pending-text">Skill check requested: <strong>${checkRequest.skill}</strong></span>
                ${checkRequest.difficulty !== 'normal' ? `<span class="pending-diff">(${checkRequest.difficulty})</span>` : ''}
            </div>
            <button class="pending-roll-btn" id="pending-roll-now">Roll Now!</button>
        </div>
    `);
    
    $('#dice-pending-notification').remove();
    $('body').append(notification);
    
    setTimeout(() => {
        $('#dice-pending-notification').fadeOut(function() { $(this).remove(); });
    }, 30000);
}

// Send roll result to chat
function sendRollResult(rollData, checkRequest = null) {
    const textarea = document.querySelector('#send_textarea');
    const sendBtn = document.querySelector('#send_but');
    
    if (!textarea || !sendBtn) return;
    
    const diffText = checkRequest?.difficulty && checkRequest.difficulty !== 'normal' 
        ? ` (${checkRequest.difficulty})` 
        : '';
    
    const modText = rollData.traitMod !== 0 || rollData.difficultyMod !== 0
        ? ` [Base: ${rollData.skillLevel}${rollData.traitMod > 0 ? '+' : ''}${rollData.traitMod || ''}${rollData.difficultyMod !== 0 ? (rollData.difficultyMod > 0 ? '+' : '') + rollData.difficultyMod : ''}]`
        : '';
    
    const message = `[DICE_RESULT]
SKILL: ${rollData.skill}${diffText}
ROLL: ${rollData.roll}
TARGET: ${rollData.effectiveTarget}${modText}
RESULT: ${rollData.result.label}
DEGREE: ${rollData.result.degree}
[/DICE_RESULT]`;
    
    const current = textarea.value;
    textarea.value = current ? `${current}\n\n${message}` : message;
    
    toastr.info(`🎲 ${rollData.skill}: Rolled ${rollData.roll} vs ${rollData.effectiveTarget} → ${rollData.result.label}`, 'Skill Check', {
        timeOut: 5000,
        progressBar: true
    });
}

// Animate dice roll
function animateDiceRoll(rollData) {
    const resultArea = $('#dice-result-area');
    if (!resultArea.length) return;
    
    let count = 0;
    const maxCount = 12;
    
    const interval = setInterval(() => {
        const randomRoll = Math.floor(Math.random() * 100) + 1;
        resultArea.html(`
            <div class="dice-result rolling">
                <div class="dice-roll-value">${randomRoll}</div>
                <div class="dice-rolling-text">Rolling ${rollData.skill}...</div>
            </div>
        `);
        count++;
        
        if (count >= maxCount) {
            clearInterval(interval);
            showFinalResult(rollData);
        }
    }, 60);
}

function showFinalResult(rollData) {
    const resultHtml = `
        <div class="dice-result ${rollData.result.type}">
            <div class="dice-roll-value">${rollData.roll}</div>
            <div class="dice-result-label" style="color: ${rollData.result.color}">${rollData.result.label}</div>
            <div class="dice-roll-details">
                <span class="detail-skill">${rollData.skill}</span>
                <span class="detail-target">Target: ≤${rollData.effectiveTarget}</span>
            </div>
            <div class="dice-roll-breakdown">
                <span>Base: ${rollData.skillLevel}</span>
                ${rollData.traitMod ? `<span>Traits: ${rollData.traitMod > 0 ? '+' : ''}${rollData.traitMod}</span>` : ''}
                ${rollData.difficultyMod ? `<span>Difficulty: ${rollData.difficultyMod > 0 ? '+' : ''}${rollData.difficultyMod}</span>` : ''}
            </div>
            <div class="dice-degree">Degree: ${rollData.result.degree}</div>
        </div>
    `;
    $('#dice-result-area').html(resultHtml);
    updateHistoryDisplay();
}

function updateHistoryDisplay() {
    const settings = getSettings();
    const historyEl = $('#dice-history');
    if (!historyEl.length) return;
    
    if (!settings.rollHistory.length) {
        historyEl.html('<div class="dice-history-empty">No rolls yet</div>');
        return;
    }
    
    const html = settings.rollHistory.slice(0, 10).map(roll => `
        <div class="dice-history-entry ${roll.result.type}">
            <span class="history-skill">${roll.skill}</span>
            <span class="history-roll">${roll.roll}/${roll.effectiveTarget}</span>
            <span class="history-result" style="color: ${roll.result.color}">${roll.result.label}</span>
        </div>
    `).join('');
    
    historyEl.html(html);
}

// Hook into message received events
function setupMessageHook() {
    eventSource.on(event_types.MESSAGE_RECEIVED, (messageIndex) => {
        const settings = getSettings();
        if (!settings.enabled) return;
        
        const context = getContext();
        const chat = context.chat;
        
        if (!chat || messageIndex < 0 || messageIndex >= chat.length) return;
        
        const message = chat[messageIndex];
        
        if (message.is_user) return;
        
        const content = message.mes || '';
        
        console.log('[Valdris Dice] Checking message for skill checks...');
        
        const requests = parseSkillCheckRequests(content);
        
        if (requests.length > 0) {
            console.log('[Valdris Dice] Found skill check requests:', requests);
            
            for (const request of requests) {
                setTimeout(() => {
                    handleAutoRoll(request);
                }, requests.indexOf(request) * 500);
            }
        }
    });
    
    console.log('[Valdris Dice] Message hook registered');
}

// Create panel
function createDicePanel() {
    $('#valdris-dice-panel').remove();
    $('#valdris-dice-toggle').remove();
    
    const settings = getSettings();
    const skills = getCharacterSkills();
    
    const toggle = $(`
        <div id="valdris-dice-toggle" title="Valdris Dice Roller">🎲</div>
    `);
    
    const panel = $(`
        <div id="valdris-dice-panel" class="valdris-dice-panel">
            <div class="dice-panel-header">
                <span>🎲 Smart Dice Roller v2</span>
                <button class="dice-close-btn">✕</button>
            </div>
            
            <div class="dice-panel-content">
                <!-- Auto-Roll Toggle -->
                <div class="dice-section auto-roll-section">
                    <label class="auto-roll-toggle">
                        <input type="checkbox" id="dice-auto-roll" ${settings.autoRoll ? 'checked' : ''} />
                        <span>⚡ Auto-Roll when Vex requests checks</span>
                    </label>
                </div>
                
                <!-- Quick Roll -->
                <div class="dice-section">
                    <div class="dice-section-title">⚡ Quick Roll</div>
                    <div class="quick-roll-area">
                        <div class="quick-roll-inputs">
                            <select id="dice-quick-skill" class="dice-select">
                                ${ALL_SKILLS.map(s => `<option value="${s}">${s}</option>`).join('')}
                            </select>
                            <select id="dice-difficulty" class="dice-select">
                                <option value="trivial">Trivial (+30)</option>
                                <option value="easy">Easy (+15)</option>
                                <option value="normal" selected>Normal</option>
                                <option value="hard">Hard (-15)</option>
                                <option value="very hard">Very Hard (-25)</option>
                                <option value="extreme">Extreme (-35)</option>
                            </select>
                        </div>
                        <button class="dice-roll-btn" id="dice-quick-roll">🎲 ROLL</button>
                    </div>
                </div>
                
                <!-- Skills Grid -->
                <div class="dice-section">
                    <div class="dice-section-title">📊 Skills (Click to Roll)</div>
                    <div class="dice-skills-container" id="dice-skills-container">
                        ${renderSkillButtons(skills)}
                    </div>
                </div>
                
                <!-- Result -->
                <div class="dice-section">
                    <div class="dice-section-title">📜 Result</div>
                    <div class="dice-result-area" id="dice-result-area">
                        <div class="dice-waiting">Click a skill or wait for Vex to request a check!</div>
                    </div>
                </div>
                
                <!-- History -->
                <div class="dice-section">
                    <div class="dice-section-title">📖 History</div>
                    <div class="dice-history" id="dice-history">
                        ${renderHistoryEntries(settings.rollHistory)}
                    </div>
                </div>
            </div>
        </div>
    `);
    
    $('body').append(toggle);
    $('body').append(panel);
    
    setupPanelEvents();
}

function renderSkillButtons(skills) {
    const skillsToRender = skills.length ? skills : ALL_SKILLS.map(name => ({ name, level: 50, category: 'Unknown' }));
    
    const grouped = {};
    for (const skill of skillsToRender) {
        const cat = skill.category || findCategoryForSkill(skill.name) || 'Other';
        if (!grouped[cat]) grouped[cat] = [];
        grouped[cat].push(skill);
    }
    
    let html = '';
    for (const [category, catSkills] of Object.entries(grouped)) {
        html += `<div class="dice-skill-category">
            <div class="dice-category-name">${category}</div>
            <div class="dice-category-skills">
                ${catSkills.map(skill => {
                    const level = typeof skill === 'object' ? skill.level : 50;
                    const name = typeof skill === 'object' ? skill.name : skill;
                    return `
                    <button class="dice-skill-btn" data-skill="${name}" data-level="${level}" data-category="${category}">
                        ${name} <span class="skill-level">(${level})</span>
                    </button>
                    `;
                }).join('')}
            </div>
        </div>`;
    }
    return html;
}

function findCategoryForSkill(skillName) {
    for (const [cat, skills] of Object.entries(SKILL_CATEGORIES)) {
        if (skills.includes(skillName)) return cat;
    }
    return 'Other';
}

function renderHistoryEntries(history) {
    if (!history || !history.length) {
        return '<div class="dice-history-empty">No rolls yet</div>';
    }
    
    return history.slice(0, 10).map(roll => `
        <div class="dice-history-entry ${roll.result.type}">
            <span class="history-skill">${roll.skill}</span>
            <span class="history-roll">${roll.roll}/${roll.effectiveTarget}</span>
            <span class="history-result" style="color: ${roll.result.color}">${roll.result.label}</span>
        </div>
    `).join('');
}

function setupPanelEvents() {
    $(document).on('click', '#valdris-dice-toggle', function() {
        $('#valdris-dice-panel').toggleClass('visible');
    });
    
    $(document).on('click', '.dice-close-btn', function() {
        $('#valdris-dice-panel').removeClass('visible');
    });
    
    $(document).on('change', '#dice-auto-roll', function() {
        const settings = getSettings();
        settings.autoRoll = $(this).is(':checked');
        saveSettingsDebounced();
        toastr.info(settings.autoRoll ? 'Auto-roll enabled!' : 'Auto-roll disabled');
    });
    
    $(document).on('click', '#dice-quick-roll', function() {
        const skill = $('#dice-quick-skill').val();
        const difficulty = $('#dice-difficulty').val();
        const diffMod = DIFFICULTY_MODIFIERS[difficulty] || 0;
        
        const rollData = performRoll(skill, null, 0, diffMod, difficulty);
        sendRollResult(rollData, { skill, difficulty, difficultyMod: diffMod });
    });
    
    $(document).on('click', '.dice-skill-btn', function() {
        const skill = $(this).data('skill');
        const rollData = performRoll(skill);
        sendRollResult(rollData);
    });
    
    $(document).on('click', '#pending-roll-now', function() {
        if (currentPendingCheck) {
            const rollData = performRoll(
                currentPendingCheck.skill,
                null,
                0,
                currentPendingCheck.difficultyMod,
                currentPendingCheck.difficulty
            );
            sendRollResult(rollData, currentPendingCheck);
            $('#dice-pending-notification').remove();
            currentPendingCheck = null;
            waitingForRoll = false;
        }
    });
}

// Initialize
jQuery(async () => {
    console.log('[Valdris Dice Roller v2] Initializing SMART dice system...');
    
    setTimeout(() => {
        createDicePanel();
        setupMessageHook();
        
        const settingsHtml = `
            <div class="valdris-dice-settings">
                <div class="inline-drawer">
                    <div class="inline-drawer-toggle inline-drawer-header">
                        <b>🎲 Valdris Dice Roller v2</b>
                        <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
                    </div>
                    <div class="inline-drawer-content">
                        <label class="checkbox_label">
                            <input type="checkbox" id="dice-ext-autoroll" ${getSettings().autoRoll ? 'checked' : ''} />
                            Auto-roll on skill check requests
                        </label>
                        <br><br>
                        <button class="menu_button" id="dice-ext-toggle">Toggle Panel</button>
                        <button class="menu_button" id="dice-ext-clear">Clear History</button>
                    </div>
                </div>
            </div>
        `;
        $('#extensions_settings2').append(settingsHtml);
        
        $('#dice-ext-autoroll').on('change', function() {
            getSettings().autoRoll = $(this).is(':checked');
            $('#dice-auto-roll').prop('checked', $(this).is(':checked'));
            saveSettingsDebounced();
        });
        
        $('#dice-ext-toggle').on('click', () => $('#valdris-dice-panel').toggleClass('visible'));
        $('#dice-ext-clear').on('click', () => {
            getSettings().rollHistory = [];
            saveSettingsDebounced();
            updateHistoryDisplay();
            toastr.info('Roll history cleared');
        });
        
        console.log('[Valdris Dice Roller v2] SMART system loaded!');
    }, 1000);
});

// Export
window.valdrisDice = {
    roll: performRoll,
    sendResult: sendRollResult,
    parseChecks: parseSkillCheckRequests,
    getSkillLevel: getSkillLevel
};
