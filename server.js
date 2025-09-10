const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
const PORT = 3000;

// メモリ内に報告を保存
let earthquakeReports = [];

// 震度レベル定義
const intensityLevels = {
    1: { label: 'あれ？揺れた？', color: '#ffeb3b', value: 1 },
    2: { label: '確実に揺れてる', color: '#ff9800', value: 2 },
    3: { label: 'おっと！', color: '#ff5722', value: 3 },
    4: { label: 'うわっ！', color: '#f44336', value: 4 },
    5: { label: 'やばい！', color: '#d32f2f', value: 5 },
    6: { label: '危険！', color: '#b71c1c', value: 6 }
};

// ミドルウェア設定
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// 地震報告を取得するAPI
app.get('/api/reports', (req, res) => {
    res.json(earthquakeReports);
});

// 地域別の平均震度を計算する関数
function calculateRegionalAverages() {
    if (earthquakeReports.length === 0) return [];
    
    // 簡単な地域分割（0.01度 = 約1km四方）
    const regions = {};
    
    earthquakeReports.forEach(report => {
        // 地域キーを作成（緯度経度を0.01度単位で丸める）
        const regionLat = Math.round(report.latitude * 100) / 100;
        const regionLng = Math.round(report.longitude * 100) / 100;
        const regionKey = `${regionLat},${regionLng}`;
        
        if (!regions[regionKey]) {
            regions[regionKey] = {
                latitude: regionLat,
                longitude: regionLng,
                reports: [],
                totalIntensity: 0,
                count: 0
            };
        }
        
        regions[regionKey].reports.push(report);
        regions[regionKey].totalIntensity += report.intensity;
        regions[regionKey].count += 1;
    });
    
    // 平均を計算して返す
    return Object.values(regions).map(region => ({
        latitude: region.latitude,
        longitude: region.longitude,
        averageIntensity: region.totalIntensity / region.count,
        reportCount: region.count,
        color: getIntensityColor(region.totalIntensity / region.count)
    }));
}

// 震度に応じた色を取得
function getIntensityColor(intensity) {
    const rounded = Math.round(intensity);
    const level = Math.max(1, Math.min(6, rounded));
    return intensityLevels[level].color;
}

// 地域別平均震度を取得するAPI
app.get('/api/regional-averages', (req, res) => {
    const regionalData = calculateRegionalAverages();
    res.json(regionalData);
});

// 震度レベル情報を取得するAPI
app.get('/api/intensity-levels', (req, res) => {
    res.json(intensityLevels);
});

// 地震報告を追加するAPI
app.post('/api/reports', (req, res) => {
    const { latitude, longitude, intensity } = req.body;
    
    // 入力値検証
    if (!latitude || !longitude || !intensity) {
        return res.status(400).json({ 
            success: false, 
            error: '緯度、経度、震度レベルが必要です' 
        });
    }
    
    if (intensity < 1 || intensity > 6) {
        return res.status(400).json({ 
            success: false, 
            error: '震度レベルは1-6の範囲で選択してください' 
        });
    }
    
    // 報告データを作成
    const report = {
        id: Date.now(),
        latitude: parseFloat(latitude),
        longitude: parseFloat(longitude),
        intensity: parseInt(intensity),
        intensityLabel: intensityLevels[intensity].label,
        intensityColor: intensityLevels[intensity].color,
        timestamp: new Date().toISOString(),
        timeString: new Date().toLocaleString('ja-JP'),
        location: `${parseFloat(latitude).toFixed(4)}, ${parseFloat(longitude).toFixed(4)}`
    };
    
    // 配列の先頭に追加
    earthquakeReports.unshift(report);
    
    // 古い報告は1000件まで保持
    if (earthquakeReports.length > 1000) {
        earthquakeReports = earthquakeReports.slice(0, 1000);
    }
    
    console.log('新しい地震報告:', report);
    res.json({ success: true, report });
});

// 報告をクリアするAPI（テスト用）
app.delete('/api/reports', (req, res) => {
    earthquakeReports = [];
    console.log('すべての報告をクリアしました');
    res.json({ success: true, message: '報告をクリアしました' });
});

// 統計情報を取得するAPI
app.get('/api/stats', (req, res) => {
    const today = new Date().toDateString();
    const todayReports = earthquakeReports.filter(report => 
        new Date(report.timestamp).toDateString() === today
    );
    
    // 震度別統計
    const intensityStats = {};
    for (let i = 1; i <= 6; i++) {
        intensityStats[i] = {
            label: intensityLevels[i].label,
            count: earthquakeReports.filter(r => r.intensity === i).length,
            todayCount: todayReports.filter(r => r.intensity === i).length
        };
    }
    
    res.json({
        totalReports: earthquakeReports.length,
        todayReports: todayReports.length,
        intensityStats: intensityStats
    });
});

// サーバー起動
app.listen(PORT, () => {
    console.log(`🌍 地震リポーターサーバーが起動しました！`);
    console.log(`📡 サーバーアドレス: http://localhost:${PORT}`);
    console.log(`🆕 新機能: 震度レベル選択 & 地域別平均表示`);
    console.log(`🛑 終了するには Ctrl+C を押してください`);
});

// 優雅な終了処理
process.on('SIGINT', () => {
    console.log('\n🛑 サーバーを終了します...');
    process.exit(0);
});