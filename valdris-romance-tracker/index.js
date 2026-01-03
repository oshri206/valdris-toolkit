/**
 * VALDRIS ROMANCE TRACKER v1.0
 * Track your love stories with beautiful visuals! 💕
 */

import { saveSettingsDebounced, eventSource, event_types } from '../../../../script.js';
import { extension_settings, getContext } from '../../../extensions.js';
import { debounce } from '../../../utils.js';

const extensionName = 'valdris-romance-tracker';

const defaultSettings = {
    enabled: true,
    romances: {},
    milestones: []
};

// Romance stages
const ROMANCE_STAGES = [
    { name: 'Strangers', minAffection: -100, minAttraction: 0, icon: '👤', color: '#666666' },
    { name: 'Acquaintance', minAffection: 0, minAttraction: 0, icon: '🤝', color: '#4a90d9' },
    { name: 'Interest', minAffection: 10, minAttraction: 20, icon: '👀', color: '#aa66cc' },
    { name: 'Flirting', minAffection: 20, minAttraction: 35, icon: '😏', color: '#ff88aa' },
    { name: 'Tension', minAffection: 30, minAttraction: 50, icon: '🔥', color: '#ff6644' },
    { name: 'Dating', minAffection: 50, minAttraction: 60, icon: '💕', color: '#ff4488' },
    { name: 'Lovers', minAffection: 70, minAttraction: 75, icon: '💗', color: '#ff1493' },
    { name: 'Soulbound', minAffection: 90, minAttraction: 90, icon: '💛', color: '#ffd700' }
];

// Milestone types
const MILESTONE_TYPES = {
    'first_meeting': { name: 'First Meeting', icon: '👋', color: '#4a90d9' },
    'first_conversation': { name: 'First Real Conversation', icon: '💬', color: '#66aa66' },
    'first_flirt': { name: 'First Flirtation', icon: '😏', color: '#ff88aa' },
    'first_touch': { name: 'First Touch', icon: '✋', color: '#ffaa66' },
    'first_tension': { name: 'First Tension Moment', icon: '⚡', color: '#ff6644' },
    'first_compliment': { name: 'First Compliment', icon: '🌟', color: '#ffd700' },
    'first_blush': { name: 'Made Them Blush', icon: '😊', color: '#ff6b6b' },
    'first_jealousy': { name: 'First Jealousy', icon: '😤', color: '#aa4444' },
    'first_protection': { name: 'Protected Each Other', icon: '🛡️', color: '#4488ff' },
    'first_vulnerability': { name: 'Showed Vulnerability', icon: '💔', color: '#aa66aa' },
    'first_kiss': { name: 'First Kiss', icon: '💋', color: '#ff1493' },
    'first_night': { name: 'First Night Together', icon: '🌙', color: '#9966cc' },
    'love_confession': { name: 'Love Confession', icon: '💕', color: '#ff4488' },
    'commitment': { name: 'Committed', icon: '💍', color: '#ffd700' },
    'custom': { name: 'Special Moment', icon: '✨', color: '#ff69b4' }
};

function getSettings() {
    if (!extension_settings[extensionName]) {
        extension_settings[extensionName] = JSON.parse(JSON.stringify(defaultSettings));
    }
    return extension_settings[extensionName];
}

// Get romance data from companion
function getRomanceData() {
    if (window.valdrisCompanion && window.valdrisCompanion.getCharacter) {
        return window.valdrisCompanion.getCharacter().bonds || [];
    }
    return [];
}

// Determine romance stage
function getRomanceStage(affection, attraction) {
    let stage = ROMANCE_STAGES[0];
    for (const s of ROMANCE_STAGES) {
        if (affection >= s.minAffection && attraction >= s.minAttraction) {
            stage = s;
        }
    }
    return stage;
}

// Create the romance panel
function createRomancePanel() {
    $('#valdris-romance-panel').remove();
    $('#valdris-romance-toggle').remove();
    
    const toggle = $(`
        <div id="valdris-romance-toggle" title="Romance Tracker">💕</div>
    `);
    
    const panel = $(`
        <div id="valdris-romance-panel" class="romance-panel">
            <div class="romance-header">
                <span>💕 Romance Tracker</span>
                <button class="romance-close-btn">✕</button>
            </div>
            
            <div class="romance-content">
                <!-- Active Romances -->
                <div class="romance-section">
                    <div class="romance-section-title">
                        <span>💗 Active Romances</span>
                        <button class="romance-refresh-btn" id="romance-refresh">🔄</button>
                    </div>
                    <div class="romances-list" id="romances-list">
                        ${renderRomancesList()}
                    </div>
                </div>
                
                <!-- Selected Romance Details -->
                <div class="romance-section" id="romance-details-section" style="display: none;">
                    <div class="romance-section-title">💝 Details</div>
                    <div class="romance-details" id="romance-details"></div>
                </div>
                
                <!-- Milestones -->
                <div class="romance-section">
                    <div class="romance-section-title">
                        <span>✨ Milestones</span>
                        <button class="add-milestone-btn" id="add-milestone-btn">+ Add</button>
                    </div>
                    <div class="milestones-list" id="milestones-list">
                        ${renderMilestonesList()}
                    </div>
                </div>
                
                <!-- Romance Journal -->
                <div class="romance-section">
                    <div class="romance-section-title">📖 Romance Journal</div>
                    <textarea class="romance-journal" id="romance-journal" placeholder="Write your thoughts about your romance(s)...">${getSettings().journal || ''}</textarea>
                </div>
            </div>
        </div>
    `);
    
    $('body').append(toggle);
    $('body').append(panel);
    
    setupRomanceEvents();
}

function renderRomancesList() {
    const bonds = getRomanceData();
    const settings = getSettings();
    
    // Filter for romantic interests (attraction > 15)
    const romances = bonds.filter(b => b.attraction > 15 || settings.romances[b.name]);
    
    if (!romances.length) {
        return '<div class="no-romances">No romantic interests yet... 💔</div>';
    }
    
    return romances.map(r => {
        const stage = getRomanceStage(r.affection || 0, r.attraction || 0);
        const affectionPercent = Math.max(0, Math.min(100, (r.affection + 100) / 2));
        const attractionPercent = Math.max(0, Math.min(100, r.attraction));
        
        // Heart fill based on overall romance progress
        const overallProgress = (affectionPercent + attractionPercent) / 2;
        
        return `
            <div class="romance-card" data-name="${r.name}">
                <div class="romance-card-header">
                    <div class="romance-heart-container">
                        <div class="romance-heart">
                            <div class="heart-fill" style="height: ${overallProgress}%"></div>
                            <span class="heart-icon">💕</span>
                        </div>
                    </div>
                    <div class="romance-info">
                        <div class="romance-name">${r.name}</div>
                        <div class="romance-stage" style="color: ${stage.color}">
                            ${stage.icon} ${stage.name}
                        </div>
                    </div>
                </div>
                
                <div class="romance-meters">
                    <div class="romance-meter">
                        <div class="meter-label">
                            <span>💜 Affection</span>
                            <span>${r.affection || 0}</span>
                        </div>
                        <div class="meter-bar affection">
                            <div class="meter-fill" style="width: ${affectionPercent}%"></div>
                        </div>
                    </div>
                    <div class="romance-meter">
                        <div class="meter-label">
                            <span>🔥 Attraction</span>
                            <span>${r.attraction || 0}%</span>
                        </div>
                        <div class="meter-bar attraction">
                            <div class="meter-fill" style="width: ${attractionPercent}%"></div>
                        </div>
                    </div>
                </div>
                
                <div class="romance-stage-progress">
                    ${renderStageProgress(r.affection || 0, r.attraction || 0)}
                </div>
            </div>
        `;
    }).join('');
}

function renderStageProgress(affection, attraction) {
    return ROMANCE_STAGES.map((stage, i) => {
        const isCurrent = getRomanceStage(affection, attraction).name === stage.name;
        const isPast = ROMANCE_STAGES.indexOf(getRomanceStage(affection, attraction)) > i;
        
        return `
            <div class="stage-dot ${isCurrent ? 'current' : ''} ${isPast ? 'past' : ''}" 
                 title="${stage.name}" 
                 style="background-color: ${isPast || isCurrent ? stage.color : '#333'}">
                ${isCurrent ? stage.icon : ''}
            </div>
        `;
    }).join('');
}

function renderMilestonesList() {
    const settings = getSettings();
    const milestones = settings.milestones || [];
    
    if (!milestones.length) {
        return '<div class="no-milestones">No milestones recorded yet. Add your first special moment!</div>';
    }
    
    return milestones.slice().reverse().map((m, i) => {
        const typeData = MILESTONE_TYPES[m.type] || MILESTONE_TYPES['custom'];
        return `
            <div class="milestone-entry" style="border-left-color: ${typeData.color}">
                <div class="milestone-icon" style="background: ${typeData.color}">${typeData.icon}</div>
                <div class="milestone-content">
                    <div class="milestone-header">
                        <span class="milestone-type">${typeData.name}</span>
                        <span class="milestone-partner">with ${m.partner}</span>
                    </div>
                    <div class="milestone-description">${m.description || ''}</div>
                    <div class="milestone-date">${new Date(m.timestamp).toLocaleDateString()}</div>
                </div>
                <button class="milestone-delete" data-index="${milestones.length - 1 - i}">✕</button>
            </div>
        `;
    }).join('');
}

function showAddMilestoneModal() {
    const bonds = getRomanceData();
    const partnerOptions = bonds.length 
        ? bonds.map(b => `<option value="${b.name}">${b.name}</option>`).join('')
        : '<option value="Unknown">Unknown</option>';
    
    const typeOptions = Object.entries(MILESTONE_TYPES)
        .map(([key, data]) => `<option value="${key}">${data.icon} ${data.name}</option>`)
        .join('');
    
    const modal = $(`
        <div class="romance-modal" id="milestone-modal">
            <div class="romance-modal-content">
                <h3>✨ Add Milestone</h3>
                <div class="modal-field">
                    <label>Partner:</label>
                    <select id="milestone-partner">${partnerOptions}</select>
                </div>
                <div class="modal-field">
                    <label>Milestone Type:</label>
                    <select id="milestone-type">${typeOptions}</select>
                </div>
                <div class="modal-field">
                    <label>Description (optional):</label>
                    <textarea id="milestone-desc" placeholder="What happened?"></textarea>
                </div>
                <div class="modal-buttons">
                    <button id="milestone-save">💕 Save</button>
                    <button id="milestone-cancel">Cancel</button>
                </div>
            </div>
        </div>
    `);
    
    $('body').append(modal);
    
    $('#milestone-cancel').on('click', () => modal.remove());
    $('#milestone-save').on('click', () => {
        const settings = getSettings();
        if (!settings.milestones) settings.milestones = [];
        
        settings.milestones.push({
            partner: $('#milestone-partner').val(),
            type: $('#milestone-type').val(),
            description: $('#milestone-desc').val(),
            timestamp: Date.now()
        });
        
        saveSettingsDebounced();
        updateRomanceDisplay();
        modal.remove();
        toastr.success('Milestone saved! 💕');
    });
}

function setupRomanceEvents() {
    $(document).on('click', '#valdris-romance-toggle', function() {
        $('#valdris-romance-panel').toggleClass('visible');
    });
    
    $(document).on('click', '.romance-close-btn', function() {
        $('#valdris-romance-panel').removeClass('visible');
    });
    
    $(document).on('click', '#romance-refresh', function() {
        updateRomanceDisplay();
        toastr.info('Romance data refreshed! 💕');
    });
    
    $(document).on('click', '#add-milestone-btn', showAddMilestoneModal);
    
    $(document).on('click', '.milestone-delete', function() {
        const index = parseInt($(this).data('index'));
        const settings = getSettings();
        if (settings.milestones && settings.milestones[index] !== undefined) {
            settings.milestones.splice(index, 1);
            saveSettingsDebounced();
            updateRomanceDisplay();
        }
    });
    
    $(document).on('click', '.romance-card', function() {
        const name = $(this).data('name');
        showRomanceDetails(name);
    });
    
    $(document).on('input', '#romance-journal', debounce(function() {
        const settings = getSettings();
        settings.journal = $(this).val();
        saveSettingsDebounced();
    }, 500));
}

function showRomanceDetails(name) {
    const bonds = getRomanceData();
    const bond = bonds.find(b => b.name === name);
    if (!bond) return;
    
    const settings = getSettings();
    const partnerMilestones = (settings.milestones || []).filter(m => m.partner === name);
    const stage = getRomanceStage(bond.affection || 0, bond.attraction || 0);
    
    const detailsHtml = `
        <div class="romance-detail-card">
            <div class="detail-header" style="border-color: ${stage.color}">
                <span class="detail-stage-icon">${stage.icon}</span>
                <h3>${name}</h3>
                <span class="detail-stage" style="color: ${stage.color}">${stage.name}</span>
            </div>
            
            <div class="detail-stats">
                <div class="detail-stat">
                    <span class="stat-label">Affection</span>
                    <span class="stat-value" style="color: #aa66cc">${bond.affection || 0}</span>
                </div>
                <div class="detail-stat">
                    <span class="stat-label">Attraction</span>
                    <span class="stat-value" style="color: #ff6644">${bond.attraction || 0}%</span>
                </div>
                <div class="detail-stat">
                    <span class="stat-label">Bond Level</span>
                    <span class="stat-value" style="color: #ffd700">${bond.level || 'Stranger'}</span>
                </div>
            </div>
            
            <div class="detail-milestones">
                <h4>Milestones with ${name}:</h4>
                ${partnerMilestones.length ? partnerMilestones.map(m => {
                    const typeData = MILESTONE_TYPES[m.type] || MILESTONE_TYPES['custom'];
                    return `<div class="detail-milestone">${typeData.icon} ${typeData.name}</div>`;
                }).join('') : '<div class="no-detail-milestones">No milestones yet</div>'}
            </div>
            
            <div class="next-stage-hint">
                ${getNextStageHint(bond.affection || 0, bond.attraction || 0)}
            </div>
        </div>
    `;
    
    $('#romance-details').html(detailsHtml);
    $('#romance-details-section').show();
}

function getNextStageHint(affection, attraction) {
    const currentStage = getRomanceStage(affection, attraction);
    const currentIndex = ROMANCE_STAGES.findIndex(s => s.name === currentStage.name);
    
    if (currentIndex >= ROMANCE_STAGES.length - 1) {
        return '<span style="color: #ffd700">💛 You\'ve reached the highest stage of romance!</span>';
    }
    
    const nextStage = ROMANCE_STAGES[currentIndex + 1];
    const affNeeded = Math.max(0, nextStage.minAffection - affection);
    const attNeeded = Math.max(0, nextStage.minAttraction - attraction);
    
    let hint = `<span style="color: #888">Next: ${nextStage.icon} ${nextStage.name}</span><br>`;
    if (affNeeded > 0) hint += `<span style="color: #aa66cc">Need +${affNeeded} Affection</span> `;
    if (attNeeded > 0) hint += `<span style="color: #ff6644">Need +${attNeeded}% Attraction</span>`;
    
    return hint;
}

function updateRomanceDisplay() {
    $('#romances-list').html(renderRomancesList());
    $('#milestones-list').html(renderMilestonesList());
}

// Initialize
jQuery(async () => {
    console.log('[Valdris Romance Tracker] Initializing...');
    
    setTimeout(() => {
        createRomancePanel();
        
        // ═══════════════════════════════════════════════════════════════
        // LISTEN FOR COMPANION EVENTS - AUTO SYNC!
        // ═══════════════════════════════════════════════════════════════
        document.addEventListener('valdris-bonds-changed', (e) => {
            console.log('[Romance Tracker] Received bond update from companion!', e.detail);
            updateRomanceDisplay();
            toastr.info('💕 Romance status updated!');
        });
        
        document.addEventListener('valdris-data-changed', (e) => {
            if (e.detail.changes && e.detail.changes.includes('Bond')) {
                updateRomanceDisplay();
            }
        });
        
        console.log('[Romance Tracker] Event listeners registered for auto-sync!');
        
        const settingsHtml = `
            <div class="valdris-romance-settings">
                <div class="inline-drawer">
                    <div class="inline-drawer-toggle inline-drawer-header">
                        <b>💕 Valdris Romance Tracker</b>
                        <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
                    </div>
                    <div class="inline-drawer-content">
                        <button class="menu_button" id="romance-ext-toggle">Toggle Panel</button>
                        <button class="menu_button" id="romance-ext-milestone">Add Milestone</button>
                    </div>
                </div>
            </div>
        `;
        $('#extensions_settings2').append(settingsHtml);
        
        $('#romance-ext-toggle').on('click', () => $('#valdris-romance-panel').toggleClass('visible'));
        $('#romance-ext-milestone').on('click', showAddMilestoneModal);
        
        console.log('[Valdris Romance Tracker] Loaded! 💕');
    }, 2000);
});

window.valdrisRomance = {
    refresh: updateRomanceDisplay,
    addMilestone: showAddMilestoneModal
};
