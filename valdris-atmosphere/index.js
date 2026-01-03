/**
 * VALDRIS ATMOSPHERE WIDGET v1.0
 * Visual weather and time of day display! 🌤️
 */

import { saveSettingsDebounced, eventSource, event_types } from '../../../../script.js';
import { extension_settings, getContext } from '../../../extensions.js';

const extensionName = 'valdris-atmosphere';

const defaultSettings = {
    enabled: true,
    showWidget: true,
    weather: 'Clear',
    timeOfDay: 'Day',
    customWeather: null
};

// Weather types with visual configs
const WEATHER_TYPES = {
    'Clear': { 
        icon: '☀️', 
        particles: null, 
        overlay: null,
        description: 'Clear skies'
    },
    'Cloudy': { 
        icon: '☁️', 
        particles: null, 
        overlay: 'rgba(150, 150, 150, 0.2)',
        description: 'Overcast'
    },
    'Rain': { 
        icon: '🌧️', 
        particles: 'rain', 
        overlay: 'rgba(100, 100, 120, 0.3)',
        description: 'Raining'
    },
    'Storm': { 
        icon: '⛈️', 
        particles: 'rain', 
        overlay: 'rgba(50, 50, 70, 0.4)',
        lightning: true,
        description: 'Thunderstorm'
    },
    'Stormy': { 
        icon: '🌩️', 
        particles: 'rain', 
        overlay: 'rgba(40, 40, 60, 0.5)',
        lightning: true,
        description: 'Severe storm'
    },
    'Snow': { 
        icon: '🌨️', 
        particles: 'snow', 
        overlay: 'rgba(200, 200, 220, 0.2)',
        description: 'Snowing'
    },
    'Fog': { 
        icon: '🌫️', 
        particles: 'fog', 
        overlay: 'rgba(180, 180, 180, 0.4)',
        description: 'Foggy'
    },
    'Windy': { 
        icon: '💨', 
        particles: 'wind', 
        overlay: null,
        description: 'Strong winds'
    }
};

// Time of day gradients
const TIME_GRADIENTS = {
    'Dawn': {
        sky: 'linear-gradient(180deg, #1a1a2e 0%, #4a3060 30%, #ff6b6b 60%, #ffd93d 100%)',
        ambient: 'rgba(255, 150, 100, 0.1)',
        icon: '🌅'
    },
    'Morning': {
        sky: 'linear-gradient(180deg, #4a90d9 0%, #87ceeb 50%, #fffacd 100%)',
        ambient: 'rgba(255, 250, 200, 0.1)',
        icon: '🌤️'
    },
    'Day': {
        sky: 'linear-gradient(180deg, #2196f3 0%, #64b5f6 50%, #87ceeb 100%)',
        ambient: null,
        icon: '☀️'
    },
    'Afternoon': {
        sky: 'linear-gradient(180deg, #4a90d9 0%, #87ceeb 60%, #ffd93d 100%)',
        ambient: 'rgba(255, 200, 100, 0.1)',
        icon: '🌤️'
    },
    'Evening': {
        sky: 'linear-gradient(180deg, #1a1a2e 0%, #4a3060 40%, #ff6b6b 70%, #ff8c42 100%)',
        ambient: 'rgba(255, 100, 50, 0.15)',
        icon: '🌆'
    },
    'Dusk': {
        sky: 'linear-gradient(180deg, #0f0f23 0%, #2a1a4a 40%, #6a3060 70%, #ff6b6b 100%)',
        ambient: 'rgba(100, 50, 100, 0.1)',
        icon: '🌇'
    },
    'Night': {
        sky: 'linear-gradient(180deg, #0a0a15 0%, #1a1a2e 50%, #2a2a4e 100%)',
        ambient: 'rgba(50, 50, 100, 0.1)',
        icon: '🌙',
        stars: true
    },
    'Midnight': {
        sky: 'linear-gradient(180deg, #050510 0%, #0a0a20 50%, #1a1a30 100%)',
        ambient: 'rgba(20, 20, 50, 0.1)',
        icon: '🌑',
        stars: true
    }
};

let animationFrame = null;
let particles = [];

function getSettings() {
    if (!extension_settings[extensionName]) {
        extension_settings[extensionName] = JSON.parse(JSON.stringify(defaultSettings));
    }
    return extension_settings[extensionName];
}

// Get weather from companion
function getWeatherFromCompanion() {
    if (window.valdrisCompanion && window.valdrisCompanion.getWorld) {
        const world = window.valdrisCompanion.getWorld();
        return {
            weather: world.weather || 'Clear',
            time: world.time || 'Day'
        };
    }
    return { weather: 'Clear', time: 'Day' };
}

function createAtmosphereWidget() {
    $('#valdris-atmosphere').remove();
    $('#valdris-atmo-toggle').remove();
    
    const settings = getSettings();
    const data = getWeatherFromCompanion();
    
    const toggle = $(`
        <div id="valdris-atmo-toggle" title="Atmosphere">🌤️</div>
    `);
    
    const widget = $(`
        <div id="valdris-atmosphere" class="atmosphere-widget ${settings.showWidget ? 'visible' : ''}">
            <canvas id="atmo-canvas" class="atmo-canvas"></canvas>
            <div class="atmo-sky" id="atmo-sky"></div>
            <div class="atmo-stars" id="atmo-stars"></div>
            <div class="atmo-overlay" id="atmo-overlay"></div>
            
            <div class="atmo-info">
                <div class="atmo-weather" id="atmo-weather">
                    <span class="weather-icon" id="weather-icon">☀️</span>
                    <span class="weather-text" id="weather-text">Clear</span>
                </div>
                <div class="atmo-time" id="atmo-time">
                    <span class="time-icon" id="time-icon">☀️</span>
                    <span class="time-text" id="time-text">Day</span>
                </div>
            </div>
            
            <div class="atmo-controls">
                <select id="atmo-weather-select" class="atmo-select">
                    ${Object.keys(WEATHER_TYPES).map(w => `<option value="${w}">${WEATHER_TYPES[w].icon} ${w}</option>`).join('')}
                </select>
                <select id="atmo-time-select" class="atmo-select">
                    ${Object.keys(TIME_GRADIENTS).map(t => `<option value="${t}">${TIME_GRADIENTS[t].icon} ${t}</option>`).join('')}
                </select>
            </div>
        </div>
    `);
    
    $('body').append(toggle);
    $('body').append(widget);
    
    setupAtmosphereEvents();
    updateAtmosphere();
    startAnimation();
}

function updateAtmosphere() {
    const settings = getSettings();
    const companionData = getWeatherFromCompanion();
    
    // Use companion data if available, otherwise use settings
    const weather = settings.customWeather || companionData.weather || settings.weather;
    const time = companionData.time || settings.timeOfDay;
    
    const weatherConfig = WEATHER_TYPES[weather] || WEATHER_TYPES['Clear'];
    const timeConfig = TIME_GRADIENTS[time] || TIME_GRADIENTS['Day'];
    
    // Update sky gradient
    $('#atmo-sky').css('background', timeConfig.sky);
    
    // Update overlay
    if (weatherConfig.overlay) {
        $('#atmo-overlay').css('background', weatherConfig.overlay).show();
    } else {
        $('#atmo-overlay').hide();
    }
    
    // Update stars
    if (timeConfig.stars) {
        $('#atmo-stars').addClass('visible');
    } else {
        $('#atmo-stars').removeClass('visible');
    }
    
    // Update info display
    $('#weather-icon').text(weatherConfig.icon);
    $('#weather-text').text(weather);
    $('#time-icon').text(timeConfig.icon);
    $('#time-text').text(time);
    
    // Update select values
    $('#atmo-weather-select').val(weather);
    $('#atmo-time-select').val(time);
    
    // Update particles
    updateParticleType(weatherConfig.particles);
    
    // Lightning effect for storms
    if (weatherConfig.lightning) {
        startLightning();
    } else {
        stopLightning();
    }
}

let lightningInterval = null;

function startLightning() {
    if (lightningInterval) return;
    
    lightningInterval = setInterval(() => {
        if (Math.random() > 0.7) {
            flashLightning();
        }
    }, 2000);
}

function stopLightning() {
    if (lightningInterval) {
        clearInterval(lightningInterval);
        lightningInterval = null;
    }
}

function flashLightning() {
    const flash = $('<div class="lightning-flash"></div>');
    $('#valdris-atmosphere').append(flash);
    
    setTimeout(() => flash.addClass('active'), 10);
    setTimeout(() => flash.removeClass('active'), 100);
    setTimeout(() => flash.addClass('active'), 150);
    setTimeout(() => flash.removeClass('active'), 200);
    setTimeout(() => flash.remove(), 500);
}

// Particle system
function updateParticleType(type) {
    particles = [];
    
    if (!type) return;
    
    const canvas = document.getElementById('atmo-canvas');
    if (!canvas) return;
    
    const count = type === 'rain' ? 100 : type === 'snow' ? 50 : 30;
    
    for (let i = 0; i < count; i++) {
        particles.push(createParticle(type, canvas.width, canvas.height));
    }
}

function createParticle(type, width, height) {
    const particle = {
        x: Math.random() * width,
        y: Math.random() * height,
        type: type
    };
    
    if (type === 'rain') {
        particle.speed = 10 + Math.random() * 10;
        particle.length = 10 + Math.random() * 20;
    } else if (type === 'snow') {
        particle.speed = 1 + Math.random() * 2;
        particle.size = 2 + Math.random() * 4;
        particle.wobble = Math.random() * Math.PI * 2;
    } else if (type === 'fog') {
        particle.size = 50 + Math.random() * 100;
        particle.opacity = 0.1 + Math.random() * 0.2;
        particle.speed = 0.2 + Math.random() * 0.3;
    }
    
    return particle;
}

function startAnimation() {
    const canvas = document.getElementById('atmo-canvas');
    if (!canvas) return;
    
    const ctx = canvas.getContext('2d');
    
    function resize() {
        const widget = document.getElementById('valdris-atmosphere');
        if (widget) {
            canvas.width = widget.offsetWidth;
            canvas.height = widget.offsetHeight;
        }
    }
    
    resize();
    window.addEventListener('resize', resize);
    
    function animate() {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        for (const p of particles) {
            if (p.type === 'rain') {
                ctx.strokeStyle = 'rgba(174, 194, 224, 0.5)';
                ctx.lineWidth = 1;
                ctx.beginPath();
                ctx.moveTo(p.x, p.y);
                ctx.lineTo(p.x + 1, p.y + p.length);
                ctx.stroke();
                
                p.y += p.speed;
                p.x += 1;
                
                if (p.y > canvas.height) {
                    p.y = -p.length;
                    p.x = Math.random() * canvas.width;
                }
            } else if (p.type === 'snow') {
                ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.fill();
                
                p.y += p.speed;
                p.wobble += 0.02;
                p.x += Math.sin(p.wobble) * 0.5;
                
                if (p.y > canvas.height) {
                    p.y = -p.size;
                    p.x = Math.random() * canvas.width;
                }
            } else if (p.type === 'fog') {
                ctx.fillStyle = `rgba(200, 200, 200, ${p.opacity})`;
                ctx.beginPath();
                ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
                ctx.fill();
                
                p.x += p.speed;
                if (p.x > canvas.width + p.size) {
                    p.x = -p.size;
                }
            }
        }
        
        animationFrame = requestAnimationFrame(animate);
    }
    
    animate();
}

function setupAtmosphereEvents() {
    $(document).on('click', '#valdris-atmo-toggle', function() {
        $('#valdris-atmosphere').toggleClass('visible');
        getSettings().showWidget = $('#valdris-atmosphere').hasClass('visible');
        saveSettingsDebounced();
    });
    
    $(document).on('change', '#atmo-weather-select', function() {
        const settings = getSettings();
        settings.customWeather = $(this).val();
        settings.weather = $(this).val();
        saveSettingsDebounced();
        updateAtmosphere();
    });
    
    $(document).on('change', '#atmo-time-select', function() {
        const settings = getSettings();
        settings.timeOfDay = $(this).val();
        saveSettingsDebounced();
        updateAtmosphere();
    });
}

// Initialize
jQuery(async () => {
    console.log('[Valdris Atmosphere] Initializing...');
    
    setTimeout(() => {
        createAtmosphereWidget();
        
        // ═══════════════════════════════════════════════════════════════
        // LISTEN FOR COMPANION EVENTS - INSTANT SYNC!
        // ═══════════════════════════════════════════════════════════════
        document.addEventListener('valdris-atmosphere-changed', (e) => {
            console.log('[Atmosphere] Received weather/time update from companion!', e.detail);
            const settings = getSettings();
            // Only auto-update if not using custom weather
            if (!settings.customWeather) {
                if (e.detail.weather) settings.weather = e.detail.weather;
                if (e.detail.time) settings.timeOfDay = e.detail.time;
                updateAtmosphere();
                toastr.info(`🌤️ Atmosphere: ${e.detail.weather || settings.weather}, ${e.detail.time || settings.timeOfDay}`);
            }
        });
        
        document.addEventListener('valdris-data-changed', (e) => {
            const settings = getSettings();
            if (!settings.customWeather && e.detail.changes) {
                if (e.detail.changes.includes('Weather') || e.detail.changes.includes('Time')) {
                    updateAtmosphere();
                }
            }
        });
        
        console.log('[Atmosphere] Event listeners registered for auto-sync!');
        
        // Also update periodically as backup
        setInterval(() => {
            const settings = getSettings();
            if (!settings.customWeather) {
                updateAtmosphere();
            }
        }, 10000);
        
        const settingsHtml = `
            <div class="valdris-atmo-settings">
                <div class="inline-drawer">
                    <div class="inline-drawer-toggle inline-drawer-header">
                        <b>🌤️ Valdris Atmosphere</b>
                        <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
                    </div>
                    <div class="inline-drawer-content">
                        <button class="menu_button" id="atmo-ext-toggle">Toggle Widget</button>
                        <button class="menu_button" id="atmo-ext-sync">Sync from Tracker</button>
                    </div>
                </div>
            </div>
        `;
        $('#extensions_settings2').append(settingsHtml);
        
        $('#atmo-ext-toggle').on('click', () => $('#valdris-atmosphere').toggleClass('visible'));
        $('#atmo-ext-sync').on('click', () => {
            getSettings().customWeather = null;
            updateAtmosphere();
            toastr.info('Synced atmosphere from tracker!');
        });
        
        console.log('[Valdris Atmosphere] Loaded! 🌤️');
    }, 2800);
});

window.valdrisAtmosphere = {
    setWeather: (weather) => {
        getSettings().customWeather = weather;
        updateAtmosphere();
    },
    setTime: (time) => {
        getSettings().timeOfDay = time;
        updateAtmosphere();
    },
    sync: updateAtmosphere
};
