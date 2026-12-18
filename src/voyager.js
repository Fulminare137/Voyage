// Daily geocentric observer ranges (km) from NASA/JPL Horizons, target -31.
import ranges from './voyager-range.json';

const epoch = Date.UTC(2026, 0, 1);
const display = document.querySelector('#range');
const formatter = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

function updateRange() {
  const day = (Date.now() - epoch) / 86400000;
  const index = Math.floor(day);
  if (index < 0 || index >= ranges.length - 1) {
    display.textContent = 'Estimate unavailable';
    return;
  }
  const distance = ranges[index] + (day - index) * (ranges[index + 1] - ranges[index]);
  display.textContent = formatter.format(distance) + ' km';
}

updateRange();
setInterval(() => { if (!document.hidden) updateRange(); }, 100);
