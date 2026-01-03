/**
 * VALDRIS QUEST JOURNAL v1.0
 * Track your adventures and objectives! 📜
 */

import { saveSettingsDebounced, eventSource, event_types } from '../../../../script.js';
import { extension_settings, getContext } from '../../../extensions.js';
import { debounce } from '../../../utils.js';

const extensionName = 'valdris-quest-journal';

const defaultSettings = {
    enabled: true,
    quests: [],
    completedQuests: []
};

// Quest status types
const QUEST_STATUS = {
    'active': { label: 'Active', color: '#44aaff', icon: '📋' },
    'in_progress': { label: 'In Progress', color: '#ffaa00', icon: '⏳' },
    'completed': { label: 'Completed', color: '#44ff44', icon: '✅' },
    'failed': { label: 'Failed', color: '#ff4444', icon: '❌' },
    'abandoned': { label: 'Abandoned', color: '#888888', icon: '🚫' }
};

// Quest types
const QUEST_TYPES = {
    'main': { label: 'Main Quest', color: '#ffd700', icon: '⭐' },
    'side': { label: 'Side Quest', color: '#4488ff', icon: '📌' },
    'personal': { label: 'Personal', color: '#ff69b4', icon: '💕' },
    'faction': { label: 'Faction', color: '#44aa44', icon: '🏰' },
    'bounty': { label: 'Bounty', color: '#ff6644', icon: '💰' },
    'exploration': { label: 'Exploration', color: '#aa66ff', icon: '🗺️' }
};

function getSettings() {
    if (!extension_settings[extensionName]) {
        extension_settings[extensionName] = JSON.parse(JSON.stringify(defaultSettings));
    }
    return extension_settings[extensionName];
}

// Sync quests from Valdris Companion
function getQuestsFromCompanion() {
    if (window.valdrisCompanion && window.valdrisCompanion.getWorld) {
        return window.valdrisCompanion.getWorld().quests || [];
    }
    return [];
}

function createQuestPanel() {
    $('#valdris-quest-panel').remove();
    $('#valdris-quest-toggle').remove();
    
    const settings = getSettings();
    
    const toggle = $(`
        <div id="valdris-quest-toggle" title="Quest Journal">📜</div>
    `);
    
    const panel = $(`
        <div id="valdris-quest-panel" class="quest-panel">
            <div class="quest-header">
                <span>📜 Quest Journal</span>
                <button class="quest-close-btn">✕</button>
            </div>
            
            <div class="quest-content">
                <!-- Quest Stats -->
                <div class="quest-stats">
                    <div class="quest-stat">
                        <span class="stat-num" id="active-quest-count">${settings.quests.filter(q => q.status === 'active' || q.status === 'in_progress').length}</span>
                        <span class="stat-label">Active</span>
                    </div>
                    <div class="quest-stat">
                        <span class="stat-num" id="completed-quest-count">${settings.completedQuests.length}</span>
                        <span class="stat-label">Completed</span>
                    </div>
                </div>
                
                <!-- Add Quest Button -->
                <div class="quest-actions">
                    <button class="add-quest-btn" id="add-quest-btn">+ Add Quest</button>
                    <button class="sync-quest-btn" id="sync-quests-btn">🔄 Sync</button>
                </div>
                
                <!-- Active Quests -->
                <div class="quest-section">
                    <div class="quest-section-title">
                        <span>📋 Active Quests</span>
                    </div>
                    <div class="quest-list" id="active-quest-list">
                        ${renderQuestList(settings.quests.filter(q => q.status !== 'completed' && q.status !== 'failed'))}
                    </div>
                </div>
                
                <!-- Completed Quests -->
                <div class="quest-section collapsed">
                    <div class="quest-section-title collapsible" data-target="completed-quest-list">
                        <span>✅ Completed (${settings.completedQuests.length})</span>
                        <span class="collapse-icon">▼</span>
                    </div>
                    <div class="quest-list" id="completed-quest-list" style="display: none;">
                        ${renderQuestList(settings.completedQuests, true)}
                    </div>
                </div>
            </div>
        </div>
    `);
    
    $('body').append(toggle);
    $('body').append(panel);
    
    setupQuestEvents();
}

function renderQuestList(quests, isCompleted = false) {
    if (!quests.length) {
        return `<div class="no-quests">${isCompleted ? 'No completed quests yet' : 'No active quests - your adventure awaits!'}</div>`;
    }
    
    return quests.map((quest, index) => {
        const type = QUEST_TYPES[quest.type] || QUEST_TYPES['side'];
        const status = QUEST_STATUS[quest.status] || QUEST_STATUS['active'];
        const completedObjectives = (quest.objectives || []).filter(o => o.completed).length;
        const totalObjectives = (quest.objectives || []).length;
        const progress = totalObjectives > 0 ? (completedObjectives / totalObjectives) * 100 : 0;
        
        return `
            <div class="quest-card ${quest.status}" data-quest-id="${quest.id || index}">
                <div class="quest-card-header">
                    <span class="quest-type-badge" style="background: ${type.color}">${type.icon} ${type.label}</span>
                    <span class="quest-status" style="color: ${status.color}">${status.icon}</span>
                </div>
                
                <div class="quest-title">${quest.name}</div>
                
                ${quest.description ? `<div class="quest-description">${quest.description}</div>` : ''}
                
                ${totalObjectives > 0 ? `
                <div class="quest-progress">
                    <div class="progress-bar">
                        <div class="progress-fill" style="width: ${progress}%"></div>
                    </div>
                    <span class="progress-text">${completedObjectives}/${totalObjectives}</span>
                </div>
                
                <div class="quest-objectives">
                    ${(quest.objectives || []).map((obj, i) => `
                        <div class="objective ${obj.completed ? 'completed' : ''}" data-quest-id="${quest.id || index}" data-obj-index="${i}">
                            <span class="obj-checkbox">${obj.completed ? '☑' : '☐'}</span>
                            <span class="obj-text">${obj.text}</span>
                        </div>
                    `).join('')}
                </div>
                ` : ''}
                
                ${quest.rewards ? `
                <div class="quest-rewards">
                    <span class="rewards-label">Rewards:</span>
                    <span class="rewards-text">${quest.rewards}</span>
                </div>
                ` : ''}
                
                <div class="quest-card-actions">
                    ${!isCompleted ? `
                        <button class="quest-action-btn complete-quest" data-quest-id="${quest.id || index}">✅ Complete</button>
                        <button class="quest-action-btn fail-quest" data-quest-id="${quest.id || index}">❌ Fail</button>
                    ` : ''}
                    <button class="quest-action-btn edit-quest" data-quest-id="${quest.id || index}">✏️</button>
                    <button class="quest-action-btn delete-quest" data-quest-id="${quest.id || index}">🗑️</button>
                </div>
            </div>
        `;
    }).join('');
}

function showAddQuestModal(existingQuest = null) {
    const isEdit = existingQuest !== null;
    
    const typeOptions = Object.entries(QUEST_TYPES)
        .map(([key, data]) => `<option value="${key}" ${existingQuest?.type === key ? 'selected' : ''}>${data.icon} ${data.label}</option>`)
        .join('');
    
    const modal = $(`
        <div class="quest-modal" id="quest-modal">
            <div class="quest-modal-content">
                <h3>${isEdit ? '✏️ Edit Quest' : '📜 Add New Quest'}</h3>
                
                <div class="modal-field">
                    <label>Quest Name:</label>
                    <input type="text" id="quest-name" value="${existingQuest?.name || ''}" placeholder="The quest begins..." />
                </div>
                
                <div class="modal-field">
                    <label>Quest Type:</label>
                    <select id="quest-type">${typeOptions}</select>
                </div>
                
                <div class="modal-field">
                    <label>Description:</label>
                    <textarea id="quest-desc" placeholder="What needs to be done?">${existingQuest?.description || ''}</textarea>
                </div>
                
                <div class="modal-field">
                    <label>Objectives (one per line):</label>
                    <textarea id="quest-objectives" placeholder="Find the treasure\nDefeat the dragon\nReturn to town">${existingQuest?.objectives ? existingQuest.objectives.map(o => o.text).join('\n') : ''}</textarea>
                </div>
                
                <div class="modal-field">
                    <label>Rewards:</label>
                    <input type="text" id="quest-rewards" value="${existingQuest?.rewards || ''}" placeholder="500 gold, +10 reputation" />
                </div>
                
                <div class="modal-buttons">
                    <button id="quest-save">${isEdit ? '💾 Save' : '📜 Add Quest'}</button>
                    <button id="quest-cancel">Cancel</button>
                </div>
            </div>
        </div>
    `);
    
    $('body').append(modal);
    
    $('#quest-cancel').on('click', () => modal.remove());
    $('#quest-save').on('click', () => {
        const name = $('#quest-name').val().trim();
        if (!name) {
            toastr.warning('Quest needs a name!');
            return;
        }
        
        const objectives = $('#quest-objectives').val()
            .split('\n')
            .filter(line => line.trim())
            .map(text => ({ text: text.trim(), completed: false }));
        
        // Preserve completed status if editing
        if (existingQuest?.objectives) {
            objectives.forEach((obj, i) => {
                const existing = existingQuest.objectives.find(o => o.text === obj.text);
                if (existing) obj.completed = existing.completed;
            });
        }
        
        const questData = {
            id: existingQuest?.id || Date.now().toString(),
            name: name,
            type: $('#quest-type').val(),
            description: $('#quest-desc').val().trim(),
            objectives: objectives,
            rewards: $('#quest-rewards').val().trim(),
            status: existingQuest?.status || 'active',
            createdAt: existingQuest?.createdAt || Date.now()
        };
        
        const settings = getSettings();
        
        if (isEdit) {
            const index = settings.quests.findIndex(q => q.id === existingQuest.id);
            if (index !== -1) {
                settings.quests[index] = questData;
            }
        } else {
            settings.quests.push(questData);
        }
        
        saveSettingsDebounced();
        updateQuestDisplay();
        modal.remove();
        toastr.success(isEdit ? 'Quest updated!' : 'Quest added!');
    });
}

function toggleObjective(questId, objIndex) {
    const settings = getSettings();
    const quest = settings.quests.find(q => q.id === questId || settings.quests.indexOf(q).toString() === questId);
    
    if (quest && quest.objectives && quest.objectives[objIndex]) {
        quest.objectives[objIndex].completed = !quest.objectives[objIndex].completed;
        
        // Check if all objectives complete
        const allComplete = quest.objectives.every(o => o.completed);
        if (allComplete && quest.status === 'active') {
            quest.status = 'in_progress';
            toastr.info('All objectives complete! Ready to turn in?');
        }
        
        saveSettingsDebounced();
        updateQuestDisplay();
    }
}

function completeQuest(questId) {
    const settings = getSettings();
    const questIndex = settings.quests.findIndex(q => q.id === questId || settings.quests.indexOf(q).toString() === questId);
    
    if (questIndex !== -1) {
        const quest = settings.quests[questIndex];
        quest.status = 'completed';
        quest.completedAt = Date.now();
        
        settings.completedQuests.push(quest);
        settings.quests.splice(questIndex, 1);
        
        saveSettingsDebounced();
        updateQuestDisplay();
        toastr.success(`✅ Quest "${quest.name}" completed!`);
    }
}

function failQuest(questId) {
    const settings = getSettings();
    const questIndex = settings.quests.findIndex(q => q.id === questId || settings.quests.indexOf(q).toString() === questId);
    
    if (questIndex !== -1) {
        const quest = settings.quests[questIndex];
        quest.status = 'failed';
        quest.completedAt = Date.now();
        
        settings.completedQuests.push(quest);
        settings.quests.splice(questIndex, 1);
        
        saveSettingsDebounced();
        updateQuestDisplay();
        toastr.error(`❌ Quest "${quest.name}" failed...`);
    }
}

function deleteQuest(questId) {
    if (!confirm('Delete this quest?')) return;
    
    const settings = getSettings();
    
    // Check active quests
    let index = settings.quests.findIndex(q => q.id === questId || settings.quests.indexOf(q).toString() === questId);
    if (index !== -1) {
        settings.quests.splice(index, 1);
    } else {
        // Check completed quests
        index = settings.completedQuests.findIndex(q => q.id === questId);
        if (index !== -1) {
            settings.completedQuests.splice(index, 1);
        }
    }
    
    saveSettingsDebounced();
    updateQuestDisplay();
    toastr.info('Quest deleted');
}

function syncFromCompanion() {
    const companionQuests = getQuestsFromCompanion();
    const settings = getSettings();
    
    for (const cq of companionQuests) {
        const exists = settings.quests.find(q => q.name === cq.name);
        if (!exists) {
            settings.quests.push({
                id: Date.now().toString() + Math.random(),
                name: cq.name,
                type: 'side',
                description: cq.description || '',
                objectives: [],
                rewards: '',
                status: cq.status || 'active',
                createdAt: Date.now()
            });
        }
    }
    
    saveSettingsDebounced();
    updateQuestDisplay();
    toastr.info('Synced quests from tracker!');
}

function setupQuestEvents() {
    $(document).on('click', '#valdris-quest-toggle', function() {
        $('#valdris-quest-panel').toggleClass('visible');
    });
    
    $(document).on('click', '.quest-close-btn', function() {
        $('#valdris-quest-panel').removeClass('visible');
    });
    
    $(document).on('click', '#add-quest-btn', () => showAddQuestModal());
    $(document).on('click', '#sync-quests-btn', syncFromCompanion);
    
    $(document).on('click', '.collapsible', function() {
        const target = $(this).data('target');
        $(`#${target}`).slideToggle(200);
        $(this).find('.collapse-icon').toggleClass('rotated');
    });
    
    $(document).on('click', '.objective', function() {
        const questId = $(this).data('quest-id').toString();
        const objIndex = parseInt($(this).data('obj-index'));
        toggleObjective(questId, objIndex);
    });
    
    $(document).on('click', '.complete-quest', function(e) {
        e.stopPropagation();
        const questId = $(this).data('quest-id').toString();
        completeQuest(questId);
    });
    
    $(document).on('click', '.fail-quest', function(e) {
        e.stopPropagation();
        const questId = $(this).data('quest-id').toString();
        failQuest(questId);
    });
    
    $(document).on('click', '.edit-quest', function(e) {
        e.stopPropagation();
        const questId = $(this).data('quest-id').toString();
        const settings = getSettings();
        const quest = settings.quests.find(q => q.id === questId) || 
                      settings.completedQuests.find(q => q.id === questId);
        if (quest) showAddQuestModal(quest);
    });
    
    $(document).on('click', '.delete-quest', function(e) {
        e.stopPropagation();
        const questId = $(this).data('quest-id').toString();
        deleteQuest(questId);
    });
}

function updateQuestDisplay() {
    const settings = getSettings();
    const activeQuests = settings.quests.filter(q => q.status !== 'completed' && q.status !== 'failed');
    
    $('#active-quest-list').html(renderQuestList(activeQuests));
    $('#completed-quest-list').html(renderQuestList(settings.completedQuests, true));
    $('#active-quest-count').text(activeQuests.length);
    $('#completed-quest-count').text(settings.completedQuests.length);
    
    // Update section title
    $('.quest-section.collapsed .quest-section-title span').first().text(`✅ Completed (${settings.completedQuests.length})`);
}

// Initialize
jQuery(async () => {
    console.log('[Valdris Quest Journal] Initializing...');
    
    setTimeout(() => {
        createQuestPanel();
        
        // ═══════════════════════════════════════════════════════════════
        // LISTEN FOR COMPANION EVENTS - AUTO SYNC!
        // ═══════════════════════════════════════════════════════════════
        document.addEventListener('valdris-quests-changed', (e) => {
            console.log('[Quest Journal] Received quest update from companion!', e.detail);
            if (e.detail.quests && e.detail.quests.length > 0) {
                syncQuestsFromCompanion(e.detail.quests);
                toastr.info(`📜 Quest log updated! (${e.detail.quests.length} quests)`);
            }
        });
        
        document.addEventListener('valdris-data-changed', (e) => {
            // Check if quests changed in general update
            if (e.detail.changes && (e.detail.changes.includes('Quest') || e.detail.changes.includes('Quest+'))) {
                syncQuestsFromCompanion(e.detail.world?.quests);
            }
        });
        
        console.log('[Quest Journal] Event listeners registered for auto-sync!');
        
        const settingsHtml = `
            <div class="valdris-quest-settings">
                <div class="inline-drawer">
                    <div class="inline-drawer-toggle inline-drawer-header">
                        <b>📜 Valdris Quest Journal</b>
                        <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
                    </div>
                    <div class="inline-drawer-content">
                        <button class="menu_button" id="quest-ext-toggle">Toggle Journal</button>
                        <button class="menu_button" id="quest-ext-add">Add Quest</button>
                        <button class="menu_button" id="quest-ext-sync">Sync from Companion</button>
                    </div>
                </div>
            </div>
        `;
        $('#extensions_settings2').append(settingsHtml);
        
        $('#quest-ext-toggle').on('click', () => $('#valdris-quest-panel').toggleClass('visible'));
        $('#quest-ext-add').on('click', () => showAddQuestModal());
        $('#quest-ext-sync').on('click', () => {
            const companionQuests = getQuestsFromCompanion();
            syncQuestsFromCompanion(companionQuests);
            toastr.success('Synced quests from companion!');
        });
        
        console.log('[Valdris Quest Journal] Loaded! 📜');
    }, 2400);
});

// Sync quests from companion data
function syncQuestsFromCompanion(companionQuests) {
    if (!companionQuests || !companionQuests.length) return;
    
    const settings = getSettings();
    
    for (const cq of companionQuests) {
        const existing = settings.quests.find(q => q.name.toLowerCase() === cq.name.toLowerCase());
        
        if (existing) {
            // Update status if changed
            if (cq.status && cq.status !== existing.status) {
                existing.status = cq.status;
                if (cq.status === 'complete' || cq.status === 'completed') {
                    // Move to completed
                    settings.quests = settings.quests.filter(q => q.name !== existing.name);
                    existing.status = 'completed';
                    existing.completedAt = Date.now();
                    settings.completedQuests.push(existing);
                }
            }
            if (cq.description) existing.description = cq.description;
        } else {
            // Add new quest
            settings.quests.push({
                id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
                name: cq.name,
                type: detectQuestType(cq.name, cq.description),
                description: cq.description || '',
                objectives: cq.objectives || [],
                rewards: cq.rewards || '',
                status: cq.status || 'active',
                createdAt: Date.now()
            });
        }
    }
    
    saveSettingsDebounced();
    updateQuestDisplay();
}

// Try to detect quest type from name/description
function detectQuestType(name, description) {
    const text = (name + ' ' + (description || '')).toLowerCase();
    if (text.includes('main') || text.includes('primary') || text.includes('urgent')) return 'main';
    if (text.includes('kira') || text.includes('romance') || text.includes('relationship')) return 'personal';
    if (text.includes('bounty') || text.includes('hunt') || text.includes('kill')) return 'bounty';
    if (text.includes('explore') || text.includes('discover') || text.includes('find')) return 'exploration';
    if (text.includes('guild') || text.includes('faction') || text.includes('reputation')) return 'faction';
    return 'side';
}

window.valdrisQuests = {
    add: showAddQuestModal,
    complete: completeQuest,
    refresh: updateQuestDisplay,
    syncFromCompanion: syncQuestsFromCompanion
};
