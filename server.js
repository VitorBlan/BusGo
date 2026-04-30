const express = require('express');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;

// Servir os arquivos estáticos do Frontend
app.use(express.static(__dirname));

// Endpoint da API que retorna os dados simulados
app.get('/api/rotas', (req, res) => {
    const dataPath = path.join(__dirname, 'rotas.json');
    fs.readFile(dataPath, 'utf8', (err, data) => {
        if (err) return res.status(500).json({ error: 'Erro ao carregar dados das rotas' });
        res.json(JSON.parse(data));
    });
});

app.listen(PORT, () => {
    console.log(`🚀 UrbanExpress MVP rodando em http://localhost:${PORT}`);
});