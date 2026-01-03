/**
 * VALDRIS COMPANION v1.0
 * Complete RPG Tracking System for SillyTavern
 * Built for the Valdris world system
 */

import { saveSettingsDebounced, eventSource, event_types, getRequestHeaders, substituteParams } from '../../../../script.js';
import { extension_settings, getContext, renderExtensionTemplateAsync } from '../../../extensions.js';
import { debounce } from '../../../utils.js';
import { selected_group } from '../../../group-chats.js';

const extensionName = 'valdris-companion';
const extensionFolderPath = `scripts/extensions/third-party/${extensionName}`;

// ═══════════════════════════════════════════════════════════════
// VALDRIS CONSTANTS
// ═══════════════════════════════════════════════════════════════
const VALDRIS = {
    NATIONS: ['Valdran Empire', 'Theocracy of Solarus', 'Theocracy of Nyx', 'Thornwall Kingdom', 'Orcish Dominion', 'Sylvan Dominion', 'Beastkin Federation', 'Free Cities', 'Merchant Guild Republic', 'Dwarven Holds', 'Magocracy', 'Demon Wastes', 'Tidecrest Confederation', 'Frostfang Territories', 'Wilderness', 'Unknown'],
    RACES: ['Human', 'Elf', 'Half-Elf', 'Dark Elf', 'Dwarf', 'Orc', 'Half-Orc', 'Tiefling', 'Aasimar', 'Catkin', 'Wolfkin', 'Foxkin', 'Rabbitkin', 'Bearkin', 'Lamia', 'Centaur', 'Merfolk', 'Dragonkin', 'Demon', 'Angel', 'Other'],
    BOND_LEVELS: ['Stranger', 'Acquaintance', 'Friend', 'Close Friend', 'Companion', 'Partner', 'Soulbound'],
    CLASS_TYPES: ['Common', 'Uncommon', 'Rare', 'Legendary', 'System-Imposed', 'Unique'],
    SKILL_CATEGORIES: ['Combat', 'Magic', 'Social', 'Crafting', 'Survival', 'Knowledge', 'Other'],
    MAGIC_SCHOOLS: ['Fire', 'Ice', 'Lightning', 'Earth', 'Water', 'Wind', 'Healing', 'Illusion', 'Necromancy', 'Enchantment', 'Conjuration', 'Abjuration', 'Transmutation', 'Divination', 'Blood', 'Soul', 'Runic', 'Light', 'Dark', 'Summoning', 'Other'],
    DAMAGE_TYPES: ['Physical', 'Fire', 'Ice', 'Lightning', 'Earth', 'Water', 'Wind', 'Holy', 'Dark', 'Psychic', 'Poison', 'True'],
    SPELL_TIERS: ['Cantrip', 'Apprentice', 'Journeyman', 'Expert', 'Master', 'Grandmaster', 'Legendary'],
    SKILL_TIERS: { 1: 'Untrained', 10: 'Novice', 25: 'Apprentice', 40: 'Skilled', 55: 'Adept', 70: 'Expert', 85: 'Master', 95: 'Grandmaster', 100: 'Legendary' },
    TRAIT_SOURCES: ['Racial', 'Class', 'Title', 'Blessing', 'Curse', 'Equipment', 'Skill', 'Other'],
    ITEM_TYPES: ['Weapon', 'Armor', 'Accessory', 'Consumable', 'Material', 'Quest', 'Currency', 'Other'],
    EQUIPMENT_SLOTS: ['mainHand', 'offHand', 'head', 'chest', 'legs', 'feet', 'hands', 'neck', 'ring1', 'ring2', 'accessory'],
    QUEST_STATUS: ['active', 'complete', 'failed', 'abandoned'],
    NPC_DISPOSITIONS: ['Friendly', 'Neutral', 'Unfriendly', 'Hostile', 'Fearful', 'Awe', 'Romantic', 'Lustful']
};

// ═══════════════════════════════════════════════════════════════
// DEFAULT DATA STRUCTURES
// ═══════════════════════════════════════════════════════════════
const defaultCharacter = {
    // Basic Info
    name: 'New Character',
    race: 'Human',
    subrace: '',
    age: 25,
    gender: '',
    background: '',
    appearance: '',
    personality: '',
    
    // Level & XP
    level: 1,
    experience: 0,
    expToNext: 100,
    
    // Resources
    hp: { current: 100, max: 100, temp: 0 },
    mp: { current: 100, max: 100, regen: 5 },
    sp: { current: 100, max: 100, regen: 10 },
    
    // Core Stats
    stats: {
        STR: { base: 10, modifier: 0, total: 10 },
        DEX: { base: 10, modifier: 0, total: 10 },
        CON: { base: 10, modifier: 0, total: 10 },
        INT: { base: 10, modifier: 0, total: 10 },
        WIS: { base: 10, modifier: 0, total: 10 },
        CHA: { base: 10, modifier: 0, total: 10 },
        LUK: { base: 10, modifier: 0, total: 10 }
    },
    
    // Derived Stats
    derived: {
        physicalAttack: 0,
        magicAttack: 0,
        physicalDefense: 0,
        magicDefense: 0,
        speed: 0,
        critChance: 5,
        critDamage: 150,
        evasion: 0,
        accuracy: 100
    },
    
    // Classes
    classes: [],
    
    // Skills (1-100 system)
    skills: [],
    
    // Spells with full details
    spells: [],
    
    // Traits & Titles
    traits: [],
    titles: [],
    activeTitle: null,
    
    // Equipment
    equipment: {
        mainHand: null,
        offHand: null,
        head: null,
        chest: null,
        legs: null,
        feet: null,
        hands: null,
        neck: null,
        ring1: null,
        ring2: null,
        accessory: null
    },
    
    // Inventory
    inventory: [],
    gold: 0,
    
    // Status Effects
    buffs: [],
    debuffs: [],
    
    // Modifiers (calculated from equipment, traits, etc)
    modifiers: {
        damageDealt: { physical: 0, magical: 0, elemental: {} },
        damageTaken: { physical: 0, magical: 0, elemental: {} },
        spellCostMod: 0,
        skillExpMod: 0,
        goldMod: 0,
        resistances: {},
        immunities: []
    },
    
    // Bonds/Relationships
    bonds: []
};

const defaultWorld = {
    // Location
    location: {
        name: 'Unknown',
        type: '',
        region: '',
        nation: '',
        description: ''
    },
    
    // Time
    date: { day: 1, month: 1, year: 2847, era: 'AV' },
    time: 'Morning',
    weather: 'Clear',
    
    // NPCs Present
    npcsPresent: [],
    
    // All known NPCs
    npcs: [],
    
    // Quests
    quests: [],
    
    // Timeline/Events
    timeline: [],
    
    // World flags for story tracking
    flags: {},
    
    // Session notes
    notes: ''
};

const defaultSettings = {
    enabled: true,
    panelPosition: 'right',
    panelWidth: 380,
    autoUpdate: true,
    autoInject: true,
    hideTrackerBlocks: true,
    generationMode: 'together',
    contextDepth: 4,
    theme: 'valdris',
    compactMode: false,
    showPanel: true,
    activeTab: 'character',
    
    // Panel visibility
    panels: {
        resources: true,
        stats: true,
        classes: true,
        skills: true,
        spells: true,
        traits: true,
        equipment: true,
        inventory: true,
        bonds: true,
        world: true,
        quests: true,
        npcs: true,
        timeline: true
    }
};

// ═══════════════════════════════════════════════════════════════
// STATE MANAGEMENT
// ═══════════════════════════════════════════════════════════════
let currentCharacter = JSON.parse(JSON.stringify(defaultCharacter));
let currentWorld = JSON.parse(JSON.stringify(defaultWorld));
let panelVisible = true;

function getSettings() {
    if (!extension_settings[extensionName]) {
        extension_settings[extensionName] = JSON.parse(JSON.stringify(defaultSettings));
    }
    return extension_settings[extensionName];
}

function getCharacterData() {
    const settings = getSettings();
    if (!settings.characterData) {
        settings.characterData = JSON.parse(JSON.stringify(defaultCharacter));
    }
    return settings.characterData;
}

function getWorldData() {
    const settings = getSettings();
    if (!settings.worldData) {
        settings.worldData = JSON.parse(JSON.stringify(defaultWorld));
    }
    return settings.worldData;
}

function saveData() {
    const settings = getSettings();
    settings.characterData = currentCharacter;
    settings.worldData = currentWorld;
    saveSettingsDebounced();
}

const debouncedSave = debounce(saveData, 500);

// ═══════════════════════════════════════════════════════════════
// SKILL TIER CALCULATOR
// ═══════════════════════════════════════════════════════════════
function getSkillTier(level) {
    if (level >= 100) return 'Legendary';
    if (level >= 95) return 'Grandmaster';
    if (level >= 85) return 'Master';
    if (level >= 70) return 'Expert';
    if (level >= 55) return 'Adept';
    if (level >= 40) return 'Skilled';
    if (level >= 25) return 'Apprentice';
    if (level >= 10) return 'Novice';
    return 'Untrained';
}

function getSkillTierClass(level) {
    return 'tier-' + getSkillTier(level).toLowerCase();
}

// ═══════════════════════════════════════════════════════════════
// STAT CALCULATIONS
// ═══════════════════════════════════════════════════════════════
function recalculateStats() {
    const char = currentCharacter;
    
    // Reset modifiers
    for (const stat in char.stats) {
        char.stats[stat].modifier = 0;
        char.stats[stat].total = char.stats[stat].base;
    }
    
    // Apply equipment modifiers
    for (const slot in char.equipment) {
        const item = char.equipment[slot];
        if (item && item.statMods) {
            for (const stat in item.statMods) {
                if (char.stats[stat]) {
                    char.stats[stat].modifier += item.statMods[stat];
                    char.stats[stat].total = char.stats[stat].base + char.stats[stat].modifier;
                }
            }
        }
    }
    
    // Apply trait modifiers
    for (const trait of char.traits) {
        if (trait.statMods) {
            for (const stat in trait.statMods) {
                if (char.stats[stat]) {
                    char.stats[stat].modifier += trait.statMods[stat];
                    char.stats[stat].total = char.stats[stat].base + trait.statMods[stat];
                }
            }
        }
    }
    
    // Calculate derived stats
    char.derived.physicalAttack = Math.floor(char.stats.STR.total * 2 + char.stats.DEX.total * 0.5);
    char.derived.magicAttack = Math.floor(char.stats.INT.total * 2 + char.stats.WIS.total * 0.5);
    char.derived.physicalDefense = Math.floor(char.stats.CON.total * 1.5 + char.stats.STR.total * 0.5);
    char.derived.magicDefense = Math.floor(char.stats.WIS.total * 1.5 + char.stats.INT.total * 0.5);
    char.derived.speed = Math.floor(char.stats.DEX.total * 1.5 + char.stats.STR.total * 0.3);
    char.derived.evasion = Math.floor(char.stats.DEX.total * 0.5 + char.stats.LUK.total * 0.3);
    char.derived.critChance = 5 + Math.floor(char.stats.LUK.total * 0.3 + char.stats.DEX.total * 0.1);
}

// ═══════════════════════════════════════════════════════════════
// SPELL COST CALCULATION
// ═══════════════════════════════════════════════════════════════
function calculateSpellCost(spell) {
    const char = currentCharacter;
    let cost = spell.baseCost || spell.mpCost || 10;
    
    // Apply global spell cost modifier
    const mod = char.modifiers.spellCostMod || 0;
    cost = Math.max(1, Math.floor(cost * (1 + mod / 100)));
    
    // Apply school-specific modifiers from traits
    for (const trait of char.traits) {
        if (trait.spellCostMod && trait.spellCostMod[spell.school]) {
            cost = Math.max(1, Math.floor(cost * (1 + trait.spellCostMod[spell.school] / 100)));
        }
    }
    
    return cost;
}

// ═══════════════════════════════════════════════════════════════
// MAIN UI CREATION
// ═══════════════════════════════════════════════════════════════
function createMainPanel() {
    // Remove existing panel if any
    $('#valdris-companion-panel').remove();
    $('#valdris-toggle-btn').remove();
    
    const settings = getSettings();
    const position = settings.panelPosition || 'right';
    
    // Create toggle button
    const toggleBtn = $(`
        <div id="valdris-toggle-btn" class="valdris-toggle" title="Toggle Valdris Companion">
            <span class="valdris-toggle-icon">⚔️</span>
        </div>
    `);
    
    // Create main panel
    const panel = $(`
        <div id="valdris-companion-panel" class="valdris-panel ${position}" data-theme="${settings.theme || 'valdris'}">
            <div class="valdris-panel-header">
                <div class="valdris-panel-title">
                    <span class="valdris-logo">⚔️</span>
                    <span>Valdris Companion</span>
                </div>
                <div class="valdris-panel-controls">
                    <button class="valdris-btn-sync" id="valdris-sync-all" title="Full Sync - Update ALL tracker data from AI">🔄 SYNC</button>
                    <button class="valdris-btn-icon" id="valdris-settings-btn" title="Settings">⚙️</button>
                    <button class="valdris-btn-icon" id="valdris-minimize" title="Minimize">➖</button>
                </div>
            </div>
            
            <div class="valdris-panel-tabs">
                <button class="valdris-tab active" data-tab="character">👤 Character</button>
                <button class="valdris-tab" data-tab="combat">⚔️ Combat</button>
                <button class="valdris-tab" data-tab="world">🌍 World</button>
                <button class="valdris-tab" data-tab="log">📜 Log</button>
            </div>
            
            <div class="valdris-panel-content">
                <!-- CHARACTER TAB -->
                <div class="valdris-tab-content active" data-tab="character">
                    ${createCharacterTab()}
                </div>
                
                <!-- COMBAT TAB -->
                <div class="valdris-tab-content" data-tab="combat">
                    ${createCombatTab()}
                </div>
                
                <!-- WORLD TAB -->
                <div class="valdris-tab-content" data-tab="world">
                    ${createWorldTab()}
                </div>
                
                <!-- LOG TAB -->
                <div class="valdris-tab-content" data-tab="log">
                    ${createLogTab()}
                </div>
            </div>
        </div>
    `);
    
    // Add to DOM
    $('body').append(toggleBtn);
    $('body').append(panel);
    
    // Setup event handlers
    setupPanelEvents();
    
    // Load data and update display
    loadData();
    updateAllDisplays();
}

function createCharacterTab() {
    const char = currentCharacter;
    return `
        <!-- BASIC INFO SECTION -->
        <div class="valdris-section collapsible" data-section="basic">
            <div class="valdris-section-header">
                <span class="valdris-section-icon">👤</span>
                <span class="valdris-section-title">Basic Info</span>
                <span class="valdris-collapse-icon">▼</span>
            </div>
            <div class="valdris-section-content">
                <div class="valdris-info-grid">
                    <div class="valdris-info-row">
                        <label>Name:</label>
                        <input type="text" class="valdris-input" data-field="name" value="${char.name}" />
                    </div>
                    <div class="valdris-info-row split">
                        <div>
                            <label>Race:</label>
                            <select class="valdris-select" data-field="race">
                                ${VALDRIS.RACES.map(r => `<option value="${r}" ${char.race === r ? 'selected' : ''}>${r}</option>`).join('')}
                            </select>
                        </div>
                        <div>
                            <label>Age:</label>
                            <input type="number" class="valdris-input small" data-field="age" value="${char.age}" />
                        </div>
                    </div>
                    <div class="valdris-info-row">
                        <label>Gender:</label>
                        <input type="text" class="valdris-input" data-field="gender" value="${char.gender || ''}" />
                    </div>
                </div>
            </div>
        </div>
        
        <!-- LEVEL & XP -->
        <div class="valdris-section collapsible" data-section="level">
            <div class="valdris-section-header">
                <span class="valdris-section-icon">⭐</span>
                <span class="valdris-section-title">Level ${char.level}</span>
                <span class="valdris-collapse-icon">▼</span>
            </div>
            <div class="valdris-section-content">
                <div class="valdris-xp-display">
                    <div class="valdris-xp-bar">
                        <div class="valdris-xp-fill" style="width: ${(char.experience / (char.level * 100)) * 100}%"></div>
                        <span class="valdris-xp-text">${char.experience} / ${char.level * 100} XP</span>
                    </div>
                </div>
            </div>
        </div>
        
        <!-- RESOURCES -->
        <div class="valdris-section collapsible" data-section="resources">
            <div class="valdris-section-header">
                <span class="valdris-section-icon">❤️</span>
                <span class="valdris-section-title">Resources</span>
                <span class="valdris-collapse-icon">▼</span>
            </div>
            <div class="valdris-section-content">
                <div class="valdris-resources">
                    <div class="valdris-resource hp">
                        <div class="valdris-resource-header">
                            <span class="valdris-resource-icon">❤️</span>
                            <span class="valdris-resource-label">HP</span>
                            <span class="valdris-resource-value" id="valdris-hp-value">${char.hp.current} / ${char.hp.max}</span>
                        </div>
                        <div class="valdris-resource-bar">
                            <div class="valdris-resource-fill hp" style="width: ${(char.hp.current / char.hp.max) * 100}%"></div>
                        </div>
                        <div class="valdris-resource-controls">
                            <input type="number" class="valdris-input tiny" data-resource="hp" data-type="current" value="${char.hp.current}" />
                            <span>/</span>
                            <input type="number" class="valdris-input tiny" data-resource="hp" data-type="max" value="${char.hp.max}" />
                        </div>
                    </div>
                    
                    <div class="valdris-resource mp">
                        <div class="valdris-resource-header">
                            <span class="valdris-resource-icon">💙</span>
                            <span class="valdris-resource-label">MP</span>
                            <span class="valdris-resource-value" id="valdris-mp-value">${char.mp.current} / ${char.mp.max}</span>
                        </div>
                        <div class="valdris-resource-bar">
                            <div class="valdris-resource-fill mp" style="width: ${(char.mp.current / char.mp.max) * 100}%"></div>
                        </div>
                        <div class="valdris-resource-controls">
                            <input type="number" class="valdris-input tiny" data-resource="mp" data-type="current" value="${char.mp.current}" />
                            <span>/</span>
                            <input type="number" class="valdris-input tiny" data-resource="mp" data-type="max" value="${char.mp.max}" />
                            <span class="valdris-regen">+${char.mp.regen}/turn</span>
                        </div>
                    </div>
                    
                    <div class="valdris-resource sp">
                        <div class="valdris-resource-header">
                            <span class="valdris-resource-icon">💚</span>
                            <span class="valdris-resource-label">SP</span>
                            <span class="valdris-resource-value" id="valdris-sp-value">${char.sp.current} / ${char.sp.max}</span>
                        </div>
                        <div class="valdris-resource-bar">
                            <div class="valdris-resource-fill sp" style="width: ${(char.sp.current / char.sp.max) * 100}%"></div>
                        </div>
                        <div class="valdris-resource-controls">
                            <input type="number" class="valdris-input tiny" data-resource="sp" data-type="current" value="${char.sp.current}" />
                            <span>/</span>
                            <input type="number" class="valdris-input tiny" data-resource="sp" data-type="max" value="${char.sp.max}" />
                            <span class="valdris-regen">+${char.sp.regen}/turn</span>
                        </div>
                    </div>
                </div>
                <button class="valdris-btn" id="valdris-rest-btn">🛏️ Rest (Restore All)</button>
            </div>
        </div>
        
        <!-- STATS -->
        <div class="valdris-section collapsible" data-section="stats">
            <div class="valdris-section-header">
                <span class="valdris-section-icon">📊</span>
                <span class="valdris-section-title">Attributes</span>
                <span class="valdris-collapse-icon">▼</span>
            </div>
            <div class="valdris-section-content">
                <div class="valdris-stats-grid" id="valdris-stats-grid">
                    ${Object.entries(char.stats).map(([stat, data]) => `
                        <div class="valdris-stat">
                            <span class="valdris-stat-name">${stat}</span>
                            <input type="number" class="valdris-stat-value" data-stat="${stat}" value="${data.base}" />
                            ${data.modifier !== 0 ? `<span class="valdris-stat-mod ${data.modifier > 0 ? 'positive' : 'negative'}">${data.modifier > 0 ? '+' : ''}${data.modifier}</span>` : ''}
                            <span class="valdris-stat-total">${data.total}</span>
                        </div>
                    `).join('')}
                </div>
            </div>
        </div>
        
        <!-- CLASSES -->
        <div class="valdris-section collapsible" data-section="classes">
            <div class="valdris-section-header">
                <span class="valdris-section-icon">🎭</span>
                <span class="valdris-section-title">Classes</span>
                <button class="valdris-btn-add" data-add="class">+</button>
                <span class="valdris-collapse-icon">▼</span>
            </div>
            <div class="valdris-section-content">
                <div class="valdris-classes-list" id="valdris-classes-list">
                    ${renderClassesList()}
                </div>
            </div>
        </div>
        
        <!-- TRAITS -->
        <div class="valdris-section collapsible" data-section="traits">
            <div class="valdris-section-header">
                <span class="valdris-section-icon">✨</span>
                <span class="valdris-section-title">Traits</span>
                <button class="valdris-btn-add" data-add="trait">+</button>
                <span class="valdris-collapse-icon">▼</span>
            </div>
            <div class="valdris-section-content">
                <div class="valdris-traits-list" id="valdris-traits-list">
                    ${renderTraitsList()}
                </div>
            </div>
        </div>
        
        <!-- TITLES -->
        <div class="valdris-section collapsible" data-section="titles">
            <div class="valdris-section-header">
                <span class="valdris-section-icon">👑</span>
                <span class="valdris-section-title">Titles</span>
                <button class="valdris-btn-add" data-add="title">+</button>
                <span class="valdris-collapse-icon">▼</span>
            </div>
            <div class="valdris-section-content">
                <div class="valdris-titles-list" id="valdris-titles-list">
                    ${renderTitlesList()}
                </div>
            </div>
        </div>
        
        <!-- BONDS -->
        <div class="valdris-section collapsible" data-section="bonds">
            <div class="valdris-section-header">
                <span class="valdris-section-icon">💕</span>
                <span class="valdris-section-title">Bonds</span>
                <button class="valdris-btn-add" data-add="bond">+</button>
                <span class="valdris-collapse-icon">▼</span>
            </div>
            <div class="valdris-section-content">
                <div class="valdris-bonds-list" id="valdris-bonds-list">
                    ${renderBondsList()}
                </div>
            </div>
        </div>
    `;
}

function createCombatTab() {
    const char = currentCharacter;
    return `
        <!-- SKILLS -->
        <div class="valdris-section collapsible open" data-section="skills">
            <div class="valdris-section-header">
                <span class="valdris-section-icon">⚡</span>
                <span class="valdris-section-title">Skills</span>
                <button class="valdris-btn-add" data-add="skill">+</button>
                <span class="valdris-collapse-icon">▼</span>
            </div>
            <div class="valdris-section-content">
                <div class="valdris-skill-filters">
                    <button class="valdris-filter active" data-filter="all">All</button>
                    ${VALDRIS.SKILL_CATEGORIES.map(c => `<button class="valdris-filter" data-filter="${c}">${c}</button>`).join('')}
                </div>
                <div class="valdris-skills-list" id="valdris-skills-list">
                    ${renderSkillsList()}
                </div>
            </div>
        </div>
        
        <!-- SPELLS -->
        <div class="valdris-section collapsible open" data-section="spells">
            <div class="valdris-section-header">
                <span class="valdris-section-icon">🔮</span>
                <span class="valdris-section-title">Spells</span>
                <button class="valdris-btn-add" data-add="spell">+</button>
                <span class="valdris-collapse-icon">▼</span>
            </div>
            <div class="valdris-section-content">
                <div class="valdris-spell-filters">
                    <button class="valdris-filter active" data-filter="all">All</button>
                    ${VALDRIS.MAGIC_SCHOOLS.slice(0, 10).map(s => `<button class="valdris-filter" data-filter="${s}">${s}</button>`).join('')}
                </div>
                <div class="valdris-spells-list" id="valdris-spells-list">
                    ${renderSpellsList()}
                </div>
            </div>
        </div>
        
        <!-- EQUIPMENT -->
        <div class="valdris-section collapsible" data-section="equipment">
            <div class="valdris-section-header">
                <span class="valdris-section-icon">🗡️</span>
                <span class="valdris-section-title">Equipment</span>
                <span class="valdris-collapse-icon">▼</span>
            </div>
            <div class="valdris-section-content">
                <div class="valdris-equipment-grid" id="valdris-equipment-grid">
                    ${renderEquipmentSlots()}
                </div>
            </div>
        </div>
        
        <!-- INVENTORY -->
        <div class="valdris-section collapsible" data-section="inventory">
            <div class="valdris-section-header">
                <span class="valdris-section-icon">🎒</span>
                <span class="valdris-section-title">Inventory</span>
                <button class="valdris-btn-add" data-add="item">+</button>
                <span class="valdris-collapse-icon">▼</span>
            </div>
            <div class="valdris-section-content">
                <div class="valdris-gold-display">
                    <span class="valdris-gold-icon">💰</span>
                    <input type="number" class="valdris-input" id="valdris-gold" value="${currentCharacter.gold}" />
                    <span>Gold</span>
                </div>
                <div class="valdris-inventory-list" id="valdris-inventory-list">
                    ${renderInventoryList()}
                </div>
            </div>
        </div>
        
        <!-- DERIVED STATS -->
        <div class="valdris-section collapsible" data-section="derived">
            <div class="valdris-section-header">
                <span class="valdris-section-icon">📈</span>
                <span class="valdris-section-title">Combat Stats</span>
                <span class="valdris-collapse-icon">▼</span>
            </div>
            <div class="valdris-section-content">
                <div class="valdris-derived-grid">
                    <div class="valdris-derived-stat"><span>⚔️ Phys ATK:</span><span>${char.derived.physicalAttack}</span></div>
                    <div class="valdris-derived-stat"><span>🔮 Mag ATK:</span><span>${char.derived.magicAttack}</span></div>
                    <div class="valdris-derived-stat"><span>🛡️ Phys DEF:</span><span>${char.derived.physicalDefense}</span></div>
                    <div class="valdris-derived-stat"><span>🔰 Mag DEF:</span><span>${char.derived.magicDefense}</span></div>
                    <div class="valdris-derived-stat"><span>💨 Speed:</span><span>${char.derived.speed}</span></div>
                    <div class="valdris-derived-stat"><span>🎯 Crit:</span><span>${char.derived.critChance}%</span></div>
                    <div class="valdris-derived-stat"><span>💥 Crit DMG:</span><span>${char.derived.critDamage}%</span></div>
                    <div class="valdris-derived-stat"><span>👻 Evasion:</span><span>${char.derived.evasion}%</span></div>
                </div>
            </div>
        </div>
        
        <!-- MODIFIERS -->
        <div class="valdris-section collapsible" data-section="modifiers">
            <div class="valdris-section-header">
                <span class="valdris-section-icon">⚗️</span>
                <span class="valdris-section-title">Active Modifiers</span>
                <span class="valdris-collapse-icon">▼</span>
            </div>
            <div class="valdris-section-content">
                <div class="valdris-modifiers-list" id="valdris-modifiers-list">
                    ${renderModifiersList()}
                </div>
            </div>
        </div>
        
        <!-- BUFFS/DEBUFFS -->
        <div class="valdris-section collapsible" data-section="status">
            <div class="valdris-section-header">
                <span class="valdris-section-icon">🌟</span>
                <span class="valdris-section-title">Status Effects</span>
                <button class="valdris-btn-add" data-add="buff">+</button>
                <span class="valdris-collapse-icon">▼</span>
            </div>
            <div class="valdris-section-content">
                <div class="valdris-buffs-list" id="valdris-buffs-list">
                    ${renderBuffsList()}
                </div>
            </div>
        </div>
    `;
}

function createWorldTab() {
    const world = currentWorld;
    return `
        <!-- LOCATION -->
        <div class="valdris-section collapsible open" data-section="location">
            <div class="valdris-section-header">
                <span class="valdris-section-icon">📍</span>
                <span class="valdris-section-title">Location</span>
                <span class="valdris-collapse-icon">▼</span>
            </div>
            <div class="valdris-section-content">
                <div class="valdris-location-display">
                    <div class="valdris-info-row">
                        <label>Location:</label>
                        <input type="text" class="valdris-input" data-world="location.name" value="${world.location.name}" />
                    </div>
                    <div class="valdris-info-row">
                        <label>Region:</label>
                        <input type="text" class="valdris-input" data-world="location.region" value="${world.location.region || ''}" />
                    </div>
                    <div class="valdris-info-row">
                        <label>Nation:</label>
                        <select class="valdris-select" data-world="location.nation">
                            <option value="">-- Select --</option>
                            ${VALDRIS.NATIONS.map(n => `<option value="${n}" ${world.location.nation === n ? 'selected' : ''}>${n}</option>`).join('')}
                        </select>
                    </div>
                </div>
            </div>
        </div>
        
        <!-- TIME & WEATHER -->
        <div class="valdris-section collapsible" data-section="time">
            <div class="valdris-section-header">
                <span class="valdris-section-icon">🌤️</span>
                <span class="valdris-section-title">Time & Weather</span>
                <span class="valdris-collapse-icon">▼</span>
            </div>
            <div class="valdris-section-content">
                <div class="valdris-time-display">
                    <div class="valdris-date-row">
                        <label>Day:</label>
                        <input type="number" class="valdris-input tiny" data-world="date.day" value="${world.date.day}" min="1" max="30" />
                        <label>Month:</label>
                        <input type="number" class="valdris-input tiny" data-world="date.month" value="${world.date.month}" min="1" max="12" />
                        <label>Year:</label>
                        <input type="number" class="valdris-input small" data-world="date.year" value="${world.date.year}" />
                        <span>AV</span>
                    </div>
                    <div class="valdris-info-row split">
                        <div>
                            <label>Time:</label>
                            <select class="valdris-select" data-world="time">
                                ${['Dawn', 'Morning', 'Midday', 'Afternoon', 'Evening', 'Dusk', 'Night', 'Midnight'].map(t => `<option value="${t}" ${world.time === t ? 'selected' : ''}>${t}</option>`).join('')}
                            </select>
                        </div>
                        <div>
                            <label>Weather:</label>
                            <input type="text" class="valdris-input" data-world="weather" value="${world.weather || 'Clear'}" />
                        </div>
                    </div>
                </div>
                <button class="valdris-btn" id="valdris-advance-day">⏭️ Advance Day</button>
            </div>
        </div>
        
        <!-- NPCS PRESENT -->
        <div class="valdris-section collapsible open" data-section="npcs-present">
            <div class="valdris-section-header">
                <span class="valdris-section-icon">👥</span>
                <span class="valdris-section-title">NPCs Present</span>
                <span class="valdris-collapse-icon">▼</span>
            </div>
            <div class="valdris-section-content">
                <div class="valdris-npcs-present" id="valdris-npcs-present">
                    ${renderNPCsPresent()}
                </div>
            </div>
        </div>
        
        <!-- ALL NPCS -->
        <div class="valdris-section collapsible" data-section="npcs">
            <div class="valdris-section-header">
                <span class="valdris-section-icon">📒</span>
                <span class="valdris-section-title">NPC Directory</span>
                <button class="valdris-btn-add" data-add="npc">+</button>
                <span class="valdris-collapse-icon">▼</span>
            </div>
            <div class="valdris-section-content">
                <div class="valdris-npcs-list" id="valdris-npcs-list">
                    ${renderNPCsList()}
                </div>
            </div>
        </div>
        
        <!-- QUESTS -->
        <div class="valdris-section collapsible" data-section="quests">
            <div class="valdris-section-header">
                <span class="valdris-section-icon">📜</span>
                <span class="valdris-section-title">Quests</span>
                <button class="valdris-btn-add" data-add="quest">+</button>
                <span class="valdris-collapse-icon">▼</span>
            </div>
            <div class="valdris-section-content">
                <div class="valdris-quests-list" id="valdris-quests-list">
                    ${renderQuestsList()}
                </div>
            </div>
        </div>
    `;
}

function createLogTab() {
    const world = currentWorld;
    return `
        <!-- TIMELINE -->
        <div class="valdris-section collapsible open" data-section="timeline">
            <div class="valdris-section-header">
                <span class="valdris-section-icon">📖</span>
                <span class="valdris-section-title">Timeline</span>
                <button class="valdris-btn-add" data-add="event">+</button>
                <span class="valdris-collapse-icon">▼</span>
            </div>
            <div class="valdris-section-content">
                <div class="valdris-timeline-list" id="valdris-timeline-list">
                    ${renderTimelineList()}
                </div>
            </div>
        </div>
        
        <!-- NOTES -->
        <div class="valdris-section collapsible" data-section="notes">
            <div class="valdris-section-header">
                <span class="valdris-section-icon">📝</span>
                <span class="valdris-section-title">Session Notes</span>
                <span class="valdris-collapse-icon">▼</span>
            </div>
            <div class="valdris-section-content">
                <textarea class="valdris-textarea" id="valdris-notes" rows="6">${world.notes || ''}</textarea>
            </div>
        </div>
        
        <!-- DATA MANAGEMENT -->
        <div class="valdris-section collapsible" data-section="data">
            <div class="valdris-section-header">
                <span class="valdris-section-icon">💾</span>
                <span class="valdris-section-title">Data Management</span>
                <span class="valdris-collapse-icon">▼</span>
            </div>
            <div class="valdris-section-content">
                <div class="valdris-data-buttons">
                    <button class="valdris-btn" id="valdris-export">💾 Export</button>
                    <button class="valdris-btn" id="valdris-import">📂 Import</button>
                    <button class="valdris-btn danger" id="valdris-reset">🗑️ Reset All</button>
                </div>
            </div>
        </div>
    `;
}

// ═══════════════════════════════════════════════════════════════
// RENDER FUNCTIONS
// ═══════════════════════════════════════════════════════════════

function renderClassesList() {
    const classes = currentCharacter.classes;
    if (!classes.length) return '<div class="valdris-empty">No classes</div>';
    return classes.map((cls, i) => `
        <div class="valdris-class-item" data-index="${i}">
            <div class="valdris-class-header">
                <span class="valdris-class-type type-${cls.type?.toLowerCase().replace(/[^a-z]/g, '') || 'common'}">${cls.type || 'Common'}</span>
                <span class="valdris-class-name">${cls.name}</span>
                <span class="valdris-class-level">Lv.${cls.level || 1}</span>
                <button class="valdris-btn-remove" data-remove="class" data-index="${i}">✕</button>
            </div>
            ${cls.perks && cls.perks.length ? `
                <div class="valdris-class-perks">
                    ${cls.perks.map(p => `<span class="valdris-perk">${p}</span>`).join('')}
                </div>
            ` : ''}
        </div>
    `).join('');
}

function renderSkillsList() {
    const skills = currentCharacter.skills;
    if (!skills.length) return '<div class="valdris-empty">No skills</div>';
    return skills.map((skill, i) => {
        const tier = getSkillTier(skill.level);
        const currentCost = calculateSpellCost({ baseCost: skill.baseCost || 0, school: skill.category });
        return `
        <div class="valdris-skill-item" data-index="${i}" data-category="${skill.category || 'Other'}">
            <div class="valdris-skill-header">
                <span class="valdris-skill-category cat-${(skill.category || 'other').toLowerCase()}">${skill.category || 'Other'}</span>
                <span class="valdris-skill-name">${skill.name}</span>
                <span class="valdris-skill-tier ${getSkillTierClass(skill.level)}">${tier}</span>
                <button class="valdris-btn-remove" data-remove="skill" data-index="${i}">✕</button>
            </div>
            <div class="valdris-skill-bar-container">
                <div class="valdris-skill-bar">
                    <div class="valdris-skill-fill" style="width: ${skill.level}%"></div>
                </div>
                <span class="valdris-skill-level">${skill.level}/100</span>
                <input type="number" class="valdris-skill-input" data-skill-index="${i}" value="${skill.level}" min="1" max="100" />
            </div>
        </div>
    `}).join('');
}

function renderSpellsList() {
    const spells = currentCharacter.spells;
    if (!spells.length) return '<div class="valdris-empty">No spells learned</div>';
    return spells.map((spell, i) => {
        const currentCost = calculateSpellCost(spell);
        const costDiff = currentCost !== (spell.baseCost || spell.mpCost);
        return `
        <div class="valdris-spell-item" data-index="${i}" data-school="${spell.school || 'Other'}">
            <div class="valdris-spell-header">
                <span class="valdris-spell-school school-${(spell.school || 'other').toLowerCase()}">${spell.school || 'Other'}</span>
                <span class="valdris-spell-name">${spell.name}</span>
                ${spell.level ? `<span class="valdris-spell-level">Lv.${spell.level}</span>` : ''}
                <button class="valdris-btn-remove" data-remove="spell" data-index="${i}">✕</button>
            </div>
            <div class="valdris-spell-details">
                <span class="valdris-spell-cost ${costDiff ? 'modified' : ''}">
                    💙 ${currentCost} MP
                    ${costDiff ? `<span class="valdris-original-cost">(base: ${spell.baseCost || spell.mpCost})</span>` : ''}
                </span>
                ${spell.damage ? `<span class="valdris-spell-damage">⚔️ ${spell.damage} ${spell.damageType || ''}</span>` : ''}
                ${spell.cooldown ? `<span class="valdris-spell-cooldown">⏱️ ${spell.cooldown}</span>` : ''}
            </div>
            ${spell.description ? `<div class="valdris-spell-desc">${spell.description}</div>` : ''}
            <div class="valdris-spell-actions">
                <button class="valdris-btn-cast" data-spell-index="${i}" ${currentCharacter.mp.current < currentCost ? 'disabled' : ''}>🔮 Cast</button>
            </div>
        </div>
    `}).join('');
}

function renderTraitsList() {
    const traits = currentCharacter.traits;
    if (!traits.length) return '<div class="valdris-empty">No traits</div>';
    return traits.map((trait, i) => `
        <div class="valdris-trait-item" data-index="${i}">
            <span class="valdris-trait-source source-${(trait.source || 'other').toLowerCase()}">${trait.source || 'Other'}</span>
            <span class="valdris-trait-name">${trait.name}</span>
            ${trait.description ? `<span class="valdris-trait-desc" title="${trait.description}">ℹ️</span>` : ''}
            <button class="valdris-btn-remove" data-remove="trait" data-index="${i}">✕</button>
        </div>
    `).join('');
}

function renderTitlesList() {
    const titles = currentCharacter.titles;
    if (!titles.length) return '<div class="valdris-empty">No titles</div>';
    return titles.map((title, i) => `
        <div class="valdris-title-item ${title.active ? 'active' : ''}" data-index="${i}">
            <button class="valdris-title-toggle" data-title-index="${i}">${title.active ? '👑' : '○'}</button>
            <span class="valdris-title-name">${title.name}</span>
            ${title.bonuses ? `<span class="valdris-title-bonus">${title.bonuses}</span>` : ''}
            <button class="valdris-btn-remove" data-remove="title" data-index="${i}">✕</button>
        </div>
    `).join('');
}

function renderBondsList() {
    const bonds = currentCharacter.bonds;
    if (!bonds.length) return '<div class="valdris-empty">No bonds formed</div>';
    return bonds.map((bond, i) => {
        const levelIndex = VALDRIS.BOND_LEVELS.indexOf(bond.level || 'Stranger');
        const levelPercent = (levelIndex / (VALDRIS.BOND_LEVELS.length - 1)) * 100;
        return `
        <div class="valdris-bond-item" data-index="${i}">
            <div class="valdris-bond-header">
                <span class="valdris-bond-name">${bond.name}</span>
                <select class="valdris-bond-level-select" data-bond-index="${i}">
                    ${VALDRIS.BOND_LEVELS.map(l => `<option value="${l}" ${bond.level === l ? 'selected' : ''}>${l}</option>`).join('')}
                </select>
                <button class="valdris-btn-remove" data-remove="bond" data-index="${i}">✕</button>
            </div>
            <div class="valdris-bond-affection">
                <span class="valdris-affection-label">Affection:</span>
                <div class="valdris-affection-bar">
                    <div class="valdris-affection-fill ${bond.affection >= 0 ? 'positive' : 'negative'}" style="width: ${Math.abs(bond.affection || 0)}%; margin-left: ${bond.affection < 0 ? 'auto' : '50%'}; margin-right: ${bond.affection >= 0 ? 'auto' : '50%'};"></div>
                    <div class="valdris-affection-center"></div>
                </div>
                <input type="number" class="valdris-input tiny" data-bond-affection="${i}" value="${bond.affection || 0}" min="-100" max="100" />
            </div>
            ${bond.attraction !== undefined ? `
                <div class="valdris-bond-attraction">
                    <span>💕 Attraction: ${bond.attraction}/100</span>
                </div>
            ` : ''}
        </div>
    `}).join('');
}

function renderEquipmentSlots() {
    const equipment = currentCharacter.equipment;
    const slotNames = {
        mainHand: '🗡️ Main Hand',
        offHand: '🛡️ Off Hand', 
        head: '👒 Head',
        chest: '👕 Chest',
        legs: '👖 Legs',
        feet: '👢 Feet',
        hands: '🧤 Hands',
        neck: '📿 Neck',
        ring1: '💍 Ring 1',
        ring2: '💍 Ring 2',
        accessory: '✨ Accessory'
    };
    
    return Object.entries(slotNames).map(([slot, label]) => {
        const item = equipment[slot];
        return `
        <div class="valdris-equip-slot ${item ? 'equipped' : 'empty'}" data-slot="${slot}">
            <span class="valdris-slot-label">${label}</span>
            ${item ? `
                <span class="valdris-slot-item">${item.name}</span>
                <button class="valdris-btn-unequip" data-slot="${slot}">✕</button>
            ` : `
                <span class="valdris-slot-empty">Empty</span>
            `}
        </div>
    `}).join('');
}

function renderInventoryList() {
    const inventory = currentCharacter.inventory;
    if (!inventory.length) return '<div class="valdris-empty">Inventory empty</div>';
    return inventory.map((item, i) => `
        <div class="valdris-inventory-item" data-index="${i}">
            <span class="valdris-item-type type-${(item.type || 'other').toLowerCase()}">${item.type || 'Item'}</span>
            <span class="valdris-item-name">${item.name}</span>
            <span class="valdris-item-qty">x${item.quantity || 1}</span>
            <div class="valdris-item-actions">
                ${item.type === 'Consumable' ? `<button class="valdris-btn-use" data-item-index="${i}">Use</button>` : ''}
                ${['Weapon', 'Armor', 'Accessory'].includes(item.type) ? `<button class="valdris-btn-equip" data-item-index="${i}">Equip</button>` : ''}
                <button class="valdris-btn-remove" data-remove="item" data-index="${i}">✕</button>
            </div>
        </div>
    `).join('');
}

function renderModifiersList() {
    const mods = currentCharacter.modifiers;
    const modsList = [];
    
    if (mods.spellCostMod && mods.spellCostMod !== 0) {
        modsList.push({ name: 'Spell Cost', value: `${mods.spellCostMod > 0 ? '+' : ''}${mods.spellCostMod}%`, type: mods.spellCostMod < 0 ? 'buff' : 'debuff' });
    }
    if (mods.damageDealt?.physical) {
        modsList.push({ name: 'Physical Damage', value: `${mods.damageDealt.physical > 0 ? '+' : ''}${mods.damageDealt.physical}%`, type: mods.damageDealt.physical > 0 ? 'buff' : 'debuff' });
    }
    if (mods.damageDealt?.magical) {
        modsList.push({ name: 'Magic Damage', value: `${mods.damageDealt.magical > 0 ? '+' : ''}${mods.damageDealt.magical}%`, type: mods.damageDealt.magical > 0 ? 'buff' : 'debuff' });
    }
    if (mods.damageTaken?.physical) {
        modsList.push({ name: 'Phys Damage Taken', value: `${mods.damageTaken.physical > 0 ? '+' : ''}${mods.damageTaken.physical}%`, type: mods.damageTaken.physical < 0 ? 'buff' : 'debuff' });
    }
    if (mods.immunities?.length) {
        modsList.push({ name: 'Immunities', value: mods.immunities.join(', '), type: 'buff' });
    }
    
    if (!modsList.length) return '<div class="valdris-empty">No active modifiers</div>';
    return modsList.map(m => `
        <div class="valdris-modifier-item ${m.type}">
            <span class="valdris-mod-name">${m.name}</span>
            <span class="valdris-mod-value">${m.value}</span>
        </div>
    `).join('');
}

function renderBuffsList() {
    const buffs = currentCharacter.buffs || [];
    const debuffs = currentCharacter.debuffs || [];
    const all = [...buffs.map(b => ({...b, isBuff: true})), ...debuffs.map(d => ({...d, isBuff: false}))];
    
    if (!all.length) return '<div class="valdris-empty">No status effects</div>';
    return all.map((effect, i) => `
        <div class="valdris-status-item ${effect.isBuff ? 'buff' : 'debuff'}">
            <span class="valdris-status-icon">${effect.isBuff ? '✨' : '💀'}</span>
            <span class="valdris-status-name">${effect.name}</span>
            ${effect.duration ? `<span class="valdris-status-duration">${effect.duration}</span>` : ''}
            <button class="valdris-btn-remove" data-remove="${effect.isBuff ? 'buff' : 'debuff'}" data-index="${i}">✕</button>
        </div>
    `).join('');
}

function renderNPCsPresent() {
    const npcs = currentWorld.npcsPresent || [];
    if (!npcs.length) return '<div class="valdris-empty">No NPCs present</div>';
    return npcs.map((npc, i) => `
        <div class="valdris-npc-present" data-index="${i}">
            <span class="valdris-npc-name">${npc.name || npc}</span>
            ${npc.disposition ? `<span class="valdris-npc-disp disp-${npc.disposition.toLowerCase()}">${npc.disposition}</span>` : ''}
            <button class="valdris-btn-remove" data-remove="npcPresent" data-index="${i}">✕</button>
        </div>
    `).join('');
}

function renderNPCsList() {
    const npcs = currentWorld.npcs || [];
    if (!npcs.length) return '<div class="valdris-empty">No NPCs recorded</div>';
    return npcs.map((npc, i) => `
        <div class="valdris-npc-item" data-index="${i}">
            <div class="valdris-npc-header">
                <span class="valdris-npc-name">${npc.name}</span>
                <span class="valdris-npc-race">${npc.race || 'Unknown'}</span>
                ${npc.disposition ? `<span class="valdris-npc-disp disp-${npc.disposition.toLowerCase()}">${npc.disposition}</span>` : ''}
                <button class="valdris-btn-remove" data-remove="npc" data-index="${i}">✕</button>
            </div>
            ${npc.occupation ? `<div class="valdris-npc-occupation">${npc.occupation}</div>` : ''}
            ${npc.notes ? `<div class="valdris-npc-notes">${npc.notes}</div>` : ''}
        </div>
    `).join('');
}

function renderQuestsList() {
    const quests = currentWorld.quests || [];
    if (!quests.length) return '<div class="valdris-empty">No quests</div>';
    return quests.map((quest, i) => `
        <div class="valdris-quest-item status-${quest.status || 'active'}" data-index="${i}">
            <div class="valdris-quest-header">
                <span class="valdris-quest-status status-${quest.status || 'active'}">${quest.status || 'Active'}</span>
                <span class="valdris-quest-name">${quest.name}</span>
                <button class="valdris-btn-remove" data-remove="quest" data-index="${i}">✕</button>
            </div>
            ${quest.description ? `<div class="valdris-quest-desc">${quest.description}</div>` : ''}
            ${quest.objectives?.length ? `
                <div class="valdris-quest-objectives">
                    ${quest.objectives.map((obj, oi) => `
                        <div class="valdris-objective ${obj.complete ? 'complete' : ''}">
                            <span>${obj.complete ? '✅' : '⬜'}</span>
                            <span>${obj.text}</span>
                        </div>
                    `).join('')}
                </div>
            ` : ''}
            <div class="valdris-quest-actions">
                <button class="valdris-quest-status-btn" data-quest-index="${i}" data-status="active">Active</button>
                <button class="valdris-quest-status-btn" data-quest-index="${i}" data-status="complete">Complete</button>
                <button class="valdris-quest-status-btn" data-quest-index="${i}" data-status="failed">Failed</button>
            </div>
        </div>
    `).join('');
}

function renderTimelineList() {
    const timeline = currentWorld.timeline || [];
    if (!timeline.length) return '<div class="valdris-empty">No events recorded</div>';
    return [...timeline].reverse().map((event, ri) => {
        const i = timeline.length - 1 - ri;
        return `
        <div class="valdris-timeline-item importance-${event.importance || 'normal'}" data-index="${i}">
            <span class="valdris-event-date">${event.date || 'Unknown'}</span>
            <span class="valdris-event-text">${event.event || event.text}</span>
            <button class="valdris-btn-remove" data-remove="event" data-index="${i}">✕</button>
        </div>
    `}).join('');
}

// ═══════════════════════════════════════════════════════════════
// EVENT HANDLERS
// ═══════════════════════════════════════════════════════════════

function setupPanelEvents() {
    // Toggle panel visibility
    $(document).on('click', '#valdris-toggle-btn', function() {
        $('#valdris-companion-panel').toggleClass('hidden');
        panelVisible = !$('#valdris-companion-panel').hasClass('hidden');
    });
    
    $(document).on('click', '#valdris-minimize', function() {
        $('#valdris-companion-panel').toggleClass('minimized');
    });
    
    // Tab switching
    $(document).on('click', '.valdris-panel-tabs .valdris-tab', function() {
        const tab = $(this).data('tab');
        $('.valdris-panel-tabs .valdris-tab').removeClass('active');
        $(this).addClass('active');
        $('.valdris-tab-content').removeClass('active');
        $(`.valdris-tab-content[data-tab="${tab}"]`).addClass('active');
        getSettings().activeTab = tab;
        saveSettingsDebounced();
    });
    
    // Section collapsing
    $(document).on('click', '.valdris-section-header', function(e) {
        if ($(e.target).hasClass('valdris-btn-add') || $(e.target).hasClass('valdris-btn-remove')) return;
        const section = $(this).closest('.valdris-section');
        section.toggleClass('collapsed');
    });
    
    // Character basic info
    $(document).on('input change', '.valdris-input[data-field], .valdris-select[data-field]', function() {
        const field = $(this).data('field');
        const value = $(this).val();
        if (field.includes('.')) {
            const parts = field.split('.');
            currentCharacter[parts[0]][parts[1]] = value;
        } else {
            currentCharacter[field] = $(this).attr('type') === 'number' ? parseInt(value) || 0 : value;
        }
        debouncedSave();
    });
    
    // Resource inputs
    $(document).on('input', '.valdris-input[data-resource]', function() {
        const resource = $(this).data('resource');
        const type = $(this).data('type');
        const value = parseInt($(this).val()) || 0;
        currentCharacter[resource][type] = value;
        updateResourceDisplay(resource);
        debouncedSave();
    });
    
    // Stat inputs
    $(document).on('input', '.valdris-stat-value', function() {
        const stat = $(this).data('stat');
        const value = parseInt($(this).val()) || 10;
        currentCharacter.stats[stat].base = value;
        recalculateStats();
        updateStatsDisplay();
        debouncedSave();
    });
    
    // World data inputs
    $(document).on('input change', '[data-world]', function() {
        const path = $(this).data('world');
        const value = $(this).val();
        setNestedValue(currentWorld, path, $(this).attr('type') === 'number' ? parseInt(value) || 0 : value);
        debouncedSave();
    });
    
    // Rest button
    $(document).on('click', '#valdris-rest-btn', function() {
        currentCharacter.hp.current = currentCharacter.hp.max;
        currentCharacter.mp.current = currentCharacter.mp.max;
        currentCharacter.sp.current = currentCharacter.sp.max;
        updateResourceDisplay('hp');
        updateResourceDisplay('mp');
        updateResourceDisplay('sp');
        debouncedSave();
        toastr.success('All resources restored!');
    });
    
    // Advance day
    $(document).on('click', '#valdris-advance-day', function() {
        currentWorld.date.day++;
        if (currentWorld.date.day > 30) {
            currentWorld.date.day = 1;
            currentWorld.date.month++;
            if (currentWorld.date.month > 12) {
                currentWorld.date.month = 1;
                currentWorld.date.year++;
            }
        }
        $('[data-world="date.day"]').val(currentWorld.date.day);
        $('[data-world="date.month"]').val(currentWorld.date.month);
        $('[data-world="date.year"]').val(currentWorld.date.year);
        debouncedSave();
        toastr.info(`Day ${currentWorld.date.day}, Month ${currentWorld.date.month}, Year ${currentWorld.date.year} AV`);
    });
    
    // Gold input
    $(document).on('input', '#valdris-gold', function() {
        currentCharacter.gold = parseInt($(this).val()) || 0;
        debouncedSave();
    });
    
    // Notes
    $(document).on('input', '#valdris-notes', debounce(function() {
        currentWorld.notes = $(this).val();
        debouncedSave();
    }, 500));
    
    // Skill filters
    $(document).on('click', '.valdris-skill-filters .valdris-filter', function() {
        const filter = $(this).data('filter');
        $('.valdris-skill-filters .valdris-filter').removeClass('active');
        $(this).addClass('active');
        if (filter === 'all') {
            $('.valdris-skill-item').show();
        } else {
            $('.valdris-skill-item').hide();
            $(`.valdris-skill-item[data-category="${filter}"]`).show();
        }
    });
    
    // Spell filters
    $(document).on('click', '.valdris-spell-filters .valdris-filter', function() {
        const filter = $(this).data('filter');
        $('.valdris-spell-filters .valdris-filter').removeClass('active');
        $(this).addClass('active');
        if (filter === 'all') {
            $('.valdris-spell-item').show();
        } else {
            $('.valdris-spell-item').hide();
            $(`.valdris-spell-item[data-school="${filter}"]`).show();
        }
    });
    
    // Skill level change
    $(document).on('change', '.valdris-skill-input', function() {
        const index = $(this).data('skill-index');
        const value = Math.min(100, Math.max(1, parseInt($(this).val()) || 1));
        currentCharacter.skills[index].level = value;
        updateSkillsDisplay();
        debouncedSave();
    });
    
    // Cast spell
    $(document).on('click', '.valdris-btn-cast', function() {
        const index = $(this).data('spell-index');
        const spell = currentCharacter.spells[index];
        const cost = calculateSpellCost(spell);
        
        if (currentCharacter.mp.current >= cost) {
            currentCharacter.mp.current -= cost;
            updateResourceDisplay('mp');
            debouncedSave();
            toastr.success(`Cast ${spell.name}! -${cost} MP`);
        } else {
            toastr.error('Not enough MP!');
        }
    });
    
    // Title toggle
    $(document).on('click', '.valdris-title-toggle', function() {
        const index = $(this).data('title-index');
        // Deactivate all titles first
        currentCharacter.titles.forEach(t => t.active = false);
        // Activate selected
        currentCharacter.titles[index].active = true;
        currentCharacter.activeTitle = currentCharacter.titles[index].name;
        updateTitlesDisplay();
        debouncedSave();
    });
    
    // Bond level change
    $(document).on('change', '.valdris-bond-level-select', function() {
        const index = $(this).data('bond-index');
        currentCharacter.bonds[index].level = $(this).val();
        debouncedSave();
    });
    
    // Bond affection change
    $(document).on('input', '[data-bond-affection]', function() {
        const index = $(this).data('bond-affection');
        currentCharacter.bonds[index].affection = parseInt($(this).val()) || 0;
        updateBondsDisplay();
        debouncedSave();
    });
    
    // Quest status change
    $(document).on('click', '.valdris-quest-status-btn', function() {
        const index = $(this).data('quest-index');
        const status = $(this).data('status');
        currentWorld.quests[index].status = status;
        updateQuestsDisplay();
        debouncedSave();
    });
    
    // Remove buttons
    $(document).on('click', '.valdris-btn-remove', function() {
        const type = $(this).data('remove');
        const index = parseInt($(this).data('index'));
        removeEntry(type, index);
    });
    
    // Add buttons
    $(document).on('click', '.valdris-btn-add', function() {
        const type = $(this).data('add');
        showAddModal(type);
    });
    
    // Use item
    $(document).on('click', '.valdris-btn-use', function() {
        const index = $(this).data('item-index');
        const item = currentCharacter.inventory[index];
        if (item.quantity > 1) {
            item.quantity--;
        } else {
            currentCharacter.inventory.splice(index, 1);
        }
        updateInventoryDisplay();
        debouncedSave();
        toastr.info(`Used ${item.name}`);
    });
    
    // Equip item
    $(document).on('click', '.valdris-btn-equip', function() {
        const index = $(this).data('item-index');
        const item = currentCharacter.inventory[index];
        // Simple equip logic - determine slot based on type
        let slot = null;
        if (item.type === 'Weapon') slot = 'mainHand';
        else if (item.type === 'Armor') slot = 'chest';
        else if (item.type === 'Accessory') slot = 'accessory';
        
        if (slot && !currentCharacter.equipment[slot]) {
            currentCharacter.equipment[slot] = item;
            currentCharacter.inventory.splice(index, 1);
            recalculateStats();
            updateEquipmentDisplay();
            updateInventoryDisplay();
            updateStatsDisplay();
            debouncedSave();
            toastr.success(`Equipped ${item.name}`);
        }
    });
    
    // Unequip
    $(document).on('click', '.valdris-btn-unequip', function() {
        const slot = $(this).data('slot');
        const item = currentCharacter.equipment[slot];
        if (item) {
            currentCharacter.inventory.push(item);
            currentCharacter.equipment[slot] = null;
            recalculateStats();
            updateEquipmentDisplay();
            updateInventoryDisplay();
            updateStatsDisplay();
            debouncedSave();
            toastr.info(`Unequipped ${item.name}`);
        }
    });
    
    // Export
    $(document).on('click', '#valdris-export', function() {
        const data = {
            character: currentCharacter,
            world: currentWorld,
            version: '1.0.0'
        };
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `valdris_${currentCharacter.name.replace(/\s+/g, '_')}_${Date.now()}.json`;
        a.click();
        toastr.success('Data exported!');
    });
    
    // Import
    $(document).on('click', '#valdris-import', function() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json';
        input.onchange = async (e) => {
            try {
                const data = JSON.parse(await e.target.files[0].text());
                if (data.character) currentCharacter = {...defaultCharacter, ...data.character};
                if (data.world) currentWorld = {...defaultWorld, ...data.world};
                saveData();
                updateAllDisplays();
                toastr.success('Data imported!');
            } catch (err) {
                toastr.error('Import failed: ' + err.message);
            }
        };
        input.click();
    });
    
    // Reset
    $(document).on('click', '#valdris-reset', function() {
        if (!confirm('Reset ALL Valdris Companion data?')) return;
        currentCharacter = JSON.parse(JSON.stringify(defaultCharacter));
        currentWorld = JSON.parse(JSON.stringify(defaultWorld));
        saveData();
        updateAllDisplays();
        toastr.success('Data reset!');
    });
    
    // Refresh/Sync from AI
    $(document).on('click', '#valdris-sync-all', function() {
        requestTrackerUpdate();
    });
}

// ═══════════════════════════════════════════════════════════════
// HELPER FUNCTIONS
// ═══════════════════════════════════════════════════════════════

function setNestedValue(obj, path, value) {
    const parts = path.split('.');
    let current = obj;
    for (let i = 0; i < parts.length - 1; i++) {
        if (!current[parts[i]]) current[parts[i]] = {};
        current = current[parts[i]];
    }
    current[parts[parts.length - 1]] = value;
}

function removeEntry(type, index) {
    switch(type) {
        case 'class': currentCharacter.classes.splice(index, 1); updateClassesDisplay(); break;
        case 'skill': currentCharacter.skills.splice(index, 1); updateSkillsDisplay(); break;
        case 'spell': currentCharacter.spells.splice(index, 1); updateSpellsDisplay(); break;
        case 'trait': currentCharacter.traits.splice(index, 1); updateTraitsDisplay(); break;
        case 'title': currentCharacter.titles.splice(index, 1); updateTitlesDisplay(); break;
        case 'bond': currentCharacter.bonds.splice(index, 1); updateBondsDisplay(); break;
        case 'item': currentCharacter.inventory.splice(index, 1); updateInventoryDisplay(); break;
        case 'buff': currentCharacter.buffs.splice(index, 1); updateBuffsDisplay(); break;
        case 'debuff': currentCharacter.debuffs.splice(index, 1); updateBuffsDisplay(); break;
        case 'npc': currentWorld.npcs.splice(index, 1); updateNPCsDisplay(); break;
        case 'npcPresent': currentWorld.npcsPresent.splice(index, 1); updateNPCsPresentDisplay(); break;
        case 'quest': currentWorld.quests.splice(index, 1); updateQuestsDisplay(); break;
        case 'event': currentWorld.timeline.splice(index, 1); updateTimelineDisplay(); break;
    }
    debouncedSave();
}

// ═══════════════════════════════════════════════════════════════
// UPDATE DISPLAY FUNCTIONS
// ═══════════════════════════════════════════════════════════════

function updateAllDisplays() {
    // Update basic info fields
    $('[data-field="name"]').val(currentCharacter.name);
    $('[data-field="race"]').val(currentCharacter.race);
    $('[data-field="age"]').val(currentCharacter.age);
    $('[data-field="gender"]').val(currentCharacter.gender || '');
    $('[data-field="level"]').val(currentCharacter.level);
    $('#valdris-gold').val(currentCharacter.gold);
    
    // Update level display in section header
    $('.valdris-section[data-section="level"] .valdris-section-title').text('Level ' + currentCharacter.level);
    
    // Update XP bar
    const xpPercent = (currentCharacter.experience / (currentCharacter.level * 100)) * 100;
    $('.valdris-xp-fill').css('width', xpPercent + '%');
    $('.valdris-xp-text').text(currentCharacter.experience + ' / ' + (currentCharacter.level * 100) + ' XP');
    
    recalculateStats();
    updateResourceDisplay('hp');
    updateResourceDisplay('mp');
    updateResourceDisplay('sp');
    updateStatsDisplay();
    updateClassesDisplay();
    updateSkillsDisplay();
    updateSpellsDisplay();
    updateTraitsDisplay();
    updateTitlesDisplay();
    updateBondsDisplay();
    updateEquipmentDisplay();
    updateInventoryDisplay();
    updateModifiersDisplay();
    updateBuffsDisplay();
    updateNPCsPresentDisplay();
    updateNPCsDisplay();
    updateQuestsDisplay();
    updateTimelineDisplay();
    
    // Update world fields
    $('[data-world="location.name"]').val(currentWorld.location.name);
    $('[data-world="location.region"]').val(currentWorld.location.region || '');
    $('[data-world="location.nation"]').val(currentWorld.location.nation || '');
    $('[data-world="date.day"]').val(currentWorld.date.day);
    $('[data-world="date.month"]').val(currentWorld.date.month);
    $('[data-world="date.year"]').val(currentWorld.date.year);
    $('[data-world="time"]').val(currentWorld.time || 'Morning');
    $('[data-world="weather"]').val(currentWorld.weather || 'Clear');
}

function updateResourceDisplay(resource) {
    const data = currentCharacter[resource];
    $(`#valdris-${resource}-value`).text(`${data.current} / ${data.max}`);
    $(`.valdris-resource-fill.${resource}`).css('width', `${Math.max(0, Math.min(100, (data.current / data.max) * 100))}%`);
}

function updateStatsDisplay() {
    $('#valdris-stats-grid').html(Object.entries(currentCharacter.stats).map(([stat, data]) => `
        <div class="valdris-stat">
            <span class="valdris-stat-name">${stat}</span>
            <input type="number" class="valdris-stat-value" data-stat="${stat}" value="${data.base}" />
            ${data.modifier !== 0 ? `<span class="valdris-stat-mod ${data.modifier > 0 ? 'positive' : 'negative'}">${data.modifier > 0 ? '+' : ''}${data.modifier}</span>` : ''}
            <span class="valdris-stat-total">${data.total}</span>
        </div>
    `).join(''));
    
    // Update derived stats
    const char = currentCharacter;
    $('.valdris-derived-grid').html(`
        <div class="valdris-derived-stat"><span>⚔️ Phys ATK:</span><span>${char.derived.physicalAttack}</span></div>
        <div class="valdris-derived-stat"><span>🔮 Mag ATK:</span><span>${char.derived.magicAttack}</span></div>
        <div class="valdris-derived-stat"><span>🛡️ Phys DEF:</span><span>${char.derived.physicalDefense}</span></div>
        <div class="valdris-derived-stat"><span>🔰 Mag DEF:</span><span>${char.derived.magicDefense}</span></div>
        <div class="valdris-derived-stat"><span>💨 Speed:</span><span>${char.derived.speed}</span></div>
        <div class="valdris-derived-stat"><span>🎯 Crit:</span><span>${char.derived.critChance}%</span></div>
        <div class="valdris-derived-stat"><span>💥 Crit DMG:</span><span>${char.derived.critDamage}%</span></div>
        <div class="valdris-derived-stat"><span>👻 Evasion:</span><span>${char.derived.evasion}%</span></div>
    `);
}

function updateClassesDisplay() { $('#valdris-classes-list').html(renderClassesList()); }
function updateSkillsDisplay() { $('#valdris-skills-list').html(renderSkillsList()); }
function updateSpellsDisplay() { $('#valdris-spells-list').html(renderSpellsList()); }
function updateTraitsDisplay() { $('#valdris-traits-list').html(renderTraitsList()); }
function updateTitlesDisplay() { $('#valdris-titles-list').html(renderTitlesList()); }
function updateBondsDisplay() { $('#valdris-bonds-list').html(renderBondsList()); }
function updateEquipmentDisplay() { $('#valdris-equipment-grid').html(renderEquipmentSlots()); }
function updateInventoryDisplay() { $('#valdris-inventory-list').html(renderInventoryList()); }
function updateModifiersDisplay() { $('#valdris-modifiers-list').html(renderModifiersList()); }
function updateBuffsDisplay() { $('#valdris-buffs-list').html(renderBuffsList()); }
function updateNPCsPresentDisplay() { $('#valdris-npcs-present').html(renderNPCsPresent()); }
function updateNPCsDisplay() { $('#valdris-npcs-list').html(renderNPCsList()); }
function updateQuestsDisplay() { $('#valdris-quests-list').html(renderQuestsList()); }
function updateTimelineDisplay() { $('#valdris-timeline-list').html(renderTimelineList()); }

// ═══════════════════════════════════════════════════════════════
// ADD MODAL SYSTEM
// ═══════════════════════════════════════════════════════════════

function showAddModal(type) {
    let title = '', fields = '';
    
    switch(type) {
        case 'class':
            title = 'Add Class';
            fields = `
                <div class="valdris-modal-field"><label>Name:</label><input type="text" id="modal-name" class="valdris-input" /></div>
                <div class="valdris-modal-field"><label>Level:</label><input type="number" id="modal-level" class="valdris-input" value="1" min="1" /></div>
                <div class="valdris-modal-field"><label>Type:</label><select id="modal-type" class="valdris-select">${VALDRIS.CLASS_TYPES.map(t => `<option value="${t}">${t}</option>`).join('')}</select></div>
                <div class="valdris-modal-field"><label>Perks (comma-sep):</label><input type="text" id="modal-perks" class="valdris-input" /></div>
            `;
            break;
        case 'skill':
            title = 'Add Skill';
            fields = `
                <div class="valdris-modal-field"><label>Name:</label><input type="text" id="modal-name" class="valdris-input" /></div>
                <div class="valdris-modal-field"><label>Level (1-100):</label><input type="number" id="modal-level" class="valdris-input" value="1" min="1" max="100" /></div>
                <div class="valdris-modal-field"><label>Category:</label><select id="modal-category" class="valdris-select">${VALDRIS.SKILL_CATEGORIES.map(c => `<option value="${c}">${c}</option>`).join('')}</select></div>
            `;
            break;
        case 'spell':
            title = 'Add Spell';
            fields = `
                <div class="valdris-modal-field"><label>Name:</label><input type="text" id="modal-name" class="valdris-input" /></div>
                <div class="valdris-modal-field"><label>School:</label><select id="modal-school" class="valdris-select">${VALDRIS.MAGIC_SCHOOLS.map(s => `<option value="${s}">${s}</option>`).join('')}</select></div>
                <div class="valdris-modal-field"><label>Base MP Cost:</label><input type="number" id="modal-cost" class="valdris-input" value="10" min="0" /></div>
                <div class="valdris-modal-field"><label>Damage:</label><input type="text" id="modal-damage" class="valdris-input" placeholder="e.g. 50-80" /></div>
                <div class="valdris-modal-field"><label>Damage Type:</label><select id="modal-damage-type" class="valdris-select"><option value="">None</option>${VALDRIS.DAMAGE_TYPES.map(d => `<option value="${d}">${d}</option>`).join('')}</select></div>
                <div class="valdris-modal-field"><label>Level:</label><input type="number" id="modal-level" class="valdris-input" value="1" min="1" /></div>
                <div class="valdris-modal-field"><label>Description:</label><textarea id="modal-desc" class="valdris-textarea" rows="2"></textarea></div>
            `;
            break;
        case 'trait':
            title = 'Add Trait';
            fields = `
                <div class="valdris-modal-field"><label>Name:</label><input type="text" id="modal-name" class="valdris-input" /></div>
                <div class="valdris-modal-field"><label>Source:</label><select id="modal-source" class="valdris-select">${VALDRIS.TRAIT_SOURCES.map(s => `<option value="${s}">${s}</option>`).join('')}</select></div>
                <div class="valdris-modal-field"><label>Description:</label><textarea id="modal-desc" class="valdris-textarea" rows="2"></textarea></div>
            `;
            break;
        case 'title':
            title = 'Add Title';
            fields = `
                <div class="valdris-modal-field"><label>Name:</label><input type="text" id="modal-name" class="valdris-input" /></div>
                <div class="valdris-modal-field"><label>Bonuses:</label><input type="text" id="modal-bonuses" class="valdris-input" placeholder="e.g. +10% Fire Damage" /></div>
            `;
            break;
        case 'bond':
            title = 'Add Bond';
            fields = `
                <div class="valdris-modal-field"><label>Name:</label><input type="text" id="modal-name" class="valdris-input" /></div>
                <div class="valdris-modal-field"><label>Level:</label><select id="modal-level" class="valdris-select">${VALDRIS.BOND_LEVELS.map(l => `<option value="${l}">${l}</option>`).join('')}</select></div>
                <div class="valdris-modal-field"><label>Affection (-100 to 100):</label><input type="number" id="modal-affection" class="valdris-input" value="0" min="-100" max="100" /></div>
                <div class="valdris-modal-field"><label>Attraction (0-100):</label><input type="number" id="modal-attraction" class="valdris-input" value="0" min="0" max="100" /></div>
            `;
            break;
        case 'item':
            title = 'Add Item';
            fields = `
                <div class="valdris-modal-field"><label>Name:</label><input type="text" id="modal-name" class="valdris-input" /></div>
                <div class="valdris-modal-field"><label>Type:</label><select id="modal-type" class="valdris-select">${VALDRIS.ITEM_TYPES.map(t => `<option value="${t}">${t}</option>`).join('')}</select></div>
                <div class="valdris-modal-field"><label>Quantity:</label><input type="number" id="modal-qty" class="valdris-input" value="1" min="1" /></div>
                <div class="valdris-modal-field"><label>Description:</label><textarea id="modal-desc" class="valdris-textarea" rows="2"></textarea></div>
            `;
            break;
        case 'buff':
            title = 'Add Status Effect';
            fields = `
                <div class="valdris-modal-field"><label>Name:</label><input type="text" id="modal-name" class="valdris-input" /></div>
                <div class="valdris-modal-field"><label>Type:</label><select id="modal-type" class="valdris-select"><option value="buff">Buff</option><option value="debuff">Debuff</option></select></div>
                <div class="valdris-modal-field"><label>Duration:</label><input type="text" id="modal-duration" class="valdris-input" placeholder="e.g. 3 turns" /></div>
                <div class="valdris-modal-field"><label>Effect:</label><textarea id="modal-effect" class="valdris-textarea" rows="2"></textarea></div>
            `;
            break;
        case 'npc':
            title = 'Add NPC';
            fields = `
                <div class="valdris-modal-field"><label>Name:</label><input type="text" id="modal-name" class="valdris-input" /></div>
                <div class="valdris-modal-field"><label>Race:</label><select id="modal-race" class="valdris-select">${VALDRIS.RACES.map(r => `<option value="${r}">${r}</option>`).join('')}</select></div>
                <div class="valdris-modal-field"><label>Occupation:</label><input type="text" id="modal-occupation" class="valdris-input" /></div>
                <div class="valdris-modal-field"><label>Disposition:</label><select id="modal-disposition" class="valdris-select">${VALDRIS.NPC_DISPOSITIONS.map(d => `<option value="${d}">${d}</option>`).join('')}</select></div>
                <div class="valdris-modal-field"><label>Notes:</label><textarea id="modal-notes" class="valdris-textarea" rows="2"></textarea></div>
            `;
            break;
        case 'quest':
            title = 'Add Quest';
            fields = `
                <div class="valdris-modal-field"><label>Name:</label><input type="text" id="modal-name" class="valdris-input" /></div>
                <div class="valdris-modal-field"><label>Description:</label><textarea id="modal-desc" class="valdris-textarea" rows="2"></textarea></div>
                <div class="valdris-modal-field"><label>Status:</label><select id="modal-status" class="valdris-select">${VALDRIS.QUEST_STATUS.map(s => `<option value="${s}">${s}</option>`).join('')}</select></div>
            `;
            break;
        case 'event':
            title = 'Add Event';
            fields = `
                <div class="valdris-modal-field"><label>Date:</label><input type="text" id="modal-date" class="valdris-input" value="Day ${currentWorld.date.day}, Month ${currentWorld.date.month}, ${currentWorld.date.year} AV" /></div>
                <div class="valdris-modal-field"><label>Event:</label><textarea id="modal-event" class="valdris-textarea" rows="2"></textarea></div>
                <div class="valdris-modal-field"><label>Importance:</label><select id="modal-importance" class="valdris-select"><option value="minor">Minor</option><option value="normal" selected>Normal</option><option value="major">Major</option></select></div>
            `;
            break;
    }
    
    // Create modal
    const modal = $(`
        <div class="valdris-modal" id="valdris-add-modal">
            <div class="valdris-modal-content">
                <div class="valdris-modal-header">
                    <h3>${title}</h3>
                    <button class="valdris-modal-close">✕</button>
                </div>
                <div class="valdris-modal-body">
                    ${fields}
                </div>
                <div class="valdris-modal-footer">
                    <button class="valdris-btn" id="valdris-modal-confirm">Add</button>
                    <button class="valdris-btn secondary" id="valdris-modal-cancel">Cancel</button>
                </div>
            </div>
        </div>
    `);
    
    $('body').append(modal);
    
    // Events
    $('#valdris-modal-cancel, .valdris-modal-close').on('click', () => modal.remove());
    $('#valdris-modal-confirm').on('click', () => {
        confirmAddModal(type);
        modal.remove();
    });
    
    // Focus first input
    modal.find('input:first, textarea:first').focus();
}

function confirmAddModal(type) {
    switch(type) {
        case 'class':
            currentCharacter.classes.push({
                name: $('#modal-name').val() || 'Unknown',
                level: parseInt($('#modal-level').val()) || 1,
                type: $('#modal-type').val() || 'Common',
                perks: $('#modal-perks').val() ? $('#modal-perks').val().split(',').map(p => p.trim()) : []
            });
            updateClassesDisplay();
            break;
        case 'skill':
            currentCharacter.skills.push({
                name: $('#modal-name').val() || 'Unknown',
                level: Math.min(100, Math.max(1, parseInt($('#modal-level').val()) || 1)),
                category: $('#modal-category').val() || 'Other'
            });
            updateSkillsDisplay();
            break;
        case 'spell':
            currentCharacter.spells.push({
                name: $('#modal-name').val() || 'Unknown',
                school: $('#modal-school').val() || 'Other',
                baseCost: parseInt($('#modal-cost').val()) || 10,
                mpCost: parseInt($('#modal-cost').val()) || 10,
                damage: $('#modal-damage').val() || null,
                damageType: $('#modal-damage-type').val() || null,
                level: parseInt($('#modal-level').val()) || 1,
                description: $('#modal-desc').val() || ''
            });
            updateSpellsDisplay();
            break;
        case 'trait':
            currentCharacter.traits.push({
                name: $('#modal-name').val() || 'Unknown',
                source: $('#modal-source').val() || 'Other',
                description: $('#modal-desc').val() || ''
            });
            updateTraitsDisplay();
            break;
        case 'title':
            currentCharacter.titles.push({
                name: $('#modal-name').val() || 'Unknown',
                bonuses: $('#modal-bonuses').val() || '',
                active: false
            });
            updateTitlesDisplay();
            break;
        case 'bond':
            currentCharacter.bonds.push({
                name: $('#modal-name').val() || 'Unknown',
                level: $('#modal-level').val() || 'Stranger',
                affection: parseInt($('#modal-affection').val()) || 0,
                attraction: parseInt($('#modal-attraction').val()) || 0
            });
            updateBondsDisplay();
            break;
        case 'item':
            currentCharacter.inventory.push({
                name: $('#modal-name').val() || 'Unknown',
                type: $('#modal-type').val() || 'Other',
                quantity: parseInt($('#modal-qty').val()) || 1,
                description: $('#modal-desc').val() || ''
            });
            updateInventoryDisplay();
            break;
        case 'buff':
            const isBuff = $('#modal-type').val() === 'buff';
            const effect = {
                name: $('#modal-name').val() || 'Unknown',
                duration: $('#modal-duration').val() || '',
                effect: $('#modal-effect').val() || ''
            };
            if (isBuff) currentCharacter.buffs.push(effect);
            else currentCharacter.debuffs.push(effect);
            updateBuffsDisplay();
            break;
        case 'npc':
            currentWorld.npcs.push({
                name: $('#modal-name').val() || 'Unknown',
                race: $('#modal-race').val() || 'Human',
                occupation: $('#modal-occupation').val() || '',
                disposition: $('#modal-disposition').val() || 'Neutral',
                notes: $('#modal-notes').val() || ''
            });
            updateNPCsDisplay();
            break;
        case 'quest':
            currentWorld.quests.push({
                name: $('#modal-name').val() || 'Unknown',
                description: $('#modal-desc').val() || '',
                status: $('#modal-status').val() || 'active',
                objectives: []
            });
            updateQuestsDisplay();
            break;
        case 'event':
            currentWorld.timeline.push({
                date: $('#modal-date').val() || '',
                event: $('#modal-event').val() || '',
                importance: $('#modal-importance').val() || 'normal'
            });
            updateTimelineDisplay();
            break;
    }
    debouncedSave();
    toastr.success('Added!');
}

// ═══════════════════════════════════════════════════════════════
// AUTO-UPDATE SYSTEM
// ═══════════════════════════════════════════════════════════════

const TRACKER_PATTERNS = [
    /\[VALDRIS_TRACKER\]([\s\S]*?)\[\/VALDRIS_TRACKER\]/i,
    /\[TRACKER\]([\s\S]*?)\[\/TRACKER\]/i,
    /\[VALDRIS\]([\s\S]*?)\[\/VALDRIS\]/i,
    /```tracker([\s\S]*?)```/i
];

function setupAutoUpdate() {
    // Hook into message received
    eventSource.on(event_types.MESSAGE_RECEIVED, onMessageReceived);
    // Hook into message rendered to hide tracker blocks
    eventSource.on(event_types.MESSAGE_RENDERED, onMessageRendered);
    // Hook into prompt ready to inject context
    eventSource.on(event_types.CHAT_COMPLETION_PROMPT_READY, onPromptReady);
    
    console.log('[Valdris Companion] Auto-update hooks registered');
    console.log('[Valdris] Event types available:', event_types);
    console.log('[Valdris] MESSAGE_RECEIVED event type:', event_types.MESSAGE_RECEIVED);
}

function onPromptReady(data) {
    const settings = getSettings();
    if (!settings.enabled || !settings.autoInject) return;
    
    const injection = generateContextInjection();
    if (data && data.chat) {
        data.chat.unshift({ role: 'system', content: injection });
    }
}

function generateContextInjection() {
    const char = currentCharacter;
    const world = currentWorld;
    
    let ctx = `[VALDRIS RPG - CHARACTER STATE]
Name: ${char.name} | Race: ${char.race} | Level: ${char.level}
HP: ${char.hp.current}/${char.hp.max} | MP: ${char.mp.current}/${char.mp.max} | SP: ${char.sp.current}/${char.sp.max}
Stats: STR:${char.stats.STR.total} DEX:${char.stats.DEX.total} CON:${char.stats.CON.total} INT:${char.stats.INT.total} WIS:${char.stats.WIS.total} CHA:${char.stats.CHA.total} LUK:${char.stats.LUK.total}
Gold: ${char.gold}`;

    if (char.classes.length) {
        ctx += `\nClasses: ${char.classes.map(c => `${c.name} Lv.${c.level} (${c.type})`).join(', ')}`;
    }
    if (char.skills.length) {
        const topSkills = [...char.skills].sort((a,b) => b.level - a.level).slice(0, 10);
        ctx += `\nTop Skills: ${topSkills.map(s => `${s.name}:${s.level}`).join(', ')}`;
    }
    if (char.spells.length) {
        ctx += `\nSpells: ${char.spells.map(s => `${s.name}(${calculateSpellCost(s)}MP)`).join(', ')}`;
    }
    if (char.titles.filter(t => t.active).length) {
        ctx += `\nActive Title: ${char.titles.find(t => t.active)?.name || 'None'}`;
    }
    if (char.buffs.length || char.debuffs.length) {
        ctx += `\nStatus: ${[...char.buffs.map(b => b.name), ...char.debuffs.map(d => d.name)].join(', ')}`;
    }
    
    ctx += `\n\nLocation: ${world.location.name}${world.location.nation ? ` (${world.location.nation})` : ''}`;
    ctx += `\nDate: Day ${world.date.day}, Month ${world.date.month}, Year ${world.date.year} AV | Time: ${world.time} | Weather: ${world.weather}`;
    
    if (world.npcsPresent.length) {
        ctx += `\nNPCs Present: ${world.npcsPresent.map(n => n.name || n).join(', ')}`;
    }
    if (world.quests.filter(q => q.status === 'active').length) {
        ctx += `\nActive Quests: ${world.quests.filter(q => q.status === 'active').map(q => q.name).join(', ')}`;
    }
    
    ctx += `\n[/VALDRIS RPG]

[TRACKER FORMAT - Output at END of response when state changes]
[VALDRIS_TRACKER]
NAME: character name
RACE: race
LEVEL: number
HP: current/max
MP: current/max
SP: current/max
STATS: STR:x DEX:x CON:x INT:x WIS:x CHA:x LUK:x
GOLD: amount (or +/-change)
XP: +amount
CLASS: name | level | type
SKILL: name | level | category
SKILL_UP: skillname | +amount
SPELL: name | school | baseCost | damage | damageType | level
TRAIT: name | source | description
TITLE: name | bonuses
BOND: name | level | affection | attraction
ITEM_ADD: name | type | quantity
ITEM_REMOVE: name | quantity
BUFF_ADD: name | duration | effect
BUFF_REMOVE: name
DEBUFF_ADD: name | duration | effect
DEBUFF_REMOVE: name
LOCATION: place | region | nation
TIME: timeOfDay
WEATHER: weather
DATE: day/month/year
NPC_PRESENT: name | race | disposition (NPCs in current scene)
NPC_LEAVE: name
NPC_ADD: name | race | occupation | disposition | notes
QUEST: name | status | description
QUEST_UPDATE: name | newStatus
EVENT: importance | description
[/VALDRIS_TRACKER]
Only include changed values. Keep at END of response.`;
    
    return ctx;
}

function onMessageReceived(messageId) {
    console.log('[Valdris] === MESSAGE RECEIVED ===', messageId);
    
    const settings = getSettings();
    console.log('[Valdris] Settings:', { enabled: settings.enabled, autoUpdate: settings.autoUpdate });
    
    if (!settings.enabled || !settings.autoUpdate) {
        console.log('[Valdris] Auto-update disabled, skipping');
        return;
    }
    
    const context = getContext();
    if (!context.chat || !context.chat.length) {
        console.log('[Valdris] No chat context');
        return;
    }
    
    const msg = context.chat[context.chat.length - 1];
    if (!msg || !msg.mes || msg.is_user) {
        console.log('[Valdris] No valid AI message found');
        return;
    }
    
    console.log('[Valdris] Processing message:', msg.mes.substring(0, 200) + '...');
    
    const trackerData = parseTrackerBlock(msg.mes);
    console.log('[Valdris] Parsed tracker data:', trackerData);
    
    if (trackerData && trackerData.changes.length) {
        console.log('[Valdris] Found tracker updates:', trackerData.changes);
        applyTrackerUpdates(trackerData);
        updateAllDisplays();
        debouncedSave();
        
        if (trackerData.changes.length) {
            toastr.info(`Tracker: ${trackerData.changes.slice(0, 5).join(', ')}${trackerData.changes.length > 5 ? '...' : ''}`);
        }
    } else {
        console.log('[Valdris] No tracker data found or no changes');
    }
}

function onMessageRendered(messageId) {
    const settings = getSettings();
    if (!settings.hideTrackerBlocks) return;
    
    setTimeout(() => {
        const el = $(`.mes[mesid="${messageId}"] .mes_text`);
        if (el.length) {
            let html = el.html();
            if (html) {
                for (const pattern of TRACKER_PATTERNS) {
                    html = html.replace(pattern, '');
                }
                el.html(html.trim());
            }
        }
    }, 100);
}

function parseTrackerBlock(message) {
    let content = null;
    for (const pattern of TRACKER_PATTERNS) {
        const match = message.match(pattern);
        if (match) {
            content = match[1];
            console.log('[Valdris] Found tracker block!');
            break;
        }
    }
    if (!content) {
        console.log('[Valdris] No tracker block found in message');
        return null;
    }
    
    console.log('[Valdris] Parsing tracker content:', content);
    
    const result = { changes: [] };
    const lines = content.split('\n').map(l => l.trim()).filter(l => l);
    
    for (const line of lines) {
        const colonIdx = line.indexOf(':');
        if (colonIdx === -1) continue;
        
        const key = line.substring(0, colonIdx).trim().toUpperCase();
        const val = line.substring(colonIdx + 1).trim();
        if (!val) continue;
        
        console.log('[Valdris] Parsing line - Key:', key, 'Value:', val);
        
        const parts = val.split('|').map(p => p.trim());
        
        switch(key) {
            case 'NAME': result.name = val; result.changes.push('Name'); console.log('[Valdris] Parsed NAME:', val); break;
            case 'RACE': result.race = val; result.changes.push('Race'); console.log('[Valdris] Parsed RACE:', val); break;
            case 'AGE': result.age = parseInt(val) || 25; result.changes.push('Age'); console.log('[Valdris] Parsed AGE:', result.age); break;
            case 'GENDER': result.gender = val; result.changes.push('Gender'); console.log('[Valdris] Parsed GENDER:', val); break;
            case 'LEVEL': result.level = parseInt(val) || 1; result.changes.push('Level'); break;
            case 'HP': { const m = val.match(/(\d+)\s*\/\s*(\d+)/); if (m) { result.hp = { current: +m[1], max: +m[2] }; result.changes.push('HP'); } break; }
            case 'MP': { const m = val.match(/(\d+)\s*\/\s*(\d+)/); if (m) { result.mp = { current: +m[1], max: +m[2] }; result.changes.push('MP'); } break; }
            case 'SP': { const m = val.match(/(\d+)\s*\/\s*(\d+)/); if (m) { result.sp = { current: +m[1], max: +m[2] }; result.changes.push('SP'); } break; }
            case 'STATS': {
                result.stats = {};
                const matches = val.matchAll(/([A-Z]{3})\s*[:\s]\s*(\d+)/gi);
                for (const m of matches) result.stats[m[1].toUpperCase()] = parseInt(m[2]);
                if (Object.keys(result.stats).length) result.changes.push('Stats');
                break;
            }
            case 'GOLD': {
                if (val.match(/^[+-]/)) result.goldChange = parseInt(val.replace(/\s/g, ''));
                else result.goldSet = parseInt(val) || 0;
                result.changes.push('Gold');
                break;
            }
            case 'XP': {
                const m = val.match(/\+?\s*(\d+)/);
                if (m) { result.xpGain = +m[1]; result.changes.push('XP'); }
                break;
            }
            case 'CLASS': {
                if (!result.classes) result.classes = [];
                result.classes.push({ name: parts[0], level: parseInt(parts[1]) || 1, type: parts[2] || 'Common' });
                result.changes.push('Class');
                break;
            }
            case 'SKILL': {
                if (!result.skills) result.skills = [];
                result.skills.push({ name: parts[0], level: parseInt(parts[1]) || 1, category: parts[2] || 'Other' });
                result.changes.push('Skill');
                break;
            }
            case 'SKILL_UP': {
                if (!result.skillUps) result.skillUps = [];
                result.skillUps.push({ name: parts[0], amount: parseInt(parts[1]?.replace('+', '')) || 1 });
                result.changes.push(parts[0] + '↑');
                break;
            }
            case 'SPELL': {
                if (!result.spells) result.spells = [];
                const nameMatch = parts[0].match(/^(.+?)\s*(?:Lv\.?)(\d+)$/i);
                result.spells.push({
                    name: nameMatch ? nameMatch[1].trim() : parts[0],
                    school: parts[1] || 'Other',
                    baseCost: parseInt(parts[2]) || 10,
                    mpCost: parseInt(parts[2]) || 10,
                    damage: parts[3] || null,
                    damageType: parts[4] || null,
                    level: nameMatch ? +nameMatch[2] : (parseInt(parts[5]) || 1)
                });
                result.changes.push('Spell');
                break;
            }
            case 'TRAIT': {
                if (!result.traits) result.traits = [];
                result.traits.push({ name: parts[0], source: parts[1] || 'Other', description: parts[2] || '' });
                result.changes.push('Trait');
                break;
            }
            case 'TITLE': case 'TITLES': {
                if (!result.titles) result.titles = [];
                const titleMatches = val.match(/\[([^\]]+)\]/g);
                if (titleMatches) {
                    for (const tm of titleMatches) result.titles.push({ name: tm.replace(/[\[\]]/g, '').trim(), active: false });
                } else {
                    result.titles.push({ name: parts[0], bonuses: parts[1] || '', active: false });
                }
                result.changes.push('Title');
                break;
            }
            case 'BOND': case 'BOND_UPDATE': {
                if (!result.bonds) result.bonds = [];
                result.bonds.push({
                    name: parts[0],
                    level: VALDRIS.BOND_LEVELS.find(l => parts[1]?.toLowerCase().includes(l.toLowerCase())) || parts[1],
                    affection: parseInt(parts[2]) || 0,
                    attraction: parseInt(parts[3]) || 0
                });
                result.changes.push('Bond');
                break;
            }
            case 'ITEM_ADD': case 'ITEM': {
                if (!result.itemsAdd) result.itemsAdd = [];
                result.itemsAdd.push({ name: parts[0], type: parts[1] || 'Other', quantity: parseInt(parts[2]) || 1 });
                result.changes.push('+' + parts[0]);
                break;
            }
            case 'ITEM_REMOVE': {
                if (!result.itemsRemove) result.itemsRemove = [];
                result.itemsRemove.push({ name: parts[0], quantity: parseInt(parts[1]) || 1 });
                result.changes.push('-' + parts[0]);
                break;
            }
            case 'BUFF_ADD': case 'BUFF': {
                if (!result.buffsAdd) result.buffsAdd = [];
                result.buffsAdd.push({ name: parts[0], duration: parts[1] || '', effect: parts[2] || '' });
                result.changes.push('Buff+');
                break;
            }
            case 'BUFF_REMOVE': {
                if (!result.buffsRemove) result.buffsRemove = [];
                result.buffsRemove.push(val);
                result.changes.push('Buff-');
                break;
            }
            case 'DEBUFF_ADD': case 'DEBUFF': {
                if (!result.debuffsAdd) result.debuffsAdd = [];
                result.debuffsAdd.push({ name: parts[0], duration: parts[1] || '', effect: parts[2] || '' });
                result.changes.push('Debuff+');
                break;
            }
            case 'DEBUFF_REMOVE': {
                if (!result.debuffsRemove) result.debuffsRemove = [];
                result.debuffsRemove.push(val);
                result.changes.push('Debuff-');
                break;
            }
            case 'LOCATION': {
                result.location = { name: parts[0], region: parts[1] || '', nation: parts[2] || '' };
                result.changes.push('Location');
                break;
            }
            case 'TIME': result.time = val; result.changes.push('Time'); break;
            case 'WEATHER': result.weather = val; result.changes.push('Weather'); break;
            case 'DATE': {
                const dateMatch = val.match(/Day\s*(\d+).*?Month\s*(\d+).*?Year\s*(\d+)/i) || val.match(/(\d+)\s*[\/,]\s*(\d+)\s*[\/,]\s*(\d+)/);
                if (dateMatch) {
                    result.date = { day: +dateMatch[1], month: +dateMatch[2], year: +dateMatch[3] };
                    result.changes.push('Date');
                }
                break;
            }
            case 'NPC_PRESENT': case 'NPC_ADD_PRESENT': {
                if (!result.npcsPresent) result.npcsPresent = [];
                result.npcsPresent.push({ name: parts[0], race: parts[1] || 'Human', disposition: parts[2] || 'Neutral' });
                result.changes.push('NPC');
                break;
            }
            case 'NPC_LEAVE': {
                if (!result.npcsLeave) result.npcsLeave = [];
                result.npcsLeave.push(val);
                result.changes.push('NPC left');
                break;
            }
            case 'NPC_ADD': case 'NPC': {
                if (!result.npcsAdd) result.npcsAdd = [];
                result.npcsAdd.push({ name: parts[0], race: parts[1] || 'Human', occupation: parts[2] || '', disposition: parts[3] || 'Neutral', notes: parts[4] || '' });
                result.changes.push('NPC+');
                break;
            }
            case 'QUEST': case 'QUEST_ADD': {
                if (!result.quests) result.quests = [];
                const qMatch = parts[0].match(/^\[?(.+?)\s*\(([^:]+):\s*(.+)\)\]?$/);
                if (qMatch) result.quests.push({ name: qMatch[1].trim(), status: qMatch[2].toLowerCase(), description: qMatch[3] });
                else result.quests.push({ name: parts[0].replace(/[\[\]]/g, ''), status: parts[1] || 'active', description: parts[2] || '' });
                result.changes.push('Quest');
                break;
            }
            case 'QUEST_UPDATE': {
                if (!result.questUpdates) result.questUpdates = [];
                result.questUpdates.push({ name: parts[0], status: parts[1] || 'active' });
                result.changes.push('Quest');
                break;
            }
            case 'EVENT': {
                if (!result.events) result.events = [];
                result.events.push({ importance: parts[0] || 'normal', event: parts[1] || val });
                break;
            }
        }
    }
    
    return result.changes.length ? result : null;
}

function applyTrackerUpdates(t) {
    const char = currentCharacter;
    const world = currentWorld;
    
    console.log('[Valdris] Applying tracker updates:', t);
    
    // If NAME is present, this is a full sync - clear arrays first!
    if (t.name) {
        console.log('[Valdris] Full sync detected - clearing arrays');
        char.classes = [];
        char.skills = [];
        char.spells = [];
        char.traits = [];
        char.titles = [];
        char.bonds = [];
        char.inventory = [];
        char.buffs = [];
        char.debuffs = [];
        world.npcsPresent = [];
        world.quests = [];
    }
    
    // Character updates - BASIC INFO
    if (t.name) { char.name = t.name; console.log('[Valdris] Set name:', t.name); }
    if (t.race) { 
        // Try to match to a known race, or use as-is
        const matchedRace = VALDRIS.RACES.find(r => t.race.toLowerCase().includes(r.toLowerCase())) || t.race;
        char.race = matchedRace;
        console.log('[Valdris] Set race:', matchedRace, '(from:', t.race, ')');
    }
    if (t.age) { char.age = t.age; console.log('[Valdris] Set age:', t.age); }
    if (t.gender) { char.gender = t.gender; console.log('[Valdris] Set gender:', t.gender); }
    if (t.level) { char.level = t.level; console.log('[Valdris] Set level:', t.level); }
    if (t.hp) { char.hp.current = t.hp.current; char.hp.max = t.hp.max; }
    if (t.mp) { char.mp.current = t.mp.current; char.mp.max = t.mp.max; }
    if (t.sp) { char.sp.current = t.sp.current; char.sp.max = t.sp.max; }
    if (t.stats) {
        for (const stat in t.stats) {
            if (char.stats[stat]) char.stats[stat].base = t.stats[stat];
        }
        recalculateStats();
    }
    if (t.goldSet !== undefined) char.gold = t.goldSet;
    if (t.goldChange) char.gold = Math.max(0, char.gold + t.goldChange);
    if (t.xpGain) {
        char.experience += t.xpGain;
        while (char.experience >= char.level * 100) {
            char.experience -= char.level * 100;
            char.level++;
            toastr.success(`LEVEL UP! Now level ${char.level}!`);
        }
    }
    
    // Arrays
    if (t.classes?.length) char.classes = t.classes;
    if (t.skills) t.skills.forEach(sk => {
        const existing = char.skills.find(s => s.name.toLowerCase() === sk.name.toLowerCase());
        if (existing) { existing.level = sk.level; existing.category = sk.category; }
        else char.skills.push(sk);
    });
    if (t.skillUps) t.skillUps.forEach(u => {
        const sk = char.skills.find(s => s.name.toLowerCase() === u.name.toLowerCase());
        if (sk) sk.level = Math.min(100, sk.level + u.amount);
    });
    if (t.spells) t.spells.forEach(sp => {
        if (!char.spells.find(s => s.name.toLowerCase() === sp.name.toLowerCase())) char.spells.push(sp);
    });
    if (t.traits) t.traits.forEach(tr => {
        if (!char.traits.find(t => t.name.toLowerCase() === tr.name.toLowerCase())) char.traits.push(tr);
    });
    if (t.titles) t.titles.forEach(ti => {
        if (!char.titles.find(t => t.name.toLowerCase() === ti.name.toLowerCase())) char.titles.push(ti);
    });
    if (t.bonds) t.bonds.forEach(b => {
        const existing = char.bonds.find(x => x.name.toLowerCase() === b.name.toLowerCase());
        if (existing) { if (b.level) existing.level = b.level; if (b.affection) existing.affection = b.affection; if (b.attraction) existing.attraction = b.attraction; }
        else char.bonds.push(b);
    });
    if (t.itemsAdd) t.itemsAdd.forEach(i => {
        const existing = char.inventory.find(x => x.name.toLowerCase() === i.name.toLowerCase());
        if (existing) existing.quantity += i.quantity;
        else char.inventory.push(i);
    });
    if (t.itemsRemove) t.itemsRemove.forEach(i => {
        const existing = char.inventory.find(x => x.name.toLowerCase() === i.name.toLowerCase());
        if (existing) { existing.quantity -= i.quantity; if (existing.quantity <= 0) char.inventory = char.inventory.filter(x => x.name.toLowerCase() !== i.name.toLowerCase()); }
    });
    if (t.buffsAdd) t.buffsAdd.forEach(b => { if (!char.buffs.find(x => x.name.toLowerCase() === b.name.toLowerCase())) char.buffs.push(b); });
    if (t.buffsRemove) t.buffsRemove.forEach(n => { char.buffs = char.buffs.filter(b => b.name.toLowerCase() !== n.toLowerCase()); });
    if (t.debuffsAdd) t.debuffsAdd.forEach(d => { if (!char.debuffs.find(x => x.name.toLowerCase() === d.name.toLowerCase())) char.debuffs.push(d); });
    if (t.debuffsRemove) t.debuffsRemove.forEach(n => { char.debuffs = char.debuffs.filter(d => d.name.toLowerCase() !== n.toLowerCase()); });
    
    // World updates
    if (t.location) Object.assign(world.location, t.location);
    if (t.time) world.time = t.time;
    if (t.weather) world.weather = t.weather;
    if (t.date) Object.assign(world.date, t.date);
    if (t.npcsPresent) t.npcsPresent.forEach(n => {
        if (!world.npcsPresent.find(x => (x.name || x).toLowerCase() === n.name.toLowerCase())) world.npcsPresent.push(n);
    });
    if (t.npcsLeave) t.npcsLeave.forEach(n => {
        world.npcsPresent = world.npcsPresent.filter(x => (x.name || x).toLowerCase() !== n.toLowerCase());
    });
    if (t.npcsAdd) t.npcsAdd.forEach(n => {
        if (!world.npcs.find(x => x.name.toLowerCase() === n.name.toLowerCase())) world.npcs.push(n);
    });
    if (t.quests) t.quests.forEach(q => {
        const existing = world.quests.find(x => x.name.toLowerCase() === q.name.toLowerCase());
        if (existing) { existing.status = q.status; if (q.description) existing.description = q.description; }
        else world.quests.push({ ...q, objectives: [] });
    });
    if (t.questUpdates) t.questUpdates.forEach(u => {
        const q = world.quests.find(x => x.name.toLowerCase() === u.name.toLowerCase());
        if (q) q.status = u.status;
    });
    if (t.events) t.events.forEach(e => {
        world.timeline.push({ date: `Day ${world.date.day}, Month ${world.date.month}, ${world.date.year} AV`, event: e.event, importance: e.importance });
    });
    
    // ═══════════════════════════════════════════════════════════════
    // BROADCAST CHANGES TO OTHER EXTENSIONS
    // ═══════════════════════════════════════════════════════════════
    console.log('[Valdris] Broadcasting updates to other extensions...');
    
    // Broadcast via custom events
    const changeEvent = new CustomEvent('valdris-data-changed', {
        detail: {
            changes: t.changes,
            character: currentCharacter,
            world: currentWorld,
            timestamp: Date.now()
        }
    });
    document.dispatchEvent(changeEvent);
    
    // Specific events for specific changes
    if (t.spells || t.changes.includes('Spell')) {
        document.dispatchEvent(new CustomEvent('valdris-spells-changed', {
            detail: { spells: currentCharacter.spells }
        }));
        console.log('[Valdris] Broadcasted spell changes');
    }
    
    if (t.quests || t.questUpdates || t.changes.includes('Quest')) {
        document.dispatchEvent(new CustomEvent('valdris-quests-changed', {
            detail: { quests: currentWorld.quests }
        }));
        console.log('[Valdris] Broadcasted quest changes');
    }
    
    if (t.bonds || t.changes.includes('Bond')) {
        document.dispatchEvent(new CustomEvent('valdris-bonds-changed', {
            detail: { bonds: currentCharacter.bonds }
        }));
        console.log('[Valdris] Broadcasted bond changes');
    }
    
    if (t.npcsAdd || t.npcsPresent || t.changes.includes('NPC') || t.changes.includes('NPC+')) {
        document.dispatchEvent(new CustomEvent('valdris-npcs-changed', {
            detail: { npcs: currentWorld.npcs, npcsPresent: currentWorld.npcsPresent }
        }));
        console.log('[Valdris] Broadcasted NPC changes');
    }
    
    if (t.weather || t.time || t.changes.includes('Weather') || t.changes.includes('Time')) {
        document.dispatchEvent(new CustomEvent('valdris-atmosphere-changed', {
            detail: { weather: currentWorld.weather, time: currentWorld.time }
        }));
        console.log('[Valdris] Broadcasted atmosphere changes');
    }
    
    if (t.hp || t.mp || t.changes.includes('HP') || t.changes.includes('MP')) {
        document.dispatchEvent(new CustomEvent('valdris-resources-changed', {
            detail: { hp: currentCharacter.hp, mp: currentCharacter.mp, sp: currentCharacter.sp }
        }));
        console.log('[Valdris] Broadcasted resource changes');
    }
}

async function requestTrackerUpdate() {
    toastr.info('Requesting full tracker sync...');
    
    try {
        // Just inject a message to the chat asking for tracker output
        const syncMessage = `[OOC: Output ONLY a [VALDRIS_TRACKER] block with my complete current character state. Include ALL of the following on separate lines:
NAME: (my character name)
RACE: (my race)
AGE: (my age)
GENDER: (my gender)
LEVEL: (my level)
HP: (current)/(max)
MP: (current)/(max)
SP: (current)/(max)
STATS: STR:(val) DEX:(val) CON:(val) INT:(val) WIS:(val) CHA:(val) LUK:(val)
GOLD: (amount)
Then one CLASS: line per class, one SKILL: line per skill, one SPELL: line per spell, one TRAIT: line per trait, one TITLE: line per title, one BOND: line per relationship, LOCATION:, DATE:, TIME:, WEATHER:, one NPC_PRESENT: per NPC in scene, one QUEST: per active quest.
End with [/VALDRIS_TRACKER]. Output NOTHING else, just the tracker block.]`;
        
        const textarea = document.querySelector('#send_textarea');
        if (textarea) {
            textarea.value = syncMessage;
            const sendBtn = document.querySelector('#send_but');
            if (sendBtn) {
                sendBtn.click();
                toastr.success('Sync request sent! Wait for response...');
            }
        } else {
            toastr.error('Could not find chat input!');
        }
    } catch (err) {
        console.error('[Valdris] Sync error:', err);
        toastr.error('Sync failed: ' + err.message);
    }
}

// ═══════════════════════════════════════════════════════════════
// DATA LOADING & INITIALIZATION
// ═══════════════════════════════════════════════════════════════

function loadData() {
    const settings = getSettings();
    currentCharacter = settings.characterData ? {...defaultCharacter, ...settings.characterData} : JSON.parse(JSON.stringify(defaultCharacter));
    currentWorld = settings.worldData ? {...defaultWorld, ...settings.worldData} : JSON.parse(JSON.stringify(defaultWorld));
    
    // Ensure nested objects exist
    if (!currentCharacter.stats) currentCharacter.stats = {...defaultCharacter.stats};
    if (!currentCharacter.derived) currentCharacter.derived = {...defaultCharacter.derived};
    if (!currentCharacter.modifiers) currentCharacter.modifiers = {...defaultCharacter.modifiers};
    if (!currentCharacter.hp) currentCharacter.hp = {...defaultCharacter.hp};
    if (!currentCharacter.mp) currentCharacter.mp = {...defaultCharacter.mp};
    if (!currentCharacter.sp) currentCharacter.sp = {...defaultCharacter.sp};
    if (!currentCharacter.equipment) currentCharacter.equipment = {...defaultCharacter.equipment};
    if (!currentWorld.location) currentWorld.location = {...defaultWorld.location};
    if (!currentWorld.date) currentWorld.date = {...defaultWorld.date};
    
    // Ensure arrays exist
    currentCharacter.classes = currentCharacter.classes || [];
    currentCharacter.skills = currentCharacter.skills || [];
    currentCharacter.spells = currentCharacter.spells || [];
    currentCharacter.traits = currentCharacter.traits || [];
    currentCharacter.titles = currentCharacter.titles || [];
    currentCharacter.bonds = currentCharacter.bonds || [];
    currentCharacter.inventory = currentCharacter.inventory || [];
    currentCharacter.buffs = currentCharacter.buffs || [];
    currentCharacter.debuffs = currentCharacter.debuffs || [];
    currentWorld.npcsPresent = currentWorld.npcsPresent || [];
    currentWorld.npcs = currentWorld.npcs || [];
    currentWorld.quests = currentWorld.quests || [];
    currentWorld.timeline = currentWorld.timeline || [];
    
    recalculateStats();
}

// ═══════════════════════════════════════════════════════════════
// EXTENSION INITIALIZATION
// ═══════════════════════════════════════════════════════════════

jQuery(async () => {
    console.log('[Valdris Companion] Initializing...');
    
    // Initialize settings
    if (!extension_settings[extensionName]) {
        extension_settings[extensionName] = JSON.parse(JSON.stringify(defaultSettings));
    }
    
    // Create the main panel
    createMainPanel();
    
    // Setup auto-update hooks
    setupAutoUpdate();
    
    // Add settings to extension panel (minimal, just enable/disable)
    const settingsHtml = `
        <div class="valdris-extension-settings">
            <div class="inline-drawer">
                <div class="inline-drawer-toggle inline-drawer-header">
                    <b>⚔️ Valdris Companion</b>
                    <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
                </div>
                <div class="inline-drawer-content">
                    <div class="valdris-ext-setting">
                        <label><input type="checkbox" id="valdris-ext-enabled" ${getSettings().enabled ? 'checked' : ''} /> Enable Valdris Companion</label>
                    </div>
                    <div class="valdris-ext-setting">
                        <label><input type="checkbox" id="valdris-ext-autoupdate" ${getSettings().autoUpdate ? 'checked' : ''} /> Auto-parse AI responses</label>
                    </div>
                    <div class="valdris-ext-setting">
                        <label><input type="checkbox" id="valdris-ext-autoinject" ${getSettings().autoInject ? 'checked' : ''} /> Inject state into prompts</label>
                    </div>
                    <div class="valdris-ext-setting">
                        <label><input type="checkbox" id="valdris-ext-hideblocks" ${getSettings().hideTrackerBlocks ? 'checked' : ''} /> Hide tracker blocks in chat</label>
                    </div>
                    <div class="valdris-ext-setting">
                        <label>Panel Position:</label>
                        <select id="valdris-ext-position">
                            <option value="left" ${getSettings().panelPosition === 'left' ? 'selected' : ''}>Left</option>
                            <option value="right" ${getSettings().panelPosition === 'right' ? 'selected' : ''}>Right</option>
                        </select>
                    </div>
                    <button class="menu_button" id="valdris-ext-toggle-panel">Toggle Panel</button>
                </div>
            </div>
        </div>
    `;
    
    $('#extensions_settings2').append(settingsHtml);
    
    // Extension settings events
    $('#valdris-ext-enabled').on('change', function() {
        getSettings().enabled = $(this).is(':checked');
        saveSettingsDebounced();
    });
    $('#valdris-ext-autoupdate').on('change', function() {
        getSettings().autoUpdate = $(this).is(':checked');
        saveSettingsDebounced();
    });
    $('#valdris-ext-autoinject').on('change', function() {
        getSettings().autoInject = $(this).is(':checked');
        saveSettingsDebounced();
    });
    $('#valdris-ext-hideblocks').on('change', function() {
        getSettings().hideTrackerBlocks = $(this).is(':checked');
        saveSettingsDebounced();
    });
    $('#valdris-ext-position').on('change', function() {
        getSettings().panelPosition = $(this).val();
        $('#valdris-companion-panel').removeClass('left right').addClass($(this).val());
        saveSettingsDebounced();
    });
    $('#valdris-ext-toggle-panel').on('click', function() {
        $('#valdris-companion-panel').toggleClass('hidden');
    });
    
    console.log('[Valdris Companion] Loaded successfully!');
});

// Export for other extensions
window.valdrisCompanion = {
    getCharacter: () => currentCharacter,
    getWorld: () => currentWorld,
    updateDisplays: updateAllDisplays,
    applyUpdates: applyTrackerUpdates,
    recalculateStats: recalculateStats
};
