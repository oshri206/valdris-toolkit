/**
 * VALDRIS SESSION RECAP v1.0
 * Auto-generates summaries of your adventures
 */

import { saveSettingsDebounced, eventSource, event_types } from '../../../../script.js';
import { extension_settings, getContext } from '../../../extensions.js';
import { debounce } from '../../../utils.js';

const extensionName = 'valdris-session-recap';

const defaultSettings = {
    enabled: true,
    sessions: [],
    currentSession: null
};

function getSettings() {
    if (!extension_settings[extensionName]) {
        extension_settings[extensionName] = JSON.parse(JSON.stringify(defaultSettings));
    }
    return extension_settings[extensionName];
}

function getTimeline() {
    if (window.valdrisCompanion && window.valdrisCompanion.getWorld) {
        return window.valdrisCompanion.getWorld().timeline || [];
    }
    return [];
}

function getBonds() {
    if (window.valdrisCompanion && window.valdrisCompanion.getCharacter) {
        return window.valdrisCompanion.getCharacter().bonds || [];
    }
    return [];
}

function getCharacter() {
    if (window.valdrisCompanion && window.valdrisCompanion.getCharacter) {
        return window.valdrisCompanion.getCharacter();
    }
    return { name: 'Lia Mor', level: 20 };
}

function getWorld() {
    if (window.valdrisCompanion && window.valdrisCompanion.getWorld) {
        return window.valdrisCompanion.getWorld();
    }
    return {};
}

function createRecapPanel() {
    $('#valdris-recap-panel').remove();
    $('#valdris-recap-toggle').remove();
    
    const toggle = $(`
        <div id="valdris-recap-toggle" title="Session Recap">📜</div>
    `);
    
    const settings = getSettings();
    
    const panel = $(`
        <div id="valdris-recap-panel" class="recap-panel">
            <div class="recap-header">
                <span>📜 Session Recap</span>
                <button class="recap-close-btn">✕</button>
            </div>
            
            <div class="recap-content">
                <!-- Current Session -->
                <div class="recap-section">
                    <div class="recap-section-title">
                        <span>📝 Current Session</span>
                        <div class="session-buttons">
                            <button class="recap-btn" id="recap-new-session">New Session</button>
                            <button class="recap-btn primary" id="recap-generate">Generate Recap</button>
                        </div>
                    </div>
                    <div class="current-session-info" id="current-session-info">
                        ${settings.currentSession ? renderCurrentSession(settings.currentSession) : '<div class="no-session">No active session. Click "New Session" to start!</div>'}
                    </div>
                </div>
                
                <!-- Generated Recap -->
                <div class="recap-section">
                    <div class="recap-section-title">
                        <span>📖 Latest Recap</span>
                        <button class="recap-btn small" id="recap-copy">📋 Copy</button>
                    </div>
                    <div class="recap-output" id="recap-output">
                        <div class="recap-placeholder">Generate a recap to see it here!</div>
                    </div>
                </div>
                
                <!-- Session History -->
                <div class="recap-section">
                    <div class="recap-section-title">
                        <span>📚 Session History</span>
                        <span class="session-count">${settings.sessions.length} sessions</span>
                    </div>
                    <div class="session-history" id="session-history">
                        ${renderSessionHistory(settings.sessions)}
                    </div>
                </div>
                
                <!-- Quick Notes -->
                <div class="recap-section">
                    <div class="recap-section-title">✏️ Quick Notes</div>
                    <textarea class="quick-notes" id="recap-quick-notes" placeholder="Add notes about this session...">${settings.currentSession?.notes || ''}</textarea>
                </div>
            </div>
        </div>
    `);
    
    $('body').append(toggle);
    $('body').append(panel);
    
    setupRecapEvents();
}

function renderCurrentSession(session) {
    if (!session) return '<div class="no-session">No active session</div>';
    
    const duration = session.startTime ? Math.round((Date.now() - session.startTime) / 60000) : 0;
    
    return `
        <div class="current-session">
            <div class="session-stat">
                <span class="stat-label">Started:</span>
                <span class="stat-value">${new Date(session.startTime).toLocaleString()}</span>
            </div>
            <div class="session-stat">
                <span class="stat-label">Duration:</span>
                <span class="stat-value">${duration} minutes</span>
            </div>
            <div class="session-stat">
                <span class="stat-label">Events:</span>
                <span class="stat-value">${session.events?.length || 0}</span>
            </div>
            <div class="session-stat">
                <span class="stat-label">NPCs Met:</span>
                <span class="stat-value">${session.npcsMet?.length || 0}</span>
            </div>
        </div>
    `;
}

function renderSessionHistory(sessions) {
    if (!sessions.length) {
        return '<div class="no-history">No previous sessions</div>';
    }
    
    return sessions.slice().reverse().slice(0, 10).map((session, i) => `
        <div class="history-entry" data-index="${sessions.length - 1 - i}">
            <div class="history-header">
                <span class="history-date">${new Date(session.startTime).toLocaleDateString()}</span>
                <span class="history-duration">${session.duration || '?'} min</span>
            </div>
            <div class="history-summary">${session.summary || 'No summary'}</div>
            <button class="history-view-btn" data-index="${sessions.length - 1 - i}">View Full</button>
        </div>
    `).join('');
}

function startNewSession() {
    const settings = getSettings();
    
    // Save current session if exists
    if (settings.currentSession) {
        settings.currentSession.endTime = Date.now();
        settings.currentSession.duration = Math.round((settings.currentSession.endTime - settings.currentSession.startTime) / 60000);
        settings.sessions.push(settings.currentSession);
    }
    
    // Create new session
    settings.currentSession = {
        startTime: Date.now(),
        events: [],
        npcsMet: [],
        locationsVisited: [],
        romanceMilestones: [],
        notes: '',
        startingState: {
            level: getCharacter().level,
            location: getWorld().location?.name,
            bonds: getBonds().map(b => ({ name: b.name, level: b.level, affection: b.affection }))
        }
    };
    
    saveSettingsDebounced();
    updateRecapDisplay();
    toastr.success('New session started!');
}

function generateRecap() {
    const settings = getSettings();
    const session = settings.currentSession;
    const char = getCharacter();
    const world = getWorld();
    const timeline = getTimeline();
    const bonds = getBonds();
    
    if (!session) {
        toastr.warning('No active session to recap!');
        return;
    }
    
    // Gather data
    const majorEvents = timeline.filter(e => e.importance === 'major').slice(-5);
    const allEvents = timeline.slice(-15);
    const romanticBonds = bonds.filter(b => b.attraction > 30 || b.level === 'Intimate' || b.level === 'Soulbound');
    
    // Build recap
    let recap = `# SESSION RECAP\n`;
    recap += `**Date:** ${new Date().toLocaleDateString()}\n`;
    recap += `**Character:** ${char.name} (Level ${char.level})\n`;
    recap += `**Location:** ${world.location?.name || 'Unknown'}, ${world.location?.nation || ''}\n\n`;
    
    recap += `## 📍 Current Status\n`;
    recap += `- **HP:** ${char.hp?.current || '?'}/${char.hp?.max || '?'}\n`;
    recap += `- **MP:** ${char.mp?.current || '?'}/${char.mp?.max || '?'}\n`;
    recap += `- **Gold:** ${char.gold || 0}\n\n`;
    
    if (majorEvents.length) {
        recap += `## ⭐ Major Events\n`;
        for (const event of majorEvents) {
            recap += `- ${event.event}\n`;
        }
        recap += '\n';
    }
    
    if (allEvents.length) {
        recap += `## 📜 Timeline\n`;
        for (const event of allEvents) {
            const icon = event.importance === 'major' ? '⭐' : (event.importance === 'minor' ? '·' : '•');
            recap += `${icon} ${event.event}\n`;
        }
        recap += '\n';
    }
    
    if (romanticBonds.length) {
        recap += `## 💕 Romance Progress\n`;
        for (const bond of romanticBonds) {
            const hearts = bond.attraction > 70 ? '💕💕💕' : (bond.attraction > 40 ? '💕💕' : '💕');
            recap += `- **${bond.name}** - ${bond.level} (Affection: ${bond.affection}, Attraction: ${bond.attraction}%) ${hearts}\n`;
        }
        recap += '\n';
    }
    
    if (session.notes) {
        recap += `## ✏️ Session Notes\n`;
        recap += `${session.notes}\n\n`;
    }
    
    recap += `---\n`;
    recap += `*Generated by Valdris Session Recap*`;
    
    // Save summary
    session.summary = majorEvents.length ? majorEvents[0].event : 'Session in progress...';
    session.recap = recap;
    saveSettingsDebounced();
    
    // Display
    $('#recap-output').html(`<pre class="recap-text">${recap}</pre>`);
    toastr.success('Recap generated!');
}

function copyRecap() {
    const recap = $('#recap-output .recap-text').text();
    if (recap) {
        navigator.clipboard.writeText(recap).then(() => {
            toastr.success('Recap copied to clipboard!');
        });
    }
}

function viewSession(index) {
    const settings = getSettings();
    const session = settings.sessions[index];
    
    if (session && session.recap) {
        $('#recap-output').html(`<pre class="recap-text">${session.recap}</pre>`);
    } else {
        toastr.info('No recap saved for this session');
    }
}

function setupRecapEvents() {
    $(document).on('click', '#valdris-recap-toggle', function() {
        $('#valdris-recap-panel').toggleClass('visible');
    });
    
    $(document).on('click', '.recap-close-btn', function() {
        $('#valdris-recap-panel').removeClass('visible');
    });
    
    $(document).on('click', '#recap-new-session', startNewSession);
    $(document).on('click', '#recap-generate', generateRecap);
    $(document).on('click', '#recap-copy', copyRecap);
    
    $(document).on('click', '.history-view-btn', function() {
        const index = parseInt($(this).data('index'));
        viewSession(index);
    });
    
    $(document).on('input', '#recap-quick-notes', debounce(function() {
        const settings = getSettings();
        if (settings.currentSession) {
            settings.currentSession.notes = $(this).val();
            saveSettingsDebounced();
        }
    }, 500));
}

function updateRecapDisplay() {
    const settings = getSettings();
    $('#current-session-info').html(settings.currentSession ? renderCurrentSession(settings.currentSession) : '<div class="no-session">No active session</div>');
    $('#session-history').html(renderSessionHistory(settings.sessions));
    $('.session-count').text(`${settings.sessions.length} sessions`);
    $('#recap-quick-notes').val(settings.currentSession?.notes || '');
}

// Initialize
jQuery(async () => {
    console.log('[Valdris Session Recap] Initializing...');
    
    setTimeout(() => {
        createRecapPanel();
        
        const settingsHtml = `
            <div class="valdris-recap-settings">
                <div class="inline-drawer">
                    <div class="inline-drawer-toggle inline-drawer-header">
                        <b>📜 Valdris Session Recap</b>
                        <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
                    </div>
                    <div class="inline-drawer-content">
                        <button class="menu_button" id="recap-ext-toggle">Toggle Panel</button>
                        <button class="menu_button" id="recap-ext-new">New Session</button>
                        <button class="menu_button" id="recap-ext-generate">Generate Recap</button>
                    </div>
                </div>
            </div>
        `;
        $('#extensions_settings2').append(settingsHtml);
        
        $('#recap-ext-toggle').on('click', () => $('#valdris-recap-panel').toggleClass('visible'));
        $('#recap-ext-new').on('click', startNewSession);
        $('#recap-ext-generate').on('click', generateRecap);
        
        console.log('[Valdris Session Recap] Loaded!');
    }, 1800);
});

window.valdrisRecap = {
    newSession: startNewSession,
    generate: generateRecap,
    copy: copyRecap
};
