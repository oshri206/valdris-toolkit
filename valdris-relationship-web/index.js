/**
 * VALDRIS RELATIONSHIP WEB v1.0
 * Visual graph of all NPC relationships
 */

import { saveSettingsDebounced, eventSource, event_types } from '../../../../script.js';
import { extension_settings, getContext } from '../../../extensions.js';
import { debounce } from '../../../utils.js';

const extensionName = 'valdris-relationship-web';

const defaultSettings = {
    enabled: true,
    showPanel: false
};

// Bond level definitions
const BOND_LEVELS = {
    'Stranger': { value: 0, color: '#666666', icon: '👤' },
    'Acquaintance': { value: 1, color: '#4a90d9', icon: '🤝' },
    'Friendly': { value: 2, color: '#44aa44', icon: '😊' },
    'Close': { value: 3, color: '#aa44aa', icon: '💜' },
    'Trusted': { value: 4, color: '#ff8844', icon: '🔒' },
    'Intimate': { value: 5, color: '#ff4488', icon: '💕' },
    'Soulbound': { value: 6, color: '#ffd700', icon: '💛' },
    'Hostile': { value: -1, color: '#ff4444', icon: '😠' },
    'Enemy': { value: -2, color: '#880000', icon: '⚔️' }
};

// Disposition colors
const DISPOSITIONS = {
    'Friendly': { color: '#44ff44', icon: '😊' },
    'Neutral': { color: '#888888', icon: '😐' },
    'Hostile': { color: '#ff4444', icon: '😠' },
    'Intrigued': { color: '#ff88ff', icon: '🤔' },
    'Romantic': { color: '#ff69b4', icon: '💕' },
    'Fearful': { color: '#ffaa00', icon: '😨' },
    'Respectful': { color: '#4488ff', icon: '🙏' },
    'Obsessed': { color: '#ff0088', icon: '😍' }
};

function getSettings() {
    if (!extension_settings[extensionName]) {
        extension_settings[extensionName] = JSON.parse(JSON.stringify(defaultSettings));
    }
    return extension_settings[extensionName];
}

function getBonds() {
    if (window.valdrisCompanion && window.valdrisCompanion.getCharacter) {
        return window.valdrisCompanion.getCharacter().bonds || [];
    }
    return [];
}

function getNPCs() {
    if (window.valdrisCompanion && window.valdrisCompanion.getWorld) {
        return window.valdrisCompanion.getWorld().npcs || [];
    }
    return [];
}

function createRelationshipPanel() {
    $('#valdris-rel-panel').remove();
    $('#valdris-rel-toggle').remove();
    
    const toggle = $(`
        <div id="valdris-rel-toggle" title="Relationship Web">🕸️</div>
    `);
    
    const panel = $(`
        <div id="valdris-rel-panel" class="rel-panel">
            <div class="rel-header">
                <span>🕸️ Relationship Web</span>
                <div class="rel-header-buttons">
                    <button class="rel-refresh-btn" id="rel-refresh">🔄</button>
                    <button class="rel-close-btn">✕</button>
                </div>
            </div>
            
            <div class="rel-content">
                <!-- Player Node (Center) -->
                <div class="rel-web-container" id="rel-web-container">
                    <div class="player-node">
                        <div class="player-avatar">⭐</div>
                        <div class="player-name">Lia Mor</div>
                    </div>
                    <div class="npc-nodes" id="npc-nodes">
                        ${renderNPCNodes()}
                    </div>
                </div>
                
                <!-- Selected NPC Info -->
                <div class="rel-info" id="rel-info">
                    <div class="rel-info-placeholder">Click an NPC to see relationship details</div>
                </div>
                
                <!-- Legend -->
                <div class="rel-legend">
                    <div class="legend-title">Bond Levels:</div>
                    <div class="legend-items">
                        ${Object.entries(BOND_LEVELS).filter(([k, v]) => v.value >= 0).map(([name, data]) => `
                            <span class="legend-badge" style="background: ${data.color}">${data.icon} ${name}</span>
                        `).join('')}
                    </div>
                </div>
            </div>
        </div>
    `);
    
    $('body').append(toggle);
    $('body').append(panel);
    
    setupRelEvents();
}

function renderNPCNodes() {
    const bonds = getBonds();
    const npcs = getNPCs();
    
    // Merge bonds and NPCs
    const allRelationships = [];
    
    for (const bond of bonds) {
        allRelationships.push({
            name: bond.name,
            level: bond.level || 'Stranger',
            affection: bond.affection || 0,
            attraction: bond.attraction || 0,
            fromBond: true
        });
    }
    
    // Add NPCs not in bonds
    for (const npc of npcs) {
        if (!allRelationships.find(r => r.name === npc.name)) {
            allRelationships.push({
                name: npc.name,
                level: 'Stranger',
                affection: 0,
                attraction: 0,
                disposition: npc.disposition,
                race: npc.race,
                occupation: npc.occupation,
                notes: npc.notes,
                fromNPC: true
            });
        } else {
            // Merge NPC data into existing bond
            const existing = allRelationships.find(r => r.name === npc.name);
            existing.disposition = npc.disposition;
            existing.race = npc.race;
            existing.occupation = npc.occupation;
            existing.notes = npc.notes;
        }
    }
    
    if (!allRelationships.length) {
        return '<div class="no-relationships">No relationships yet. Meet some NPCs!</div>';
    }
    
    // Position nodes in a circle around center
    const count = allRelationships.length;
    const radius = 120;
    const centerX = 150;
    const centerY = 130;
    
    return allRelationships.map((rel, i) => {
        const angle = (i / count) * 2 * Math.PI - Math.PI/2;
        const x = centerX + radius * Math.cos(angle);
        const y = centerY + radius * Math.sin(angle);
        
        const bondData = BOND_LEVELS[rel.level] || BOND_LEVELS['Stranger'];
        const isRomantic = rel.level === 'Intimate' || rel.level === 'Soulbound' || rel.attraction > 50;
        const isHostile = rel.level === 'Hostile' || rel.level === 'Enemy' || rel.affection < -30;
        
        return `
            <div class="npc-node ${isRomantic ? 'romantic' : ''} ${isHostile ? 'hostile' : ''}"
                 data-name="${rel.name}"
                 data-rel='${JSON.stringify(rel)}'
                 style="left: ${x}px; top: ${y}px; border-color: ${bondData.color};">
                <div class="npc-icon">${isRomantic ? '💕' : (isHostile ? '⚔️' : bondData.icon)}</div>
                <div class="npc-name">${rel.name.split(' ')[0]}</div>
                <div class="npc-level" style="background: ${bondData.color}">${rel.level}</div>
                ${isRomantic ? '<div class="romance-hearts">💕</div>' : ''}
            </div>
            <svg class="connection-line" style="position: absolute; left: 0; top: 0; width: 100%; height: 100%; pointer-events: none; z-index: 0;">
                <line x1="${centerX}" y1="${centerY}" x2="${x}" y2="${y}" 
                      stroke="${bondData.color}" stroke-width="2" opacity="0.4"/>
            </svg>
        `;
    }).join('');
}

function renderRelationshipInfo(relData) {
    const rel = typeof relData === 'string' ? JSON.parse(relData) : relData;
    const bondData = BOND_LEVELS[rel.level] || BOND_LEVELS['Stranger'];
    const isRomantic = rel.level === 'Intimate' || rel.level === 'Soulbound' || rel.attraction > 50;
    
    // Affection bar (-100 to 100)
    const affectionPercent = ((rel.affection + 100) / 200) * 100;
    const affectionColor = rel.affection > 0 ? '#44ff44' : (rel.affection < 0 ? '#ff4444' : '#888888');
    
    // Attraction bar (0 to 100)
    const attractionPercent = Math.max(0, Math.min(100, rel.attraction));
    
    return `
        <div class="rel-info-content ${isRomantic ? 'romantic' : ''}">
            <div class="rel-info-header">
                <span class="rel-info-icon" style="color: ${bondData.color}">${bondData.icon}</span>
                <h3>${rel.name}</h3>
                ${isRomantic ? '<span class="romance-badge">💕 Romantic Interest</span>' : ''}
            </div>
            
            ${rel.race || rel.occupation ? `
            <div class="rel-info-subtitle">
                ${rel.race ? `<span>${rel.race}</span>` : ''}
                ${rel.occupation ? `<span>• ${rel.occupation}</span>` : ''}
            </div>
            ` : ''}
            
            <div class="rel-info-meters">
                <div class="meter-group">
                    <div class="meter-label">
                        <span>Bond Level</span>
                        <span style="color: ${bondData.color}">${rel.level}</span>
                    </div>
                </div>
                
                <div class="meter-group">
                    <div class="meter-label">
                        <span>Affection</span>
                        <span style="color: ${affectionColor}">${rel.affection > 0 ? '+' : ''}${rel.affection}</span>
                    </div>
                    <div class="meter-bar affection">
                        <div class="meter-fill" style="width: ${affectionPercent}%; background: ${affectionColor}"></div>
                        <div class="meter-center"></div>
                    </div>
                </div>
                
                <div class="meter-group">
                    <div class="meter-label">
                        <span>Attraction ${rel.attraction > 50 ? '🔥' : ''}</span>
                        <span style="color: #ff69b4">${rel.attraction}%</span>
                    </div>
                    <div class="meter-bar attraction">
                        <div class="meter-fill" style="width: ${attractionPercent}%; background: linear-gradient(90deg, #ff69b4, #ff1493)"></div>
                    </div>
                </div>
            </div>
            
            ${rel.disposition ? `
            <div class="rel-disposition">
                <span class="disp-label">Disposition:</span>
                <span class="disp-value" style="color: ${DISPOSITIONS[rel.disposition]?.color || '#888'}">${DISPOSITIONS[rel.disposition]?.icon || '😐'} ${rel.disposition}</span>
            </div>
            ` : ''}
            
            ${rel.notes ? `
            <div class="rel-notes">
                <div class="notes-label">Notes:</div>
                <div class="notes-text">${rel.notes}</div>
            </div>
            ` : ''}
        </div>
    `;
}

function setupRelEvents() {
    $(document).on('click', '#valdris-rel-toggle', function() {
        $('#valdris-rel-panel').toggleClass('visible');
    });
    
    $(document).on('click', '.rel-close-btn', function() {
        $('#valdris-rel-panel').removeClass('visible');
    });
    
    $(document).on('click', '#rel-refresh', function() {
        refreshRelationshipWeb();
    });
    
    $(document).on('click', '.npc-node', function() {
        const relData = $(this).data('rel');
        $('#rel-info').html(renderRelationshipInfo(relData));
        
        // Highlight selected
        $('.npc-node').removeClass('selected');
        $(this).addClass('selected');
    });
}

function refreshRelationshipWeb() {
    $('#npc-nodes').html(renderNPCNodes());
    $('#rel-info').html('<div class="rel-info-placeholder">Click an NPC to see relationship details</div>');
    toastr.info('Relationship web refreshed');
}

// Initialize
jQuery(async () => {
    console.log('[Valdris Relationship Web] Initializing...');
    
    setTimeout(() => {
        createRelationshipPanel();
        
        const settingsHtml = `
            <div class="valdris-rel-settings">
                <div class="inline-drawer">
                    <div class="inline-drawer-toggle inline-drawer-header">
                        <b>🕸️ Valdris Relationship Web</b>
                        <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
                    </div>
                    <div class="inline-drawer-content">
                        <button class="menu_button" id="rel-ext-toggle">Toggle Panel</button>
                        <button class="menu_button" id="rel-ext-refresh">Refresh</button>
                    </div>
                </div>
            </div>
        `;
        $('#extensions_settings2').append(settingsHtml);
        
        $('#rel-ext-toggle').on('click', () => $('#valdris-rel-panel').toggleClass('visible'));
        $('#rel-ext-refresh').on('click', refreshRelationshipWeb);
        
        console.log('[Valdris Relationship Web] Loaded!');
    }, 1600);
});

window.valdrisRelationships = {
    refresh: refreshRelationshipWeb
};
