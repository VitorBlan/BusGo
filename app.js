// Coordenadas Mockadas para o IFRO - Vilhena/RO (Ponto Linha A)
const appLoader = document.getElementById('app-loader');
const MAP_CENTER = [-12.704082, -60.120021];
const map = L.map('map', { zoomControl: false }).setView(MAP_CENTER, 15);

// Adiciona a camada visual do OpenStreetMap
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap'
}).addTo(map);

const pointsLayer = L.layerGroup().addTo(map);
const linesLayer = L.layerGroup().addTo(map);
let allRoutes = [];
let userMarker = null;
const USER_PROFILE_STORAGE_KEY = 'urbanexpress_user_profile';
const THEME_STORAGE_KEY = 'urbanexpress_theme';
let userProfile = loadUserProfile();
let currentTheme = loadThemePreference();
const loaderStartedAt = Date.now();

function hideAppLoader() {
    if (!appLoader) return;

    const minimumVisibleTime = 2600;
    const elapsed = Date.now() - loaderStartedAt;
    const delay = Math.max(0, minimumVisibleTime - elapsed);

    window.setTimeout(() => {
        appLoader.classList.add('is-ending');
        window.setTimeout(() => {
            appLoader.classList.add('hidden');
            window.setTimeout(() => {
                appLoader.remove();
            }, 650);
        }, 720);
    }, delay);
}

// Ícone de GPS vermelho para o usuário
const userIcon = L.divIcon({
    className: '',
    html: `<svg viewBox="0 0 24 24" fill="#e74c3c" width="30px" height="30px"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/></svg>`,
    iconSize: [30, 30],
    iconAnchor: [15, 30],
    popupAnchor: [0, -30]
});

// Ícone de GPS azul para os pontos
const stopIcon = L.divIcon({
    className: '',
    html: `<svg viewBox="0 0 24 24" fill="#3498db" width="26px" height="26px"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/></svg>`,
    iconSize: [26, 26],
    iconAnchor: [13, 26],
    popupAnchor: [0, -26]
});

const modal = document.getElementById('info-modal');
const closeModal = document.getElementById('close-modal');
const locateBtn = document.getElementById('btn-locate');

closeModal.onclick = () => modal.classList.add('hidden');

if (locateBtn) {
    locateBtn.onclick = () => {
        map.setView(MAP_CENTER, 17, { animate: true });
        if (!userMarker) {
            mockUserLocation();
        }
        if (userMarker) {
            userMarker.openPopup();
        }
    };
}

function loadUserProfile() {
    const profilePadrao = {
        nome: 'Usuário',
        identidade: 'Aluno',
        senha: '',
        mockInfo: null
    };

    try {
        const raw = localStorage.getItem(USER_PROFILE_STORAGE_KEY);
        if (!raw) return profilePadrao;
        const parsed = JSON.parse(raw);
        return {
            nome: parsed.nome || profilePadrao.nome,
            identidade: parsed.identidade || profilePadrao.identidade,
            senha: parsed.senha || profilePadrao.senha,
            mockInfo: parsed.mockInfo || null
        };
    } catch (error) {
        console.warn('Não foi possível carregar o perfil de identidade:', error);
        return profilePadrao;
    }
}

function saveUserProfile(profile) {
    userProfile = profile;
    localStorage.setItem(USER_PROFILE_STORAGE_KEY, JSON.stringify(profile));
    document.dispatchEvent(new CustomEvent('user-profile-updated'));
}

function loadThemePreference() {
    return localStorage.getItem(THEME_STORAGE_KEY) || 'dark';
}

function applyTheme(theme) {
    currentTheme = theme === 'light' ? 'light' : 'dark';
    document.body.classList.toggle('theme-light', currentTheme === 'light');
    localStorage.setItem(THEME_STORAGE_KEY, currentTheme);
    document.dispatchEvent(new CustomEvent('theme-updated'));
}

function getUserPopupText() {
    return 'Você está aqui: IFRO - Vilhena/RO';
}

function buildUserProfileCardHtml() {
    const iniciais = (userProfile.nome || 'U')
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map((parte) => parte[0].toUpperCase())
        .join('');

    const mock = userProfile.mockInfo;
    const senhaMascarada = userProfile.senha ? '•'.repeat(Math.max(6, userProfile.senha.length)) : '--';
    return `
        <div class="profile-card-photo">${iniciais || 'U'}</div>
        <div class="profile-card-content">
            <h3>${userProfile.nome}</h3>
            <p class="profile-role">${userProfile.identidade}</p>
            <p><strong>Senha:</strong> ${senhaMascarada}</p>
            <p><strong>Matrícula:</strong> ${mock ? mock.matricula : '--'}</p>
            <p><strong>Email:</strong> ${mock ? mock.email : '--'}</p>
            <p><strong>Telefone:</strong> ${mock ? mock.telefone : '--'}</p>
            <p><strong>ID interno:</strong> ${mock ? mock.idInterno : '--'}</p>
        </div>
    `;
}

function randomInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generateMockUserInfo(profile) {
    const nomeLimpo = profile.nome.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, '').trim();
    const nomePartes = nomeLimpo.split(/\s+/).filter(Boolean);
    const primeiroNome = nomePartes[0] || 'usuario';
    const ultimoNome = nomePartes[nomePartes.length - 1] || 'ifro';
    const sufixo = randomInt(10, 99);
    const prefixoIdentidade = profile.identidade.substring(0, 3).toUpperCase();

    return {
        matricula: `${randomInt(2020, 2026)}${randomInt(10000, 99999)}`,
        email: `${primeiroNome}.${ultimoNome}${sufixo}@ifro.mock.br`,
        telefone: `(69) 9${randomInt(1000, 9999)}-${randomInt(1000, 9999)}`,
        idInterno: `${prefixoIdentidade}-${randomInt(100000, 999999)}`
    };
}

// Inicialização e Consumo dos Dados Fake
async function init() {
    try {
        applyTheme(currentTheme);
        const response = await fetch('/api/rotas');
        const data = await response.json();
        allRoutes = data.rotas;
        renderMapData(allRoutes);
        mockUserLocation();
        setupMenu(allRoutes);
    } catch (error) {
        console.error("Erro ao carregar dados:", error);
    } finally {
        hideAppLoader();
    }
}

async function getOSRMRoute(coords) {
    if (coords.length < 2) return null;
    // A API do OSRM requer o formato lng,lat separado por ponto e vírgula
    const coordinatesString = coords.map(c => `${c[1]},${c[0]}`).join(';');
    const url = `https://router.project-osrm.org/route/v1/driving/${coordinatesString}?overview=full&geometries=geojson`;
    try {
        const response = await fetch(url);
        const data = await response.json();
        if (data.code === 'Ok' && data.routes && data.routes.length > 0) {
            return data.routes[0].geometry;
        }
    } catch (error) {
        console.error("Erro na API OSRM:", error);
    }
    return null;
}

async function drawRouteFromPoint(rota, pontoClicado) {
    linesLayer.clearLayers(); // Limpa as linhas atuais
    
    let coordIndex = 0;
    let minDist = Infinity;
    
    // Encontra o índice da coordenada mais próxima ao ponto clicado
    rota.rota_coordenadas.forEach((c, i) => {
        const dist = Math.pow(c[0]-pontoClicado.coordenada[0], 2) + Math.pow(c[1]-pontoClicado.coordenada[1], 2);
        if (dist < minDist) { minDist = dist; coordIndex = i; }
    });

    const pastCoords = rota.rota_coordenadas.slice(0, coordIndex + 1);
    const futureCoords = rota.rota_coordenadas.slice(coordIndex);

    // Trecho que já passou (transparente e tracejado)
    if (pastCoords.length >= 2) {
        const pastGeojson = await getOSRMRoute(pastCoords);
        if (pastGeojson) {
            L.geoJSON(pastGeojson, { style: { color: rota.cor_linha, weight: 6, opacity: 0.3, dashArray: '5, 10' } }).addTo(linesLayer);
        } else {
            L.polyline(pastCoords, { color: rota.cor_linha, weight: 6, opacity: 0.3, dashArray: '5, 10' }).addTo(linesLayer);
        }
    }

    // Trecho a percorrer (escuro/opaco e contínuo)
    if (futureCoords.length >= 2) {
        const futureGeojson = await getOSRMRoute(futureCoords);
        if (futureGeojson) {
            L.geoJSON(futureGeojson, { style: { color: rota.cor_linha, weight: 6, opacity: 1.0 } }).addTo(linesLayer);
        } else {
            L.polyline(futureCoords, { color: rota.cor_linha, weight: 6, opacity: 1.0 }).addTo(linesLayer);
        }
    }
}

function renderMapData(rotas, drawLines = false) {
    pointsLayer.clearLayers();
    linesLayer.clearLayers();

    rotas.forEach(rota => {
        if (drawLines) {
            // Se vier do menu "Rotas", desenha a linha toda de uma vez
            getOSRMRoute(rota.rota_coordenadas).then(geojson => {
                if (geojson) {
                    L.geoJSON(geojson, { style: { color: rota.cor_linha, weight: 6, opacity: 1.0 } }).addTo(linesLayer);
                } else {
                    L.polyline(rota.rota_coordenadas, { color: rota.cor_linha, weight: 6, opacity: 1.0 }).addTo(linesLayer);
                }
            });
        }

        rota.pontos.forEach(ponto => {
            const marker = L.marker(ponto.coordenada, { icon: stopIcon });

            marker.on('click', () => {
                calculateAndShowETA(rota, ponto);
                drawRouteFromPoint(rota, ponto);
            });
            
            pointsLayer.addLayer(marker);
        });
    });
}

function calculateAndShowETA(rota, ponto) {
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    let nextArrival = null;
    let minDiff = Infinity;

    for (let horario of rota.horarios_saida) {
        const [h, m] = horario.split(':').map(Number);
        const arrivalTotalMinutes = (h * 60 + m) + ponto.tempo_da_origem_minutos;

        // Verifica o tempo de passagem simulando ontem, hoje e amanhã para resolver o bug da meia-noite
        const timesToCheck = [arrivalTotalMinutes - 1440, arrivalTotalMinutes, arrivalTotalMinutes + 1440];
        
        for (let t of timesToCheck) {
            const diff = t - currentMinutes;
            if (diff >= 0 && diff < minDiff) {
                minDiff = diff;
                nextArrival = t;
            }
        }
    }

    document.getElementById('modal-title').textContent = ponto.nome;
    document.getElementById('modal-route').textContent = `Linha: ${rota.nome} ➔ ${rota.destino}`;
    
    // Se encontrou um ônibus ativo
    if (nextArrival !== null && minDiff <= 1440) {
        document.getElementById('modal-eta').textContent = `${minDiff} min`;
        
        const arrivalH = Math.floor((nextArrival % 1440) / 60);
        const arrivalM = nextArrival % 60;
        const formatedTime = `${String(arrivalH).padStart(2, '0')}:${String(arrivalM).padStart(2, '0')}`;
        
        // Quantos minutos o ônibus ainda vai rodar deste ponto até o final
        const tempoAteDestino = rota.duracao_total_minutos - ponto.tempo_da_origem_minutos;
        
        document.getElementById('modal-schedule').innerHTML = `
            Passagem neste ponto às: <strong>${formatedTime}</strong><br>
            Chegada no destino final em: <strong>${tempoAteDestino} min</strong>
        `;
    } else {
        document.getElementById('modal-eta').textContent = "---";
        document.getElementById('modal-schedule').textContent = "Operação finalizada por hoje";
    }

    modal.classList.remove('hidden');
}

init();

// --- Lógica do Menu Lateral e Geolocalização ---

function setupMenu(rotas) {
    const getMenuIcon = (type) => {
        const icons = {
            profile: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12c2.76 0 5-2.24 5-5s-2.24-5-5-5-5 2.24-5 5 2.24 5 5 5zm0 2c-3.33 0-10 1.67-10 5v3h20v-3c0-3.33-6.67-5-10-5z"/></svg>`,
            map: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5.5l-6-2.1L3 5.5v15l6-2.1 6 2.1 6-2.1v-15l-6 2.1zm0 13-6-2.1v-11l6 2.1v11z"/></svg>`,
            routes: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 16c-1.66 0-3 1.34-3 3v2h2v-2c0-.55.45-1 1-1h1v2h2v-6h10v6h2v-2h1c.55 0 1 .45 1 1v2h2v-2c0-1.66-1.34-3-3-3v-5c0-3.31-2.69-6-6-6H9C5.69 5 3 7.69 3 11v5h1zm1-5c0-2.21 1.79-4 4-4h6c2.21 0 4 1.79 4 4v1H5v-1z"/></svg>`,
            theme: `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 9 9 7 7 0 0 1-9-9z"/></svg>`
        };
        return `<span class="menu-icon">${icons[type] || ''}</span>`;
    };

    // Criando elementos HTML do menu dinamicamente
    const menuBtn = document.createElement('div');
    menuBtn.id = 'menu-btn';
    menuBtn.innerHTML = '☰';
    document.body.appendChild(menuBtn);

    const overlay = document.createElement('div');
    overlay.id = 'sidebar-overlay';
    document.body.appendChild(overlay);

    const sidebar = document.createElement('div');
    sidebar.id = 'sidebar';
    sidebar.innerHTML = `<h2>Menu Principal</h2><ul id="menu-list"></ul>`;
    document.body.appendChild(sidebar);

    const menuList = document.getElementById('menu-list');

    const toggleMenu = () => {
        sidebar.classList.toggle('open');
        overlay.classList.toggle('active');
    };

    menuBtn.onclick = toggleMenu;
    overlay.onclick = toggleMenu;

    // 1. Opção PERFIL DE IDENTIDADE
    const profileSession = createProfileSession();
    const profileModal = createProfileModal({
        onSave: () => profileSession.open()
    });
    profileSession.setOpenProfileModal(() => profileModal.open());
    const perfilLi = document.createElement('li');
    perfilLi.innerHTML = `${getMenuIcon('profile')}<span>Perfil de identidade</span>`;
    perfilLi.classList.add('menu-item-with-icon');
    perfilLi.onclick = () => {
        profileModal.open();
        toggleMenu();
    };
    menuList.appendChild(perfilLi);

    // 2. Opção MAPA
    const mapaLi = document.createElement('li');
    mapaLi.innerHTML = `${getMenuIcon('map')}<span>Mapa</span>`;
    mapaLi.classList.add('menu-item-with-icon');
    mapaLi.onclick = () => {
        const rotasAtivas = rotas.filter(checkRouteActive);
        renderMapData(rotasAtivas.length > 0 ? rotasAtivas : rotas, false);
        mockUserLocation();
        map.setView(MAP_CENTER, 15);
        toggleMenu();
    };
    menuList.appendChild(mapaLi);

    // 3. Opção ROTAS (Menu expansível)
    const rotasLi = document.createElement('li');
    rotasLi.innerHTML = `<span class="menu-item-with-icon">${getMenuIcon('routes')}<span>Rotas</span></span><span id="rotas-arrow">▼</span>`;
    rotasLi.className = "menu-item-flex";
    
    const subMenu = document.createElement('ul');
    subMenu.id = "routes-submenu";

    rotasLi.onclick = () => {
        const arrow = document.getElementById('rotas-arrow');
        if (subMenu.classList.contains('open')) {
            subMenu.classList.remove('open');
            arrow.textContent = "▼";
        } else {
            subMenu.classList.add('open');
            arrow.textContent = "▲";
        }
    };
    
    menuList.appendChild(rotasLi);
    menuList.appendChild(subMenu);

    // 4. Opção TEMA (claro/escuro)
    const temaLi = document.createElement('li');
    const updateThemeLabel = () => {
        const iconType = currentTheme === 'light' ? 'theme' : 'theme';
        const text = currentTheme === 'light' ? 'Tema escuro' : 'Tema claro';
        temaLi.innerHTML = `${getMenuIcon(iconType)}<span>${text}</span>`;
    };
    temaLi.classList.add('menu-item-with-icon');
    updateThemeLabel();
    temaLi.onclick = () => {
        applyTheme(currentTheme === 'light' ? 'dark' : 'light');
        updateThemeLabel();
        toggleMenu();
    };
    document.addEventListener('theme-updated', updateThemeLabel);
    menuList.appendChild(temaLi);

    // Preencher sub-menu com as rotas
    rotas.forEach(rota => {
        const li = document.createElement('li');
        
        const isActive = checkRouteActive(rota);
        const statusClass = isActive ? "status-active" : "status-inactive";
        const statusText = isActive ? "Ativa agora" : "Inativa";
        
        li.innerHTML = `
            <div class="route-item-title">${rota.nome}</div>
            <div class="route-item-meta">Status: <span class="${statusClass}">${statusText}</span></div>
            <div class="route-item-meta">Horários: ${rota.horarios_saida[0]} às ${rota.horarios_saida[rota.horarios_saida.length - 1]}</div>
        `;
        
        li.onclick = () => {
            renderMapData([rota], true);
            toggleMenu();
            locateUserAndCenterRoute(rota);
        };
        subMenu.appendChild(li);
    });
}

function createProfileModal({ onSave } = {}) {
    const profileBackdrop = document.createElement('div');
    profileBackdrop.id = 'profile-modal-backdrop';
    profileBackdrop.className = 'hidden';

    profileBackdrop.innerHTML = `
        <div id="profile-modal-card">
            <h3>Perfil de identidade</h3>
            <label for="profile-name">Nome</label>
            <input id="profile-name" type="text" maxlength="60" placeholder="Digite seu nome">

            <label for="profile-identity">Tipo de identidade</label>
            <select id="profile-identity">
                <option value="Aluno">Aluno</option>
                <option value="Professor">Professor</option>
                <option value="Servidor">Servidor</option>
                <option value="Visitante">Visitante</option>
            </select>

            <label for="profile-password">Senha</label>
            <input id="profile-password" type="password" maxlength="40" placeholder="Digite sua senha">

            <div id="profile-modal-actions">
                <button id="profile-cancel" type="button">Cancelar</button>
                <button id="profile-save" type="button">Salvar</button>
            </div>
        </div>
    `;

    document.body.appendChild(profileBackdrop);

    const profileName = profileBackdrop.querySelector('#profile-name');
    const profileIdentity = profileBackdrop.querySelector('#profile-identity');
    const profilePassword = profileBackdrop.querySelector('#profile-password');
    const cancelBtn = profileBackdrop.querySelector('#profile-cancel');
    const saveBtn = profileBackdrop.querySelector('#profile-save');

    const close = () => profileBackdrop.classList.add('hidden');
    const open = () => {
        profileName.value = userProfile.nome;
        profileIdentity.value = userProfile.identidade;
        profilePassword.value = userProfile.senha || '';
        profileBackdrop.classList.remove('hidden');
    };

    cancelBtn.onclick = close;
    profileBackdrop.onclick = (event) => {
        if (event.target === profileBackdrop) {
            close();
        }
    };

    saveBtn.onclick = () => {
        const nome = profileName.value.trim() || 'Usuário';
        const identidade = profileIdentity.value;
        const senha = profilePassword.value.trim();
        const mockInfo = generateMockUserInfo({ nome, identidade });
        saveUserProfile({ nome, identidade, senha, mockInfo });
        mockUserLocation();
        close();
        if (typeof onSave === 'function') {
            onSave();
        }
    };

    return { open, close };
}

function createProfileSession() {
    let openProfileModal = null;
    const profileSession = document.createElement('div');
    profileSession.id = 'profile-session-overlay';
    profileSession.className = 'hidden';
    profileSession.innerHTML = `
        <div id="profile-session-card">
            <button id="profile-session-close" type="button" aria-label="Fechar perfil">✕</button>
            <h2>Perfil de identidade</h2>
            <div id="profile-session-content"></div>
            <div id="profile-session-actions">
                <button id="profile-session-edit" type="button">Editar perfil</button>
                <button id="profile-session-exit" type="button">Sair</button>
            </div>
        </div>
    `;
    document.body.appendChild(profileSession);

    const sessionContent = profileSession.querySelector('#profile-session-content');
    const closeBtn = profileSession.querySelector('#profile-session-close');
    const exitBtn = profileSession.querySelector('#profile-session-exit');
    const editBtn = profileSession.querySelector('#profile-session-edit');

    const close = () => {
        profileSession.classList.add('hidden');
    };
    const open = () => {
        sessionContent.innerHTML = buildUserProfileCardHtml();
        profileSession.classList.remove('hidden');
    };

    document.addEventListener('user-profile-updated', () => {
        if (!profileSession.classList.contains('hidden')) {
            sessionContent.innerHTML = buildUserProfileCardHtml();
        }
    });

    closeBtn.onclick = close;
    exitBtn.onclick = close;
    editBtn.onclick = () => {
        close();
        if (typeof openProfileModal === 'function') {
            openProfileModal();
        }
    };
    profileSession.onclick = (event) => {
        if (event.target === profileSession) {
            close();
        }
    };

    const setOpenProfileModal = (fn) => {
        openProfileModal = fn;
    };

    return { open, close, setOpenProfileModal };
}

// Função para verificar se a rota está ativa baseada no horário atual
function checkRouteActive(rota) {
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();
    
    if (!rota.horarios_saida || rota.horarios_saida.length === 0) return false;

    const firstDeparture = rota.horarios_saida[0].split(':').map(Number);
    const lastDeparture = rota.horarios_saida[rota.horarios_saida.length - 1].split(':').map(Number);
    
    const startMinutes = firstDeparture[0] * 60 + firstDeparture[1];
    const endMinutes = lastDeparture[0] * 60 + lastDeparture[1] + rota.duracao_total_minutos;

    // A rota está ativa desde o horário do primeiro ônibus sair até o último ônibus chegar ao destino
    return currentMinutes >= startMinutes && currentMinutes <= endMinutes;
}

function locateUserAndCenterRoute(rota) {
    // Centraliza na rota (usando o primeiro ponto como âncora visual)
    if (rota.rota_coordenadas && rota.rota_coordenadas.length > 0) {
        map.setView(rota.rota_coordenadas[0], 14);
    }
    
    mockUserLocation();
}

function mockUserLocation() {
    if (userMarker) {
        map.removeLayer(userMarker);
    }
    
    userMarker = L.marker(MAP_CENTER, { icon: userIcon }).addTo(map);
    userMarker.bindPopup(getUserPopupText()).openPopup();
}
