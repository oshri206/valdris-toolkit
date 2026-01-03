/**
 * VALDRIS WORLD MAP v1.0
 * Interactive map of all 14 nations
 */

import { saveSettingsDebounced, eventSource, event_types } from '../../../../script.js';
import { extension_settings, getContext } from '../../../extensions.js';
import { debounce } from '../../../utils.js';

const extensionName = 'valdris-world-map';

const defaultSettings = {
    enabled: true,
    visitedLocations: [],
    currentLocation: null
};

// All Valdris nations with info
const NATIONS = {
    'valdran-empire': {
        name: 'Valdran Empire',
        color: '#8b0000',
        description: 'The largest and most powerful human nation. Imperial, bureaucratic, expansionist.',
        capital: 'Valdros Prime',
        government: 'Hereditary Empire',
        ruler: 'Emperor Cassian Valdros XVII',
        population: '~15 million',
        traits: ['Militaristic', 'Bureaucratic', 'Slavery Legal'],
        position: { x: 45, y: 35 }
    },
    'free-cities': {
        name: 'Free Cities Confederation',
        color: '#228b22',
        description: 'Loose alliance of merchant city-states. Trade-focused, politically chaotic.',
        capital: 'No central capital',
        government: 'Confederation of City-States',
        ruler: 'Council of Merchant Princes',
        population: '~4 million',
        traits: ['Mercantile', 'Democratic-ish', 'Slavery Illegal'],
        position: { x: 70, y: 30 }
    },
    'thornwall': {
        name: 'Kingdom of Thornwall',
        color: '#4a4a4a',
        description: 'Militaristic human kingdom. Honor-bound, feudal, wall-builders.',
        capital: 'Thornkeep',
        government: 'Feudal Monarchy',
        ruler: 'King Aldric Thornwall III',
        population: '~3 million',
        traits: ['Defensive', 'Honor-bound', 'Slavery Legal'],
        position: { x: 25, y: 25 }
    },
    'orcish-dominion': {
        name: 'Orcish Dominion',
        color: '#2d5016',
        description: 'Tribal confederation of orcs. Strength-based society, surprisingly organized.',
        capital: 'Grokthul',
        government: 'Tribal Confederation',
        ruler: 'High Warchief Grommash',
        population: '~6 million',
        traits: ['Warrior Culture', 'Meritocratic', 'Slavery Legal (POWs)'],
        position: { x: 15, y: 50 }
    },
    'sylvan-dominion': {
        name: 'Sylvan Dominion',
        color: '#006400',
        description: 'Ancient elven forest realm. Isolationist, magically powerful, ageless rulers.',
        capital: 'Aelindril',
        government: 'Magocratic Monarchy',
        ruler: 'Queen Seraphina (3000+ years old)',
        population: '~2 million',
        traits: ['Isolationist', 'Nature Magic', 'Slavery Illegal'],
        position: { x: 60, y: 55 }
    },
    'dwarven-holds': {
        name: 'Dwarven Holds',
        color: '#8b4513',
        description: 'Underground mountain kingdoms. Master craftsmen, stubborn, clan-based.',
        capital: 'Karaz Dûm',
        government: 'Council of Thanes',
        ruler: 'High Thane Borin Ironforge',
        population: '~2.5 million',
        traits: ['Master Crafters', 'Traditionalist', 'Slavery Illegal'],
        position: { x: 35, y: 60 }
    },
    'merchant-republic': {
        name: 'Merchant Guild Republic',
        color: '#daa520',
        description: 'Plutocratic trading nation. Money is power, everything has a price.',
        capital: 'Goldport',
        government: 'Plutocratic Republic',
        ruler: 'Grand Merchant Victus Aurelius',
        population: '~2 million',
        traits: ['Wealthy', 'Corrupt', 'Slavery Legal (Debt)'],
        position: { x: 80, y: 50 }
    },
    'solarus': {
        name: 'Theocracy of Solarus',
        color: '#ffd700',
        description: 'Sun god theocracy. Righteous, zealous, crusading.',
        capital: 'Solheim',
        government: 'Theocracy',
        ruler: 'High Sun Archon Lucian',
        population: '~4 million',
        traits: ['Religious Zealots', 'Anti-Undead', 'Slavery Illegal'],
        position: { x: 55, y: 20 }
    },
    'nyx': {
        name: 'Theocracy of Nyx',
        color: '#1a1a2e',
        description: 'Darkness theocracy. Mysterious, secretive, void-worshippers.',
        capital: 'Umbral Sanctum',
        government: 'Theocracy',
        ruler: 'Voice of the Void (unknown)',
        population: '~1 million',
        traits: ['Secretive', 'Void Magic', 'Status Unknown'],
        position: { x: 20, y: 75 }
    },
    'beastkin': {
        name: 'Beastkin Federation',
        color: '#cd853f',
        description: 'Alliance of beast-folk tribes. Diverse, territorial, nature-aligned.',
        capital: 'The Great Moot',
        government: 'Tribal Federation',
        ruler: 'Alpha Council',
        population: '~3 million',
        traits: ['Tribal', 'Pack-minded', 'Slavery Illegal'],
        position: { x: 75, y: 70 }
    },
    'tidecrest': {
        name: 'Kingdom of Tidecrest',
        color: '#4169e1',
        description: 'Coastal naval power. Sea-faring, traders, pirates tolerated.',
        capital: 'Tidecrest City',
        government: 'Constitutional Monarchy',
        ruler: 'Queen Marina Tidecrest',
        population: '~2.5 million',
        traits: ['Naval Power', 'Trade-focused', 'Slavery Legal (Maritime)'],
        position: { x: 90, y: 35 }
    },
    'arcanis': {
        name: 'Magocracy of Arcanis',
        color: '#9932cc',
        description: 'Mage-ruled nation. Magic is law, power determines status.',
        capital: 'The Spire',
        government: 'Magocracy',
        ruler: 'Archmage Council',
        population: '~1.5 million',
        traits: ['Magic Supremacists', 'Research-focused', 'Slavery Legal (Non-mages)'],
        position: { x: 50, y: 75 }
    },
    'demon-wastes': {
        name: 'Demon Wastes',
        color: '#660000',
        description: 'Blighted demonic territory. Dangerous, corrupted, barely inhabitable.',
        capital: 'None (The Rift)',
        government: 'Chaos',
        ruler: 'Various Demon Lords',
        population: 'Unknown',
        traits: ['Corrupted', 'Dangerous', 'Avoid'],
        position: { x: 10, y: 30 }
    },
    'frostfang': {
        name: 'Frostfang Territories',
        color: '#b0e0e6',
        description: 'Frozen northern wilderness. Hardy survivors, giant-kin, ancient secrets.',
        capital: 'Frosthold',
        government: 'Chieftain Council',
        ruler: 'Jarl Sigrid Frostborn',
        population: '~500,000',
        traits: ['Hardy', 'Isolated', 'Giant-allied'],
        position: { x: 40, y: 10 }
    }
};

function getSettings() {
    if (!extension_settings[extensionName]) {
        extension_settings[extensionName] = JSON.parse(JSON.stringify(defaultSettings));
    }
    return extension_settings[extensionName];
}

function getCurrentLocation() {
    if (window.valdrisCompanion && window.valdrisCompanion.getWorld) {
        const world = window.valdrisCompanion.getWorld();
        return world?.location?.nation || null;
    }
    return getSettings().currentLocation;
}

function createMapPanel() {
    $('#valdris-map-panel').remove();
    $('#valdris-map-toggle').remove();
    
    const toggle = $(`
        <div id="valdris-map-toggle" title="Valdris World Map">🗺️</div>
    `);
    
    const panel = $(`
        <div id="valdris-map-panel" class="map-panel">
            <div class="map-header">
                <span>🗺️ World of Valdris</span>
                <button class="map-close-btn">✕</button>
            </div>
            
            <div class="map-content">
                <div class="map-container" id="map-container">
                    <div class="map-grid">
                        ${renderMapNodes()}
                    </div>
                    <div class="map-legend">
                        <div class="legend-item"><span class="legend-dot current"></span> Current Location</div>
                        <div class="legend-item"><span class="legend-dot visited"></span> Visited</div>
                        <div class="legend-item"><span class="legend-dot unvisited"></span> Unexplored</div>
                    </div>
                </div>
                
                <div class="map-info" id="map-info">
                    <div class="info-placeholder">Click a nation to see details</div>
                </div>
            </div>
        </div>
    `);
    
    $('body').append(toggle);
    $('body').append(panel);
    
    setupMapEvents();
    updateMapDisplay();
}

function renderMapNodes() {
    const settings = getSettings();
    const current = getCurrentLocation();
    
    let html = '';
    for (const [id, nation] of Object.entries(NATIONS)) {
        const isVisited = settings.visitedLocations.includes(id);
        const isCurrent = current && (current.toLowerCase().includes(nation.name.toLowerCase().split(' ')[0]) || id.includes(current.toLowerCase()));
        
        html += `
            <div class="map-node ${isVisited ? 'visited' : ''} ${isCurrent ? 'current' : ''}"
                 data-nation="${id}"
                 style="left: ${nation.position.x}%; top: ${nation.position.y}%; background-color: ${nation.color};"
                 title="${nation.name}">
                <span class="node-label">${nation.name.split(' ')[0]}</span>
            </div>
        `;
    }
    return html;
}

function renderNationInfo(nationId) {
    const nation = NATIONS[nationId];
    if (!nation) return '<div class="info-placeholder">Nation not found</div>';
    
    const settings = getSettings();
    const isVisited = settings.visitedLocations.includes(nationId);
    
    return `
        <div class="nation-info">
            <div class="nation-header" style="border-color: ${nation.color}">
                <h3 style="color: ${nation.color}">${nation.name}</h3>
                ${isVisited ? '<span class="visited-badge">✓ Visited</span>' : ''}
            </div>
            
            <p class="nation-desc">${nation.description}</p>
            
            <div class="nation-details">
                <div class="detail-row">
                    <span class="detail-label">Capital:</span>
                    <span class="detail-value">${nation.capital}</span>
                </div>
                <div class="detail-row">
                    <span class="detail-label">Government:</span>
                    <span class="detail-value">${nation.government}</span>
                </div>
                <div class="detail-row">
                    <span class="detail-label">Ruler:</span>
                    <span class="detail-value">${nation.ruler}</span>
                </div>
                <div class="detail-row">
                    <span class="detail-label">Population:</span>
                    <span class="detail-value">${nation.population}</span>
                </div>
            </div>
            
            <div class="nation-traits">
                ${nation.traits.map(t => `<span class="trait-tag">${t}</span>`).join('')}
            </div>
            
            <div class="nation-actions">
                ${!isVisited ? `<button class="mark-visited-btn" data-nation="${nationId}">Mark as Visited</button>` : ''}
                <button class="set-location-btn" data-nation="${nationId}">Set as Current</button>
            </div>
        </div>
    `;
}

function setupMapEvents() {
    $(document).on('click', '#valdris-map-toggle', function() {
        $('#valdris-map-panel').toggleClass('visible');
    });
    
    $(document).on('click', '.map-close-btn', function() {
        $('#valdris-map-panel').removeClass('visible');
    });
    
    $(document).on('click', '.map-node', function() {
        const nationId = $(this).data('nation');
        $('#map-info').html(renderNationInfo(nationId));
        
        // Highlight selected
        $('.map-node').removeClass('selected');
        $(this).addClass('selected');
    });
    
    $(document).on('click', '.mark-visited-btn', function() {
        const nationId = $(this).data('nation');
        const settings = getSettings();
        if (!settings.visitedLocations.includes(nationId)) {
            settings.visitedLocations.push(nationId);
            saveSettingsDebounced();
            updateMapDisplay();
            $('#map-info').html(renderNationInfo(nationId));
            toastr.success(`Marked ${NATIONS[nationId].name} as visited!`);
        }
    });
    
    $(document).on('click', '.set-location-btn', function() {
        const nationId = $(this).data('nation');
        const settings = getSettings();
        settings.currentLocation = nationId;
        
        // Also mark as visited
        if (!settings.visitedLocations.includes(nationId)) {
            settings.visitedLocations.push(nationId);
        }
        
        saveSettingsDebounced();
        updateMapDisplay();
        toastr.success(`Current location: ${NATIONS[nationId].name}`);
    });
}

function updateMapDisplay() {
    $('.map-grid').html(renderMapNodes());
}

// Initialize
jQuery(async () => {
    console.log('[Valdris World Map] Initializing...');
    
    setTimeout(() => {
        createMapPanel();
        
        const settingsHtml = `
            <div class="valdris-map-settings">
                <div class="inline-drawer">
                    <div class="inline-drawer-toggle inline-drawer-header">
                        <b>🗺️ Valdris World Map</b>
                        <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
                    </div>
                    <div class="inline-drawer-content">
                        <button class="menu_button" id="map-ext-toggle">Toggle Map</button>
                        <button class="menu_button" id="map-ext-reset">Reset Visited</button>
                    </div>
                </div>
            </div>
        `;
        $('#extensions_settings2').append(settingsHtml);
        
        $('#map-ext-toggle').on('click', () => $('#valdris-map-panel').toggleClass('visible'));
        $('#map-ext-reset').on('click', () => {
            if (confirm('Reset all visited locations?')) {
                getSettings().visitedLocations = [];
                saveSettingsDebounced();
                updateMapDisplay();
                toastr.info('Visited locations reset');
            }
        });
        
        console.log('[Valdris World Map] Loaded!');
    }, 1400);
});

window.valdrisMap = {
    markVisited: (nationId) => {
        const settings = getSettings();
        if (!settings.visitedLocations.includes(nationId)) {
            settings.visitedLocations.push(nationId);
            saveSettingsDebounced();
            updateMapDisplay();
        }
    },
    setLocation: (nationId) => {
        const settings = getSettings();
        settings.currentLocation = nationId;
        saveSettingsDebounced();
        updateMapDisplay();
    },
    getNations: () => NATIONS
};
