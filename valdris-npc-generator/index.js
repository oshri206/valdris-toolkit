/**
 * VALDRIS NPC GENERATOR v1.0
 * Generate random NPCs for your adventures! 🎭
 */

import { saveSettingsDebounced, eventSource, event_types } from '../../../../script.js';
import { extension_settings, getContext } from '../../../extensions.js';

const extensionName = 'valdris-npc-generator';

const defaultSettings = {
    enabled: true,
    savedNPCs: [],
    lastGenerated: null
};

// Valdris Races
const RACES = [
    { name: 'Human (Valdran)', weight: 25, traits: ['Ambitious', 'Adaptable', 'Bureaucratic'] },
    { name: 'Human (Earther)', weight: 2, traits: ['Confused', 'Determined', 'Resourceful'] },
    { name: 'Elf (Sylvan)', weight: 10, traits: ['Patient', 'Magical', 'Isolationist'] },
    { name: 'Elf (High)', weight: 5, traits: ['Proud', 'Scholarly', 'Condescending'] },
    { name: 'Dwarf', weight: 12, traits: ['Stubborn', 'Loyal', 'Craftsman'] },
    { name: 'Orc', weight: 10, traits: ['Honorable', 'Strength-focused', 'Direct'] },
    { name: 'Half-Orc', weight: 6, traits: ['Tough', 'Outsider', 'Proving-themselves'] },
    { name: 'Half-Elf', weight: 8, traits: ['Charismatic', 'Between-worlds', 'Diplomatic'] },
    { name: 'Beastkin (Wolf)', weight: 4, traits: ['Pack-minded', 'Protective', 'Fierce'] },
    { name: 'Beastkin (Cat)', weight: 4, traits: ['Independent', 'Curious', 'Agile'] },
    { name: 'Beastkin (Fox)', weight: 3, traits: ['Cunning', 'Charming', 'Trickster'] },
    { name: 'Tiefling', weight: 4, traits: ['Mistrusted', 'Resilient', 'Charismatic'] },
    { name: 'Dragonborn', weight: 3, traits: ['Honorable', 'Proud', 'Elemental'] },
    { name: 'Gnome', weight: 4, traits: ['Inventive', 'Curious', 'Excitable'] }
];

// Occupations by category
const OCCUPATIONS = {
    'Combat': ['Mercenary', 'Guard', 'Soldier', 'Bounty Hunter', 'Gladiator', 'Knight', 'Assassin'],
    'Magic': ['Mage', 'Healer', 'Enchanter', 'Alchemist', 'Witch', 'Seer', 'Necromancer'],
    'Trade': ['Merchant', 'Blacksmith', 'Jeweler', 'Tailor', 'Baker', 'Innkeeper', 'Farmer'],
    'Criminal': ['Thief', 'Smuggler', 'Fence', 'Pickpocket', 'Con Artist', 'Gang Member'],
    'Noble': ['Minor Noble', 'Diplomat', 'Advisor', 'Heir', 'Fallen Noble', 'Knight'],
    'Service': ['Servant', 'Bartender', 'Cook', 'Messenger', 'Stablehand', 'Entertainer'],
    'Scholar': ['Scholar', 'Librarian', 'Scribe', 'Researcher', 'Historian', 'Teacher'],
    'Religious': ['Priest', 'Monk', 'Paladin', 'Cultist', 'Temple Guard', 'Pilgrim'],
    'Adventure': ['Adventurer', 'Treasure Hunter', 'Explorer', 'Dungeon Delver', 'Monster Hunter']
};

// Personality traits
const PERSONALITIES = {
    positive: ['Friendly', 'Generous', 'Brave', 'Honest', 'Loyal', 'Kind', 'Cheerful', 'Helpful', 'Patient', 'Wise'],
    negative: ['Greedy', 'Cowardly', 'Deceitful', 'Cruel', 'Arrogant', 'Paranoid', 'Jealous', 'Lazy', 'Hot-tempered', 'Rude'],
    neutral: ['Cautious', 'Curious', 'Quiet', 'Talkative', 'Formal', 'Casual', 'Mysterious', 'Direct', 'Flirty', 'Stoic']
};

// Dispositions
const DISPOSITIONS = ['Friendly', 'Neutral', 'Suspicious', 'Hostile', 'Curious', 'Fearful', 'Indifferent', 'Attracted'];

// Secrets
const SECRETS = [
    'Is secretly a spy for a foreign nation',
    'Has a hidden magical ability they suppress',
    'Is in massive debt to a criminal organization',
    'Witnessed a murder and is hiding from the killer',
    'Is actually a noble in disguise',
    'Has a forbidden romantic relationship',
    'Is addicted to a magical substance',
    'Stole something valuable and is paranoid about discovery',
    'Has a terminal illness they\'re hiding',
    'Is planning to betray their employer',
    'Is searching for a long-lost family member',
    'Killed someone in self-defense but fears the law',
    'Has a bounty on their head from another nation',
    'Is secretly wealthy but pretends to be poor',
    'Made a deal with a demon or dark entity',
    'Is a werewolf/vampire in hiding',
    'Knows the location of a hidden treasure',
    'Is being blackmailed',
    'Has prophetic dreams they don\'t understand',
    'Is planning a heist or crime'
];

// Motivations
const MOTIVATIONS = [
    'Seeking wealth and fortune',
    'Looking for love/companionship',
    'Revenge against someone who wronged them',
    'Protecting their family',
    'Climbing the social ladder',
    'Escaping their past',
    'Pursuing forbidden knowledge',
    'Serving their faith/god',
    'Proving themselves worthy',
    'Finding peace and quiet',
    'Adventure and excitement',
    'Redemption for past sins',
    'Power at any cost',
    'Protecting the innocent',
    'Preserving their culture/people'
];

// First names by race
const FIRST_NAMES = {
    human: {
        male: ['Marcus', 'Aldric', 'Viktor', 'Cassian', 'Darius', 'Felix', 'Gaius', 'Henrik', 'Ivan', 'Julian'],
        female: ['Lyra', 'Seraphina', 'Victoria', 'Cassandra', 'Elena', 'Freya', 'Helena', 'Iris', 'Julia', 'Katya']
    },
    elf: {
        male: ['Aelindril', 'Caelum', 'Eldrin', 'Fenris', 'Galen', 'Ilion', 'Kael', 'Lorien', 'Maelon', 'Nyvaris'],
        female: ['Aelwen', 'Celeste', 'Elowen', 'Faelyn', 'Galadria', 'Ilara', 'Keyleth', 'Lunara', 'Miriel', 'Nyssa']
    },
    dwarf: {
        male: ['Borin', 'Durin', 'Gimrik', 'Thorin', 'Balin', 'Dwalin', 'Kili', 'Fili', 'Oin', 'Gloin'],
        female: ['Disa', 'Frida', 'Gilda', 'Helga', 'Ingrid', 'Kira', 'Magna', 'Nora', 'Sigrid', 'Thyra']
    },
    orc: {
        male: ['Grom', 'Throk', 'Urzul', 'Vark', 'Zug', 'Morg', 'Karg', 'Drog', 'Brak', 'Grash'],
        female: ['Grukha', 'Shara', 'Urzog', 'Vashka', 'Zara', 'Mogra', 'Kasha', 'Dura', 'Breka', 'Grisha']
    },
    beastkin: {
        male: ['Ash', 'Fang', 'Storm', 'Shadow', 'Blaze', 'Frost', 'Thorn', 'Claw', 'Swift', 'Night'],
        female: ['Luna', 'Dawn', 'Willow', 'Rain', 'Ember', 'Mist', 'Rose', 'Ivy', 'Aurora', 'Star']
    }
};

// Last names
const LAST_NAMES = [
    'Ashford', 'Blackwood', 'Cromwell', 'Darkholme', 'Everhart', 'Fairfax', 'Grimshaw', 'Hawthorne',
    'Ironforge', 'Jade', 'Kingsley', 'Lightbringer', 'Moonwhisper', 'Nightingale', 'Oakenshield',
    'Proudfoot', 'Quicksilver', 'Ravenscroft', 'Shadowmend', 'Thornwood', 'Underhill', 'Valdris',
    'Winterborn', 'Yarrow', 'Zephyr', 'Stormwind', 'Fireforge', 'Silverblade', 'Goldheart', 'Steelhand'
];

// Physical features
const HAIR_COLORS = ['Black', 'Brown', 'Blonde', 'Red', 'Gray', 'White', 'Silver', 'Auburn'];
const EYE_COLORS = ['Brown', 'Blue', 'Green', 'Gray', 'Hazel', 'Amber', 'Gold', 'Violet'];
const BODY_TYPES = ['Slim', 'Athletic', 'Average', 'Muscular', 'Stocky', 'Heavyset', 'Wiry', 'Tall and lean'];
const DISTINGUISHING = ['Scar on face', 'Missing finger', 'Tattoo', 'Birthmark', 'Unusual eyes', 'Striking beauty', 'Weathered features', 'Nervous tick', 'Distinctive voice', 'Memorable laugh'];

function getSettings() {
    if (!extension_settings[extensionName]) {
        extension_settings[extensionName] = JSON.parse(JSON.stringify(defaultSettings));
    }
    return extension_settings[extensionName];
}

function random(array) {
    return array[Math.floor(Math.random() * array.length)];
}

function weightedRandom(items) {
    const totalWeight = items.reduce((sum, item) => sum + item.weight, 0);
    let random = Math.random() * totalWeight;
    
    for (const item of items) {
        random -= item.weight;
        if (random <= 0) return item;
    }
    return items[items.length - 1];
}

function generateNPC() {
    const race = weightedRandom(RACES);
    const gender = Math.random() > 0.5 ? 'male' : 'female';
    const age = Math.floor(Math.random() * 50) + 18;
    
    // Get name based on race
    let namePool = FIRST_NAMES.human;
    if (race.name.includes('Elf')) namePool = FIRST_NAMES.elf;
    else if (race.name.includes('Dwarf')) namePool = FIRST_NAMES.dwarf;
    else if (race.name.includes('Orc')) namePool = FIRST_NAMES.orc;
    else if (race.name.includes('Beastkin')) namePool = FIRST_NAMES.beastkin;
    
    const firstName = random(namePool[gender]);
    const lastName = random(LAST_NAMES);
    
    // Occupation
    const occupationCategory = random(Object.keys(OCCUPATIONS));
    const occupation = random(OCCUPATIONS[occupationCategory]);
    
    // Personality (mix of positive, negative, neutral)
    const personality = [
        random(PERSONALITIES.positive),
        random(PERSONALITIES.negative),
        random(PERSONALITIES.neutral)
    ];
    
    // Physical appearance
    const appearance = {
        hair: random(HAIR_COLORS),
        eyes: random(EYE_COLORS),
        body: random(BODY_TYPES),
        distinguishing: random(DISTINGUISHING)
    };
    
    // Background
    const secret = random(SECRETS);
    const motivation = random(MOTIVATIONS);
    const disposition = random(DISPOSITIONS);
    
    const npc = {
        id: Date.now().toString(),
        name: `${firstName} ${lastName}`,
        race: race.name,
        racialTraits: race.traits,
        gender: gender,
        age: age,
        occupation: occupation,
        occupationCategory: occupationCategory,
        personality: personality,
        appearance: appearance,
        disposition: disposition,
        secret: secret,
        motivation: motivation,
        notes: ''
    };
    
    return npc;
}

function createNPCPanel() {
    $('#valdris-npc-panel').remove();
    $('#valdris-npc-toggle').remove();
    
    const toggle = $(`
        <div id="valdris-npc-toggle" title="NPC Generator">🎭</div>
    `);
    
    const panel = $(`
        <div id="valdris-npc-panel" class="npc-panel">
            <div class="npc-header">
                <span>🎭 NPC Generator</span>
                <button class="npc-close-btn">✕</button>
            </div>
            
            <div class="npc-content">
                <!-- Generator -->
                <div class="npc-section">
                    <button class="generate-btn" id="generate-npc-btn">🎲 Generate Random NPC</button>
                </div>
                
                <!-- Generated NPC Display -->
                <div class="npc-section" id="generated-npc-section">
                    <div class="npc-placeholder">Click Generate to create a random NPC!</div>
                </div>
                
                <!-- Saved NPCs -->
                <div class="npc-section">
                    <div class="npc-section-title">
                        <span>📁 Saved NPCs</span>
                        <span class="saved-count" id="saved-npc-count">${getSettings().savedNPCs.length}</span>
                    </div>
                    <div class="saved-npcs-list" id="saved-npcs-list">
                        ${renderSavedNPCs()}
                    </div>
                </div>
            </div>
        </div>
    `);
    
    $('body').append(toggle);
    $('body').append(panel);
    
    setupNPCEvents();
}

function renderNPCCard(npc, isSaved = false) {
    return `
        <div class="npc-card" data-npc-id="${npc.id}">
            <div class="npc-card-header">
                <div class="npc-name">${npc.name}</div>
                <div class="npc-race-gender">${npc.race} • ${npc.gender} • ${npc.age}y</div>
            </div>
            
            <div class="npc-occupation">
                <span class="occupation-badge">${npc.occupation}</span>
            </div>
            
            <div class="npc-personality">
                ${npc.personality.map(p => `<span class="personality-tag">${p}</span>`).join('')}
            </div>
            
            <div class="npc-appearance">
                <div class="appearance-title">Appearance:</div>
                <div class="appearance-text">
                    ${npc.appearance.body} build, ${npc.appearance.hair.toLowerCase()} hair, ${npc.appearance.eyes.toLowerCase()} eyes. ${npc.appearance.distinguishing}.
                </div>
            </div>
            
            <div class="npc-disposition">
                <span class="disp-label">Disposition:</span>
                <span class="disp-value ${npc.disposition.toLowerCase()}">${npc.disposition}</span>
            </div>
            
            <div class="npc-secrets">
                <div class="secret-section">
                    <span class="secret-label">🤫 Secret:</span>
                    <span class="secret-text">${npc.secret}</span>
                </div>
                <div class="secret-section">
                    <span class="secret-label">💭 Motivation:</span>
                    <span class="secret-text">${npc.motivation}</span>
                </div>
            </div>
            
            <div class="npc-actions">
                ${!isSaved ? `<button class="npc-action-btn save-npc" data-npc-id="${npc.id}">💾 Save</button>` : ''}
                <button class="npc-action-btn copy-npc" data-npc-id="${npc.id}">📋 Copy</button>
                <button class="npc-action-btn send-npc" data-npc-id="${npc.id}">📤 Send</button>
                ${isSaved ? `<button class="npc-action-btn delete-npc" data-npc-id="${npc.id}">🗑️</button>` : ''}
            </div>
        </div>
    `;
}

function renderSavedNPCs() {
    const settings = getSettings();
    
    if (!settings.savedNPCs.length) {
        return '<div class="no-saved">No saved NPCs yet</div>';
    }
    
    return settings.savedNPCs.map(npc => `
        <div class="saved-npc-entry" data-npc-id="${npc.id}">
            <span class="saved-npc-name">${npc.name}</span>
            <span class="saved-npc-info">${npc.race} ${npc.occupation}</span>
            <button class="saved-npc-view" data-npc-id="${npc.id}">View</button>
        </div>
    `).join('');
}

function formatNPCForCopy(npc) {
    return `**${npc.name}**
Race: ${npc.race} | Gender: ${npc.gender} | Age: ${npc.age}
Occupation: ${npc.occupation}
Personality: ${npc.personality.join(', ')}
Appearance: ${npc.appearance.body} build, ${npc.appearance.hair} hair, ${npc.appearance.eyes} eyes. ${npc.appearance.distinguishing}.
Disposition: ${npc.disposition}
Secret: ${npc.secret}
Motivation: ${npc.motivation}`;
}

function setupNPCEvents() {
    let currentNPC = null;
    
    $(document).on('click', '#valdris-npc-toggle', function() {
        $('#valdris-npc-panel').toggleClass('visible');
    });
    
    $(document).on('click', '.npc-close-btn', function() {
        $('#valdris-npc-panel').removeClass('visible');
    });
    
    $(document).on('click', '#generate-npc-btn', function() {
        currentNPC = generateNPC();
        getSettings().lastGenerated = currentNPC;
        $('#generated-npc-section').html(renderNPCCard(currentNPC));
    });
    
    $(document).on('click', '.save-npc', function() {
        if (currentNPC) {
            const settings = getSettings();
            if (!settings.savedNPCs.find(n => n.id === currentNPC.id)) {
                settings.savedNPCs.push(currentNPC);
                saveSettingsDebounced();
                updateSavedNPCsList();
                toastr.success(`Saved ${currentNPC.name}!`);
            }
        }
    });
    
    $(document).on('click', '.copy-npc', function() {
        const npcId = $(this).data('npc-id');
        const npc = currentNPC?.id === npcId ? currentNPC : getSettings().savedNPCs.find(n => n.id === npcId);
        if (npc) {
            navigator.clipboard.writeText(formatNPCForCopy(npc));
            toastr.success('NPC copied to clipboard!');
        }
    });
    
    $(document).on('click', '.send-npc', function() {
        const npcId = $(this).data('npc-id');
        const npc = currentNPC?.id === npcId ? currentNPC : getSettings().savedNPCs.find(n => n.id === npcId);
        if (npc) {
            const textarea = document.querySelector('#send_textarea');
            if (textarea) {
                textarea.value = `[NEW NPC]\n${formatNPCForCopy(npc)}`;
                toastr.success('NPC added to chat!');
            }
        }
    });
    
    $(document).on('click', '.delete-npc', function() {
        const npcId = $(this).data('npc-id');
        const settings = getSettings();
        settings.savedNPCs = settings.savedNPCs.filter(n => n.id !== npcId);
        saveSettingsDebounced();
        updateSavedNPCsList();
        toastr.info('NPC deleted');
    });
    
    $(document).on('click', '.saved-npc-view', function() {
        const npcId = $(this).data('npc-id');
        const npc = getSettings().savedNPCs.find(n => n.id === npcId);
        if (npc) {
            currentNPC = npc;
            $('#generated-npc-section').html(renderNPCCard(npc, true));
        }
    });
}

function updateSavedNPCsList() {
    const settings = getSettings();
    $('#saved-npcs-list').html(renderSavedNPCs());
    $('#saved-npc-count').text(settings.savedNPCs.length);
}

// Initialize
jQuery(async () => {
    console.log('[Valdris NPC Generator] Initializing...');
    
    setTimeout(() => {
        createNPCPanel();
        
        const settingsHtml = `
            <div class="valdris-npc-settings">
                <div class="inline-drawer">
                    <div class="inline-drawer-toggle inline-drawer-header">
                        <b>🎭 Valdris NPC Generator</b>
                        <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
                    </div>
                    <div class="inline-drawer-content">
                        <button class="menu_button" id="npc-ext-toggle">Toggle Panel</button>
                        <button class="menu_button" id="npc-ext-generate">Generate NPC</button>
                    </div>
                </div>
            </div>
        `;
        $('#extensions_settings2').append(settingsHtml);
        
        $('#npc-ext-toggle').on('click', () => $('#valdris-npc-panel').toggleClass('visible'));
        $('#npc-ext-generate').on('click', () => {
            $('#generate-npc-btn').click();
            $('#valdris-npc-panel').addClass('visible');
        });
        
        console.log('[Valdris NPC Generator] Loaded! 🎭');
    }, 2600);
});

window.valdrisNPC = {
    generate: generateNPC,
    refresh: updateSavedNPCsList
};
