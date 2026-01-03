/**
 * VALDRIS COMBAT TRACKER v1.0
 * Non-turn-based combat status tracker
 * Just tracks who's fighting, HP, and conditions - no initiative!
 */

import { saveSettingsDebounced, eventSource, event_types } from '../../../../script.js';
import { extension_settings, getContext } from '../../../extensions.js';
import { debounce } from '../../../utils.js';

const extensionName = 'valdris-combat-tracker';

const defaultSettings = {
    enabled: true,
    showPanel: false,
    combatActive: false
};

// Combat state
let combatants = [];
let combatLog = [];
let inCombat = false;

const CONDITIONS = [
    { name: 'Stunned', icon: '💫', color: '#ffcc00' },
    { name: 'Burning', icon: '🔥', color: '#ff4400' },
    { name: 'Frozen', icon: '❄️', color: '#44aaff' },
    { name: 'Poisoned', icon: '☠️', color: '#44ff44' },
    { name: 'Bleeding', icon: '🩸', color: '#cc0000' },
    { name: 'Blinded', icon: '👁️', color: '#666666' },
    { name: 'Paralyzed', icon: '⚡', color: '#ffff00' },
    { name: 'Slowed', icon: '🐌', color: '#8888ff' },
    { name: 'Weakened', icon: '📉', color: '#aa6600' },
    { name: 'Strengthened', icon: '📈', color: '#00aa00' },
    { name: 'Shielded', icon: '🛡️', color: '#4488ff' },
    { name: 'Enraged', icon: '😡', color: '#ff0000' }
];

function getSettings() {
    if (!extension_settings[extensionName]) {
        extension_settings[extensionName] = JSON.parse(JSON.stringify(defaultSettings));
    }
    return extension_settings[extensionName];
}

function getPlayerData() {
    if (window.valdrisCompanion && window.valdrisCompanion.getCharacter) {
        const char = window.valdrisCompanion.getCharacter();
        return {
            name: char.name || 'Player',
            hp: char.hp?.current || 100,
            maxHp: char.hp?.max || 100,
            mp: char.mp?.current || 100,
            maxMp: char.mp?.max || 100,
            isPlayer: true,
            conditions: []
        };
    }
    return {
        name: 'Lia Mor',
        hp: 800,
        maxHp: 800,
        mp: 25000,
        maxMp: 25000,
        isPlayer: true,
        conditions: []
    };
}

function createCombatPanel() {
    $('#valdris-combat-panel').remove();
    $('#valdris-combat-toggle').remove();
    
    const toggle = $(`
        <div id="valdris-combat-toggle" title="Combat Tracker">⚔️</div>
    `);
    
    const panel = $(`
        <div id="valdris-combat-panel" class="combat-panel">
            <div class="combat-header">
                <span>⚔️ Combat Tracker</span>
                <div class="combat-header-buttons">
                    <button class="combat-btn-start" id="combat-toggle-btn">${inCombat ? '🏳️ End Combat' : '⚔️ Start Combat'}</button>
                    <button class="combat-close-btn">✕</button>
                </div>
            </div>
            
            <div class="combat-content">
                <!-- Combat Status -->
                <div class="combat-status ${inCombat ? 'active' : 'inactive'}">
                    ${inCombat ? '🔴 COMBAT ACTIVE' : '🟢 Out of Combat'}
                </div>
                
                <!-- Combatants -->
                <div class="combat-section">
                    <div class="combat-section-title">
                        <span>👥 Combatants</span>
                        <button class="combat-add-btn" id="combat-add-enemy">+ Add</button>
                    </div>
                    <div class="combatants-list" id="combatants-list">
                        ${renderCombatants()}
                    </div>
                </div>
                
                <!-- Quick Actions -->
                <div class="combat-section">
                    <div class="combat-section-title">⚡ Quick Actions</div>
                    <div class="quick-actions">
                        <div class="action-row">
                            <select id="combat-target-select" class="combat-select">
                                ${combatants.map((c, i) => `<option value="${i}">${c.name}</option>`).join('')}
                            </select>
                        </div>
                        <div class="action-row">
                            <input type="number" id="combat-damage-amount" placeholder="Amount" value="50" />
                            <button class="action-btn damage" id="combat-deal-damage">💥 Damage</button>
                            <button class="action-btn heal" id="combat-heal">💚 Heal</button>
                        </div>
                        <div class="action-row">
                            <select id="combat-condition-select" class="combat-select">
                                ${CONDITIONS.map(c => `<option value="${c.name}">${c.icon} ${c.name}</option>`).join('')}
                            </select>
                            <button class="action-btn condition" id="combat-add-condition">+ Add</button>
                        </div>
                    </div>
                </div>
                
                <!-- Combat Log -->
                <div class="combat-section">
                    <div class="combat-section-title">
                        <span>📜 Combat Log</span>
                        <button class="combat-clear-btn" id="combat-clear-log">Clear</button>
                    </div>
                    <div class="combat-log" id="combat-log">
                        ${renderCombatLog()}
                    </div>
                </div>
            </div>
        </div>
    `);
    
    $('body').append(toggle);
    $('body').append(panel);
    
    setupCombatEvents();
}

function renderCombatants() {
    if (!combatants.length) {
        return '<div class="no-combatants">No combatants. Start combat to add fighters!</div>';
    }
    
    return combatants.map((c, i) => {
        const hpPercent = Math.max(0, Math.min(100, (c.hp / c.maxHp) * 100));
        const hpColor = hpPercent > 60 ? '#44ff44' : hpPercent > 30 ? '#ffaa00' : '#ff4444';
        const isDead = c.hp <= 0;
        
        return `
        <div class="combatant ${c.isPlayer ? 'player' : 'enemy'} ${isDead ? 'dead' : ''}" data-index="${i}">
            <div class="combatant-header">
                <span class="combatant-name">${c.isPlayer ? '⭐' : '👹'} ${c.name}</span>
                ${isDead ? '<span class="dead-label">💀 DEAD</span>' : ''}
                ${!c.isPlayer ? `<button class="combatant-remove" data-index="${i}">✕</button>` : ''}
            </div>
            <div class="combatant-hp">
                <div class="hp-bar">
                    <div class="hp-fill" style="width: ${hpPercent}%; background: ${hpColor}"></div>
                </div>
                <div class="hp-text">
                    <span class="hp-current">${Math.max(0, c.hp)}</span> / <span class="hp-max">${c.maxHp}</span> HP
                </div>
            </div>
            ${c.isPlayer && c.maxMp ? `
            <div class="combatant-mp">
                <div class="mp-bar">
                    <div class="mp-fill" style="width: ${(c.mp / c.maxMp) * 100}%"></div>
                </div>
                <div class="mp-text">${c.mp} / ${c.maxMp} MP</div>
            </div>
            ` : ''}
            ${c.conditions && c.conditions.length ? `
            <div class="combatant-conditions">
                ${c.conditions.map(cond => {
                    const condData = CONDITIONS.find(x => x.name === cond) || { icon: '❓', color: '#888' };
                    return `<span class="condition-badge" style="background: ${condData.color}" title="${cond}">${condData.icon}</span>`;
                }).join('')}
            </div>
            ` : ''}
        </div>
        `;
    }).join('');
}

function renderCombatLog() {
    if (!combatLog.length) {
        return '<div class="log-empty">Combat log empty</div>';
    }
    
    return combatLog.slice(-20).reverse().map(entry => `
        <div class="log-entry ${entry.type}">
            <span class="log-text">${entry.text}</span>
        </div>
    `).join('');
}

function updateTargetSelect() {
    const select = $('#combat-target-select');
    select.html(combatants.map((c, i) => `<option value="${i}">${c.name}</option>`).join(''));
}

function setupCombatEvents() {
    // Toggle panel
    $(document).on('click', '#valdris-combat-toggle', function() {
        $('#valdris-combat-panel').toggleClass('visible');
    });
    
    $(document).on('click', '.combat-close-btn', function() {
        $('#valdris-combat-panel').removeClass('visible');
    });
    
    // Start/End combat
    $(document).on('click', '#combat-toggle-btn', function() {
        if (inCombat) {
            endCombat();
        } else {
            startCombat();
        }
    });
    
    // Add enemy
    $(document).on('click', '#combat-add-enemy', function() {
        showAddEnemyModal();
    });
    
    // Remove combatant
    $(document).on('click', '.combatant-remove', function() {
        const index = parseInt($(this).data('index'));
        if (index > 0) { // Can't remove player (index 0)
            const name = combatants[index].name;
            combatants.splice(index, 1);
            addLogEntry(`${name} removed from combat`, 'info');
            updateCombatDisplay();
        }
    });
    
    // Deal damage
    $(document).on('click', '#combat-deal-damage', function() {
        const index = parseInt($('#combat-target-select').val());
        const amount = parseInt($('#combat-damage-amount').val()) || 0;
        if (combatants[index] && amount > 0) {
            dealDamage(index, amount);
        }
    });
    
    // Heal
    $(document).on('click', '#combat-heal', function() {
        const index = parseInt($('#combat-target-select').val());
        const amount = parseInt($('#combat-damage-amount').val()) || 0;
        if (combatants[index] && amount > 0) {
            healTarget(index, amount);
        }
    });
    
    // Add condition
    $(document).on('click', '#combat-add-condition', function() {
        const index = parseInt($('#combat-target-select').val());
        const condition = $('#combat-condition-select').val();
        if (combatants[index] && condition) {
            addCondition(index, condition);
        }
    });
    
    // Clear log
    $(document).on('click', '#combat-clear-log', function() {
        combatLog = [];
        updateCombatDisplay();
    });
    
    // Click condition to remove
    $(document).on('click', '.condition-badge', function() {
        const combatantEl = $(this).closest('.combatant');
        const index = parseInt(combatantEl.data('index'));
        const condition = $(this).attr('title');
        removeCondition(index, condition);
    });
}

function startCombat() {
    inCombat = true;
    combatants = [getPlayerData()];
    combatLog = [];
    addLogEntry('⚔️ COMBAT STARTED!', 'start');
    updateCombatDisplay();
    $('#valdris-combat-panel').addClass('visible');
}

function endCombat() {
    inCombat = false;
    addLogEntry('🏳️ Combat ended', 'end');
    updateCombatDisplay();
    
    // Sync player HP back to companion if available
    if (window.valdrisCompanion && combatants[0]) {
        const char = window.valdrisCompanion.getCharacter();
        if (char && char.hp) {
            char.hp.current = combatants[0].hp;
            if (char.mp) char.mp.current = combatants[0].mp;
            window.valdrisCompanion.updateDisplays();
        }
    }
}

function dealDamage(index, amount) {
    const target = combatants[index];
    if (!target) return;
    
    target.hp = Math.max(0, target.hp - amount);
    addLogEntry(`💥 ${target.name} takes ${amount} damage! (${target.hp}/${target.maxHp})`, 'damage');
    
    if (target.hp <= 0) {
        addLogEntry(`💀 ${target.name} has been defeated!`, 'death');
    }
    
    updateCombatDisplay();
    syncPlayerHP();
}

function healTarget(index, amount) {
    const target = combatants[index];
    if (!target) return;
    
    const oldHp = target.hp;
    target.hp = Math.min(target.maxHp, target.hp + amount);
    const healed = target.hp - oldHp;
    
    addLogEntry(`💚 ${target.name} healed for ${healed}! (${target.hp}/${target.maxHp})`, 'heal');
    updateCombatDisplay();
    syncPlayerHP();
}

function addCondition(index, condition) {
    const target = combatants[index];
    if (!target) return;
    
    if (!target.conditions) target.conditions = [];
    if (!target.conditions.includes(condition)) {
        target.conditions.push(condition);
        const condData = CONDITIONS.find(c => c.name === condition);
        addLogEntry(`${condData?.icon || '❓'} ${target.name} is now ${condition}!`, 'condition');
        updateCombatDisplay();
    }
}

function removeCondition(index, condition) {
    const target = combatants[index];
    if (!target || !target.conditions) return;
    
    target.conditions = target.conditions.filter(c => c !== condition);
    addLogEntry(`${target.name} is no longer ${condition}`, 'condition');
    updateCombatDisplay();
}

function addLogEntry(text, type = 'info') {
    combatLog.push({ text, type, time: new Date() });
}

function addEnemy(name, hp, maxHp) {
    combatants.push({
        name: name,
        hp: hp,
        maxHp: maxHp || hp,
        isPlayer: false,
        conditions: []
    });
    addLogEntry(`👹 ${name} enters combat! (${hp} HP)`, 'info');
    updateCombatDisplay();
}

function showAddEnemyModal() {
    const modal = $(`
        <div class="combat-modal" id="combat-add-modal">
            <div class="combat-modal-content">
                <h3>Add Enemy</h3>
                <div class="modal-field">
                    <label>Name:</label>
                    <input type="text" id="enemy-name" placeholder="Enemy name" />
                </div>
                <div class="modal-field">
                    <label>HP:</label>
                    <input type="number" id="enemy-hp" value="100" min="1" />
                </div>
                <div class="modal-buttons">
                    <button id="enemy-add-confirm">Add</button>
                    <button id="enemy-add-cancel">Cancel</button>
                </div>
            </div>
        </div>
    `);
    
    $('body').append(modal);
    
    $('#enemy-add-cancel').on('click', () => modal.remove());
    $('#enemy-add-confirm').on('click', () => {
        const name = $('#enemy-name').val() || 'Enemy';
        const hp = parseInt($('#enemy-hp').val()) || 100;
        addEnemy(name, hp);
        modal.remove();
    });
    
    $('#enemy-name').focus();
}

function updateCombatDisplay() {
    $('#combatants-list').html(renderCombatants());
    $('#combat-log').html(renderCombatLog());
    updateTargetSelect();
    
    // Update status
    $('.combat-status')
        .removeClass('active inactive')
        .addClass(inCombat ? 'active' : 'inactive')
        .html(inCombat ? '🔴 COMBAT ACTIVE' : '🟢 Out of Combat');
    
    $('#combat-toggle-btn').html(inCombat ? '🏳️ End Combat' : '⚔️ Start Combat');
}

function syncPlayerHP() {
    if (window.valdrisCompanion && combatants[0]?.isPlayer) {
        const char = window.valdrisCompanion.getCharacter();
        if (char && char.hp) {
            char.hp.current = combatants[0].hp;
            window.valdrisCompanion.updateDisplays();
        }
    }
}

// Initialize
jQuery(async () => {
    console.log('[Valdris Combat Tracker] Initializing...');
    
    setTimeout(() => {
        createCombatPanel();
        
        const settingsHtml = `
            <div class="valdris-combat-settings">
                <div class="inline-drawer">
                    <div class="inline-drawer-toggle inline-drawer-header">
                        <b>⚔️ Valdris Combat Tracker</b>
                        <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
                    </div>
                    <div class="inline-drawer-content">
                        <button class="menu_button" id="combat-ext-toggle">Toggle Panel</button>
                        <button class="menu_button" id="combat-ext-start">Start Combat</button>
                    </div>
                </div>
            </div>
        `;
        $('#extensions_settings2').append(settingsHtml);
        
        $('#combat-ext-toggle').on('click', () => $('#valdris-combat-panel').toggleClass('visible'));
        $('#combat-ext-start').on('click', () => {
            if (!inCombat) startCombat();
            $('#valdris-combat-panel').addClass('visible');
        });
        
        console.log('[Valdris Combat Tracker] Loaded!');
    }, 1200);
});

// Export
window.valdrisCombat = {
    start: startCombat,
    end: endCombat,
    addEnemy: addEnemy,
    damage: dealDamage,
    heal: healTarget,
    addCondition: addCondition
};
