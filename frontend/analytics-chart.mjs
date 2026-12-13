import { Chart, BarController, BarElement, CategoryScale, LinearScale, Tooltip } from 'chart.js';

Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip);

let chart = null;

export function clear() {
  chart?.destroy();
  chart = null;
  document.getElementById('thesisVolumeContainer')?.setAttribute('hidden', '');
  document.getElementById('thesisVolumeData')?.setAttribute('hidden', '');
  document.getElementById('thesisVolumeRows')?.replaceChildren();
  const status = document.getElementById('thesisVolumeStatus');
  if (status) status.textContent = 'No manuscript data to display.';
  document.getElementById('thesisVolumeChart')?.setAttribute('aria-label', 'Thesis volume by school year. No data to display.');
}

export function resize() {
  chart?.resize();
}

export function update(byYear = []) {
  const canvas = document.getElementById('thesisVolumeChart');
  const container = document.getElementById('thesisVolumeContainer');
  const status = document.getElementById('thesisVolumeStatus');
  const table = document.getElementById('thesisVolumeData');
  const body = document.getElementById('thesisVolumeRows');
  if (!canvas || !container || !status || !table || !body) return;

  const rows = (Array.isArray(byYear) ? byYear : [])
    .filter((row) => row && Number.isFinite(Number(row.count)) && Number(row.count) >= 0)
    .map((row) => ({ label: String(row.schoolYear || 'Unspecified'), count: Number(row.count) }))
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));

  if (!rows.length) {
    clear();
    return;
  }

  body.replaceChildren(...rows.map(({ label, count }) => {
    const row = document.createElement('tr');
    const year = document.createElement('th');
    year.scope = 'row';
    year.textContent = label;
    const value = document.createElement('td');
    value.textContent = String(count);
    row.append(year, value);
    return row;
  }));
  table.hidden = false;
  container.hidden = false;
  status.textContent = `${rows.reduce((total, row) => total + row.count, 0)} manuscripts across ${rows.length} school year${rows.length === 1 ? '' : 's'}. Includes all workflow statuses.`;
  canvas.setAttribute('aria-label', `Thesis volume by school year: ${rows.map((row) => `${row.label}: ${row.count}`).join('; ')}. Manuscript counts include all workflow statuses.`);

  const labels = rows.map((row) => row.label);
  const values = rows.map((row) => row.count);
  // A rendering failure must not prevent repository or submission data from loading.
  try {
    if (chart) {
      chart.data.labels = labels;
      chart.data.datasets[0].data = values;
      chart.update('none');
      return;
    }
    chart = new Chart(canvas, {
      type: 'bar',
      data: {
        labels,
        datasets: [{ label: 'Manuscripts', data: values, backgroundColor: '#003366', borderRadius: 5, maxBarThickness: 44 }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        plugins: { tooltip: { enabled: true } },
        scales: {
          x: { grid: { display: false }, title: { display: true, text: 'School year' } },
          y: { beginAtZero: true, ticks: { precision: 0 }, title: { display: true, text: 'Manuscripts' } }
        }
      }
    });
  } catch (error) {
    Chart.getChart(canvas)?.destroy();
    chart = null;
    container.hidden = true;
    table.open = true;
    status.textContent = 'Chart unavailable. Manuscript counts are available in the table below.';
    console.warn('Thesis volume chart unavailable:', error);
  }
}
