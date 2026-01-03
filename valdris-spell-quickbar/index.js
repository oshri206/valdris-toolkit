/**
 * VALDRIS SPELL QUICKBAR v1.0
 * Visual spell casting with MP tracking! ⚡
 */

import { saveSettingsDebounced, eventSource, event_types } from '../../../../script.js';
import { extension_settings, getContext } from '../../../extensions.js';
import { debounce } from '../../../utils.js';

const extensionName = 'valdris-spell-quickbar';

const defaultSettings = {
    enabled: true,
    showBar: true,
    favorites: [],
    castHistory: [],
    customSpells: null
};

// Spell school colors and icons
const SPELL_SCHOOLS = {
    'Lightning': { color: '#ffff00', icon: '⚡', glow: '#ffff44' },
    'Weather': { color: '#6688ff', icon: '🌩️', glow: '#88aaff' },
    'Wind': { color: '#88ffff', icon: '💨', glow: '#aaffff' },
    'Storm': { color: '#aa88ff', icon: '🌪️', glow: '#ccaaff' },
    'Fire': { color: '#ff6622', icon: '🔥', glow: '#ff8844' },
    'Ice': { color: '#44ddff', icon: '❄️', glow: '#66eeff' },
    'default': { color: '#aa66ff', icon: '✨', glow: '#cc88ff' }
};

function getSettings() {
    if (!extension_settings[extensionName]) {
        extension_settings[extensionName] = JSON.parse(JSON.stringify(defaultSettings));
    }
    return extension_settings[extensionName];
}

// Get spells - custom first, then companion, then defaults
function getSpells() {
    const settings = getSettings();
    
    // If user has custom spells, use those
    if (settings.customSpells && settings.customSpells.length > 0) {
        return settings.customSpells;
    }
    
    // Try companion
    if (window.valdrisCompanion && window.valdrisCompanion.getCharacter) {
        const spells = window.valdrisCompanion.getCharacter().spells;
        if (spells && spells.length > 0) return spells;
    }
    
    // Default Lia spells
    return [
        { name: 'Lightning Bolt', school: 'Lightning', cost: 9, damage: '150-200', level: 5 },
        { name: 'Chain Lightning', school: 'Lightning', cost: 21, damage: '100-150 x5', level: 4 },
        { name: 'Thunder Clap', school: 'Lightning', cost: 14, damage: '80-120 AoE', level: 3 },
        { name: 'Storm Call', school: 'Weather', cost: 35, damage: 'Summons storm', level: 5 },
        { name: 'Tempest Flight', school: 'Wind', cost: 7, damage: 'Flight', level: 4 },
        { name: 'Static Shield', school: 'Lightning', cost: 18, damage: 'Absorbs 500', level: 4 },
        { name: 'Pressure Crush', school: 'Weather', cost: 28, damage: '200-300', level: 3 },
        { name: 'Hurricane Gale', school: 'Wind', cost: 25, damage: '100-150 + KB', level: 4 },
        { name: 'Lightning Form', school: 'Lightning', cost: 53, damage: 'Transform', level: 5 },
        { name: 'Sovereign\'s Wrath', school: 'Lightning', cost: 105, damage: '500-800 AoE', level: 6 },
        { name: 'Eye of the Storm', school: 'Weather', cost: 14, damage: 'Calm + Regen', level: 3 },
        { name: 'Ride the Lightning', school: 'Lightning', cost: 12, damage: 'Teleport', level: 4 }
    ];
}

// Save custom spells
function saveSpellList(spells) {
    const settings = getSettings();
    settings.customSpells = spells;
    saveSettingsDebounced();
}

// Add new spell
function addSpell(spell) {
    const settings = getSettings();
    if (!settings.customSpells) {
        settings.customSpells = [...getSpells()];
    }
    settings.customSpells.push(spell);
    saveSettingsDebounced();
    refreshSpellDisplays();
}

// Remove spell
function removeSpell(spellName) {
    const settings = getSettings();
    if (!settings.customSpells) {
        settings.customSpells = [...getSpells()];
    }
    settings.customSpells = settings.customSpells.filter(s => s.name !== spellName);
    saveSettingsDebounced();
    refreshSpellDisplays();
}

// Refresh displays
function refreshSpellDisplays() {
    const spells = getSpells();
    $('#spell-grid').html(renderSpellGrid(spells));
    $('#quickbar-spells').html(renderQuickbarSpells(spells.slice(0, 6)));
    updateSpellAvailability();
}

// Get current MP
function getCurrentMP() {
    if (window.valdrisCompanion && window.valdrisCompanion.getCharacter) {
        const char = window.valdrisCompanion.getCharacter();
        // Be extra careful with MP values - default high if not set
        const current = (char.mp && typeof char.mp.current === 'number') ? char.mp.current : 25000;
        const max = (char.mp && typeof char.mp.max === 'number') ? char.mp.max : 25000;
        return { current, max };
    }
    return { current: 25000, max: 25000 };
}

// Get custom spells from settings
function getCustomSpells() {
    const settings = getSettings();
    return settings.customSpells || [];
}

// Deduct MP
function deductMP(amount) {
    if (window.valdrisCompanion && window.valdrisCompanion.getCharacter) {
        const char = window.valdrisCompanion.getCharacter();
        if (char.mp) {
            char.mp.current = Math.max(0, char.mp.current - amount);
            if (window.valdrisCompanion.updateDisplays) {
                window.valdrisCompanion.updateDisplays();
            }
        }
    }
}

// Create the quickbar
function createSpellQuickbar() {
    $('#valdris-spell-quickbar').remove();
    $('#valdris-spell-panel').remove();
    $('#valdris-spell-toggle').remove();
    
    const spells = getSpells();
    const mp = getCurrentMP();
    
    // Toggle button
    const toggle = $(`
        <div id="valdris-spell-toggle" title="Spell Quickbar">⚡</div>
    `);
    
    // Full panel (hidden by default)
    const panel = $(`
        <div id="valdris-spell-panel" class="spell-panel">
            <div class="spell-panel-header">
                <span>⚡ Spell Grimoire</span>
                <button class="spell-panel-close">✕</button>
            </div>
            <div class="spell-panel-content">
                <div class="mp-display-large">
                    <div class="mp-bar-large">
                        <div class="mp-fill-large" style="width: ${(mp.current / mp.max) * 100}%"></div>
                    </div>
                    <div class="mp-text-large">${mp.current} / ${mp.max} MP</div>
                </div>
                
                <div class="spell-actions">
                    <button class="add-spell-btn" id="add-spell-btn">✨ Add New Spell</button>
                    <button class="reset-spells-btn" id="reset-spells-btn">🔄 Reset to Defaults</button>
                </div>
                
                <div class="spell-grid" id="spell-grid">
                    ${renderSpellGrid(spells)}
                </div>
                <div class="cast-history">
                    <div class="history-title">Recent Casts</div>
                    <div class="history-list" id="spell-history-list"></div>
                </div>
            </div>
        </div>
    `);
    
    // Quickbar (always visible when enabled)
    const quickbar = $(`
        <div id="valdris-spell-quickbar" class="spell-quickbar">
            <div class="quickbar-mp">
                <div class="quickbar-mp-bar">
                    <div class="quickbar-mp-fill" id="quickbar-mp-fill" style="width: ${(mp.current / mp.max) * 100}%"></div>
                </div>
                <span class="quickbar-mp-text" id="quickbar-mp-text">${mp.current}</span>
            </div>
            <div class="quickbar-spells" id="quickbar-spells">
                ${renderQuickbarSpells(spells.slice(0, 6))}
            </div>
            <button class="quickbar-expand" id="quickbar-expand">▼</button>
        </div>
    `);
    
    $('body').append(toggle);
    $('body').append(panel);
    $('body').append(quickbar);
    
    setupSpellEvents();
    updateMPDisplay();
}

function renderSpellGrid(spells) {
    return spells.map(spell => {
        const school = SPELL_SCHOOLS[spell.school] || SPELL_SCHOOLS['default'];
        const mp = getCurrentMP();
        const canCast = mp.current >= spell.cost;
        
        return `
            <div class="spell-card ${canCast ? '' : 'disabled'}" 
                 data-spell="${spell.name}" 
                 data-cost="${spell.cost}"
                 data-school="${spell.school}">
                <div class="spell-icon" style="background: ${school.color}; box-shadow: 0 0 15px ${school.glow}">
                    ${school.icon}
                </div>
                <div class="spell-info">
                    <div class="spell-name">${spell.name}</div>
                    <div class="spell-cost">${spell.cost} MP</div>
                    <div class="spell-damage">${spell.damage}</div>
                </div>
                <div class="spell-level">Lv${spell.level}</div>
            </div>
        `;
    }).join('');
}

function renderQuickbarSpells(spells) {
    return spells.map(spell => {
        const school = SPELL_SCHOOLS[spell.school] || SPELL_SCHOOLS['default'];
        const mp = getCurrentMP();
        const canCast = mp.current >= spell.cost;
        
        return `
            <div class="quickbar-spell ${canCast ? '' : 'disabled'}"
                 data-spell="${spell.name}"
                 data-cost="${spell.cost}"
                 data-school="${spell.school}"
                 title="${spell.name} (${spell.cost} MP)">
                <span class="qb-icon" style="text-shadow: 0 0 10px ${school.glow}">${school.icon}</span>
                <span class="qb-cost">${spell.cost}</span>
            </div>
        `;
    }).join('');
}

function castSpell(spellName, cost, school) {
    const mp = getCurrentMP();
    
    if (mp.current < cost) {
        toastr.error(`Not enough MP! Need ${cost}, have ${mp.current}`, 'Cast Failed');
        return;
    }
    
    // Deduct MP
    deductMP(cost);
    
    // Add to history
    const settings = getSettings();
    settings.castHistory.unshift({
        spell: spellName,
        cost: cost,
        timestamp: Date.now()
    });
    if (settings.castHistory.length > 20) {
        settings.castHistory = settings.castHistory.slice(0, 20);
    }
    saveSettingsDebounced();
    
    // Visual effect
    showCastEffect(spellName, school);
    
    // Update displays
    updateMPDisplay();
    updateSpellAvailability();
    updateCastHistory();
    
    // Send to chat
    sendCastToChat(spellName, cost);
    
    // Toast
    const schoolData = SPELL_SCHOOLS[school] || SPELL_SCHOOLS['default'];
    toastr.success(`${schoolData.icon} ${spellName} cast! (-${cost} MP)`, 'Spell Cast');
}

function showCastEffect(spellName, school) {
    const schoolData = SPELL_SCHOOLS[school] || SPELL_SCHOOLS['default'];
    
    const effect = $(`
        <div class="spell-cast-effect" style="color: ${schoolData.color}">
            <div class="cast-icon">${schoolData.icon}</div>
            <div class="cast-name">${spellName}</div>
        </div>
    `);
    
    $('body').append(effect);
    
    setTimeout(() => {
        effect.addClass('animate');
    }, 10);
    
    setTimeout(() => {
        effect.remove();
    }, 1500);
}

function sendCastToChat(spellName, cost) {
    const textarea = document.querySelector('#send_textarea');
    if (textarea) {
        const message = `*casts ${spellName}* [-${cost} MP]`;
        const current = textarea.value;
        textarea.value = current ? `${current}\n\n${message}` : message;
    }
}

function updateMPDisplay() {
    const mp = getCurrentMP();
    const percent = (mp.current / mp.max) * 100;
    
    $('#quickbar-mp-fill').css('width', `${percent}%`);
    $('#quickbar-mp-text').text(mp.current);
    
    $('.mp-fill-large').css('width', `${percent}%`);
    $('.mp-text-large').text(`${mp.current} / ${mp.max} MP`);
}

function updateSpellAvailability() {
    const mp = getCurrentMP();
    
    $('.spell-card, .quickbar-spell').each(function() {
        const cost = parseInt($(this).data('cost'));
        if (mp.current >= cost) {
            $(this).removeClass('disabled');
        } else {
            $(this).addClass('disabled');
        }
    });
}

function updateCastHistory() {
    const settings = getSettings();
    const historyEl = $('#spell-history-list');
    
    if (!settings.castHistory.length) {
        historyEl.html('<div class="no-history">No spells cast yet</div>');
        return;
    }
    
    historyEl.html(settings.castHistory.slice(0, 10).map(cast => {
        const spell = getSpells().find(s => s.name === cast.spell);
        const school = spell ? SPELL_SCHOOLS[spell.school] : SPELL_SCHOOLS['default'];
        return `
            <div class="history-entry">
                <span class="history-icon" style="color: ${school?.color || '#fff'}">${school?.icon || '✨'}</span>
                <span class="history-name">${cast.spell}</span>
                <span class="history-cost">-${cast.cost}</span>
            </div>
        `;
    }).join(''));
}

function setupSpellEvents() {
    // Toggle quickbar visibility
    $(document).on('click', '#valdris-spell-toggle', function() {
        $('#valdris-spell-quickbar').toggleClass('visible');
    });
    
    // Expand to full panel
    $(document).on('click', '#quickbar-expand', function() {
        $('#valdris-spell-panel').toggleClass('visible');
    });
    
    // Close panel
    $(document).on('click', '.spell-panel-close', function() {
        $('#valdris-spell-panel').removeClass('visible');
    });
    
    // Cast from grid
    $(document).on('click', '.spell-card:not(.disabled)', function() {
        const spell = $(this).data('spell');
        const cost = parseInt($(this).data('cost'));
        const school = $(this).data('school');
        castSpell(spell, cost, school);
    });
    
    // Cast from quickbar
    $(document).on('click', '.quickbar-spell:not(.disabled)', function() {
        const spell = $(this).data('spell');
        const cost = parseInt($(this).data('cost'));
        const school = $(this).data('school');
        castSpell(spell, cost, school);
    });
    
    // Add spell button
    $(document).on('click', '#add-spell-btn', showAddSpellModal);
    
    // Reset to defaults
    $(document).on('click', '#reset-spells-btn', function() {
        if (confirm('Reset spells to defaults? Custom spells will be lost.')) {
            const settings = getSettings();
            delete settings.customSpells;
            saveSettingsDebounced();
            refreshSpellDisplays();
            toastr.info('Spells reset to defaults!');
        }
    });
    
    // Delete spell (right-click on spell card)
    $(document).on('contextmenu', '.spell-card', function(e) {
        e.preventDefault();
        const spellName = $(this).data('spell');
        if (confirm(`Delete spell "${spellName}"?`)) {
            removeSpell(spellName);
            toastr.info(`Removed ${spellName}`);
        }
    });
}

// Add Spell Modal
function showAddSpellModal() {
    const schoolOptions = Object.keys(SPELL_SCHOOLS)
        .filter(s => s !== 'default')
        .map(s => `<option value="${s}">${SPELL_SCHOOLS[s].icon} ${s}</option>`)
        .join('');
    
    const modal = $(`
        <div class="spell-modal" id="spell-modal">
            <div class="spell-modal-content">
                <h3>✨ Add New Spell</h3>
                
                <div class="modal-field">
                    <label>Spell Name:</label>
                    <input type="text" id="spell-name" placeholder="Thunderstrike" />
                </div>
                
                <div class="modal-field">
                    <label>School:</label>
                    <select id="spell-school">${schoolOptions}</select>
                </div>
                
                <div class="modal-row">
                    <div class="modal-field">
                        <label>MP Cost:</label>
                        <input type="number" id="spell-cost" value="10" min="1" />
                    </div>
                    <div class="modal-field">
                        <label>Level:</label>
                        <input type="number" id="spell-level" value="1" min="1" max="10" />
                    </div>
                </div>
                
                <div class="modal-field">
                    <label>Effect/Damage:</label>
                    <input type="text" id="spell-damage" placeholder="100-150 damage" />
                </div>
                
                <div class="modal-buttons">
                    <button id="spell-save">✨ Add Spell</button>
                    <button id="spell-cancel">Cancel</button>
                </div>
            </div>
        </div>
    `);
    
    $('body').append(modal);
    
    $('#spell-cancel').on('click', () => modal.remove());
    $('#spell-save').on('click', () => {
        const name = $('#spell-name').val().trim();
        if (!name) {
            toastr.warning('Spell needs a name!');
            return;
        }
        
        const newSpell = {
            name: name,
            school: $('#spell-school').val(),
            cost: parseInt($('#spell-cost').val()) || 10,
            level: parseInt($('#spell-level').val()) || 1,
            damage: $('#spell-damage').val().trim() || 'Effect'
        };
        
        addSpell(newSpell);
        modal.remove();
        toastr.success(`Added spell: ${name}! ⚡`);
    });
}

// Initialize
jQuery(async () => {
    console.log('[Valdris Spell Quickbar] Initializing...');
    
    setTimeout(() => {
        createSpellQuickbar();
        
        // Auto-show quickbar
        $('#valdris-spell-quickbar').addClass('visible');
        
        // Periodically update MP display
        setInterval(updateMPDisplay, 2000);
        setInterval(updateSpellAvailability, 2000);
        
        // ═══════════════════════════════════════════════════════════════
        // LISTEN FOR COMPANION EVENTS - AUTO SYNC!
        // ═══════════════════════════════════════════════════════════════
        document.addEventListener('valdris-spells-changed', (e) => {
            console.log('[Spell Quickbar] Received spell update from companion!', e.detail);
            // Sync spells from companion
            const settings = getSettings();
            if (e.detail.spells && e.detail.spells.length > 0) {
                // Merge with existing custom spells
                const companionSpells = e.detail.spells.map(s => ({
                    name: s.name,
                    school: s.school || 'Lightning',
                    cost: s.mpCost || s.baseCost || 10,
                    damage: s.damage || 'Effect',
                    level: s.level || 1
                }));
                settings.customSpells = companionSpells;
                saveSettingsDebounced();
                refreshSpellDisplays();
                toastr.info(`⚡ Spell list updated! (${companionSpells.length} spells)`);
            }
        });
        
        document.addEventListener('valdris-resources-changed', (e) => {
            console.log('[Spell Quickbar] Received resource update from companion!');
            updateMPDisplay();
            updateSpellAvailability();
        });
        
        document.addEventListener('valdris-data-changed', (e) => {
            // General data change - refresh displays
            updateMPDisplay();
            updateSpellAvailability();
        });
        
        console.log('[Spell Quickbar] Event listeners registered for auto-sync!');
        
        const settingsHtml = `
            <div class="valdris-spell-settings">
                <div class="inline-drawer">
                    <div class="inline-drawer-toggle inline-drawer-header">
                        <b>⚡ Valdris Spell Quickbar</b>
                        <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
                    </div>
                    <div class="inline-drawer-content">
                        <button class="menu_button" id="spell-ext-toggle">Toggle Quickbar</button>
                        <button class="menu_button" id="spell-ext-panel">Open Grimoire</button>
                        <button class="menu_button" id="spell-ext-add">Add Spell</button>
                        <button class="menu_button" id="spell-ext-sync">Sync from Companion</button>
                    </div>
                </div>
            </div>
        `;
        $('#extensions_settings2').append(settingsHtml);
        
        $('#spell-ext-toggle').on('click', () => $('#valdris-spell-quickbar').toggleClass('visible'));
        $('#spell-ext-panel').on('click', () => $('#valdris-spell-panel').toggleClass('visible'));
        $('#spell-ext-add').on('click', showAddSpellModal);
        $('#spell-ext-sync').on('click', syncFromCompanion);
        
        console.log('[Valdris Spell Quickbar] Loaded! ⚡');
    }, 2200);
});

// Manual sync from companion
function syncFromCompanion() {
    if (window.valdrisCompanion && window.valdrisCompanion.getCharacter) {
        const spells = window.valdrisCompanion.getCharacter().spells;
        if (spells && spells.length > 0) {
            const settings = getSettings();
            settings.customSpells = spells.map(s => ({
                name: s.name,
                school: s.school || 'Lightning',
                cost: s.mpCost || s.baseCost || 10,
                damage: s.damage || 'Effect',
                level: s.level || 1
            }));
            saveSettingsDebounced();
            refreshSpellDisplays();
            toastr.success(`Synced ${spells.length} spells from companion!`);
        } else {
            toastr.warning('No spells found in companion tracker');
        }
    } else {
        toastr.error('Companion not loaded!');
    }
}

window.valdrisSpells = {
    cast: castSpell,
    updateMP: updateMPDisplay,
    getSpells: getSpells,
    addSpell: addSpell,
    removeSpell: removeSpell,
    refresh: refreshSpellDisplays,
    syncFromCompanion: syncFromCompanion
};
