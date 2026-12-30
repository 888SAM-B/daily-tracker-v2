import React from 'react';
import {
    Chart as ChartJS,
    CategoryScale,
    LinearScale,
    PointElement,
    LineElement,
    Tooltip,
    Filler,
    Legend
} from 'chart.js';
import { Line } from 'react-chartjs-2';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Tooltip, Filler, Legend);

const ScoreTrendChart = ({ data = [], label = 'Score (%)', color = '#1A3263' }) => {
    if (!data || data.length === 0) {
        return (
            <div className="empty-state" style={{ padding: '40px 10px' }}>
                No trend data yet. Log a few entries to see your chart!
            </div>
        );
    }

    const chartData = {
        labels: data.map((d) => d.date.slice(5)), // MM-DD
        datasets: [
            {
                label,
                data: data.map((d) => d.score ?? d.avgScore ?? 0),
                borderColor: color,
                backgroundColor: `${color}1f`,
                fill: true,
                tension: 0.35,
                pointRadius: 4,
                pointHoverRadius: 6,
                pointBackgroundColor: '#FAB95B',
                pointBorderColor: color,
                pointBorderWidth: 2
            }
        ]
    };

    const options = {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { display: false },
            tooltip: {
                callbacks: {
                    label: (ctx) => `${label}: ${ctx.parsed.y}%`
                }
            }
        },
        scales: {
            y: {
                min: 0,
                max: 100,
                ticks: { callback: (v) => `${v}%` },
                grid: { color: '#e2e8f0' }
            },
            x: {
                grid: { display: false }
            }
        }
    };

    return (
        <div className="chart-card">
            <Line data={chartData} options={options} />
        </div>
    );
};

export default ScoreTrendChart;
