// Coordenadas Mockadas para o IFRO - Vilhena/RO (Ponto Linha A)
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

closeModal.onclick = () => modal.classList.add('hidden');

// Inicialização e Consumo dos Dados Fake
async function init() {
    try {
        const response = await fetch('/api/rotas');
        const data = await response.json();
        allRoutes = data.rotas;
        renderMapData(allRoutes);
        mockUserLocation();
        setupMenu(allRoutes);
    } catch (error) {
        console.error("Erro ao carregar dados:", error);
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

    // 1. Opção MAPA
    const mapaLi = document.createElement('li');
    mapaLi.innerHTML = "🗺️ Mapa";
    mapaLi.onclick = () => {
        const rotasAtivas = rotas.filter(checkRouteActive);
        renderMapData(rotasAtivas.length > 0 ? rotasAtivas : rotas, false);
        map.setView(MAP_CENTER, 15);
        toggleMenu();
    };
    menuList.appendChild(mapaLi);

    // 2. Opção ROTAS (Menu expansível)
    const rotasLi = document.createElement('li');
    rotasLi.innerHTML = `🚌 Rotas <span id="rotas-arrow">▼</span>`;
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

    // Preencher sub-menu com as rotas
    rotas.forEach(rota => {
        const li = document.createElement('li');
        
        const isActive = checkRouteActive(rota);
        const statusClass = isActive ? "status-active" : "status-inactive";
        const statusText = isActive ? "Ativa agora" : "Inativa";
        
        li.innerHTML = `
            <div style="font-weight: bold; font-size: 1.05rem; margin-bottom: 5px;">${rota.nome}</div>
            <div style="font-size: 0.85rem; color: #555;">Status: <span class="${statusClass}">${statusText}</span></div>
            <div style="font-size: 0.85rem; color: #555;">Horários: ${rota.horarios_saida[0]} às ${rota.horarios_saida[rota.horarios_saida.length - 1]}</div>
        `;
        
        li.onclick = () => {
            renderMapData([rota], true);
            toggleMenu();
            locateUserAndCenterRoute(rota);
        };
        subMenu.appendChild(li);
    });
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
    userMarker.bindPopup("Você está aqui (Mock IFRO)!").openPopup();
}