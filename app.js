// Coordenadas Mockadas para o IFRO - Vilhena/RO
const MAP_CENTER = [-12.7490, -60.1400];
const map = L.map('map', { zoomControl: false }).setView(MAP_CENTER, 15);

// Adiciona a camada visual do OpenStreetMap
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    attribution: '© OpenStreetMap'
}).addTo(map);

const modal = document.getElementById('info-modal');
const closeModal = document.getElementById('close-modal');

closeModal.onclick = () => modal.classList.add('hidden');

// Inicialização e Consumo dos Dados Fake
async function init() {
    try {
        const response = await fetch('/api/rotas');
        const data = await response.json();
        renderMapData(data.rotas);
    } catch (error) {
        console.error("Erro ao carregar dados:", error);
    }
}

function renderMapData(rotas) {
    rotas.forEach(rota => {
        // Renderiza a linha de trajeto da Rota
        L.polyline(rota.rota_coordenadas, {
            color: rota.cor_linha,
            weight: 6,
            opacity: 0.6
        }).addTo(map);

        // Renderiza os pontos de parada no mapa
        rota.pontos.forEach(ponto => {
            const marker = L.circleMarker(ponto.coordenada, {
                radius: 10,
                fillColor: rota.cor_linha,
                color: "#ffffff",
                weight: 3,
                opacity: 1,
                fillOpacity: 1
            }).addTo(map);

            // Listener de clique para calcular o tempo
            marker.on('click', () => {
                calculateAndShowETA(rota, ponto);
            });
        });
    });
}

function calculateAndShowETA(rota, ponto) {
    const now = new Date();
    const currentMinutes = now.getHours() * 60 + now.getMinutes();

    let nextDepartureMinutes = null;
    let minDiff = Infinity;

    // Algoritmo para encontrar a próxima passagem nesse ponto específico
    for (let horario of rota.horarios_saida) {
        const [h, m] = horario.split(':').map(Number);
        // Horário que o onibus chega NESSE ponto
        const expectedArrivalMinutes = (h * 60 + m) + ponto.minutos_desde_saida;

        if (expectedArrivalMinutes >= currentMinutes) {
            const diff = expectedArrivalMinutes - currentMinutes;
            if (diff < minDiff) {
                minDiff = diff;
                nextDepartureMinutes = expectedArrivalMinutes;
            }
        }
    }

    document.getElementById('modal-title').textContent = ponto.nome;
    document.getElementById('modal-route').textContent = `Linha: ${rota.nome}`;
    
    // Se encontrou um ônibus a caminho hoje
    if (nextDepartureMinutes !== null) {
        document.getElementById('modal-eta').textContent = `${minDiff} min`;
        
        const arrivalH = Math.floor(nextDepartureMinutes / 60) % 24;
        const arrivalM = nextDepartureMinutes % 60;
        const formatedTime = `${String(arrivalH).padStart(2, '0')}:${String(arrivalM).padStart(2, '0')}`;
        document.getElementById('modal-schedule').textContent = `Passagem estimada: ${formatedTime}`;
    } else {
        document.getElementById('modal-eta').textContent = "Encerrado";
        document.getElementById('modal-schedule').textContent = "Operação finalizada por hoje";
    }

    modal.classList.remove('hidden');
}

init();